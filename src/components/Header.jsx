import React from 'react'
import { RefreshCw, Radio, Settings, ShieldCheck, AlertTriangle } from 'lucide-react'

export default function Header({
  activeTabTitle,
  countdown,
  isRefreshing,
  onRefresh,
  lastUpdated,
  isStale,
  hasKey,
  onOpenSettings,
}) {
  const formatTimeAgo = (date) => {
    if (!date) return 'No readings yet'
    const diff = Math.floor((new Date() - new Date(date)) / 1000)
    if (diff < 5) return 'Just now (< 5s)'
    if (diff < 60) return `${diff}s ago`
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
    return `${Math.floor(diff / 3600)}h ago`
  }

  return (
    <header className="sticky top-0 z-20 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight flex items-center gap-2">
          {activeTabTitle}
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
            <Radio className="w-3 h-3 text-cyan-400 animate-pulse" />
            10s Cycle
          </span>
        </h1>
        <p className="text-xs text-slate-400 mt-0.5">
          Real-time IoT Telemetry from ESP32 & PZEM-004T-100A V4.0 Sensor Node
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {/* Supabase Status Pill */}
        {!hasKey ? (
          <button
            onClick={onOpenSettings}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 transition"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            Configure Supabase Key
          </button>
        ) : (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800/80 border border-slate-700/80 text-slate-300">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-slate-400">Database:</span>
            <span className="font-mono text-white text-[11px]">public.energy_readings</span>
          </div>
        )}

        {/* Refresh Countdown & Status */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/60 border border-slate-800 text-xs">
          <div className="w-5 h-5 rounded-full border border-slate-700 flex items-center justify-center font-mono font-bold text-[10px] text-cyan-400">
            {countdown}
          </div>
          <div className="flex flex-col text-[11px]">
            <span className="text-slate-400">
              {isStale ? (
                <span className="text-amber-400 font-medium">Stale Data</span>
              ) : (
                'Auto-refresh'
              )}
            </span>
            <span className="font-mono text-slate-300 text-[10px]">
              {formatTimeAgo(lastUpdated)}
            </span>
          </div>
        </div>

        {/* Manual Refresh Button */}
        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-cyan-600 to-cyan-500 text-white hover:from-cyan-500 hover:to-cyan-400 active:scale-95 transition disabled:opacity-50 shadow-md shadow-cyan-600/20"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>

        {/* Settings button */}
        <button
          onClick={onOpenSettings}
          title="Supabase Settings"
          className="p-2 rounded-lg text-slate-400 hover:text-white bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 transition"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  )
}
