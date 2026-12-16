import React from 'react'
import { AlertCircle, AlertTriangle, Database, WifiOff, KeyRound, ArrowRight } from 'lucide-react'

export default function StatusBanner({
  error,
  isStale,
  hasReadings,
  hasKey,
  secondsSinceLastReading,
  onOpenSettings,
  onRetry,
}) {
  if (!hasKey) {
    return (
      <div className="mb-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-lg shadow-amber-950/20">
        <div className="flex items-start gap-3">
          <KeyRound className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-sm text-amber-300">
              Supabase Publishable/Anon Key Needed
            </div>
            <div className="text-xs text-amber-200/80 mt-0.5">
              The Supabase URL is set to <span className="font-mono underline">https://asbdfrecashesvbwdjcc.supabase.co</span>.
              Please add your publishable key to <code className="bg-slate-900/60 px-1 py-0.5 rounded text-amber-300">.env</code> or configure it directly in the settings modal.
            </div>
          </div>
        </div>
        <button
          onClick={onOpenSettings}
          className="self-start md:self-auto shrink-0 flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-slate-950 transition shadow"
        >
          <span>Enter API Key</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    )
  }

  if (error) {
    return (
      <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-sm text-rose-300">Supabase Connection Error</div>
            <div className="text-xs text-rose-200/80 mt-0.5 font-mono">{error}</div>
            {error.toLowerCase().includes('permission') || error.toLowerCase().includes('policy') ? (
              <div className="text-xs text-amber-300/90 mt-1">
                Tip: Row Level Security (RLS) may be blocking read access. Check RLS policies on table <code className="bg-slate-900 px-1 rounded">public.energy_readings</code>.
              </div>
            ) : null}
          </div>
        </div>
        <button
          onClick={onRetry}
          className="self-start md:self-auto shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 transition"
        >
          Retry Connection
        </button>
      </div>
    )
  }

  if (!hasReadings) {
    return (
      <div className="mb-6 p-4 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-300 flex items-start gap-3">
        <Database className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
        <div>
          <div className="font-semibold text-sm text-white">No Readings in Database Table</div>
          <div className="text-xs text-slate-400 mt-0.5">
            Connected to <span className="font-mono text-cyan-300">public.energy_readings</span>, but 0 records were returned.
            Verify that your ESP32 node is powered on, connected to WiFi, and actively uploading telemetry every 10 seconds.
          </div>
        </div>
      </div>
    )
  }

  if (isStale) {
    return (
      <div className="mb-6 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2.5">
          <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            <strong>Stale Telemetry Notice:</strong> The last reading was recorded{' '}
            <span className="font-mono font-bold text-amber-200">{secondsSinceLastReading}s</span> ago. The ESP32 is expected to upload every 10 seconds.
          </span>
        </div>
        <span className="hidden sm:inline-block text-[11px] text-amber-400/80">
          Check ESP32 WiFi / PZEM RX/TX wiring
        </span>
      </div>
    )
  }

  return null
}
