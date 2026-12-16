import React, { useState } from 'react'
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  ShieldCheck,
  Lock,
  Unlock,
  Key,
  Info,
  Server,
  Zap,
} from 'lucide-react'
import { analyzeAnomalies } from '../utils/anomalyDetection'

export default function AnomalyModule({ readings }) {
  const [windowSize, setWindowSize] = useState(10)
  const [voltageLow, setVoltageLow] = useState(200)
  const [voltageHigh, setVoltageHigh] = useState(250)
  const [powerThreshold, setPowerThreshold] = useState(50) // 50%

  const analysis = analyzeAnomalies(readings, {
    windowSize,
    voltageLowLimit: voltageLow,
    voltageHighLimit: voltageHigh,
    powerDeviationThreshold: powerThreshold / 100,
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              Power Quality & Grid Anomaly Detection Engine
            </h2>
            <p className="text-xs text-slate-400">
              Evaluates real-time mains readings against dynamic rolling-average windows and BIS/IEEE grid tolerance limits.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Detected Anomalies:</span>
          <span
            className={`font-mono text-xs font-bold px-2 py-0.5 rounded ${
              analysis.stats.anomalyCount > 0
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
            }`}
          >
            {analysis.stats.anomalyCount} events
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Threshold Adjustment Panel */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-slate-800 pb-3">
            <Sliders className="w-4 h-4 text-cyan-400" />
            <span>Detection Parameters</span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Rolling Window Size</span>
                <span className="font-mono text-cyan-400">{windowSize} samples</span>
              </div>
              <input
                type="range"
                min="5"
                max="30"
                value={windowSize}
                onChange={(e) => setWindowSize(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <span className="text-[11px] text-slate-400">
                Number of previous 10s readings used to establish rolling baseline.
              </span>
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Under-Voltage Threshold (Brownout)</span>
                <span className="font-mono text-rose-400">{voltageLow} V</span>
              </div>
              <input
                type="range"
                min="180"
                max="220"
                value={voltageLow}
                onChange={(e) => setVoltageLow(Number(e.target.value))}
                className="w-full accent-rose-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Over-Voltage Threshold (Surge)</span>
                <span className="font-mono text-amber-400">{voltageHigh} V</span>
              </div>
              <input
                type="range"
                min="240"
                max="270"
                value={voltageHigh}
                onChange={(e) => setVoltageHigh(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Power Surge Sensitivity</span>
                <span className="font-mono text-indigo-400">+{powerThreshold}%</span>
              </div>
              <input
                type="range"
                min="20"
                max="100"
                value={powerThreshold}
                onChange={(e) => setPowerThreshold(Number(e.target.value))}
                className="w-full accent-indigo-400 cursor-pointer"
              />
              <span className="text-[11px] text-slate-400">
                Triggers when load exceeds rolling baseline by this percentage.
              </span>
            </div>
          </div>
        </div>

        {/* Anomaly Event Feed */}
        <div className="lg:col-span-2 glass-card p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Telemetry Anomaly Log</span>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              Evaluated: {analysis.stats.sampleSize || 0} points
            </span>
          </div>

          <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
            {analysis.anomalies.length === 0 ? (
              <div className="p-8 rounded-xl bg-slate-950/60 border border-slate-800/80 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                <div className="text-sm font-semibold text-white">Normal Grid & Load Conditions</div>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  No voltage surges, brownouts, or abnormal load spikes detected in current dataset.
                </p>
              </div>
            ) : (
              analysis.anomalies.map((item) => (
                <div
                  key={item.id}
                  className={`p-3.5 rounded-xl border text-xs space-y-1.5 transition ${
                    item.severity === 'critical'
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono">
                    <span className="font-bold flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          item.severity === 'critical' ? 'bg-rose-500' : 'bg-amber-500'
                        }`}
                      />
                      {item.type}
                    </span>
                    <span className="text-[11px] text-slate-400 font-sans">
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="text-slate-300">{item.description}</div>
                  <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-800/40">
                    <strong className="text-slate-300">Engineering Recommendation:</strong>{' '}
                    {item.recommendation}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row Level Security (RLS) & Security Implications Panel */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 to-indigo-950/30 border border-indigo-500/30 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 shrink-0 mt-0.5">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              Supabase Security Architecture & RLS Implications
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Crucial Project Requirement
              </span>
            </h3>
            <p className="text-xs text-slate-300 mt-1">
              Why you should understand Row Level Security (RLS) policies on <code className="text-indigo-300 font-mono">public.energy_readings</code> before enabling public reads.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-1">
          {/* Public Read Policy Explanation */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
            <div className="font-semibold text-amber-300 flex items-center gap-1.5">
              <Unlock className="w-4 h-4 text-amber-400" />
              Public Read Policy Security Risks
            </div>
            <p className="text-slate-400 leading-relaxed">
              If you execute <code className="text-amber-200 font-mono">CREATE POLICY "Allow public read" ON public.energy_readings FOR SELECT TO anon USING (true);</code>, anyone with your public URL and publishable key can query your entire energy history.
            </p>
            <ul className="list-disc pl-4 space-y-1 text-slate-400 text-[11px]">
              <li><strong className="text-slate-300">Occupancy Inference:</strong> High/low power cycles reveal when residents are home, asleep, or away on vacation.</li>
              <li><strong className="text-slate-300">Data Scraping:</strong> Malicious actors can bombard your Supabase instance, consuming free tier API quotas.</li>
            </ul>
          </div>

          {/* Recommended Production Architecture */}
          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
            <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Recommended Production Best Practices
            </div>
            <ul className="list-disc pl-4 space-y-1.5 text-slate-400 text-[11px]">
              <li>
                <strong className="text-slate-200">Device Authentication:</strong> ESP32 should write using a dedicated service key kept private on firmware or an authenticated device role.
              </li>
              <li>
                <strong className="text-slate-200">User Scope:</strong> Associate readings with a <code className="text-emerald-300 font-mono">user_id</code> and enable RLS <code className="text-emerald-300 font-mono">USING (auth.uid() = user_id)</code> so only authorized household members can view the dashboard.
              </li>
              <li>
                <strong className="text-slate-200">Demonstration Mode:</strong> For engineering project presentations where no auth wall is desired, use an IP-restricted policy or read-only view with rate limiting.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
