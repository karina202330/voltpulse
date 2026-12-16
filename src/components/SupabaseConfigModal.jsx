import React, { useState } from 'react'
import {
  X,
  KeyRound,
  Database,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ShieldAlert,
  Save,
  Trash2,
} from 'lucide-react'
import { getActiveCredentials, saveLocalCredentials, clearLocalCredentials } from '../supabaseClient'
import { testSupabaseConnection } from '../services/energyService'

export default function SupabaseConfigModal({ isOpen, onClose, onConfigSaved }) {
  const currentCreds = getActiveCredentials()
  const [url, setUrl] = useState(currentCreds.url)
  const [key, setKey] = useState(currentCreds.key)
  const [isTesting, setIsTesting] = useState(false)
  const [testResult, setTestResult] = useState(null)

  if (!isOpen) return null

  const handleSave = () => {
    saveLocalCredentials(url, key)
    setTestResult(null)
    if (onConfigSaved) onConfigSaved()
    onClose()
  }

  const handleClear = () => {
    clearLocalCredentials()
    setUrl('https://asbdfrecashesvbwdjcc.supabase.co')
    setKey('')
    setTestResult(null)
    if (onConfigSaved) onConfigSaved()
  }

  const handleTest = async () => {
    // Temporarily save to test with active client
    saveLocalCredentials(url, key)
    setIsTesting(true)
    setTestResult(null)
    try {
      const result = await testSupabaseConnection()
      setTestResult(result)
    } catch (err) {
      setTestResult({ success: false, error: err.message })
    } finally {
      setIsTesting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-lg w-full p-6 shadow-2xl relative space-y-5 animate-in fade-in duration-200">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Supabase Connection Settings</h2>
            <p className="text-xs text-slate-400">
              Configure publishable API key for <code className="text-cyan-300 font-mono">energy_readings</code>
            </p>
          </div>
        </div>

        <div className="space-y-4 text-xs">
          <div>
            <label className="font-semibold text-slate-300 block mb-1">Supabase Project URL</label>
            <div className="flex items-center">
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://your-project.supabase.co"
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 font-mono text-xs focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-300 flex items-center justify-between mb-1">
              <span>Supabase Publishable / Anon Key</span>
              <span className="text-[10px] text-amber-400">Never use service-role key</span>
            </label>
            <input
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-slate-200 font-mono text-xs focus:outline-none focus:border-cyan-500"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Can also be provided in the workspace <code className="text-slate-300 font-mono">.env</code> file as{' '}
              <code className="text-cyan-400 font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code>.
            </p>
          </div>

          {/* Test Status feedback */}
          {testResult && (
            <div
              className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                testResult.success
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              {testResult.success ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div className="space-y-0.5">
                <div className="font-semibold text-xs">
                  {testResult.success ? 'Supabase Connection Successful!' : 'Connection Check Failed'}
                </div>
                <div className="text-[11px] text-slate-300">
                  {testResult.success ? (
                    testResult.hasRows ? (
                      `Connected to public.energy_readings. Found ${testResult.totalCount} readings. Latest ID: #${testResult.latestRow?.id}`
                    ) : (
                      'Connected to public.energy_readings, but table is currently empty (0 rows).'
                    )
                  ) : (
                    testResult.error
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Help box */}
          <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] text-slate-400 space-y-1.5">
            <div className="font-semibold text-slate-300 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-cyan-400" />
              Where to find this in Supabase:
            </div>
            <ol className="list-decimal pl-4 space-y-1">
              <li>Open your project at <strong>supabase.com/dashboard</strong></li>
              <li>Go to <strong>Project Settings &rarr; API</strong></li>
              <li>Under <strong>Project API keys</strong>, copy the <strong>anon / public</strong> key</li>
            </ol>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800">
          <div className="flex items-center gap-2">
            <button
              onClick={handleTest}
              disabled={isTesting || !key}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition disabled:opacity-40"
            >
              {isTesting ? 'Testing...' : 'Test Connection'}
            </button>
            <button
              onClick={handleClear}
              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition"
              title="Reset to defaults"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 hover:text-white transition"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition shadow-md shadow-cyan-500/20"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save & Connect</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
