import React, { useState, useMemo } from 'react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts'
import {
  Calendar,
  Zap,
  Gauge,
  TrendingUp,
  Clock,
  Filter,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'

export default function EnergyCharts({
  readings = [],
  rejectedCount = 0,
  isSimulated = false,
  timeRange,
  setTimeRange,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  onApplyCustomFilter,
}) {
  const [activeChart, setActiveChart] = useState('both') // 'both', 'power', 'voltage'

  // Format data for Recharts strictly from valid readings
  const chartData = useMemo(() => {
    if (!readings || readings.length === 0) return []

    return readings.map((r) => {
      const d = new Date(r.created_at)
      const timeLabel =
        timeRange === '7d' || timeRange === '30d'
          ? `${d.getMonth() + 1}/${d.getDate()} ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`
          : `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`

      return {
        id: r.id,
        rawTime: r.created_at,
        time: timeLabel,
        power: Number(r.power) || 0,
        voltage: Number(r.voltage) || 0,
        current: Number(r.current) || 0,
        energy: Number(r.energy) || 0,
      }
    })
  }, [readings, timeRange])

  // Aggregate stats strictly from validated chartData
  const stats = useMemo(() => {
    if (chartData.length === 0) return { maxP: 0, avgP: 0, minV: 0, maxV: 0, avgV: 0 }
    let maxP = 0
    let sumP = 0
    let minV = Infinity
    let maxV = 0
    let sumV = 0

    chartData.forEach((d) => {
      if (d.power > maxP) maxP = d.power
      sumP += d.power
      if (d.voltage > 0 && d.voltage < minV) minV = d.voltage
      if (d.voltage > maxV) maxV = d.voltage
      sumV += d.voltage
    })

    return {
      maxP: Number(maxP.toFixed(1)),
      avgP: (sumP / chartData.length).toFixed(1),
      minV: minV === Infinity ? 0 : minV.toFixed(1),
      maxV: maxV.toFixed(1),
      avgV: (sumV / chartData.length).toFixed(1),
    }
  }, [chartData])

  const ranges = [
    { id: '15m', label: '15 Mins' },
    { id: '1h', label: '1 Hour' },
    { id: '6h', label: '6 Hours' },
    { id: '24h', label: '24 Hours' },
    { id: '7d', label: '7 Days' },
    { id: 'all', label: 'All' },
  ]

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900/95 border border-slate-700/80 p-3 rounded-lg shadow-xl text-xs space-y-1.5 font-sans backdrop-blur-md">
          <div className="text-slate-400 font-mono text-[11px] pb-1 border-b border-slate-800 flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-cyan-400" />
            {label}
          </div>
          {payload.map((entry, index) => (
            <div key={index} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 font-medium" style={{ color: entry.color }}>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
                {entry.name}:
              </span>
              <span className="font-mono font-bold text-white">
                {entry.value} {entry.name.includes('Voltage') ? 'V' : entry.name.includes('Power') ? 'W' : 'A'}
              </span>
            </div>
          ))}
        </div>
      )
    }
    return null
  }

  return (
    <div className="space-y-6">
      {/* Controls & Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5 mr-1">
            <Filter className="w-3.5 h-3.5 text-cyan-400" />
            Time Range:
          </span>
          {ranges.map((r) => (
            <button
              key={r.id}
              onClick={() => setTimeRange(r.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                timeRange === r.id
                  ? 'bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/20'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700/80'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* Custom Date Filter */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400 flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            Custom:
          </span>
          <input
            type="datetime-local"
            value={startDate || ''}
            onChange={(e) => setStartDate(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 text-xs focus:outline-none focus:border-cyan-500 font-mono"
          />
          <span className="text-slate-500">to</span>
          <input
            type="datetime-local"
            value={endDate || ''}
            onChange={(e) => setEndDate(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-slate-200 text-xs focus:outline-none focus:border-cyan-500 font-mono"
          />
          <button
            onClick={onApplyCustomFilter}
            disabled={!startDate || !endDate}
            className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-cyan-600 hover:text-white border border-slate-700 text-slate-300 transition disabled:opacity-40"
          >
            Apply
          </button>
        </div>
      </div>

      {/* Stats Summary Strip (Filtered and Validated) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 flex flex-col">
          <span className="text-[11px] text-slate-400">Peak Active Power</span>
          <span className="text-lg font-bold font-mono text-amber-400 mt-0.5">
            {stats.maxP} <span className="text-xs text-slate-400 font-normal">W</span>
          </span>
          <span className="text-[10px] text-slate-500 font-mono mt-0.5">True peak draw</span>
        </div>
        <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 flex flex-col">
          <span className="text-[11px] text-slate-400">Average Active Load</span>
          <span className="text-lg font-bold font-mono text-cyan-300 mt-0.5">
            {stats.avgP} <span className="text-xs text-slate-400 font-normal">W</span>
          </span>
          <span className="text-[10px] text-slate-500 font-mono mt-0.5">Steady baseline</span>
        </div>
        <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 flex flex-col">
          <span className="text-[11px] text-slate-400">Voltage Extremes</span>
          <span className="text-lg font-bold font-mono text-emerald-400 mt-0.5">
            {stats.minV}V - {stats.maxV}V
          </span>
          <span className="text-[10px] text-slate-500 font-mono mt-0.5">Grid safe envelope</span>
        </div>
        <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 flex flex-col">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Validated Telemetry</span>
            {rejectedCount > 0 && (
              <span className="text-[10px] text-rose-400 font-mono font-bold flex items-center gap-0.5">
                <ShieldAlert className="w-3 h-3" />
                {rejectedCount} bad frame{rejectedCount > 1 ? 's' : ''} filtered
              </span>
            )}
          </div>
          <span className="text-lg font-bold font-mono text-indigo-400 mt-0.5">
            {chartData.length} <span className="text-xs text-slate-400 font-normal">samples</span>
          </span>
          <span className="text-[10px] text-emerald-400/90 flex items-center gap-1 font-mono mt-0.5">
            <ShieldCheck className="w-3 h-3" />
            Hardware bounds enforced
          </span>
        </div>
      </div>

      {/* Chart 1: Active Power (W) */}
      {(activeChart === 'both' || activeChart === 'power') && (
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Active Power Trajectory (W)</h3>
                <p className="text-xs text-slate-400">
                  Instantaneous real power logged at 10-second sampling intervals
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
              PZEM-004T Active W
            </span>
          </div>

          <div className="h-64 sm:h-72 w-full pt-2">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No telemetry points in the selected timeframe.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="powerGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="time"
                    stroke="#64748b"
                    fontSize={11}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="power"
                    name="Active Power"
                    stroke="#f59e0b"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#powerGradient)"
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}

      {/* Chart 2: Voltage Fluctuation & Grid Health (V) */}
      {(activeChart === 'both' || activeChart === 'voltage') && (
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                <Gauge className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Grid Voltage Fluctuation & Safety Envelope (V)</h3>
                <p className="text-xs text-slate-400">
                  Standard 230V reference with 200V under-voltage and 250V over-voltage thresholds
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-cyan-400 bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
              AC Mains RMS
            </span>
          </div>

          <div className="h-64 sm:h-72 w-full pt-2">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                No telemetry points in the selected timeframe.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis
                    dataKey="time"
                    stroke="#64748b"
                    fontSize={11}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    stroke="#64748b"
                    fontSize={11}
                    tickLine={false}
                    domain={['auto', 'auto']}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <ReferenceLine y={230} stroke="#10b981" strokeDasharray="4 4" label={{ value: '230V Nominal', fill: '#10b981', fontSize: 10, position: 'insideTopRight' }} />
                  <ReferenceLine y={200} stroke="#f43f5e" strokeDasharray="2 2" label={{ value: '200V Low Limit', fill: '#f43f5e', fontSize: 10, position: 'insideBottomRight' }} />
                  <ReferenceLine y={250} stroke="#eab308" strokeDasharray="2 2" label={{ value: '250V High Limit', fill: '#eab308', fontSize: 10, position: 'insideTopRight' }} />
                  <Line
                    type="monotone"
                    dataKey="voltage"
                    name="Voltage"
                    stroke="#06b6d4"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
