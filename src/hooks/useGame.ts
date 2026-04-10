import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from '@/lib/supabase'
import type { GameState, UserRole } from '@/types'

export const useGame = (roomId: string | null, userId: string | null) => {
  const [gameState, setGameState] = useState<GameState | null>(null)
  const [gameId, setGameId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null)

  // ── Fetch + subscribe ─────────────────────────────────────────────────────

  useEffect(() => {
    if (!roomId) { setIsLoading(false); return }

    const fetchGame = async () => {
      const { data } = await supabase
        .from('games')
        .select('id, state')
        .eq('room_id', roomId)
        .maybeSingle()

      if (data) {
        setGameId(data.id)
        setGameState(data.state as unknown as GameState)
      }
      setIsLoading(false)
    }
    fetchGame()

    const channel = supabase
      .channel(`use-game:${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'games', filter: `room_id=eq.${roomId}` },
        (payload) => {
          const row = payload.new as { id?: string; state?: unknown } | null
          if (!row) return
          if (row.id) setGameId(row.id)
          if (row.state) setGameState(row.state as GameState)
        }
      )
      .subscribe()

    channelRef.current = channel
    return () => { channel.unsubscribe() }
  }, [roomId])

  // ── Edge Function helper ──────────────────────────────────────────────────

  const invokeAction = useCallback(
    async (action: string, payload?: Record<string, unknown>) => {
      if (!roomId || !userId || !gameId) return { error: 'missing context' }

      const { error } = await supabase.functions.invoke('game-action', {
        body: { gameId, action, payload: payload ?? {}, userId },
      })
      return { error }
    },
    [roomId, userId, gameId]
  )

  // ── Public actions ────────────────────────────────────────────────────────

  const submitHint = useCallback(
    (hint: string) => invokeAction('submit_hint', { hint }),
    [invokeAction]
  )

  const submitVote = useCallback(
    (votedUserId: string) => invokeAction('submit_vote', { voted_user_id: votedUserId }),
    [invokeAction]
  )

  const submitGuess = useCallback(
    (guess: string) => invokeAction('submit_guess', { guess }),
    [invokeAction]
  )

  const timerExpired = useCallback(
    () => invokeAction('timer_expired'),
    [invokeAction]
  )

  // ── Computed ──────────────────────────────────────────────────────────────

  const myRole: UserRole | null = userId && gameState?.roles
    ? (gameState.roles[userId] ?? null)
    : null

  const isMyTurn: boolean =
    !!userId &&
    gameState?.status === 'hints' &&
    gameState?.turn_order?.[gameState.current_turn_index] === userId

  return {
    gameState,
    gameId,
    isLoading,
    myRole,
    isMyTurn,
    submitHint,
    submitVote,
    submitGuess,
    timerExpired,
  }
}
