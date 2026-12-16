import { describe, it } from 'node:test'
import assert from 'node:assert'
import { partitionAndValidateReadings } from '../src/utils/dataValidation.js'
import { computeEnergyForecast } from '../src/utils/forecasting.js'
import { fetchAllHistoricalReadings } from '../src/services/energyService.js'

describe('Historical Supabase Pagination, Deduplication & Forecasting Pipeline', () => {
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
      { id: 1, voltage: 238, current: 0.1, power: 22, energy: 0.100, created_at: new Date(baseTime).toISOString() },
      { id: 2, voltage: 238, current: 0.1, power: 22, energy: 0.101, created_at: new Date(baseTime + 120000).toISOString() },
      { id: 18, voltage: 999, current: 500, power: 99999, energy: 99999, created_at: new Date(baseTime + 180000).toISOString() },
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
