import React from 'react'
import {
  Zap,
  Gauge,
  Flame,
  BatteryCharging,
  IndianRupee,
  TrendingUp,
  TrendingDown,
  Info,
  ShieldCheck,
} from 'lucide-react'

export default function MetricsGrid({ latestReading, previousReading, tariffRate, isSimulated }) {
  const voltage = Number(latestReading?.voltage ?? 0)
  const current = Number(latestReading?.current ?? 0)
  const power = Number(latestReading?.power ?? 0)
  const energy = Number(latestReading?.energy ?? 0)
  const estimatedCost = (energy * tariffRate).toFixed(2)

  // Calculate quick deltas if previous reading exists
  const getDelta = (curr, prev) => {
    if (!prev || isNaN(prev)) return null
    const diff = curr - prev
    if (Math.abs(diff) < 0.01) return null
    return {
      diff: diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1),
      isPositive: diff > 0,
    }
  }

  const vDelta = getDelta(voltage, Number(previousReading?.voltage))
  const pDelta = getDelta(power, Number(previousReading?.power))

  // Voltage condition
  const getVoltageStatus = (v) => {
    if (v === 0) return { label: 'Off / 0V', color: 'text-slate-400 bg-slate-800 border-slate-700' }
    if (v < 200) return { label: 'Under-Voltage', color: 'text-rose-400 bg-rose-500/10 border-rose-500/30' }
    if (v > 250) return { label: 'Over-Voltage', color: 'text-amber-400 bg-amber-500/10 border-amber-500/30' }
    return { label: 'Nominal 230V Grid', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30' }
  }

  const vStatus = getVoltageStatus(voltage)

  return (
    <div className="space-y-2">
      {/* Telemetry provenance badge */}
      <div className="flex items-center justify-between text-xs px-1">
        <div className="flex items-center gap-2">
          {isSimulated ? (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              SYNTHETIC TEST VECTOR (Simulator Active)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 pulse-hardware" />
              VERIFIED HARDWARE TELEMETRY (ESP32 Node via Supabase)
            </span>
          )}
        </div>
        <div className="text-[11px] text-slate-400 flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
          <span>PZEM-004T Range Guard: Active</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* 1. Voltage Card */}
        <div className="glass-card p-4 rounded-xl border border-slate-800 flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/5 rounded-full blur-2xl pointer-events-none group-hover:bg-cyan-500/10 transition" />
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span className="font-medium flex items-center gap-1.5">
                <Gauge className="w-4 h-4 text-cyan-400" />
                Mains Voltage
              </span>
              <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${vStatus.color}`}>
                {vStatus.label}
              </span>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-3xl font-extrabold font-mono text-white tracking-tight">
                {voltage.toFixed(1)}
              </span>
              <span className="text-sm font-semibold text-cyan-400">V</span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
            <span>Nominal: 230.0 V</span>
            {vDelta && (
              <span className={`flex items-center font-mono ${vDelta.isPositive ? 'text-amber-400' : 'text-cyan-400'}`}>
                {vDelta.diff} V
              </span>
            )}
          </div>
        </div>

        {/* 2. Current Card */}
        <div className="glass-card p-4 rounded-xl border border-slate-800 flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none group-hover:bg-emerald-500/10 transition" />
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span className="font-medium flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-emerald-400" />
                AC Current
              </span>
              <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-1.5 py-0.5 rounded">
                100A CT Coil
              </span>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-3xl font-extrabold font-mono text-white tracking-tight">
                {current.toFixed(3)}
              </span>
              <span className="text-sm font-semibold text-emerald-400">A</span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
            <span>Circuit Load</span>
            <span className="font-mono text-emerald-300">
              {current > 15 ? 'Heavy Load' : current > 2 ? 'Moderate' : 'Low Draw / Standby'}
            </span>
          </div>
        </div>

        {/* 3. Active Power Card */}
        <div className="glass-card p-4 rounded-xl border border-slate-800 flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full blur-2xl pointer-events-none group-hover:bg-amber-500/10 transition" />
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span className="font-medium flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-amber-400" />
                Active Power
              </span>
              <span className="text-[10px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded">
                Real Watts
              </span>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-3xl font-extrabold font-mono text-white tracking-tight">
                {power.toFixed(1)}
              </span>
              <span className="text-sm font-semibold text-amber-400">W</span>
              {power >= 1000 && (
                <span className="text-xs text-slate-400 ml-1 font-mono">
                  ({(power / 1000).toFixed(2)} kW)
                </span>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
            <span>Instantaneous</span>
            {pDelta ? (
              <span className={`flex items-center font-mono ${pDelta.isPositive ? 'text-amber-400' : 'text-emerald-400'}`}>
                {pDelta.isPositive ? <TrendingUp className="w-3 h-3 mr-0.5" /> : <TrendingDown className="w-3 h-3 mr-0.5" />}
                {pDelta.diff} W
              </span>
            ) : (
              <span className="text-slate-400">Steady</span>
            )}
          </div>
        </div>

        {/* 4. Cumulative Energy Card */}
        <div className="glass-card p-4 rounded-xl border border-slate-800 flex flex-col justify-between relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none group-hover:bg-indigo-500/10 transition" />
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span className="font-medium flex items-center gap-1.5">
                <BatteryCharging className="w-4 h-4 text-indigo-400" />
                Cumulative Energy
              </span>
              <span className="text-[10px] font-mono text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 rounded">
                EEPROM Register
              </span>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-3xl font-extrabold font-mono text-white tracking-tight">
                {energy.toFixed(3)}
              </span>
              <span className="text-sm font-semibold text-indigo-400">kWh</span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
            <span>Meter Units</span>
            <span className="font-mono text-indigo-200">
              {(energy * 1000).toFixed(0)} Wh ({(energy).toFixed(3)} U)
            </span>
          </div>
        </div>

        {/* 5. Estimated Electricity Cost Card */}
        <div className="glass-card p-4 rounded-xl border border-slate-800 flex flex-col justify-between relative overflow-hidden group bg-gradient-to-br from-slate-900 to-cyan-950/20">
          <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span className="font-medium flex items-center gap-1.5 text-cyan-300">
                <IndianRupee className="w-4 h-4 text-cyan-400" />
                Estimated Bill
              </span>
              <span className="text-[9px] uppercase font-bold tracking-wider text-cyan-400 bg-cyan-500/15 border border-cyan-500/30 px-1.5 py-0.5 rounded">
                ESTIMATE
              </span>
            </div>
            <div className="flex items-baseline gap-1 mt-2">
              <span className="text-lg font-bold text-cyan-400">₹</span>
              <span className="text-3xl font-extrabold font-mono text-white tracking-tight">
                {estimatedCost}
              </span>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
            <span>Rate: ₹{tariffRate.toFixed(2)}/unit</span>
            <span className="text-[10px] text-cyan-400/80 flex items-center gap-0.5">
              <Info className="w-3 h-3" />
              To-date
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
