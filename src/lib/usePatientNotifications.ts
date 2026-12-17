import { useCallback, useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from './supabase'

export type PatientNotification = {
  id: string
  title: string
  body: string
  category: string
  read_at: string | null
  created_at: string
}

export function usePatientNotifications() {
  const [notifications, setNotifications] = useState<PatientNotification[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    let channel: ReturnType<typeof client.channel> | undefined

    const load = async () => {
      try {
        const { data, error: queryError } = await client
          .from('notifications')
          .select('id, title, body, category, read_at, created_at')
          .order('created_at', { ascending: false })
          .limit(25)
        if (!active) return
        if (queryError) setError(`Could not load notifications: ${queryError.message}`)
        else setNotifications(data ?? [])
      } catch (queryError) {
        if (active) setError(`Could not load notifications: ${queryError instanceof Error ? queryError.message : 'the server could not be reached'}`)
      }
    }

    const subscribe = async () => {
      await load()
      if (!active) return
      const { data: { user }, error: userError } = await client.auth.getUser()
      if (!active) return
      if (userError || !user) {
        setError(`Could not subscribe to notifications: ${userError?.message ?? 'sign in again to continue'}`)
        return
      }
      channel = client.channel(`patient-notifications-${user.id}`)
        .on('postgres_changes', {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `patient_id=eq.${user.id}`,
        }, () => { void load() })
        .subscribe(status => {
          if (status === 'CHANNEL_ERROR' && active) setError('Live notifications are temporarily unavailable.')
        })
    }

    void subscribe().catch(subscribeError => {
      if (active) setError(`Could not subscribe to notifications: ${subscribeError instanceof Error ? subscribeError.message : 'the server could not be reached'}`)
    })
    return () => {
      active = false
      if (channel) void client.removeChannel(channel)
    }
  }, [])

  const markRead = useCallback(async (id: string) => {
    if (!supabase) return
    try {
      const readAt = new Date().toISOString()
      const { error: updateError } = await supabase
        .from('notifications')
        .update({ read_at: readAt })
        .eq('id', id)
      if (updateError) setError(`Could not mark notification read: ${updateError.message}`)
      else setNotifications(current => current.map(item => item.id === id ? { ...item, read_at: readAt } : item))
    } catch (updateError) {
      setError(`Could not mark notification read: ${updateError instanceof Error ? updateError.message : 'the server could not be reached'}`)
    }
  }, [])

  return {
    notifications,
    unreadCount: notifications.filter(item => item.read_at === null).length,
    error,
    markRead,
    enabled: isSupabaseConfigured,
  }
}
