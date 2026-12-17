import { useCallback, useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from './supabase'
import type { Json } from './database.types'

export type PatientRecordType = 'medication' | 'vital' | 'symptom' | 'goal' | 'appointment'

function readDemoStore<T>(key: string, fallback: T): T {
  try {
    const stored = localStorage.getItem(key)
    return stored ? JSON.parse(stored) as T : fallback
  } catch {
    return fallback
  }
}

export function usePatientCollection<T extends Record<string, Json | undefined>>(
  recordType: PatientRecordType,
  storageKey: string,
  demoSeed: T[],
) {
  const [items, setItems] = useState<T[]>(() => isSupabaseConfigured ? [] : readDemoStore(storageKey, demoSeed))
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    let channel: ReturnType<typeof client.channel> | undefined
    const load = async () => {
      setLoading(true)
      setError(null)
      try {
        const { data, error: queryError } = await client
          .from('patient_records')
          .select('content')
          .eq('record_type', recordType)
          .order('created_at', { ascending: false })
        if (!active) return
        if (queryError) {
          setError(`Could not load ${recordType} records: ${queryError.message}`)
        } else {
          setItems((data ?? []).map(row => row.content as T))
        }
      } catch (loadError) {
        if (active) setError(`Could not load ${recordType} records: ${loadError instanceof Error ? loadError.message : 'the server could not be reached'}`)
      } finally {
        if (active) setLoading(false)
      }
    }
    const subscribe = async () => {
      await load()
      if (!active) return
      const { data: { user }, error: userError } = await client.auth.getUser()
      if (!active) return
      if (userError || !user) {
        setError(`Could not subscribe to ${recordType} updates: ${userError?.message ?? 'sign in again to continue'}`)
        return
      }
      channel = client.channel(`patient-${recordType}-${user.id}`)
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'patient_records',
          filter: `record_type=eq.${recordType}`,
        }, () => { void load() })
        .subscribe(status => {
          if (status === 'CHANNEL_ERROR' && active) {
            setError(`Live ${recordType} updates are temporarily unavailable.`)
          }
        })
    }
    void subscribe().catch(subscribeError => {
      if (active) setError(`Could not subscribe to ${recordType} updates: ${subscribeError instanceof Error ? subscribeError.message : 'the server could not be reached'}`)
    })
    return () => {
      active = false
      if (channel) void client.removeChannel(channel)
    }
  }, [recordType])

  const addItem = useCallback(async (item: T): Promise<boolean> => {
    setError(null)
    if (supabase) {
      try {
        const { data, error: insertError } = await supabase
          .from('patient_records')
          .insert({ record_type: recordType, content: item })
          .select('content')
          .single()
        if (insertError) {
          setError(`Could not save ${recordType}: ${insertError.message}`)
          return false
        }
        setItems(current => [data.content as T, ...current])
        return true
      } catch (saveError) {
        setError(`Could not save ${recordType}: ${saveError instanceof Error ? saveError.message : 'the server could not be reached'}`)
        return false
      }
    }

    try {
      const next = [item, ...items]
      localStorage.setItem(storageKey, JSON.stringify(next))
      setItems(next)
      return true
    } catch (saveError) {
      setError(`Could not save ${recordType}: ${saveError instanceof Error ? saveError.message : 'local storage is unavailable'}`)
      return false
    }
  }, [items, recordType, storageKey])

  return { items, addItem, loading, error }
}
