import React from 'react'
import {
  TrendingUp,
  BrainCircuit,
  AlertCircle,
  Clock,
  Calendar,
  Sparkles,
  ShieldCheck,
  Info,
} from 'lucide-react'
import { computeEnergyForecast } from '../utils/forecasting'

export default function ForecastingModule({
  readings,
  forecast: propForecast,
  totalHistoricalCount,
  rejectedHistoricalCount = 0,
  historicalLoading = false,
  historicalError = null,
  tariffRate,
  isSimulated,
}) {
  const forecast = propForecast || computeEnergyForecast(readings, tariffRate)
  const totalRecords = totalHistoricalCount ?? (readings?.length || 0)

  const formatTimestamp = (iso) => {
    if (!iso) return 'N/A'
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const formatDuration = (minutes) => {
    if (!minutes || minutes < 1) return '< 1 min'
    if (minutes < 60) return `${minutes} min`
    const hrs = (minutes / 60).toFixed(1)
    return `${hrs} hrs`
  }

  if (historicalLoading && totalRecords === 0) {
    return (
      <div className="glass-card p-6 rounded-2xl border border-slate-800 text-center space-y-2">
        <div className="w-10 h-10 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center justify-center mx-auto animate-pulse">
          <BrainCircuit className="w-5 h-5" />
        </div>
        <h3 className="text-sm font-bold text-white">Loading Complete Historical Dataset...</h3>
        <p className="text-xs text-slate-400">Fetching all paginated records from Supabase for model training.</p>
      </div>
    )
  }

  if (forecast.isInsufficientData) {
    return (
      <div className="glass-card p-6 rounded-2xl border border-slate-800 text-center space-y-3">
        <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mx-auto">
          <BrainCircuit className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-white">
            Forecasting Baseline Requires More Data
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {forecast.message || 'At least 5 valid chronological readings spanning at least 60 seconds are required to compute a linear regression slope.'}
          </p>
        </div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-400 font-mono">
          <span>Valid Samples:</span>
          <span className="text-amber-400 font-bold">{readings?.length || 0} / 5 minimum</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Title & Metadata Banner */}
      <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 text-slate-950 font-bold shadow-md shadow-indigo-500/20">
              <BrainCircuit className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-white">
                  Energy Forecasting & Trend Extrapolation
                </h2>
                <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  {forecast.algorithmName || 'OLS REGRESSION'}
                </span>
                {isSimulated && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    SIMULATED
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                {historicalError
                  ? `Historical sync warning: ${historicalError}`
                  : `Evaluated across ${forecast.sampleCount} validated readings (${formatDuration(forecast.durationMinutesAnalyzed)} span).`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-slate-400">Model Fit:</span>
            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {forecast.isR2Meaningful
                ? `R²: ${forecast.rSquared} (${forecast.confidenceScore}% conf.)`
                : `Preliminary (${forecast.confidenceScore}% conf.)`}
            </span>
          </div>
        </div>

        {/* Historical Dataset & Training Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-3 border-t border-slate-800/80 text-[11px]">
          <div className="p-2 rounded-lg bg-slate-950/50 border border-slate-800/70">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">HISTORICAL DATASET</div>
            <div className="font-mono font-bold text-slate-200 mt-0.5">
              {totalRecords} retrieved
              {rejectedHistoricalCount > 0 && (
                <span className="text-rose-400 ml-1">({rejectedHistoricalCount} rejected)</span>
              )}
            </div>
          </div>
          <div className="p-2 rounded-lg bg-slate-950/50 border border-slate-800/70">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">VALIDATED TRAINING SAMPLES</div>
            <div className="font-mono font-bold text-emerald-300 mt-0.5">{forecast.sampleCount} valid</div>
          </div>
          <div className="p-2 rounded-lg bg-slate-950/50 border border-slate-800/70">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">MODEL STATUS</div>
            <div className="font-mono font-bold text-cyan-300 mt-0.5 uppercase">
              {forecast.dataSufficiencyStatus || 'preliminary'}
            </div>
          </div>
          <div className="p-2 rounded-lg bg-slate-950/50 border border-slate-800/70">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">OBSERVATION PERIOD</div>
            <div className="font-mono text-slate-300 mt-0.5 truncate" title={`${formatTimestamp(forecast.observationStart)} → ${formatTimestamp(forecast.observationEnd)}`}>
              {formatTimestamp(forecast.observationStart)} – {formatTimestamp(forecast.observationEnd)}
            </div>
          </div>
          <div className="p-2 rounded-lg bg-slate-950/50 border border-slate-800/70">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">LAST TRAINED</div>
            <div className="font-mono text-slate-300 mt-0.5">{formatTimestamp(forecast.lastTrainedAt)}</div>
          </div>
        </div>

        {forecast.limitationNotice && (
          <div className="flex items-start gap-2 text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
            <span>{forecast.limitationNotice}</span>
          </div>
        )}
      </div>

      {/* 3 Time Horizons Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Next 1 Hour */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-cyan-400" />
                Next 1 Hour Horizon
              </span>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                High Confidence
              </span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold font-mono text-cyan-300">
                +{forecast.forecast1hKwh} <span className="text-sm font-normal text-slate-400">kWh</span>
              </div>
              <div className="text-sm font-mono text-slate-300 mt-1">
                Projected Cost: <strong className="text-white">₹{forecast.forecastCost1h}</strong>
              </div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800/80 text-[11px] text-slate-400">
            Based on active power draw of {forecast.avgActivePowerW} W
          </div>
        </div>

        {/* Next 24 Hours */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-emerald-400" />
                Next 24 Hours Horizon
              </span>
              <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Extrapolated
              </span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold font-mono text-emerald-300">
                +{forecast.forecast24hKwh} <span className="text-sm font-normal text-slate-400">kWh</span>
              </div>
              <div className="text-sm font-mono text-slate-300 mt-1">
                Projected Cost: <strong className="text-white">₹{forecast.forecastCost24h}</strong>
              </div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800/80 text-[11px] text-slate-400">
            Daily run-rate from current load profile
          </div>
        </div>

        {/* 30 Days Monthly Projection */}
        <div className="glass-card p-5 rounded-2xl border border-slate-800 flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/30">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-indigo-400" />
                30-Day Monthly Estimate
              </span>
              <span
                className={`text-[10px] uppercase font-mono px-1.5 py-0.5 rounded border ${
                  forecast.isLongRangeSupported
                    ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}
              >
                {forecast.isLongRangeSupported ? 'Supported' : 'Short Span'}
              </span>
            </div>
            <div className="mt-3">
              <div className="text-2xl font-extrabold font-mono text-indigo-300">
                ~{forecast.forecast30dKwh} <span className="text-sm font-normal text-slate-400">kWh</span>
              </div>
              <div className="text-sm font-mono text-slate-300 mt-1">
                Projected Bill: <strong className="text-white">₹{forecast.forecastCost30d}</strong>
              </div>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-800/80 text-[11px] text-slate-400">
            {forecast.longRangeNotice}
          </div>
        </div>
      </div>

      {/* Regression Architecture Breakdown */}
      <div className="glass-card p-5 rounded-2xl border border-slate-800 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-white">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          <span>Regression Methodology & Academic Reference</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-slate-400 text-[11px]">Energy Consumption Rate (m)</div>
            <div className="font-mono text-cyan-300 font-bold mt-1">
              {forecast.hourlyRateKwh} kWh / hour
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Physically verified from active power draw & energy accumulation.
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-slate-400 text-[11px]">Model Fit (R²)</div>
            <div className="font-mono text-emerald-300 font-bold mt-1">
              {forecast.rSquared}
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Goodness-of-fit indicator across observation timeline.
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800">
            <div className="text-slate-400 text-[11px]">Validated Average Load</div>
            <div className="font-mono text-amber-300 font-bold mt-1">
              {forecast.avgActivePowerW} Watts
            </div>
            <div className="text-[10px] text-slate-400 mt-1">
              Mean active load among validated readings only.
            </div>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 flex items-start gap-2">
          <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          <span>
            <strong>Validation Guard Active:</strong> Corrupted Modbus frames (e.g. multi-million W/V UART bit shifts) are rejected before regression fitting. Long-range 30-day extrapolation is dynamically constrained to prevent ungrounded mathematical divergence on brief observation baselines.
          </span>
        </div>
      </div>
    </div>
  )
}
