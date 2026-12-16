/**
 * Lightweight Linear Regression & Energy Forecasting Engine
 *
 * Implements Ordinary Least Squares (OLS) over verified telemetry points.
 * Explicitly guards against unsupported long-range extrapolation when historical duration is short.
 */

export function computeEnergyForecast(validReadings = [], tariffPerKwh = 7.5) {
  const trainedAt = new Date().toISOString()
  const algorithmName = 'Ordinary Least Squares (OLS)'

  // 1. Data sufficiency check
  if (!validReadings || validReadings.length < 5) {
    return {
      isInsufficientData: true,
      dataSufficiencyStatus: 'insufficient',
      algorithmName,
      lastTrainedAt: trainedAt,
      message: 'At least 5 valid chronological readings are required to compute regression slope and forecast trends.',
      sampleCount: validReadings ? validReadings.length : 0,
      observationStart: null,
      observationEnd: null,
      durationSeconds: 0,
      durationHoursAnalyzed: 0,
      durationMinutesAnalyzed: 0,
      confidenceScore: 0,
      rSquared: 0,
      isR2Meaningful: false,
      hourlyRateKwh: 0,
      forecast1hKwh: 0,
      forecast24hKwh: 0,
      forecast30dKwh: 0,
      forecastCost1h: 0,
      forecastCost24h: 0,
      forecastCost30d: 0,
      isLongRangeSupported: false,
      limitationNotice: 'Insufficient validated samples (< 5). Predictions are withheld until more telemetry is collected.',
    }
  }

  // Deduplicate by id if present, parse points strictly, and sort chronologically
  const seenIds = new Set()
  const points = []
  for (const r of validReadings) {
    if (!r) continue
    if (r.id != null) {
      if (seenIds.has(r.id)) continue
      seenIds.add(r.id)
    }
    const timeMs = new Date(r.created_at).getTime()
    const energy = Number(r.energy)
    const power = Number(r.power)
    if (!isNaN(timeMs)) {
      points.push({
        timeMs,
        energy: isNaN(energy) ? 0 : energy,
        power: isNaN(power) ? 0 : power,
      })
    }
  }
  points.sort((a, b) => a.timeMs - b.timeMs)

  if (points.length < 5) {
    return {
      isInsufficientData: true,
      dataSufficiencyStatus: 'insufficient',
      algorithmName,
      lastTrainedAt: trainedAt,
      message: 'Insufficient valid timestamps for regression analysis.',
      sampleCount: points.length,
      observationStart: null,
      observationEnd: null,
      durationSeconds: 0,
      durationHoursAnalyzed: 0,
      durationMinutesAnalyzed: 0,
      confidenceScore: 0,
      rSquared: 0,
      isR2Meaningful: false,
      hourlyRateKwh: 0,
      forecast1hKwh: 0,
      forecast24hKwh: 0,
      forecast30dKwh: 0,
      forecastCost1h: 0,
      forecastCost24h: 0,
      forecastCost30d: 0,
      isLongRangeSupported: false,
      limitationNotice: 'Insufficient valid timestamps for regression analysis.',
    }
  }

  const firstPoint = points[0]
  const lastPoint = points[points.length - 1]
  const durationSeconds = (lastPoint.timeMs - firstPoint.timeMs) / 1000
  const durationHours = durationSeconds / 3600
  const observationStart = new Date(firstPoint.timeMs).toISOString()
  const observationEnd = new Date(lastPoint.timeMs).toISOString()

  // If time span is less than 60 seconds, cannot reliably estimate hourly rate
  if (durationSeconds < 60) {
    return {
      isInsufficientData: true,
      dataSufficiencyStatus: 'insufficient',
      algorithmName,
      lastTrainedAt: trainedAt,
      message: 'Telemetry collection window too short (< 60s). Awaiting continuous stream for regression baseline.',
      sampleCount: points.length,
      observationStart,
      observationEnd,
      durationSeconds,
      durationHoursAnalyzed: Number(durationHours.toFixed(2)),
      durationMinutesAnalyzed: Number((durationSeconds / 60).toFixed(1)),
      confidenceScore: 0,
      rSquared: 0,
      isR2Meaningful: false,
      hourlyRateKwh: 0,
      forecast1hKwh: 0,
      forecast24hKwh: 0,
      forecast30dKwh: 0,
      forecastCost1h: 0,
      forecastCost24h: 0,
      forecastCost30d: 0,
      isLongRangeSupported: false,
      limitationNotice: 'Observation window is under 60 seconds. Collect more data before generating forecasts.',
    }
  }

  // Calculate average active power in Watts -> convert to kW (which equals kWh / hour)
  const sumPower = points.reduce((sum, p) => sum + p.power, 0)
  const avgActivePowerW = sumPower / points.length
  const powerBasedHourlyRateKwh = avgActivePowerW / 1000 // Average kW is kWh per hour

  // Ordinary Least Squares Linear Regression over Cumulative Energy
  const t0 = firstPoint.timeMs
  const x = points.map((p) => (p.timeMs - t0) / 3600000) // Hours from start
  const y = points.map((p) => p.energy)

  const n = x.length
  let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0, sumY2 = 0
  for (let i = 0; i < n; i++) {
    sumX += x[i]
    sumY += y[i]
    sumXY += x[i] * y[i]
    sumX2 += x[i] * x[i]
    sumY2 += y[i] * y[i]
  }

  const denominator = (n * sumX2 - sumX * sumX)
  let slopeEnergy = 0
  let rSquared = 0

  if (denominator !== 0) {
    slopeEnergy = (n * sumXY - sumX * sumY) / denominator
    const numerator = n * sumXY - sumX * sumY
    const denomR = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY))
    if (denomR !== 0) {
      rSquared = Math.min(Math.max(Math.pow(numerator / denomR, 2), 0), 1)
    }
  }

  // Energy register resolution on PZEM is 1 Wh (0.001 kWh).
  // For short durations (< 1 hr) where cumulative energy delta is only a few Wh,
  // the energy counter slope is stepped/discrete, so active power W / 1000 is the physically accurate rate.
  let effectiveHourlyKwh = powerBasedHourlyRateKwh
  if (durationHours >= 1 && slopeEnergy > 0 && Math.abs(slopeEnergy - powerBasedHourlyRateKwh) < powerBasedHourlyRateKwh * 0.5) {
    effectiveHourlyKwh = slopeEnergy
  }

  // Forecast projections
  const forecast1hKwh = Math.max(effectiveHourlyKwh * 1, 0)
  const forecast24hKwh = Math.max(effectiveHourlyKwh * 24, 0)
  const forecast30dKwh = Math.max(effectiveHourlyKwh * 24 * 30, 0)

  const forecastCost1h = forecast1hKwh * tariffPerKwh
  const forecastCost24h = forecast24hKwh * tariffPerKwh
  const forecastCost30d = forecast30dKwh * tariffPerKwh

  // Long-range support check: 30 days is only well-supported if historical span is at least 6 hours
  const isLongRangeSupported = durationHours >= 6
  const energyDelta = Math.max(0, lastPoint.energy - firstPoint.energy)
  const isR2Meaningful = durationHours >= 1 && energyDelta >= 0.005

  let dataSufficiencyStatus = 'preliminary'
  if (durationHours >= 24) {
    dataSufficiencyStatus = 'sufficient'
  } else if (durationHours >= 6) {
    dataSufficiencyStatus = 'moderate'
  }

  let confidenceScore = Math.round((isR2Meaningful ? rSquared : 0.65) * 100)
  if (durationHours < 1) {
    confidenceScore = Math.min(confidenceScore, 55) // Preliminary: short temporal window
  } else if (durationHours < 6) {
    confidenceScore = Math.min(confidenceScore, 75)
  }

  const limitationNotice =
    durationHours < 1
      ? 'Preliminary estimate from a short observation window (<1h). Active power is used because the PZEM-004T 0.001 kWh counter is quantized over short spans. R² is not statistically meaningful yet.'
      : durationHours < 6
        ? 'Short-term estimate (<6h). 24-hour and 30-day projections do not yet capture full daily load cycles.'
        : 'Historical window supports multi-hour trend modeling; continue collecting multi-day telemetry for higher seasonal accuracy.'

  return {
    isInsufficientData: false,
    dataSufficiencyStatus,
    algorithmName,
    lastTrainedAt: trainedAt,
    observationStart,
    observationEnd,
    durationSeconds: Number(durationSeconds.toFixed(0)),
    confidenceScore,
    rSquared: Number(rSquared.toFixed(3)),
    isR2Meaningful,
    sampleCount: n,
    durationHoursAnalyzed: Number(durationHours.toFixed(2)),
    durationMinutesAnalyzed: Number((durationSeconds / 60).toFixed(1)),
    avgActivePowerW: Number(avgActivePowerW.toFixed(1)),
    hourlyRateKwh: Number(effectiveHourlyKwh.toFixed(4)),
    forecast1hKwh: Number(forecast1hKwh.toFixed(3)),
    forecast24hKwh: Number(forecast24hKwh.toFixed(2)),
    forecast30dKwh: Number(forecast30dKwh.toFixed(1)),
    forecastCost1h: Number(forecastCost1h.toFixed(2)),
    forecastCost24h: Number(forecastCost24h.toFixed(2)),
    forecastCost30d: Number(forecastCost30d.toFixed(2)),
    isLongRangeSupported,
    longRangeNotice: isLongRangeSupported
      ? 'Historical window sufficient for 30-day projection.'
      : 'Preliminary estimate based on short observation window (<6h). Actual monthly consumption depends on usage patterns.',
    limitationNotice,
    isEstimate: true,
  }
}
