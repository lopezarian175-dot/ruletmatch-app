import { useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase'
import { vibrateLike, vibrateMatch } from '@/lib/native'
import type { Match } from '@/types'

export const useMatch = (userId: string | null) => {
  const [matches, setMatches] = useState<Match[]>([])
  const [pendingMatch, setPendingMatch] = useState<Match | null>(null)

  // Dar like a alguien en sala
  const sendLike = useCallback(async (toUserId: string, roomId: string) => {
    if (!userId) return { error: 'no_user', isMatch: false }

    await vibrateLike()

    // Insertar like
    const { error } = await supabase.from('likes').upsert({
      from_user_id: userId,
      to_user_id: toUserId,
      room_id: roomId,
    })

    if (error) return { error, isMatch: false }

    // Verificar si hay match mutuo
    const { data: reverseLike } = await supabase
      .from('likes')
      .select('*')
      .eq('from_user_id', toUserId)
      .eq('to_user_id', userId)
      .maybeSingle()

    if (reverseLike) {
      // ¡Es un match! Crear registro
      const { data: match, error: matchError } = await supabase
        .from('matches')
        .upsert({
          user1_id: userId < toUserId ? userId : toUserId,
          user2_id: userId < toUserId ? toUserId : userId,
        })
        .select('*, other_user:users!matches_user2_id_fkey(*)')
        .maybeSingle()

      if (!matchError && match) {
        await vibrateMatch()
        setPendingMatch(match as Match)
        return { error: null, isMatch: true, match }
      }
    }

    return { error: null, isMatch: false }
  }, [userId])

  const dismissMatch = () => setPendingMatch(null)

  const fetchMatches = async () => {
    if (!userId) return

    const { data } = await supabase
      .from('matches')
      .select(`
        *,
        user1:users!matches_user1_id_fkey(id,username,avatar_url,total_chispas),
        user2:users!matches_user2_id_fkey(id,username,avatar_url,total_chispas)
      `)
      .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
      .order('created_at', { ascending: false })

    if (data) {
      const processed = data.map(m => ({
        ...m,
        other_user: m.user1_id === userId ? m.user2 : m.user1,
      })) as unknown as Match[]
      setMatches(processed)
    }
  }

  return {
    matches,
    pendingMatch,
    sendLike,
    dismissMatch,
    fetchMatches,
  }
}
