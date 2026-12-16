import React, { useState } from 'react'
import {
  IndianRupee,
  Calculator,
  Sliders,
  AlertCircle,
  HelpCircle,
  TrendingUp,
  Receipt,
  Layers,
} from 'lucide-react'

export default function BillEstimator({ cumulativeKwh, currentPowerW, tariffRate, setTariffRate }) {
  const [fixedCharges, setFixedCharges] = useState(65) // ₹ monthly meter sanction load charge
  const [billingDays, setBillingDays] = useState(30)
  const [useSlabs, setUseSlabs] = useState(true)

  const energyKwh = Number(cumulativeKwh) || 0
  const activePowerKw = (Number(currentPowerW) || 0) / 1000

  // Run-rate projection
  // Estimate daily consumption based on current power draw (kW * 24h) or accrued average
  const dailyRunRateKwh = activePowerKw * 24
  const projectedMonthKwh = dailyRunRateKwh * billingDays + energyKwh

  // Slab calculation logic
  const calculateBillForUnits = (units, baseRate) => {
    if (!useSlabs) {
      return units * baseRate
    }

    // Tier 1: 0 - 100 kWh
    // Tier 2: 101 - 300 kWh (+20%)
    // Tier 3: > 300 kWh (+40%)
    let total = 0
    if (units <= 100) {
      total = units * baseRate
    } else if (units <= 300) {
      total = 100 * baseRate + (units - 100) * (baseRate * 1.2)
    } else {
      total =
        100 * baseRate +
        200 * (baseRate * 1.2) +
        (units - 300) * (baseRate * 1.45)
    }
    return total
  }

  const accruedEnergyCost = calculateBillForUnits(energyKwh, tariffRate)
  const totalAccruedBill = accruedEnergyCost + (fixedCharges > 0 ? (fixedCharges / 30) * 1 : 0)

  const projectedEnergyCost = calculateBillForUnits(projectedMonthKwh, tariffRate)
  const totalProjectedMonthBill = projectedEnergyCost + fixedCharges

  return (
    <div className="space-y-6">
      {/* Top Banner with Estimate Label */}
      <div className="p-4 rounded-xl bg-cyan-950/40 border border-cyan-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">Electricity Bill Estimator</h2>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                PROVISIONAL ESTIMATE
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Calculates electricity costs in Indian Rupees (₹) based on real-time PZEM-004T cumulative kWh data.
            </p>
          </div>
        </div>

        <div className="text-xs text-right text-slate-400">
          State DISCOM Tariff Engine: <span className="font-mono text-cyan-300 font-bold">Single-Phase LT-1</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Settings Column */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-5">
          <div className="flex items-center gap-2 text-sm font-bold text-white border-b border-slate-800 pb-3">
            <Sliders className="w-4 h-4 text-cyan-400" />
            <span>Tariff Configuration</span>
          </div>

          {/* Editable Per-Unit Tariff */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
              <span>Per-Unit Energy Tariff (₹ / kWh)</span>
              <span className="font-mono text-cyan-400">₹{tariffRate.toFixed(2)}</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">
                ₹
              </span>
              <input
                type="number"
                step="0.1"
                min="1"
                max="30"
                value={tariffRate}
                onChange={(e) => setTariffRate(Math.max(Number(e.target.value) || 0, 0))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-cyan-500"
              />
            </div>
            <div className="flex gap-1.5 pt-1">
              {[
                { label: 'Subsidized (₹4.5)', val: 4.5 },
                { label: 'Standard (₹7.5)', val: 7.5 },
                { label: 'Commercial (₹10.5)', val: 10.5 },
              ].map((preset) => (
                <button
                  key={preset.val}
                  onClick={() => setTariffRate(preset.val)}
                  className={`text-[10px] px-2 py-1 rounded font-medium transition ${
                    tariffRate === preset.val
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'bg-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Fixed Meter Sanction Charge */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 flex items-center justify-between">
              <span>Fixed / Demand Charge (₹ / Month)</span>
              <span className="font-mono text-slate-400">₹{fixedCharges}</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-bold text-slate-400 text-xs">
                ₹
              </span>
              <input
                type="number"
                step="5"
                min="0"
                value={fixedCharges}
                onChange={(e) => setFixedCharges(Math.max(Number(e.target.value) || 0, 0))}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-white font-mono text-sm focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Slab Billing Toggle */}
          <div className="pt-2 border-t border-slate-800">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={useSlabs}
                onChange={(e) => setUseSlabs(e.target.checked)}
                className="w-4 h-4 rounded text-cyan-500 bg-slate-900 border-slate-700 focus:ring-0"
              />
              <span className="text-xs text-slate-300 font-medium">
                Apply Progressive Slab Tiers (0-100, 101-300, 300+)
              </span>
            </label>
            <p className="text-[11px] text-slate-400 mt-1 pl-6">
              Models standard state utility progressive tariff structures.
            </p>
          </div>
        </div>

        {/* Bill Summary Cards */}
        <div className="lg:col-span-2 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Accrued Bill Card */}
            <div className="glass-card p-5 rounded-2xl border border-slate-800 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                  <span className="font-bold flex items-center gap-1.5 text-white">
                    <Receipt className="w-4 h-4 text-emerald-400" />
                    Accrued Energy Bill to Date
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    Logged
                  </span>
                </div>
                <div className="flex items-baseline gap-1 mt-2">
                  <span className="text-2xl font-bold text-emerald-400">₹</span>
                  <span className="text-4xl font-extrabold font-mono text-white tracking-tight">
                    {totalAccruedBill.toFixed(2)}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-2 font-mono">
                  From <strong className="text-slate-200">{energyKwh.toFixed(3)} kWh</strong> recorded units
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-800 text-xs text-slate-400 space-y-1">
                <div className="flex justify-between">
                  <span>Energy Charges:</span>
                  <span className="font-mono text-slate-300">₹{accruedEnergyCost.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Pro-rated Fixed Duty:</span>
                  <span className="font-mono text-slate-300">₹{(fixedCharges / 30).toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Projected 30-Day Bill Card */}
            <div className="glass-card p-5 rounded-2xl border border-slate-800 flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950/30">
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                  <span className="font-bold flex items-center gap-1.5 text-cyan-300">
                    <TrendingUp className="w-4 h-4 text-cyan-400" />
                    Projected 30-Day Monthly Bill
                  </span>
                  <span className="text-[10px] uppercase font-mono font-bold px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                    Forecast
                  </span>
                </div>
                <div className="flex items-baseline gap-1 mt-2">
                  <span className="text-2xl font-bold text-cyan-400">₹</span>
                  <span className="text-4xl font-extrabold font-mono text-white tracking-tight">
                    {totalProjectedMonthBill.toFixed(2)}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-2 font-mono">
                  Projected Units: <strong className="text-cyan-200">{projectedMonthKwh.toFixed(1)} kWh</strong>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-800 text-xs text-slate-400 space-y-1">
                <div className="flex justify-between">
                  <span>Daily Run-Rate:</span>
                  <span className="font-mono text-cyan-300">~{dailyRunRateKwh.toFixed(2)} kWh/day</span>
                </div>
                <div className="flex justify-between">
                  <span>Fixed Sanction Load:</span>
                  <span className="font-mono text-slate-300">₹{fixedCharges.toFixed(2)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Slab Breakdown Details */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>Slab Hierarchy Breakdown</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                <div className="text-slate-400 text-[11px]">Slab 1 (0 - 100 kWh)</div>
                <div className="font-mono font-bold text-white mt-1">₹{tariffRate.toFixed(2)} / unit</div>
                <div className="text-[10px] text-emerald-400">Base subsidized rate</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                <div className="text-slate-400 text-[11px]">Slab 2 (101 - 300 kWh)</div>
                <div className="font-mono font-bold text-white mt-1">
                  ₹{(tariffRate * 1.2).toFixed(2)} / unit
                </div>
                <div className="text-[10px] text-amber-400">+20% Domestic Tier</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                <div className="text-slate-400 text-[11px]">Slab 3 (&gt; 300 kWh)</div>
                <div className="font-mono font-bold text-white mt-1">
                  ₹{(tariffRate * 1.45).toFixed(2)} / unit
                </div>
                <div className="text-[10px] text-rose-400">+45% High Consumption</div>
              </div>
            </div>

            {/* Mandatory Disclaimer */}
            <div className="flex items-start gap-2 pt-2 text-[11px] text-slate-400 border-t border-slate-800/80">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>
                <strong>Important Legal & Practical Disclaimer:</strong> Figures presented are strictly estimates intended for academic and prototyping demonstration. Official power distribution utility bills incorporate variable Fuel Adjustment Charges (FAC), municipal duties, electricity tax (typically 5-10%), and time-of-day (ToD) peak adjustments.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
