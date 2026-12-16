/**
 * Anomaly Detection Module using Rolling-Average Thresholds & Statistical Bounds
 * Designed for PZEM-004T-100A V4.0 + ESP32 monitoring Indian standard 230V 50Hz single-phase mains.
 */

export function analyzeAnomalies(readings, options = {}) {
  const {
    windowSize = 10,
    voltageLowLimit = 200,      // Indian standard grid nominal 230V (-13%)
    voltageHighLimit = 250,     // Indian standard grid nominal 230V (+8.7%)
    powerDeviationThreshold = 0.5, // 50% deviation from rolling mean
    currentSpikeLimit = 25,     // 25A typical domestic circuit threshold
  } = options

  if (!readings || readings.length === 0) {
    return {
      anomalies: [],
      stats: { meanVoltage: 0, meanPower: 0, meanCurrent: 0, anomalyCount: 0 },
      isInsufficientData: true,
    }
  }

  const anomalies = []
  let totalV = 0
  let totalP = 0
  let totalI = 0

  for (let i = 0; i < readings.length; i++) {
    const r = readings[i]
    const v = Number(r.voltage) || 0
    const p = Number(r.power) || 0
    const c = Number(r.current) || 0

    totalV += v
    totalP += p
    totalI += c

    // 1. Absolute Grid Voltage Boundaries
    if (v > 0 && v < voltageLowLimit) {
      anomalies.push({
        id: `${r.id || i}-v-low`,
        readingId: r.id,
        timestamp: r.created_at,
        metric: 'Voltage',
        value: `${v.toFixed(1)} V`,
        type: 'Under-Voltage / Brownout',
        severity: 'critical',
        description: `Voltage dropped to ${v.toFixed(1)}V, below safety limit of ${voltageLowLimit}V.`,
        recommendation: 'Check mains transformer tap or disconnect sensitive motor/compressor loads to prevent burnout.',
      })
    } else if (v > voltageHighLimit) {
      anomalies.push({
        id: `${r.id || i}-v-high`,
        readingId: r.id,
        timestamp: r.created_at,
        metric: 'Voltage',
        value: `${v.toFixed(1)} V`,
        type: 'Over-Voltage Surge',
        severity: 'critical',
        description: `Voltage reached ${v.toFixed(1)}V, exceeding safe threshold of ${voltageHighLimit}V.`,
        recommendation: 'Potential grid surge or neutral disconnect. Verify surge protection device (SPD) status.',
      })
    }

    // 2. High Current Overload
    if (c > currentSpikeLimit) {
      anomalies.push({
        id: `${r.id || i}-c-spike`,
        readingId: r.id,
        timestamp: r.created_at,
        metric: 'Current',
        value: `${c.toFixed(2)} A`,
        type: 'Excessive Over-Current',
        severity: 'warning',
        description: `Current draw of ${c.toFixed(2)}A exceeded nominal safety threshold of ${currentSpikeLimit}A.`,
        recommendation: 'Inspect high-draw appliances or potential circuit overload to prevent breaker trip.',
      })
    }

    // 3. Rolling Window Anomaly (Sudden spike in active power compared to local rolling mean)
    if (i >= windowSize) {
      const windowReadings = readings.slice(i - windowSize, i)
      const windowAvgPower = windowReadings.reduce((sum, item) => sum + (Number(item.power) || 0), 0) / windowSize

      // If local power baseline is non-trivial (> 200W) and current power exceeds baseline by deviation threshold
      if (windowAvgPower > 150 && p > windowAvgPower * (1 + powerDeviationThreshold) && (p - windowAvgPower) > 300) {
        anomalies.push({
          id: `${r.id || i}-p-spike`,
          readingId: r.id,
          timestamp: r.created_at,
          metric: 'Active Power',
          value: `${p.toFixed(0)} W`,
          type: 'Power Surge / Sudden Spike',
          severity: 'warning',
          description: `Active power spiked by ${(((p - windowAvgPower) / windowAvgPower) * 100).toFixed(0)}% relative to rolling average of ${windowAvgPower.toFixed(0)}W.`,
          recommendation: 'Correlate with heavy inductive appliance start-ups (HVAC, water heater, motor inrush).',
        })
      }
    }
  }

  const n = readings.length
  return {
    anomalies: anomalies.reverse(), // newest first
    stats: {
      meanVoltage: totalV / n,
      meanPower: totalP / n,
      meanCurrent: totalI / n,
      anomalyCount: anomalies.length,
      sampleSize: n,
    },
    isInsufficientData: n < 3,
  }
}
