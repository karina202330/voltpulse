import React from 'react'
import {
  Zap,
  LayoutDashboard,
  LineChart,
  TableProperties,
  Calculator,
  ShieldAlert,
  Cpu,
  Settings,
  Activity,
  ChevronRight,
} from 'lucide-react'

export default function Sidebar({ activeTab, setActiveTab, isStale, isConnected, onOpenSettings }) {
  const menuItems = [
    { id: 'overview', label: 'Live Telemetry', icon: LayoutDashboard, badge: 'Live' },
    { id: 'analytics', label: 'Power & Voltage Charts', icon: LineChart },
    { id: 'table', label: 'Readings History', icon: TableProperties },
    { id: 'billing', label: 'Bill Estimator (₹)', icon: Calculator },
    { id: 'anomalies', label: 'Anomaly & Security', icon: ShieldAlert },
    { id: 'hardware', label: 'ESP32 & PZEM-004T', icon: Cpu },
  ]

  return (
    <aside className="w-64 bg-slate-900/95 border-r border-slate-800 flex flex-col shrink-0 min-h-screen text-slate-300 select-none">
      {/* Branding */}
      <div className="p-5 border-b border-slate-800 flex items-center space-x-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-emerald-500 flex items-center justify-center shadow-lg shadow-cyan-500/20 text-slate-950">
          <Zap className="w-6 h-6 stroke-[2.5]" />
        </div>
        <div>
          <div className="text-base font-bold text-white tracking-wide flex items-center gap-1.5">
            VoltPulse <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">IoT</span>
          </div>
          <div className="text-xs text-slate-400">Smart Energy Monitor</div>
        </div>
      </div>

      {/* Hardware Link Status Indicator */}
      <div className="mx-4 my-3 p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="text-slate-400 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            ESP32 Node
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
              !isConnected
                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                : isStale
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                !isConnected
                  ? 'bg-rose-500'
                  : isStale
                  ? 'bg-amber-500'
                  : 'bg-emerald-400 pulse-hardware'
              }`}
            />
            {!isConnected ? 'Disconnected' : isStale ? 'Stale (>30s)' : 'Online (10s)'}
          </span>
        </div>
        <div className="text-[11px] text-slate-400 truncate">
          Meter: <span className="text-slate-300 font-mono">PZEM-004T V4.0</span>
        </div>
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 px-3 py-2 space-y-1">
        <div className="px-3 py-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
          Navigation
        </div>
        {menuItems.map((item) => {
          const Icon = item.icon
          const isActive = activeTab === item.id
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all group ${
                isActive
                  ? 'bg-gradient-to-r from-cyan-600/20 to-cyan-500/10 text-cyan-300 border border-cyan-500/30 shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 transition-transform group-hover:scale-110 ${
                    isActive ? 'text-cyan-400' : 'text-slate-400 group-hover:text-slate-300'
                  }`}
                />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {item.badge}
                </span>
              )}
              {!item.badge && isActive && (
                <ChevronRight className="w-4 h-4 text-cyan-400 opacity-60" />
              )}
            </button>
          )
        })}
      </nav>

      {/* Footer / Supabase settings trigger */}
      <div className="p-3 border-t border-slate-800 space-y-2">
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-slate-400" />
            <span>Supabase API Config</span>
          </div>
          <span className="font-mono text-[10px] bg-slate-800 px-1.5 py-0.5 rounded text-slate-300">
            .env
          </span>
        </button>
        <div className="text-[11px] text-slate-400 text-center pt-1 font-mono">
          Final Year Engineering Project
        </div>
      </div>
    </aside>
  )
}
