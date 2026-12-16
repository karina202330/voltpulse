import React, { useState, useMemo } from 'react'
import {
  Download,
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  FileSpreadsheet,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle,
} from 'lucide-react'

export default function ReadingsTable({ validReadings = [], rejectedReadings = [], isSimulated = false }) {
  const [activeTab, setActiveTab] = useState('valid') // 'valid' | 'rejected'
  const [searchTerm, setSearchTerm] = useState('')
  const [sortField, setSortField] = useState('created_at')
  const [sortAsc, setSortAsc] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(15)

  // Current list based on active tab
  const currentList = activeTab === 'valid' ? validReadings : rejectedReadings

  // Filtering & Sorting
  const filteredReadings = useMemo(() => {
    if (!currentList) return []

    let list = currentList.filter((r) => {
      if (!searchTerm) return true
      const term = searchTerm.toLowerCase()
      const idMatch = String(r.id || '').toLowerCase().includes(term)
      const timeMatch = String(r.created_at || '').toLowerCase().includes(term)
      const vMatch = String(r.voltage || r.rawVoltage || '').includes(term)
      const pMatch = String(r.power || r.rawPower || '').includes(term)
      const reasonMatch = r.reasons ? r.reasons.some((x) => x.toLowerCase().includes(term)) : false
      return idMatch || timeMatch || vMatch || pMatch || reasonMatch
    })

    list.sort((a, b) => {
      let valA = a[sortField]
      let valB = b[sortField]

      if (sortField === 'created_at') {
        valA = new Date(valA).getTime()
        valB = new Date(valB).getTime()
      } else {
        valA = Number(valA) || 0
        valB = Number(valB) || 0
      }

      if (valA < valB) return sortAsc ? -1 : 1
      if (valA > valB) return sortAsc ? 1 : -1
      return 0
    })

    return list
  }, [currentList, searchTerm, sortField, sortAsc])

  // Pagination calculation
  const totalPages = Math.ceil(filteredReadings.length / pageSize) || 1
  const paginatedData = useMemo(() => {
    const start = (page - 1) * pageSize
    return filteredReadings.slice(start, start + pageSize)
  }, [filteredReadings, page, pageSize])

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc)
    } else {
      setSortField(field)
      setSortAsc(false)
    }
  }

  // Export CSV
  const handleExportCSV = () => {
    if (!currentList || currentList.length === 0) return

    if (activeTab === 'valid') {
      const headers = ['id', 'created_at', 'voltage_V', 'current_A', 'power_W', 'energy_kWh']
      const rows = filteredReadings.map((r) => [
        r.id,
        `"${r.created_at}"`,
        r.voltage,
        r.current,
        r.power,
        r.energy,
      ])

      const csvContent =
        'data:text/csv;charset=utf-8,' +
        [headers.join(','), ...rows.map((e) => e.join(','))].join('\n')

      const encodedUri = encodeURI(csvContent)
      const link = document.createElement('a')
      link.setAttribute('href', encodedUri)
      link.setAttribute('download', `valid_energy_readings_${new Date().toISOString().slice(0, 10)}.csv`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } else {
      const headers = ['id', 'created_at', 'raw_voltage', 'raw_current', 'raw_power', 'raw_energy', 'rejection_reasons']
      const rows = filteredReadings.map((r) => [
        r.id,
        `"${r.created_at}"`,
        r.rawVoltage,
        r.rawCurrent,
        r.rawPower,
        r.rawEnergy,
        `"${(r.reasons || []).join('; ')}"`,
      ])

      const csvContent =
        'data:text/csv;charset=utf-8,' +
        [headers.join(','), ...rows.map((e) => e.join(','))].join('\n')

      const encodedUri = encodeURI(csvContent)
      const link = document.createElement('a')
      link.setAttribute('href', encodedUri)
      link.setAttribute('download', `corrupted_frames_audit_${new Date().toISOString().slice(0, 10)}.csv`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
  }

  return (
    <div className="glass-card rounded-2xl border border-slate-800 p-5 space-y-4">
      {/* Top action bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <FileSpreadsheet className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">ESP32 Telemetry Ingestion Records</h3>
              {isSimulated && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  SIMULATED
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Synced from Supabase PostgreSQL table <code className="text-cyan-400 font-mono">public.energy_readings</code>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by ID, time, voltage..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value)
                setPage(1)
              }}
              className="bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-56"
            />
          </div>

          <button
            onClick={handleExportCSV}
            disabled={filteredReadings.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Tabs between Valid Readings and Corrupted Frame Audit */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => {
            setActiveTab('valid')
            setPage(1)
          }}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'valid'
              ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>Verified Valid Telemetry ({validReadings.length})</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('rejected')
            setPage(1)
          }}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
            activeTab === 'rejected'
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <ShieldAlert className="w-4 h-4 text-rose-400" />
          <span>Corrupted Frame Audit Log ({rejectedReadings.length})</span>
        </button>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/60">
        {activeTab === 'valid' ? (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900/80 text-slate-400 border-b border-slate-800 font-mono text-[11px]">
                <th className="p-3 cursor-pointer hover:text-white" onClick={() => toggleSort('id')}>
                  <div className="flex items-center gap-1">
                    ID
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="p-3 cursor-pointer hover:text-white" onClick={() => toggleSort('created_at')}>
                  <div className="flex items-center gap-1">
                    TIMESTAMP (LOCAL)
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="p-3 cursor-pointer hover:text-white" onClick={() => toggleSort('voltage')}>
                  <div className="flex items-center gap-1">
                    VOLTAGE (V)
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="p-3 cursor-pointer hover:text-white" onClick={() => toggleSort('current')}>
                  <div className="flex items-center gap-1">
                    CURRENT (A)
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="p-3 cursor-pointer hover:text-white" onClick={() => toggleSort('power')}>
                  <div className="flex items-center gap-1">
                    POWER (W)
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
                <th className="p-3 cursor-pointer hover:text-white" onClick={() => toggleSort('energy')}>
                  <div className="flex items-center gap-1">
                    ENERGY (kWh)
                    <ArrowUpDown className="w-3 h-3 text-slate-400" />
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500 font-sans">
                    No verified readings match your filter criteria.
                  </td>
                </tr>
              ) : (
                paginatedData.map((row) => (
                  <tr key={row.id || Math.random()} className="hover:bg-slate-800/40 transition">
                    <td className="p-3 text-slate-400">#{row.id}</td>
                    <td className="p-3 text-slate-300 font-sans text-[11px]">
                      {new Date(row.created_at).toLocaleString('en-IN', {
                        dateStyle: 'short',
                        timeStyle: 'medium',
                      })}
                    </td>
                    <td className="p-3 text-cyan-300 font-bold">{Number(row.voltage).toFixed(1)} V</td>
                    <td className="p-3 text-emerald-300">{Number(row.current).toFixed(3)} A</td>
                    <td className="p-3 text-amber-300 font-bold">{Number(row.power).toFixed(1)} W</td>
                    <td className="p-3 text-indigo-300 font-bold">{Number(row.energy).toFixed(3)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-rose-950/20 text-rose-300 border-b border-rose-900/40 font-mono text-[11px]">
                <th className="p-3">ID</th>
                <th className="p-3">TIMESTAMP</th>
                <th className="p-3">CORRUPT VALUES (V / A / W / kWh)</th>
                <th className="p-3">VALIDATION ENGINE REASON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {paginatedData.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-emerald-400 font-sans">
                    <CheckCircle className="w-5 h-5 mx-auto mb-1" />
                    Zero corrupted frames detected! All telemetry satisfies PZEM-004T physical limits.
                  </td>
                </tr>
              ) : (
                paginatedData.map((row) => (
                  <tr key={row.id || Math.random()} className="hover:bg-rose-950/20 transition bg-rose-500/5">
                    <td className="p-3 text-rose-400 font-bold">#{row.id}</td>
                    <td className="p-3 text-slate-300 font-sans text-[11px]">
                      {new Date(row.created_at).toLocaleString('en-IN', {
                        dateStyle: 'short',
                        timeStyle: 'medium',
                      })}
                    </td>
                    <td className="p-3 text-slate-200">
                      <div><span className="text-slate-400">V:</span> {row.rawVoltage}V</div>
                      <div><span className="text-slate-400">I:</span> {row.rawCurrent}A</div>
                      <div><span className="text-slate-400">P:</span> {row.rawPower}W</div>
                      <div><span className="text-slate-400">E:</span> {row.rawEnergy}kWh</div>
                    </td>
                    <td className="p-3 text-rose-300 font-sans">
                      <div className="space-y-1">
                        {(row.reasons || []).map((reason, idx) => (
                          <div key={idx} className="flex items-start gap-1.5 text-[11px]">
                            <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                            <span>{reason}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400 pt-2">
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value))
              setPage(1)
            }}
            className="bg-slate-900 border border-slate-700 rounded px-2 py-1 text-slate-300 text-xs focus:outline-none"
          >
            <option value={10}>10</option>
            <option value={15}>15</option>
            <option value={30}>30</option>
            <option value={50}>50</option>
          </select>
          <span className="text-slate-500 ml-2">
            Showing {(page - 1) * pageSize + 1} -{' '}
            {Math.min(page * pageSize, filteredReadings.length)} of {filteredReadings.length}
          </span>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            onClick={() => setPage((p) => Math.max(p - 1, 1))}
            disabled={page === 1}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 disabled:opacity-30 disabled:hover:bg-slate-900"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-mono text-xs px-2 text-slate-300">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
            disabled={page === totalPages}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 disabled:opacity-30 disabled:hover:bg-slate-900"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
