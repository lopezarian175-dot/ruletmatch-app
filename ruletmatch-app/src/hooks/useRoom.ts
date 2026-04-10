import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import type { Room, Message, User } from '@/types'
import { ROOM_RULES } from '@/lib/constants'

export const useRoom = (roomId: string | null, userId: string | null) => {
  const [room, setRoom] = useState<Room | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [members, setMembers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)
  const messageCountRef = useRef(0)
  const messageResetRef = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    if (!roomId || !userId) return

    loadRoom()
    joinRoom()
    subscribeToRoom()

    return () => {
      leaveRoom()
      channelRef.current?.unsubscribe()
      if (messageResetRef.current) clearInterval(messageResetRef.current)
    }
  }, [roomId, userId])

  const loadRoom = async () => {
    if (!roomId) return
    setIsLoading(true)

    const [roomData, messagesData, membersData] = await Promise.all([
      supabase.from('rooms').select('*').eq('id', roomId).maybeSingle(),
      supabase.from('messages')
        .select('*, user:users(id,username,avatar_url,total_chispas)')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true })
        .limit(50),
      supabase.from('room_members')
        .select('user:users(*)')
        .eq('room_id', roomId),
    ])

    if (roomData.data) setRoom(roomData.data as Room)
    if (messagesData.data) setMessages(messagesData.data as Message[])
    if (membersData.data) setMembers(membersData.data.map(m => m.user) as User[])

    setIsLoading(false)
  }

  const joinRoom = async () => {
    if (!roomId || !userId) return
    await supabase.from('room_members').upsert({
      room_id: roomId,
      user_id: userId,
    })
  }

  const leaveRoom = async () => {
    if (!roomId || !userId) return
    await supabase.from('room_members').delete()
      .eq('room_id', roomId)
      .eq('user_id', userId)
  }

  const subscribeToRoom = () => {
    if (!roomId) return

    channelRef.current = supabase
      .channel(`room:${roomId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `room_id=eq.${roomId}`,
      }, async (payload) => {
        // Fetch mensaje con usuario
        const { data } = await supabase
          .from('messages')
          .select('*, user:users(id,username,avatar_url,total_chispas)')
          .eq('id', payload.new.id)
          .maybeSingle()

        if (data) setMessages(prev => [...prev, data as Message])
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'room_members',
        filter: `room_id=eq.${roomId}`,
      }, async (payload) => {
        const { data } = await supabase
          .from('users')
          .select('*')
          .eq('id', payload.new.user_id)
          .maybeSingle()

        if (data) setMembers(prev => {
          const exists = prev.find(m => m.id === data.id)
          return exists ? prev : [...prev, data as User]
        })
      })
      .on('postgres_changes', {
        event: 'DELETE',
        schema: 'public',
        table: 'room_members',
        filter: `room_id=eq.${roomId}`,
      }, (payload) => {
        setMembers(prev => prev.filter(m => m.id !== payload.old.user_id))
      })
      .subscribe()
  }

  const sendMessage = useCallback(async (content: string) => {
    if (!roomId || !userId) return { error: 'No room or user' }

    // Rate limiting client-side
    messageCountRef.current++
    if (messageCountRef.current > ROOM_RULES.maxMessagesPerMinute) {
      return { error: 'rate_limit' }
    }

    // Validaciones
    const trimmed = content.trim()
    if (!trimmed) return { error: 'empty' }
    if (trimmed.length > ROOM_RULES.maxCharsPerMessage) return { error: 'too_long' }
    if (trimmed.includes('http') || trimmed.includes('www')) return { error: 'no_links' }

    const { error } = await supabase.from('messages').insert({
      room_id: roomId,
      user_id: userId,
      content: trimmed,
      type: 'text',
    })

    return { error }
  }, [roomId, userId])

  // Reset rate limit cada minuto
  useEffect(() => {
    messageResetRef.current = setInterval(() => {
      messageCountRef.current = 0
    }, 60000)
    return () => {
      if (messageResetRef.current) clearInterval(messageResetRef.current)
    }
  }, [])

  return {
    room,
    messages,
    members,
    isLoading,
    sendMessage,
    leaveRoom,
  }
}
