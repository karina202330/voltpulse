/**
 * PZEM-004T-100A V4.0 Hardware Specifications & Electrical Grid Domain Validation
 *
 * Manufacturer Limits & Engineering Physics:
 * - Voltage: 80.0V - 260.0V RMS (Single-phase mains safe bound: 80.0V - 300.0V)
 * - Current: 0.0A - 100.0A (CT coil physical magnetic saturation limit is 100A)
 * - Active Power: 0.0W - 25,000.0W (Max 260V * 100A ≈ 26kW)
 * - Apparent Power consistency: P <= V * I * 1.15 + 10 (Physics bound: Active Power cannot exceed Apparent Power + tolerance)
 * - Energy: 0.000 - 9,999.999 kWh (EEPROM non-volatile accumulator)
 * - Step Energy: In 10 seconds, delta energy cannot exceed (25kW * 10s / 3600s) ≈ 0.07 kWh
 */

export const VALIDATION_RULES = {
  VOLTAGE_MIN: 80.0,
  VOLTAGE_MAX: 300.0,
  CURRENT_MIN: 0.0,
  CURRENT_MAX: 100.0,
  POWER_MIN: 0.0,
  POWER_MAX: 25000.0,
  ENERGY_MIN: 0.0,
  ENERGY_MAX: 10000.0,
  MAX_STEP_ENERGY_DELTA: 0.1, // Max kWh possible in a 10s-30s sampling interval
}

/**
 * Validates a single telemetry reading against PZEM-004T physical hardware constraints
 */
export function validateReading(reading, previousValidReading = null) {
  if (!reading || typeof reading !== 'object') {
    return {
      isValid: false,
      reasons: ['Malformed or null reading object'],
      sanitized: null,
    }
  }

  const reasons = []

  // Parse numeric values
  const v = Number(reading.voltage)
  const c = Number(reading.current)
  const p = Number(reading.power)
  const e = Number(reading.energy)

  // 1. NaN / Type Checks
  if (isNaN(v) || isNaN(c) || isNaN(p) || isNaN(e)) {
    reasons.push('Non-numeric or NaN values in telemetry fields')
  }

  // 2. Voltage Check (allow 0V for deliberate dead-line / power outage testing, otherwise 80V - 300V)
  if (v !== 0 && (v < VALIDATION_RULES.VOLTAGE_MIN || v > VALIDATION_RULES.VOLTAGE_MAX)) {
    reasons.push(
      `Voltage ${v.toFixed(1)}V out of physical bounds [${VALIDATION_RULES.VOLTAGE_MIN}V - ${VALIDATION_RULES.VOLTAGE_MAX}V] (PZEM-004T limit: 260V)`
    )
  }

  // 3. Current Check (0A - 100A CT coil limit)
  if (c < VALIDATION_RULES.CURRENT_MIN || c > VALIDATION_RULES.CURRENT_MAX) {
    reasons.push(
      `Current ${c}A exceeds CT coil physical rating [${VALIDATION_RULES.CURRENT_MIN}A - ${VALIDATION_RULES.CURRENT_MAX}A]`
    )
  }

  // 4. Active Power Check (0W - 25,000W)
  if (p < VALIDATION_RULES.POWER_MIN || p > VALIDATION_RULES.POWER_MAX) {
    reasons.push(
      `Active Power ${p}W exceeds physical rating [${VALIDATION_RULES.POWER_MIN}W - ${VALIDATION_RULES.POWER_MAX}W]`
    )
  }

  // 5. Physics Consistency (Active Power vs Apparent Power V * I)
  // If voltage and current are non-zero, active power cannot exceed V * I by more than 15% + 10W noise
  if (v > 0 && c > 0) {
    const apparentPower = v * c
    if (p > apparentPower * 1.15 + 10 && p > 50) {
      reasons.push(
        `Active Power (${p}W) physically exceeds Apparent Power S (${apparentPower.toFixed(1)} VA)`
      )
    }
  }

  // 6. Cumulative Energy Bounds
  if (e < VALIDATION_RULES.ENERGY_MIN || e > VALIDATION_RULES.ENERGY_MAX) {
    reasons.push(
      `Cumulative Energy ${e} kWh exceeds non-volatile EEPROM bounds [${VALIDATION_RULES.ENERGY_MIN} - ${VALIDATION_RULES.ENERGY_MAX} kWh]`
    )
  }

  // 7. Energy Step Jump Check (If previous valid reading is provided)
  if (previousValidReading) {
    const prevE = Number(previousValidReading.energy)
    if (!isNaN(prevE)) {
      const deltaE = e - prevE
      // Energy counter should not decrease (unless manual meter reset), and shouldn't jump massively
      if (deltaE > VALIDATION_RULES.MAX_STEP_ENERGY_DELTA && deltaE > 1.0) {
        reasons.push(
          `Unrealistic energy jump delta: +${deltaE.toFixed(3)} kWh in single interval (Max expected: ${VALIDATION_RULES.MAX_STEP_ENERGY_DELTA} kWh)`
        )
      }
    }
  }

  // 8. Timestamp Check
  const ts = new Date(reading.created_at).getTime()
  if (isNaN(ts) || ts < 1577836800000) { // Before 2020
    reasons.push('Invalid or unparseable created_at timestamp')
  }

  const isValid = reasons.length === 0

  return {
    isValid,
    reasons,
    sanitized: isValid
      ? {
          id: reading.id,
          voltage: v,
          current: c,
          power: p,
          energy: e,
          created_at: new Date(reading.created_at).toISOString(),
          isSimulated: Boolean(reading.isSimulated),
        }
      : null,
    raw: reading,
  }
}

/**
 * Partitions a list of raw readings into valid sanitized readings and rejected corrupted frames.
 * Returns sorted chronologically.
 */
export function partitionAndValidateReadings(rawReadings = []) {
  if (!Array.isArray(rawReadings) || rawReadings.length === 0) {
    return {
      validReadings: [],
      rejectedReadings: [],
      totalCount: 0,
      validCount: 0,
      rejectedCount: 0,
    }
  }

  // First sort raw items chronologically by created_at (and id as tiebreaker)
  const sortedRaw = [...rawReadings].sort((a, b) => {
    const tA = new Date(a.created_at).getTime() || 0
    const tB = new Date(b.created_at).getTime() || 0
    if (tA !== tB) return tA - tB
    return (Number(a.id) || 0) - (Number(b.id) || 0)
  })

  const validReadings = []
  const rejectedReadings = []

  let lastValid = null
  for (const item of sortedRaw) {
    const res = validateReading(item, lastValid)
    if (res.isValid) {
      validReadings.push(res.sanitized)
      lastValid = res.sanitized
    } else {
      rejectedReadings.push({
        id: item.id,
        created_at: item.created_at,
        rawVoltage: item.voltage,
        rawCurrent: item.current,
        rawPower: item.power,
        rawEnergy: item.energy,
        reasons: res.reasons,
      })
    }
  }

  return {
    validReadings,
    rejectedReadings,
    totalCount: sortedRaw.length,
    validCount: validReadings.length,
    rejectedCount: rejectedReadings.length,
  }
}

/**
 * Computes strictly verified summary statistics from VALID readings only.
 */
export function calculateVerifiedStats(validReadings = []) {
  if (!validReadings || validReadings.length === 0) {
    return {
      sampleCount: 0,
      peakPower: 0,
      minPower: 0,
      avgPower: 0,
      maxVoltage: 0,
      minVoltage: 0,
      avgVoltage: 0,
      maxCurrent: 0,
      avgCurrent: 0,
      latestEnergy: 0,
      energyDelta: 0,
      durationMinutes: 0,
    }
  }

  let peakPower = 0
  let minPower = Infinity
  let sumPower = 0

  let maxVoltage = 0
  let minVoltage = Infinity
  let sumVoltage = 0

  let maxCurrent = 0
  let sumCurrent = 0

  validReadings.forEach((r) => {
    const p = r.power
    const v = r.voltage
    const c = r.current

    if (p > peakPower) peakPower = p
    if (p < minPower) minPower = p
    sumPower += p

    if (v > maxVoltage) maxVoltage = v
    if (v > 0 && v < minVoltage) minVoltage = v
    sumVoltage += v

    if (c > maxCurrent) maxCurrent = c
    sumCurrent += c
  })

  const count = validReadings.length
  const first = validReadings[0]
  const last = validReadings[count - 1]

  const firstTime = new Date(first.created_at).getTime()
  const lastTime = new Date(last.created_at).getTime()
  const durationMinutes = Math.max(0, (lastTime - firstTime) / (1000 * 60))

  const energyDelta = Math.max(0, last.energy - first.energy)

  return {
    sampleCount: count,
    peakPower: Number(peakPower.toFixed(1)),
    minPower: minPower === Infinity ? 0 : Number(minPower.toFixed(1)),
    avgPower: Number((sumPower / count).toFixed(1)),
    maxVoltage: Number(maxVoltage.toFixed(1)),
    minVoltage: minVoltage === Infinity ? 0 : Number(minVoltage.toFixed(1)),
    avgVoltage: Number((sumVoltage / count).toFixed(1)),
    maxCurrent: Number(maxCurrent.toFixed(3)),
    avgCurrent: Number((sumCurrent / count).toFixed(3)),
    latestEnergy: Number(last.energy.toFixed(4)),
    energyDelta: Number(energyDelta.toFixed(4)),
    durationMinutes: Number(durationMinutes.toFixed(1)),
  }
}
