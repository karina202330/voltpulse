import React from 'react'
import {
  Cpu,
  Radio,
  Zap,
  Activity,
  Workflow,
  CheckCircle2,
  Code,
  Layers,
  ShieldCheck,
  Server,
} from 'lucide-react'

export default function HardwareInfo() {
  return (
    <div className="space-y-6">
      {/* Overview Banner */}
      <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center justify-center shrink-0">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              Hardware Architecture: ESP32 + PZEM-004T-100A V4.0
            </h2>
            <p className="text-xs text-slate-400">
              Sensor interfacing, TTL UART communication, Modbus-RTU protocol, and cloud ingestion cycle.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            Cycle: 10s Auto-Ingest
          </span>
          <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            Baud Rate: 9600 bps
          </span>
        </div>
      </div>

      {/* Telemetry Architecture Pipeline */}
      <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Workflow className="w-4 h-4 text-cyan-400" />
          <span>End-to-End IoT Data Flow</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 relative">
            <div className="text-[10px] uppercase font-mono text-cyan-400 font-bold mb-1">Step 1: AC Mains</div>
            <div className="font-semibold text-white">PZEM-004T Meter</div>
            <p className="text-slate-400 text-[11px] mt-1">
              Monitors 230V AC lines & 100A split-core CT coil. Computes true RMS voltage, current, active power, and energy.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 relative">
            <div className="text-[10px] uppercase font-mono text-emerald-400 font-bold mb-1">Step 2: Microcontroller</div>
            <div className="font-semibold text-white">ESP32 Dev Module</div>
            <p className="text-slate-400 text-[11px] mt-1">
              Queries PZEM via HardwareSerial (UART2: GPIO16/17) using Modbus-RTU. Buffers readings every 10 seconds.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 relative">
            <div className="text-[10px] uppercase font-mono text-indigo-400 font-bold mb-1">Step 3: Cloud Ingestion</div>
            <div className="font-semibold text-white">Supabase PostgreSQL</div>
            <p className="text-slate-400 text-[11px] mt-1">
              ESP32 uploads JSON telemetry via HTTPS REST to table <code className="text-indigo-300 font-mono">public.energy_readings</code>.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800 relative">
            <div className="text-[10px] uppercase font-mono text-amber-400 font-bold mb-1">Step 4: Client Dashboard</div>
            <div className="font-semibold text-white">React + Vite Web App</div>
            <p className="text-slate-400 text-[11px] mt-1">
              Fetches records, computes billing estimates, detects voltage/current anomalies, and plots trend graphs.
            </p>
          </div>
        </div>
      </div>

      {/* Specifications & Pinout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* PZEM-004T Specifications */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-slate-800 pb-3">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>PZEM-004T-100A V4.0 Hardware Specifications</span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between p-2 rounded-lg bg-slate-950/60">
              <span className="text-slate-400">Voltage Measuring Range:</span>
              <span className="font-mono text-white">80 ~ 260 VAC (Resolution: 0.1V)</span>
            </div>
            <div className="flex justify-between p-2 rounded-lg bg-slate-950/60">
              <span className="text-slate-400">Current Measuring Range:</span>
              <span className="font-mono text-white">0 ~ 100A (Resolution: 0.001A, CT Coil)</span>
            </div>
            <div className="flex justify-between p-2 rounded-lg bg-slate-950/60">
              <span className="text-slate-400">Active Power Measuring Range:</span>
              <span className="font-mono text-white">0 ~ 23 kW (Resolution: 0.1W)</span>
            </div>
            <div className="flex justify-between p-2 rounded-lg bg-slate-950/60">
              <span className="text-slate-400">Cumulative Energy Range:</span>
              <span className="font-mono text-white">0 ~ 9999.99 kWh (Non-volatile EEPROM)</span>
            </div>
            <div className="flex justify-between p-2 rounded-lg bg-slate-950/60">
              <span className="text-slate-400">Grid Frequency Range:</span>
              <span className="font-mono text-white">45 ~ 65 Hz</span>
            </div>
            <div className="flex justify-between p-2 rounded-lg bg-slate-950/60">
              <span className="text-slate-400">Power Factor Range:</span>
              <span className="font-mono text-white">0.00 ~ 1.00</span>
            </div>
            <div className="flex justify-between p-2 rounded-lg bg-slate-950/60">
              <span className="text-slate-400">Accuracy Class:</span>
              <span className="font-mono text-emerald-400">Class 1.0</span>
            </div>
          </div>
        </div>

        {/* Pinout & Interfacing Details */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-slate-800 pb-3">
            <Zap className="w-4 h-4 text-emerald-400" />
            <span>ESP32 Wiring Interface (UART2)</span>
          </div>

          <div className="overflow-x-auto text-xs">
            <table className="w-full text-left">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800 text-[11px]">
                  <th className="pb-2">PZEM-004T Pin</th>
                  <th className="pb-2">ESP32 Pin</th>
                  <th className="pb-2">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono text-xs">
                <tr>
                  <td className="py-2 text-rose-400 font-bold">5V (VCC)</td>
                  <td className="py-2 text-white">ESP32 VIN (5V)</td>
                  <td className="py-2 text-slate-400 font-sans">Optical Isolator Power</td>
                </tr>
                <tr>
                  <td className="py-2 text-slate-300 font-bold">GND</td>
                  <td className="py-2 text-white">ESP32 GND</td>
                  <td className="py-2 text-slate-400 font-sans">Common System Ground</td>
                </tr>
                <tr>
                  <td className="py-2 text-cyan-400 font-bold">TX</td>
                  <td className="py-2 text-white">GPIO 16 (RX2)</td>
                  <td className="py-2 text-slate-400 font-sans">PZEM Serial Output</td>
                </tr>
                <tr>
                  <td className="py-2 text-amber-400 font-bold">RX</td>
                  <td className="py-2 text-white">GPIO 17 (TX2)</td>
                  <td className="py-2 text-slate-400 font-sans">PZEM Serial Input</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 space-y-1">
            <div className="text-slate-200 font-bold">High Voltage AC Safety Note:</div>
            <p>
              The optical isolator on PZEM-004T keeps high-voltage mains isolated from low-voltage logic. Ensure the Current Transformer (CT) coil wraps around ONLY the Live conductor (not both Live and Neutral simultaneously, as their magnetic fields would cancel out).
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
