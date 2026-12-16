import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import StatusBanner from './components/StatusBanner'
import MetricsGrid from './components/MetricsGrid'
import EnergyCharts from './components/EnergyCharts'
import ReadingsTable from './components/ReadingsTable'
import BillEstimator from './components/BillEstimator'
import AnomalyModule from './components/AnomalyModule'
import ForecastingModule from './components/ForecastingModule'
import HardwareInfo from './components/HardwareInfo'
import SupabaseConfigModal from './components/SupabaseConfigModal'
import {
  fetchEnergyReadings,
  fetchAllHistoricalReadings,
  subscribeToEnergyReadings,
} from './services/energyService'
import { computeEnergyForecast } from './utils/forecasting'
import { getActiveCredentials } from './supabaseClient'
import {
  partitionAndValidateReadings,
  calculateVerifiedStats,
} from './utils/dataValidation'
import {
  Zap,
  Activity,
  AlertTriangle,
  Radio,
  Cpu,
  Layers,
  Sparkles,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'

// Demo readings generator (strictly synthetic, isolated from real database state)
function generateDemoReadings(count = 30) {
  const list = []
  const now = Date.now()
  let cumulativeEnergy = 0.05

  for (let i = count - 1; i >= 0; i--) {
    const timestamp = new Date(now - i * 10000).toISOString()
    const voltage = Number((238 + Math.sin(i / 3) * 2 + (Math.random() - 0.5) * 1).toFixed(1))
    const current = Number((0.08 + Math.cos(i / 4) * 0.03 + Math.random() * 0.02).toFixed(3))
    const power = Number((voltage * current * 0.95).toFixed(1))
    cumulativeEnergy += (power * (10 / 3600)) / 1000

    list.push({
      id: 9000 + (count - i),
      voltage,
      current,
      power,
      energy: Number(cumulativeEnergy.toFixed(4)),
      created_at: timestamp,
      isSimulated: true,
    })
  }
  return list
}

export default function App() {
  const [activeTab, setActiveTab] = useState('overview')
  const [rawSupabaseReadings, setRawSupabaseReadings] = useState([])
  const [historicalRawReadings, setHistoricalRawReadings] = useState([])
  const [historicalLoading, setHistoricalLoading] = useState(false)
  const [historicalError, setHistoricalError] = useState(null)
  const [simulatedReadings, setSimulatedReadings] = useState([])
  const isFetchingHistoricalRef = useRef(false)
  const pendingRealtimeRef = useRef([])
  const [loading, setLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState(null)
  const [countdown, setCountdown] = useState(10)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [tariffRate, setTariffRate] = useState(7.5) // ₹7.50 / kWh
  const [timeRange, setTimeRange] = useState('1h')
  const [startDate, setStartDate] = useState(null)
  const [endDate, setEndDate] = useState(null)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [useSimulator, setUseSimulator] = useState(false)

  const creds = getActiveCredentials()
  const hasKey = Boolean(creds.key)

  // Active dataset selection: simulator is strictly quarantined from real telemetry
  const activeRawData = useMemo(() => {
    if (useSimulator) {
      return simulatedReadings
    }
    return rawSupabaseReadings
  }, [useSimulator, simulatedReadings, rawSupabaseReadings])

  // Partition and strictly validate against PZEM physical specifications
  const { validReadings, rejectedReadings, totalCount, rejectedCount } = useMemo(() => {
    return partitionAndValidateReadings(activeRawData)
  }, [activeRawData])

  // Complete historical dataset partition (strictly real Supabase hardware telemetry)
  const historicalPartition = useMemo(() => {
    return partitionAndValidateReadings(historicalRawReadings)
  }, [historicalRawReadings])

  // Forecasting model: uses complete validated historical dataset in hardware mode,
  // or isolated simulated readings in simulator mode. Memoized to avoid refitting on every render.
  const forecast = useMemo(() => {
    const trainingSource = useSimulator ? validReadings : historicalPartition.validReadings
    return computeEnergyForecast(trainingSource, tariffRate)
  }, [useSimulator, validReadings, historicalPartition.validReadings, tariffRate])

  // Verified summary stats computed ONLY from validated readings
  const verifiedStats = useMemo(() => {
    return calculateVerifiedStats(validReadings)
  }, [validReadings])

  // Latest and previous validated readings
  const latestReading = validReadings.length > 0 ? validReadings[validReadings.length - 1] : null
  const previousReading = validReadings.length > 1 ? validReadings[validReadings.length - 2] : null

  // Track seconds since latest reading for stale status
  const secondsSinceLastReading = latestReading && !useSimulator
    ? Math.max(0, Math.floor((Date.now() - new Date(latestReading.created_at).getTime()) / 1000))
    : null

  const isStale = secondsSinceLastReading !== null && secondsSinceLastReading > 30

  // Fetch real readings from Supabase
  const loadData = useCallback(async (isBackground = false) => {
    if (useSimulator) {
      // Simulator tick: append realistic small reading
      setSimulatedReadings((prev) => {
        const last = prev.length > 0 ? prev[prev.length - 1] : null
        const lastId = last ? last.id + 1 : 9001
        const lastE = last ? last.energy : 0.05
        const v = Number((238.5 + (Math.random() - 0.5) * 1.5).toFixed(1))
        const c = Number((0.09 + (Math.random() - 0.5) * 0.02).toFixed(3))
        const p = Number((v * c * 0.95).toFixed(1))
        const e = Number((lastE + (p * (10 / 3600)) / 1000).toFixed(4))

        const newRow = {
          id: lastId,
          voltage: v,
          current: c,
          power: p,
          energy: e,
          created_at: new Date().toISOString(),
          isSimulated: true,
        }
        return [...prev, newRow].slice(-100)
      })
      setLastUpdated(new Date())
      setLoading(false)
      setIsRefreshing(false)
      return
    }

    if (!hasKey) {
      setLoading(false)
      setIsRefreshing(false)
      return
    }

    if (!isBackground) {
      setIsRefreshing(true)
    }

    try {
      setError(null)
      const data = await fetchEnergyReadings({
        range: timeRange,
        limit: 300,
        startDate,
        endDate,
      })

      setRawSupabaseReadings(data)
      setLastUpdated(new Date())
    } catch (err) {
      console.error('Error fetching energy readings:', err)
      setError(err.message || 'Failed to fetch telemetry from Supabase')
    } finally {
      setLoading(false)
      setIsRefreshing(false)
    }
  }, [hasKey, timeRange, startDate, endDate, useSimulator])

  // Fetch complete historical dataset from Supabase (all pages, chronological)
  const loadHistoricalData = useCallback(async () => {
    if (!hasKey) {
      setHistoricalLoading(false)
      return
    }
    isFetchingHistoricalRef.current = true
    setHistoricalLoading(true)
    setHistoricalError(null)
    try {
      const allHistorical = await fetchAllHistoricalReadings()
      const pending = pendingRealtimeRef.current
      pendingRealtimeRef.current = []

      if (pending.length > 0) {
        const seen = new Set(allHistorical.map((r) => r.id))
        const merged = [...allHistorical]
        for (const item of pending) {
          if (!seen.has(item.id)) {
            seen.add(item.id)
            merged.push(item)
          }
        }
        merged.sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
        setHistoricalRawReadings(merged)
      } else {
        setHistoricalRawReadings(allHistorical)
      }
    } catch (err) {
      console.error('Error fetching complete historical readings:', err)
      setHistoricalError(err.message || 'Failed to fetch historical dataset')
    } finally {
      isFetchingHistoricalRef.current = false
      setHistoricalLoading(false)
    }
  }, [hasKey])

  // Initial load of complete historical dataset
  useEffect(() => {
    if (hasKey) {
      loadHistoricalData()
    }
  }, [hasKey, loadHistoricalData])

  // Initial load
  useEffect(() => {
    if (useSimulator) {
      if (simulatedReadings.length === 0) {
        setSimulatedReadings(generateDemoReadings(35))
        setLastUpdated(new Date())
      }
      setLoading(false)
    } else {
      loadData()
    }
  }, [loadData, useSimulator])

  // 10-second countdown ticker and auto-refresh loop
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          loadData(true)
          return 10
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [loadData])

  // Realtime Supabase subscription for real hardware updates
  useEffect(() => {
    if (!hasKey || useSimulator) return

    const unsubscribe = subscribeToEnergyReadings(
      (newReading) => {
        setRawSupabaseReadings((prev) => {
          if (prev.some((r) => r.id === newReading.id)) return prev
          return [...prev, newReading]
        })

        if (isFetchingHistoricalRef.current) {
          if (!pendingRealtimeRef.current.some((r) => r.id === newReading.id)) {
            pendingRealtimeRef.current.push(newReading)
          }
        } else {
          setHistoricalRawReadings((prev) => {
            if (prev.some((r) => r.id === newReading.id)) return prev
            const updated = [...prev, newReading]
            updated.sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
            return updated
          })
        }

        setLastUpdated(new Date())
        setCountdown(10) // reset countdown
      },
      (err) => {
        console.warn('Realtime subscription issue:', err)
      }
    )

    return () => {
      if (unsubscribe) unsubscribe()
    }
  }, [hasKey, useSimulator])

  const tabTitles = {
    overview: 'Live Energy Telemetry & Metrics',
    analytics: 'Power & Voltage Fluctuation Graphs',
    table: 'Telemetry Ingestion & Integrity Audit Log',
    billing: 'Provisional Electricity Bill Estimator',
    anomalies: 'Grid Anomaly Engine & Security Protocol',
    hardware: 'ESP32 & PZEM-004T-100A V4.0 Schematics',
  }

  return (
    <div className="flex min-h-screen bg-[#0b0f19] text-slate-100 selection:bg-cyan-500 selection:text-slate-950 font-sans">
      {/* Sidebar */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isStale={isStale}
        isConnected={hasKey && !error}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          activeTabTitle={tabTitles[activeTab]}
          countdown={countdown}
          isRefreshing={isRefreshing}
          onRefresh={() => {
            setCountdown(10)
            loadData(false)
          }}
          lastUpdated={lastUpdated}
          isStale={isStale}
          hasKey={hasKey}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* Top Banner Status */}
          <StatusBanner
            error={error}
            isStale={isStale}
            hasReadings={totalCount > 0}
            hasKey={hasKey}
            secondsSinceLastReading={secondsSinceLastReading}
            onOpenSettings={() => setIsSettingsOpen(true)}
            onRetry={() => loadData(false)}
          />

          {/* Source Provenance & Data Quarantine Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between p-3.5 rounded-xl border gap-3 text-xs shadow-sm bg-slate-900/80 border-slate-800">
            <div className="flex items-center gap-3">
              {useSimulator ? (
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span className="font-bold text-amber-300">
                    SIMULATOR ACTIVE:
                  </span>
                  <span className="text-slate-300">
                    Showing synthetic testing vector ({validReadings.length} mock frames). Real database untouched.
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 pulse-hardware" />
                  <span className="font-bold text-emerald-300">
                    REAL HARDWARE TELEMETRY:
                  </span>
                  <span className="text-slate-300">
                    Connected to Supabase table <code className="text-cyan-400 font-mono">public.energy_readings</code> ({validReadings.length} verified valid frames).
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {rejectedCount > 0 && !useSimulator && (
                <button
                  onClick={() => setActiveTab('table')}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25 transition"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>{rejectedCount} Corrupted Frame{rejectedCount > 1 ? 's' : ''} Rejected</span>
                </button>
              )}

              <button
                onClick={() => {
                  setUseSimulator(!useSimulator)
                  if (!useSimulator && simulatedReadings.length === 0) {
                    setSimulatedReadings(generateDemoReadings(35))
                  }
                }}
                className={`px-3 py-1 rounded-lg font-semibold transition ${
                  useSimulator
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-300 hover:text-white border border-slate-700'
                }`}
              >
                {useSimulator ? 'Switch to Real Data' : 'Enable Simulator Mode'}
              </button>
            </div>
          </div>

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <MetricsGrid
                latestReading={latestReading}
                previousReading={previousReading}
                tariffRate={tariffRate}
                isSimulated={useSimulator}
              />

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                  <EnergyCharts
                    readings={validReadings}
                    rejectedCount={rejectedCount}
                    isSimulated={useSimulator}
                    timeRange={timeRange}
                    setTimeRange={setTimeRange}
                    startDate={startDate}
                    setStartDate={setStartDate}
                    endDate={endDate}
                    setEndDate={setEndDate}
                    onApplyCustomFilter={() => loadData(false)}
                  />
                </div>
                <div className="space-y-6">
                  <ForecastingModule
                    readings={useSimulator ? validReadings : historicalPartition.validReadings}
                    forecast={forecast}
                    totalHistoricalCount={useSimulator ? validReadings.length : historicalRawReadings.length}
                    rejectedHistoricalCount={useSimulator ? rejectedCount : historicalPartition.rejectedCount}
                    historicalLoading={historicalLoading}
                    historicalError={historicalError}
                    tariffRate={tariffRate}
                    isSimulated={useSimulator}
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ANALYTICS & CHARTS */}
          {activeTab === 'analytics' && (
            <EnergyCharts
              readings={validReadings}
              rejectedCount={rejectedCount}
              isSimulated={useSimulator}
              timeRange={timeRange}
              setTimeRange={setTimeRange}
              startDate={startDate}
              setStartDate={setStartDate}
              endDate={endDate}
              setEndDate={setEndDate}
              onApplyCustomFilter={() => loadData(false)}
            />
          )}

          {/* TAB 3: READINGS HISTORY & CORRUPTION AUDIT */}
          {activeTab === 'table' && (
            <ReadingsTable
              validReadings={validReadings}
              rejectedReadings={rejectedReadings}
              isSimulated={useSimulator}
            />
          )}

          {/* TAB 4: BILL ESTIMATOR */}
          {activeTab === 'billing' && (
            <BillEstimator
              cumulativeKwh={latestReading?.energy || 0}
              currentPowerW={latestReading?.power || 0}
              tariffRate={tariffRate}
              setTariffRate={setTariffRate}
            />
          )}

          {/* TAB 5: ANOMALIES & SECURITY */}
          {activeTab === 'anomalies' && (
            <AnomalyModule readings={validReadings} />
          )}

          {/* TAB 6: HARDWARE & ESP32 */}
          {activeTab === 'hardware' && (
            <HardwareInfo />
          )}
        </main>
      </div>

      {/* Supabase API Configuration Modal */}
      <SupabaseConfigModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onConfigSaved={() => {
          loadData(false)
          loadHistoricalData()
        }}
      />
    </div>
  )
}
