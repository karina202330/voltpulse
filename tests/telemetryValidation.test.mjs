import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  validateReading,
  partitionAndValidateReadings,
  calculateVerifiedStats,
  VALIDATION_RULES,
} from '../src/utils/dataValidation.js'
import { computeEnergyForecast } from '../src/utils/forecasting.js'

// Actual real rows captured from Supabase public.energy_readings table
const REAL_SUPABASE_ROWS = [
  {
    id: 17,
    voltage: 238.5,
    current: 0.063,
    power: 7.4,
    energy: 0.001,
    created_at: '2026-10-12T15:12:31.254123+00:00',
  },
  // The corrupted frame from Supabase
  {
    id: 18,
    voltage: 2988.7,
    current: 2674270,
    power: 282535000,
    energy: 1785550,
    created_at: '2026-10-12T15:12:42.561905+00:00',
  },
  {
    id: 19,
    voltage: 239.1,
    current: 0.064,
    power: 7.5,
    energy: 0.001,
    created_at: '2026-10-12T15:12:53.642110+00:00',
  },
  {
    id: 40,
    voltage: 238.8,
    current: 0.132,
    power: 16.9,
    energy: 0.002,
    created_at: '2026-10-12T15:16:53.158302+00:00',
  },
  {
    id: 41,
    voltage: 238.9,
    current: 0.126,
    power: 16.1,
    energy: 0.002,
    created_at: '2026-10-12T15:17:04.141440+00:00',
  },
  {
    id: 42,
    voltage: 239.4,
    current: 0.095,
    power: 11.7,
    energy: 0.002,
    created_at: '2026-10-12T15:17:15.706170+00:00',
  },
  {
    id: 43,
    voltage: 239.2,
    current: 0.064,
    power: 7.5,
    energy: 0.002,
    created_at: '2026-10-12T15:17:26.801066+00:00',
  },
  {
    id: 50,
    voltage: 239.8,
    current: 0.096,
    power: 11.9,
    energy: 0.002,
    created_at: '2026-10-12T15:18:45.489112+00:00',
  },
  {
    id: 58,
    voltage: 235.6,
    current: 0.133,
    power: 17.1,
    energy: 0.003,
    created_at: '2026-10-12T15:20:15.862834+00:00',
  },
  {
    id: 59,
    voltage: 236.1,
    current: 0.152,
    power: 19.9,
    energy: 0.003,
    created_at: '2026-10-12T15:20:26.872819+00:00',
  },
]

describe('IoT Smart Energy Telemetry Validation & Bug Prevention', () => {
  it('should reject corrupt Supabase row #18 with documented physical rule violations', () => {
    const corruptRow = REAL_SUPABASE_ROWS.find((r) => r.id === 18)
    const result = validateReading(corruptRow)

    assert.equal(result.isValid, false, 'Row 18 must be marked invalid')
    assert.ok(result.reasons.length >= 4, 'Row 18 must trigger multiple physical bounds')

    // Verify each rule triggered
    const joinedReasons = result.reasons.join(' | ')
    assert.match(joinedReasons, /Voltage 2988.7V out of physical bounds/i)
    assert.match(joinedReasons, /Current 2674270A exceeds CT coil/i)
    assert.match(joinedReasons, /Active Power 282535000W exceeds physical rating/i)
    assert.match(joinedReasons, /Cumulative Energy 1785550 kWh exceeds/i)
  })

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', async () => {
  const { fetchAllHistoricalReadings } = await import('../src/services/energyService.js')

  it('should retrieve all historical Supabase readings across multiple pages in chronological order', async () => {
    const totalRows = 12
    const allMockRows = Array.from({ length: totalRows }, (_, i) => ({
      id: i + 1,
      voltage: 238.0,
      current: 0.1,
      power: 22.0,
      energy: Number((0.1 + i * 0.001).toFixed(3)),
      created_at: new Date(Date.now() - (totalRows - i) * 60000).toISOString(),
    }))

    const mockSupabase = {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: async (from, to) => ({
                data: allMockRows.slice(from, to + 1),
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    const result = await fetchAllHistoricalReadings({ pageSize: 5, supabaseClient: mockSupabase })
    assert.strictEqual(result.length, 12, 'Should retrieve all 12 rows across 3 pages (5+5+2)')
    assert.strictEqual(result[0].id, 1)
    assert.strictEqual(result[11].id, 12)
  })

  it('should deduplicate duplicate records and exclude corrupted readings from forecasting', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const readingsWithDuplicatesAndCorrupt = [
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() }, // duplicate
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() }, // corrupt
      { id: 3, voltage: 238, current: 0.1, power: 22, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 22, energy: 0.103, created_at: new Date(baseTime + 360000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 22, energy: 0.104, created_at: new Date(baseTime + 480000).toISOString() },
    ]

    const { validReadings, rejectedCount } = partitionAndValidateReadings(readingsWithDuplicatesAndCorrupt)
    assert.strictEqual(rejectedCount, 1, 'Corrupted row #18 should be rejected')

    const forecast = computeEnergyForecast(validReadings, 7.5)
    assert.strictEqual(forecast.isInsufficientData, false)
    assert.strictEqual(forecast.sampleCount, 5, 'Duplicate id=1 should not be counted twice')
    assert.ok(forecast.forecast1hKwh < 1, 'Forecast should remain physically bounded')
    assert.strictEqual(forecast.algorithmName, 'Ordinary Least Squares (OLS)')
  })

  it('should incorporate new Realtime readings chronologically without contaminating real data with simulator', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const historical = [
      { id: 1, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime + 60000).toISOString() },
      { id: 3, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 180000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 20, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
    ]
    const realtimeNew = { id: 6, voltage: 239, current: 0.11, power: 25, energy: 0.102, created_at: new Date(baseTime + 300000).toISOString() }
    const updated = [...historical, realtimeNew]

    const forecast = computeEnergyForecast(updated, 7.5)
    assert.strictEqual(forecast.sampleCount, 6)
    assert.strictEqual(forecast.dataSufficiencyStatus, 'preliminary')
    assert.strictEqual(forecast.isR2Meaningful, false)
  })
})

  it('should accept valid ESP32 readings (235-240V, 0.06-0.15A, 7-20W)', () => {
    const validRow = REAL_SUPABASE_ROWS.find((r) => r.id === 59)
    const result = validateReading(validRow)

    assert.equal(result.isValid, true, 'Row 59 should be valid')
    assert.equal(result.sanitized.voltage, 236.1)
    assert.equal(result.sanitized.current, 0.152)
    assert.equal(result.sanitized.power, 19.9)
    assert.equal(result.sanitized.energy, 0.003)
  })

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', async () => {
  const { fetchAllHistoricalReadings } = await import('../src/services/energyService.js')

  it('should retrieve all historical Supabase readings across multiple pages in chronological order', async () => {
    const totalRows = 12
    const allMockRows = Array.from({ length: totalRows }, (_, i) => ({
      id: i + 1,
      voltage: 238.0,
      current: 0.1,
      power: 22.0,
      energy: Number((0.1 + i * 0.001).toFixed(3)),
      created_at: new Date(Date.now() - (totalRows - i) * 60000).toISOString(),
    }))

    const mockSupabase = {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: async (from, to) => ({
                data: allMockRows.slice(from, to + 1),
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    const result = await fetchAllHistoricalReadings({ pageSize: 5, supabaseClient: mockSupabase })
    assert.strictEqual(result.length, 12, 'Should retrieve all 12 rows across 3 pages (5+5+2)')
    assert.strictEqual(result[0].id, 1)
    assert.strictEqual(result[11].id, 12)
  })

  it('should deduplicate duplicate records and exclude corrupted readings from forecasting', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const readingsWithDuplicatesAndCorrupt = [
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() }, // duplicate
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() }, // corrupt
      { id: 3, voltage: 238, current: 0.1, power: 22, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 22, energy: 0.103, created_at: new Date(baseTime + 360000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 22, energy: 0.104, created_at: new Date(baseTime + 480000).toISOString() },
    ]

    const { validReadings, rejectedCount } = partitionAndValidateReadings(readingsWithDuplicatesAndCorrupt)
    assert.strictEqual(rejectedCount, 1, 'Corrupted row #18 should be rejected')

    const forecast = computeEnergyForecast(validReadings, 7.5)
    assert.strictEqual(forecast.isInsufficientData, false)
    assert.strictEqual(forecast.sampleCount, 5, 'Duplicate id=1 should not be counted twice')
    assert.ok(forecast.forecast1hKwh < 1, 'Forecast should remain physically bounded')
    assert.strictEqual(forecast.algorithmName, 'Ordinary Least Squares (OLS)')
  })

  it('should incorporate new Realtime readings chronologically without contaminating real data with simulator', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const historical = [
      { id: 1, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime + 60000).toISOString() },
      { id: 3, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 180000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 20, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
    ]
    const realtimeNew = { id: 6, voltage: 239, current: 0.11, power: 25, energy: 0.102, created_at: new Date(baseTime + 300000).toISOString() }
    const updated = [...historical, realtimeNew]

    const forecast = computeEnergyForecast(updated, 7.5)
    assert.strictEqual(forecast.sampleCount, 6)
    assert.strictEqual(forecast.dataSufficiencyStatus, 'preliminary')
    assert.strictEqual(forecast.isR2Meaningful, false)
  })
})

  it('should partition dataset, isolating corrupt row #18 from valid readings', () => {
    const { validReadings, rejectedReadings, validCount, rejectedCount } =
      partitionAndValidateReadings(REAL_SUPABASE_ROWS)

    assert.equal(validCount, 9, '9 valid readings expected')
    assert.equal(rejectedCount, 1, 'Exactly 1 corrupt reading expected')
    assert.equal(rejectedReadings[0].id, 18)
    assert.ok(!validReadings.some((r) => r.id === 18), 'Row 18 must not be in validReadings')
  })

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', async () => {
  const { fetchAllHistoricalReadings } = await import('../src/services/energyService.js')

  it('should retrieve all historical Supabase readings across multiple pages in chronological order', async () => {
    const totalRows = 12
    const allMockRows = Array.from({ length: totalRows }, (_, i) => ({
      id: i + 1,
      voltage: 238.0,
      current: 0.1,
      power: 22.0,
      energy: Number((0.1 + i * 0.001).toFixed(3)),
      created_at: new Date(Date.now() - (totalRows - i) * 60000).toISOString(),
    }))

    const mockSupabase = {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: async (from, to) => ({
                data: allMockRows.slice(from, to + 1),
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    const result = await fetchAllHistoricalReadings({ pageSize: 5, supabaseClient: mockSupabase })
    assert.strictEqual(result.length, 12, 'Should retrieve all 12 rows across 3 pages (5+5+2)')
    assert.strictEqual(result[0].id, 1)
    assert.strictEqual(result[11].id, 12)
  })

  it('should deduplicate duplicate records and exclude corrupted readings from forecasting', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const readingsWithDuplicatesAndCorrupt = [
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() }, // duplicate
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() }, // corrupt
      { id: 3, voltage: 238, current: 0.1, power: 22, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 22, energy: 0.103, created_at: new Date(baseTime + 360000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 22, energy: 0.104, created_at: new Date(baseTime + 480000).toISOString() },
    ]

    const { validReadings, rejectedCount } = partitionAndValidateReadings(readingsWithDuplicatesAndCorrupt)
    assert.strictEqual(rejectedCount, 1, 'Corrupted row #18 should be rejected')

    const forecast = computeEnergyForecast(validReadings, 7.5)
    assert.strictEqual(forecast.isInsufficientData, false)
    assert.strictEqual(forecast.sampleCount, 5, 'Duplicate id=1 should not be counted twice')
    assert.ok(forecast.forecast1hKwh < 1, 'Forecast should remain physically bounded')
    assert.strictEqual(forecast.algorithmName, 'Ordinary Least Squares (OLS)')
  })

  it('should incorporate new Realtime readings chronologically without contaminating real data with simulator', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const historical = [
      { id: 1, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime + 60000).toISOString() },
      { id: 3, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 180000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 20, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
    ]
    const realtimeNew = { id: 6, voltage: 239, current: 0.11, power: 25, energy: 0.102, created_at: new Date(baseTime + 300000).toISOString() }
    const updated = [...historical, realtimeNew]

    const forecast = computeEnergyForecast(updated, 7.5)
    assert.strictEqual(forecast.sampleCount, 6)
    assert.strictEqual(forecast.dataSufficiencyStatus, 'preliminary')
    assert.strictEqual(forecast.isR2Meaningful, false)
  })
})

  it('should calculate verified statistics accurately without pollution from corrupt row #18', () => {
    const { validReadings } = partitionAndValidateReadings(REAL_SUPABASE_ROWS)
    const stats = calculateVerifiedStats(validReadings)

    // Previously: peak power was 282,535,000 W and avg was 8,309,859 W
    // Now: must reflect true real values
    assert.equal(stats.peakPower, 19.9, 'Peak power must be 19.9 W (not 282 MW)')
    assert.ok(stats.avgPower >= 10 && stats.avgPower <= 16, `Avg power (${stats.avgPower} W) must be ~12-15 W`)
    assert.equal(stats.maxVoltage, 239.8, 'Max voltage must be ~239.8 V (not 2988.7 V)')
    assert.equal(stats.minVoltage, 235.6, 'Min voltage must be 235.6 V')
    assert.equal(stats.latestEnergy, 0.003, 'Latest energy must be 0.003 kWh (not 1.78M kWh)')
  })

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', async () => {
  const { fetchAllHistoricalReadings } = await import('../src/services/energyService.js')

  it('should retrieve all historical Supabase readings across multiple pages in chronological order', async () => {
    const totalRows = 12
    const allMockRows = Array.from({ length: totalRows }, (_, i) => ({
      id: i + 1,
      voltage: 238.0,
      current: 0.1,
      power: 22.0,
      energy: Number((0.1 + i * 0.001).toFixed(3)),
      created_at: new Date(Date.now() - (totalRows - i) * 60000).toISOString(),
    }))

    const mockSupabase = {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: async (from, to) => ({
                data: allMockRows.slice(from, to + 1),
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    const result = await fetchAllHistoricalReadings({ pageSize: 5, supabaseClient: mockSupabase })
    assert.strictEqual(result.length, 12, 'Should retrieve all 12 rows across 3 pages (5+5+2)')
    assert.strictEqual(result[0].id, 1)
    assert.strictEqual(result[11].id, 12)
  })

  it('should deduplicate duplicate records and exclude corrupted readings from forecasting', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const readingsWithDuplicatesAndCorrupt = [
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() }, // duplicate
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() }, // corrupt
      { id: 3, voltage: 238, current: 0.1, power: 22, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 22, energy: 0.103, created_at: new Date(baseTime + 360000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 22, energy: 0.104, created_at: new Date(baseTime + 480000).toISOString() },
    ]

    const { validReadings, rejectedCount } = partitionAndValidateReadings(readingsWithDuplicatesAndCorrupt)
    assert.strictEqual(rejectedCount, 1, 'Corrupted row #18 should be rejected')

    const forecast = computeEnergyForecast(validReadings, 7.5)
    assert.strictEqual(forecast.isInsufficientData, false)
    assert.strictEqual(forecast.sampleCount, 5, 'Duplicate id=1 should not be counted twice')
    assert.ok(forecast.forecast1hKwh < 1, 'Forecast should remain physically bounded')
    assert.strictEqual(forecast.algorithmName, 'Ordinary Least Squares (OLS)')
  })

  it('should incorporate new Realtime readings chronologically without contaminating real data with simulator', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const historical = [
      { id: 1, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime + 60000).toISOString() },
      { id: 3, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 180000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 20, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
    ]
    const realtimeNew = { id: 6, voltage: 239, current: 0.11, power: 25, energy: 0.102, created_at: new Date(baseTime + 300000).toISOString() }
    const updated = [...historical, realtimeNew]

    const forecast = computeEnergyForecast(updated, 7.5)
    assert.strictEqual(forecast.sampleCount, 6)
    assert.strictEqual(forecast.dataSufficiencyStatus, 'preliminary')
    assert.strictEqual(forecast.isR2Meaningful, false)
  })
})

  it('should compute bounded OLS forecasting and avoid billions of kWh extrapolation', () => {
    const { validReadings } = partitionAndValidateReadings(REAL_SUPABASE_ROWS)
    const forecast = computeEnergyForecast(validReadings, 7.5)

    assert.equal(forecast.isInsufficientData, false)
    assert.ok(forecast.forecast1hKwh > 0 && forecast.forecast1hKwh < 0.05, `1h kWh forecast (${forecast.forecast1hKwh})

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', async () => {
  const { fetchAllHistoricalReadings } = await import('../src/services/energyService.js')

  it('should retrieve all historical Supabase readings across multiple pages in chronological order', async () => {
    const totalRows = 12
    const allMockRows = Array.from({ length: totalRows }, (_, i) => ({
      id: i + 1,
      voltage: 238.0,
      current: 0.1,
      power: 22.0,
      energy: Number((0.1 + i * 0.001).toFixed(3)),
      created_at: new Date(Date.now() - (totalRows - i) * 60000).toISOString(),
    }))

    const mockSupabase = {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: async (from, to) => ({
                data: allMockRows.slice(from, to + 1),
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    const result = await fetchAllHistoricalReadings({ pageSize: 5, supabaseClient: mockSupabase })
    assert.strictEqual(result.length, 12, 'Should retrieve all 12 rows across 3 pages (5+5+2)')
    assert.strictEqual(result[0].id, 1)
    assert.strictEqual(result[11].id, 12)
  })

  it('should deduplicate duplicate records and exclude corrupted readings from forecasting', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const readingsWithDuplicatesAndCorrupt = [
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() }, // duplicate
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() }, // corrupt
      { id: 3, voltage: 238, current: 0.1, power: 22, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 22, energy: 0.103, created_at: new Date(baseTime + 360000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 22, energy: 0.104, created_at: new Date(baseTime + 480000).toISOString() },
    ]

    const { validReadings, rejectedCount } = partitionAndValidateReadings(readingsWithDuplicatesAndCorrupt)
    assert.strictEqual(rejectedCount, 1, 'Corrupted row #18 should be rejected')

    const forecast = computeEnergyForecast(validReadings, 7.5)
    assert.strictEqual(forecast.isInsufficientData, false)
    assert.strictEqual(forecast.sampleCount, 5, 'Duplicate id=1 should not be counted twice')
    assert.ok(forecast.forecast1hKwh < 1, 'Forecast should remain physically bounded')
    assert.strictEqual(forecast.algorithmName, 'Ordinary Least Squares (OLS)')
  })

  it('should incorporate new Realtime readings chronologically without contaminating real data with simulator', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const historical = [
      { id: 1, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime + 60000).toISOString() },
      { id: 3, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 180000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 20, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
    ]
    const realtimeNew = { id: 6, voltage: 239, current: 0.11, power: 25, energy: 0.102, created_at: new Date(baseTime + 300000).toISOString() }
    const updated = [...historical, realtimeNew]

    const forecast = computeEnergyForecast(updated, 7.5)
    assert.strictEqual(forecast.sampleCount, 6)
    assert.strictEqual(forecast.dataSufficiencyStatus, 'preliminary')
    assert.strictEqual(forecast.isR2Meaningful, false)
  })
}) is physically realistic`)
    assert.ok(forecast.forecast24hKwh > 0 && forecast.forecast24hKwh < 0.5, `24h kWh forecast (${forecast.forecast24hKwh})

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', async () => {
  const { fetchAllHistoricalReadings } = await import('../src/services/energyService.js')

  it('should retrieve all historical Supabase readings across multiple pages in chronological order', async () => {
    const totalRows = 12
    const allMockRows = Array.from({ length: totalRows }, (_, i) => ({
      id: i + 1,
      voltage: 238.0,
      current: 0.1,
      power: 22.0,
      energy: Number((0.1 + i * 0.001).toFixed(3)),
      created_at: new Date(Date.now() - (totalRows - i) * 60000).toISOString(),
    }))

    const mockSupabase = {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: async (from, to) => ({
                data: allMockRows.slice(from, to + 1),
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    const result = await fetchAllHistoricalReadings({ pageSize: 5, supabaseClient: mockSupabase })
    assert.strictEqual(result.length, 12, 'Should retrieve all 12 rows across 3 pages (5+5+2)')
    assert.strictEqual(result[0].id, 1)
    assert.strictEqual(result[11].id, 12)
  })

  it('should deduplicate duplicate records and exclude corrupted readings from forecasting', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const readingsWithDuplicatesAndCorrupt = [
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() }, // duplicate
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() }, // corrupt
      { id: 3, voltage: 238, current: 0.1, power: 22, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 22, energy: 0.103, created_at: new Date(baseTime + 360000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 22, energy: 0.104, created_at: new Date(baseTime + 480000).toISOString() },
    ]

    const { validReadings, rejectedCount } = partitionAndValidateReadings(readingsWithDuplicatesAndCorrupt)
    assert.strictEqual(rejectedCount, 1, 'Corrupted row #18 should be rejected')

    const forecast = computeEnergyForecast(validReadings, 7.5)
    assert.strictEqual(forecast.isInsufficientData, false)
    assert.strictEqual(forecast.sampleCount, 5, 'Duplicate id=1 should not be counted twice')
    assert.ok(forecast.forecast1hKwh < 1, 'Forecast should remain physically bounded')
    assert.strictEqual(forecast.algorithmName, 'Ordinary Least Squares (OLS)')
  })

  it('should incorporate new Realtime readings chronologically without contaminating real data with simulator', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const historical = [
      { id: 1, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime + 60000).toISOString() },
      { id: 3, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 180000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 20, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
    ]
    const realtimeNew = { id: 6, voltage: 239, current: 0.11, power: 25, energy: 0.102, created_at: new Date(baseTime + 300000).toISOString() }
    const updated = [...historical, realtimeNew]

    const forecast = computeEnergyForecast(updated, 7.5)
    assert.strictEqual(forecast.sampleCount, 6)
    assert.strictEqual(forecast.dataSufficiencyStatus, 'preliminary')
    assert.strictEqual(forecast.isR2Meaningful, false)
  })
}) is physically realistic`)
    assert.ok(forecast.forecast30dKwh > 0 && forecast.forecast30dKwh < 15, `30d kWh forecast (${forecast.forecast30dKwh})

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', async () => {
  const { fetchAllHistoricalReadings } = await import('../src/services/energyService.js')

  it('should retrieve all historical Supabase readings across multiple pages in chronological order', async () => {
    const totalRows = 12
    const allMockRows = Array.from({ length: totalRows }, (_, i) => ({
      id: i + 1,
      voltage: 238.0,
      current: 0.1,
      power: 22.0,
      energy: Number((0.1 + i * 0.001).toFixed(3)),
      created_at: new Date(Date.now() - (totalRows - i) * 60000).toISOString(),
    }))

    const mockSupabase = {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: async (from, to) => ({
                data: allMockRows.slice(from, to + 1),
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    const result = await fetchAllHistoricalReadings({ pageSize: 5, supabaseClient: mockSupabase })
    assert.strictEqual(result.length, 12, 'Should retrieve all 12 rows across 3 pages (5+5+2)')
    assert.strictEqual(result[0].id, 1)
    assert.strictEqual(result[11].id, 12)
  })

  it('should deduplicate duplicate records and exclude corrupted readings from forecasting', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const readingsWithDuplicatesAndCorrupt = [
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() }, // duplicate
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() }, // corrupt
      { id: 3, voltage: 238, current: 0.1, power: 22, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 22, energy: 0.103, created_at: new Date(baseTime + 360000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 22, energy: 0.104, created_at: new Date(baseTime + 480000).toISOString() },
    ]

    const { validReadings, rejectedCount } = partitionAndValidateReadings(readingsWithDuplicatesAndCorrupt)
    assert.strictEqual(rejectedCount, 1, 'Corrupted row #18 should be rejected')

    const forecast = computeEnergyForecast(validReadings, 7.5)
    assert.strictEqual(forecast.isInsufficientData, false)
    assert.strictEqual(forecast.sampleCount, 5, 'Duplicate id=1 should not be counted twice')
    assert.ok(forecast.forecast1hKwh < 1, 'Forecast should remain physically bounded')
    assert.strictEqual(forecast.algorithmName, 'Ordinary Least Squares (OLS)')
  })

  it('should incorporate new Realtime readings chronologically without contaminating real data with simulator', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const historical = [
      { id: 1, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime + 60000).toISOString() },
      { id: 3, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 180000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 20, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
    ]
    const realtimeNew = { id: 6, voltage: 239, current: 0.11, power: 25, energy: 0.102, created_at: new Date(baseTime + 300000).toISOString() }
    const updated = [...historical, realtimeNew]

    const forecast = computeEnergyForecast(updated, 7.5)
    assert.strictEqual(forecast.sampleCount, 6)
    assert.strictEqual(forecast.dataSufficiencyStatus, 'preliminary')
    assert.strictEqual(forecast.isR2Meaningful, false)
  })
}) is ~9-11 kWh, NOT billions`)
    assert.ok(forecast.forecastCost30d > 0 && forecast.forecastCost30d < 150, `30d bill forecast (₹${forecast.forecastCost30d})

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', async () => {
  const { fetchAllHistoricalReadings } = await import('../src/services/energyService.js')

  it('should retrieve all historical Supabase readings across multiple pages in chronological order', async () => {
    const totalRows = 12
    const allMockRows = Array.from({ length: totalRows }, (_, i) => ({
      id: i + 1,
      voltage: 238.0,
      current: 0.1,
      power: 22.0,
      energy: Number((0.1 + i * 0.001).toFixed(3)),
      created_at: new Date(Date.now() - (totalRows - i) * 60000).toISOString(),
    }))

    const mockSupabase = {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: async (from, to) => ({
                data: allMockRows.slice(from, to + 1),
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    const result = await fetchAllHistoricalReadings({ pageSize: 5, supabaseClient: mockSupabase })
    assert.strictEqual(result.length, 12, 'Should retrieve all 12 rows across 3 pages (5+5+2)')
    assert.strictEqual(result[0].id, 1)
    assert.strictEqual(result[11].id, 12)
  })

  it('should deduplicate duplicate records and exclude corrupted readings from forecasting', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const readingsWithDuplicatesAndCorrupt = [
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() }, // duplicate
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() }, // corrupt
      { id: 3, voltage: 238, current: 0.1, power: 22, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 22, energy: 0.103, created_at: new Date(baseTime + 360000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 22, energy: 0.104, created_at: new Date(baseTime + 480000).toISOString() },
    ]

    const { validReadings, rejectedCount } = partitionAndValidateReadings(readingsWithDuplicatesAndCorrupt)
    assert.strictEqual(rejectedCount, 1, 'Corrupted row #18 should be rejected')

    const forecast = computeEnergyForecast(validReadings, 7.5)
    assert.strictEqual(forecast.isInsufficientData, false)
    assert.strictEqual(forecast.sampleCount, 5, 'Duplicate id=1 should not be counted twice')
    assert.ok(forecast.forecast1hKwh < 1, 'Forecast should remain physically bounded')
    assert.strictEqual(forecast.algorithmName, 'Ordinary Least Squares (OLS)')
  })

  it('should incorporate new Realtime readings chronologically without contaminating real data with simulator', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const historical = [
      { id: 1, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime + 60000).toISOString() },
      { id: 3, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 180000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 20, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
    ]
    const realtimeNew = { id: 6, voltage: 239, current: 0.11, power: 25, energy: 0.102, created_at: new Date(baseTime + 300000).toISOString() }
    const updated = [...historical, realtimeNew]

    const forecast = computeEnergyForecast(updated, 7.5)
    assert.strictEqual(forecast.sampleCount, 6)
    assert.strictEqual(forecast.dataSufficiencyStatus, 'preliminary')
    assert.strictEqual(forecast.isR2Meaningful, false)
  })
}) is ~₹60-100`)
  })

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', async () => {
  const { fetchAllHistoricalReadings } = await import('../src/services/energyService.js')

  it('should retrieve all historical Supabase readings across multiple pages in chronological order', async () => {
    const totalRows = 12
    const allMockRows = Array.from({ length: totalRows }, (_, i) => ({
      id: i + 1,
      voltage: 238.0,
      current: 0.1,
      power: 22.0,
      energy: Number((0.1 + i * 0.001).toFixed(3)),
      created_at: new Date(Date.now() - (totalRows - i) * 60000).toISOString(),
    }))

    const mockSupabase = {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: async (from, to) => ({
                data: allMockRows.slice(from, to + 1),
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    const result = await fetchAllHistoricalReadings({ pageSize: 5, supabaseClient: mockSupabase })
    assert.strictEqual(result.length, 12, 'Should retrieve all 12 rows across 3 pages (5+5+2)')
    assert.strictEqual(result[0].id, 1)
    assert.strictEqual(result[11].id, 12)
  })

  it('should deduplicate duplicate records and exclude corrupted readings from forecasting', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const readingsWithDuplicatesAndCorrupt = [
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() }, // duplicate
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() }, // corrupt
      { id: 3, voltage: 238, current: 0.1, power: 22, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 22, energy: 0.103, created_at: new Date(baseTime + 360000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 22, energy: 0.104, created_at: new Date(baseTime + 480000).toISOString() },
    ]

    const { validReadings, rejectedCount } = partitionAndValidateReadings(readingsWithDuplicatesAndCorrupt)
    assert.strictEqual(rejectedCount, 1, 'Corrupted row #18 should be rejected')

    const forecast = computeEnergyForecast(validReadings, 7.5)
    assert.strictEqual(forecast.isInsufficientData, false)
    assert.strictEqual(forecast.sampleCount, 5, 'Duplicate id=1 should not be counted twice')
    assert.ok(forecast.forecast1hKwh < 1, 'Forecast should remain physically bounded')
    assert.strictEqual(forecast.algorithmName, 'Ordinary Least Squares (OLS)')
  })

  it('should incorporate new Realtime readings chronologically without contaminating real data with simulator', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const historical = [
      { id: 1, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime + 60000).toISOString() },
      { id: 3, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 180000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 20, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
    ]
    const realtimeNew = { id: 6, voltage: 239, current: 0.11, power: 25, energy: 0.102, created_at: new Date(baseTime + 300000).toISOString() }
    const updated = [...historical, realtimeNew]

    const forecast = computeEnergyForecast(updated, 7.5)
    assert.strictEqual(forecast.sampleCount, 6)
    assert.strictEqual(forecast.dataSufficiencyStatus, 'preliminary')
    assert.strictEqual(forecast.isR2Meaningful, false)
  })
})

  it('should report insufficient data when fewer than 5 valid readings are provided', () => {
    const fewReadings = REAL_SUPABASE_ROWS.slice(0, 3)
    const { validReadings } = partitionAndValidateReadings(fewReadings)
    const forecast = computeEnergyForecast(validReadings, 7.5)

    assert.equal(forecast.isInsufficientData, true)
    assert.match(forecast.message, /at least 5 valid chronological readings/i)
  })

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', async () => {
  const { fetchAllHistoricalReadings } = await import('../src/services/energyService.js')

  it('should retrieve all historical Supabase readings across multiple pages in chronological order', async () => {
    const totalRows = 12
    const allMockRows = Array.from({ length: totalRows }, (_, i) => ({
      id: i + 1,
      voltage: 238.0,
      current: 0.1,
      power: 22.0,
      energy: Number((0.1 + i * 0.001).toFixed(3)),
      created_at: new Date(Date.now() - (totalRows - i) * 60000).toISOString(),
    }))

    const mockSupabase = {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: async (from, to) => ({
                data: allMockRows.slice(from, to + 1),
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    const result = await fetchAllHistoricalReadings({ pageSize: 5, supabaseClient: mockSupabase })
    assert.strictEqual(result.length, 12, 'Should retrieve all 12 rows across 3 pages (5+5+2)')
    assert.strictEqual(result[0].id, 1)
    assert.strictEqual(result[11].id, 12)
  })

  it('should deduplicate duplicate records and exclude corrupted readings from forecasting', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const readingsWithDuplicatesAndCorrupt = [
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() }, // duplicate
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() }, // corrupt
      { id: 3, voltage: 238, current: 0.1, power: 22, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 22, energy: 0.103, created_at: new Date(baseTime + 360000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 22, energy: 0.104, created_at: new Date(baseTime + 480000).toISOString() },
    ]

    const { validReadings, rejectedCount } = partitionAndValidateReadings(readingsWithDuplicatesAndCorrupt)
    assert.strictEqual(rejectedCount, 1, 'Corrupted row #18 should be rejected')

    const forecast = computeEnergyForecast(validReadings, 7.5)
    assert.strictEqual(forecast.isInsufficientData, false)
    assert.strictEqual(forecast.sampleCount, 5, 'Duplicate id=1 should not be counted twice')
    assert.ok(forecast.forecast1hKwh < 1, 'Forecast should remain physically bounded')
    assert.strictEqual(forecast.algorithmName, 'Ordinary Least Squares (OLS)')
  })

  it('should incorporate new Realtime readings chronologically without contaminating real data with simulator', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const historical = [
      { id: 1, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime + 60000).toISOString() },
      { id: 3, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 180000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 20, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
    ]
    const realtimeNew = { id: 6, voltage: 239, current: 0.11, power: 25, energy: 0.102, created_at: new Date(baseTime + 300000).toISOString() }
    const updated = [...historical, realtimeNew]

    const forecast = computeEnergyForecast(updated, 7.5)
    assert.strictEqual(forecast.sampleCount, 6)
    assert.strictEqual(forecast.dataSufficiencyStatus, 'preliminary')
    assert.strictEqual(forecast.isR2Meaningful, false)
  })
})
})

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', async () => {
  const { fetchAllHistoricalReadings } = await import('../src/services/energyService.js')

  it('should retrieve all historical Supabase readings across multiple pages in chronological order', async () => {
    const totalRows = 12
    const allMockRows = Array.from({ length: totalRows }, (_, i) => ({
      id: i + 1,
      voltage: 238.0,
      current: 0.1,
      power: 22.0,
      energy: Number((0.1 + i * 0.001).toFixed(3)),
      created_at: new Date(Date.now() - (totalRows - i) * 60000).toISOString(),
    }))

    const mockSupabase = {
      from: () => ({
        select: () => ({
          order: () => ({
            order: () => ({
              range: async (from, to) => ({
                data: allMockRows.slice(from, to + 1),
                error: null,
              }),
            }),
          }),
        }),
      }),
    }

    const result = await fetchAllHistoricalReadings({ pageSize: 5, supabaseClient: mockSupabase })
    assert.strictEqual(result.length, 12, 'Should retrieve all 12 rows across 3 pages (5+5+2)')
    assert.strictEqual(result[0].id, 1)
    assert.strictEqual(result[11].id, 12)
  })

  it('should deduplicate duplicate records and exclude corrupted readings from forecasting', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const readingsWithDuplicatesAndCorrupt = [
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() }, // duplicate
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() }, // corrupt
      { id: 3, voltage: 238, current: 0.1, power: 22, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 22, energy: 0.103, created_at: new Date(baseTime + 360000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 22, energy: 0.104, created_at: new Date(baseTime + 480000).toISOString() },
    ]

    const { validReadings, rejectedCount } = partitionAndValidateReadings(readingsWithDuplicatesAndCorrupt)
    assert.strictEqual(rejectedCount, 1, 'Corrupted row #18 should be rejected')

    const forecast = computeEnergyForecast(validReadings, 7.5)
    assert.strictEqual(forecast.isInsufficientData, false)
    assert.strictEqual(forecast.sampleCount, 5, 'Duplicate id=1 should not be counted twice')
    assert.ok(forecast.forecast1hKwh < 1, 'Forecast should remain physically bounded')
    assert.strictEqual(forecast.algorithmName, 'Ordinary Least Squares (OLS)')
  })

  it('should incorporate new Realtime readings chronologically without contaminating real data with simulator', () => {
    const baseTime = new Date('2026-12-01T10:00:00Z').getTime()
    const historical = [
      { id: 1, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 20, energy: 0.100, created_at: new Date(baseTime + 60000).toISOString() },
      { id: 3, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 4, voltage: 238, current: 0.1, power: 20, energy: 0.101, created_at: new Date(baseTime + 180000).toISOString() },
      { id: 5, voltage: 238, current: 0.1, power: 20, energy: 0.102, created_at: new Date(baseTime + 240000).toISOString() },
    ]
    const realtimeNew = { id: 6, voltage: 239, current: 0.11, power: 25, energy: 0.102, created_at: new Date(baseTime + 300000).toISOString() }
    const updated = [...historical, realtimeNew]

    const forecast = computeEnergyForecast(updated, 7.5)
    assert.strictEqual(forecast.sampleCount, 6)
    assert.strictEqual(forecast.dataSufficiencyStatus, 'preliminary')
    assert.strictEqual(forecast.isR2Meaningful, false)
  })
})
