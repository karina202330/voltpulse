import { getSupabase, getActiveCredentials } from '../supabaseClient.js'

/**
 * Validates connection and credentials to Supabase
 */
export async function testSupabaseConnection() {
  const supabase = getSupabase()
  if (!supabase) {
    const creds = getActiveCredentials()
    if (!creds.key) {
      return { success: false, error: 'Supabase Publishable/Anon key is not configured.' }
    }
    return { success: false, error: 'Could not initialize Supabase client.' }
  }

  try {
    const { data, error, count } = await supabase
      .from('energy_readings')
      .select('id, created_at, voltage, current, power, energy', { count: 'exact' })
      .order('created_at', { ascending: false })
      .limit(1)

    if (error) {
      return {
        success: false,
        error: error.message || 'Error querying public.energy_readings',
        details: error,
      }
    }

    return {
      success: true,
      hasRows: (data && data.length > 0),
      totalCount: count ?? 0,
      latestRow: data && data.length > 0 ? data[0] : null,
    }
  } catch (err) {
    return {
      success: false,
      error: err.message || 'Network connection failed',
    }
  }
}

/**
 * Fetch readings with optional timeRange filter or custom dates
 */
export async function fetchEnergyReadings({ range = '1h', limit = 200, startDate = null, endDate = null } = {}) {
  const supabase = getSupabase()
  if (!supabase) {
    throw new Error('Supabase client is not configured. Please supply your API key.')
  }

  let query = supabase
    .from('energy_readings')
    .select('id, voltage, current, power, energy, created_at')
    .order('created_at', { ascending: false })

  const now = new Date()

  if (startDate && endDate) {
    query = query
      .gte('created_at', new Date(startDate).toISOString())
      .lte('created_at', new Date(endDate).toISOString())
  } else if (range !== 'all') {
    let cutoff = new Date(now)
    if (range === '15m') cutoff.setMinutes(now.getMinutes() - 15)
    else if (range === '1h') cutoff.setHours(now.getHours() - 1)
    else if (range === '6h') cutoff.setHours(now.getHours() - 6)
    else if (range === '24h') cutoff.setHours(now.getHours() - 24)
    else if (range === '7d') cutoff.setDate(now.getDate() - 7)
    else if (range === '30d') cutoff.setDate(now.getDate() - 30)

    query = query.gte('created_at', cutoff.toISOString())
  }

  if (limit) {
    query = query.limit(limit)
  }

  const { data, error } = await query

  if (error) {
    throw error
  }

  // Return chronological order (oldest to newest) for chart plotting, but table can reverse
  const readings = data || []
  return readings.slice().reverse()
}

/**
 * Fetch ALL available historical readings from public.energy_readings using pagination.
 * Retrieves records in chronological order (oldest to newest) without silent truncation.
 */
export async function fetchAllHistoricalReadings({ pageSize = 1000, supabaseClient = null } = {}) {
  const supabase = supabaseClient || getSupabase()
  if (!supabase) {
    throw new Error('Supabase client is not configured. Please supply your API key.')
  }

  const allReadings = []
  const seenIds = new Set()
  let from = 0

  while (true) {
    const to = from + pageSize - 1
    const { data, error } = await supabase
      .from('energy_readings')
      .select('id, voltage, current, power, energy, created_at')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)

    if (error) {
      throw error
    }

    const batch = data || []
    for (const row of batch) {
      if (row && row.id != null) {
        if (seenIds.has(row.id)) continue
        seenIds.add(row.id)
      }
      allReadings.push(row)
    }

    if (batch.length < pageSize) {
      break
    }

    from += pageSize
  }

  return allReadings
}

/**
 * Subscribes to new live readings inserted into public.energy_readings
 */
export function subscribeToEnergyReadings(onInsert, onError) {
  const supabase = getSupabase()
  if (!supabase) return null

  try {
    const channel = supabase
      .channel('energy_readings_changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'energy_readings',
        },
        (payload) => {
          if (payload && payload.new) {
            onInsert(payload.new)
          }
        }
      )
      .subscribe((status, err) => {
        if (err && onError) {
          onError(err)
        }
      })

    return () => {
      supabase.removeChannel(channel)
    }
  } catch (err) {
    console.error('Subscription error:', err)
    if (onError) onError(err)
    return null
  }
}
