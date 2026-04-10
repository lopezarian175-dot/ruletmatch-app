// Supabase Edge Function — game-action
// Handles all Spy game state machine transitions
// Body: { action: string, roomId?: string, gameId?: string, userId: string, payload?: Record<string, unknown> }

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const WORDS = [
  'Playa', 'Hospital', 'Casino', 'Aeropuerto', 'Banco', 'Hotel',
  'Escuela', 'Restaurante', 'Supermercado', 'Estadio', 'Teatro',
  'Discoteca', 'Parque', 'Museo', 'Biblioteca', 'Farmacia',
  'Oficina', 'Tren', 'Barco', 'Submarino',
]

function pickWord(): string {
  return WORDS[Math.floor(Math.random() * WORDS.length)]
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  const json = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
    })

  try {
    const body = await req.json() as {
      action: string
      roomId?: string
      gameId?: string
      userId: string
      payload?: Record<string, unknown>
    }

    const { action, roomId, gameId, userId, payload = {} } = body

    if (!action || !userId) {
      return json({ error: 'Missing action or userId' }, 400)
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    )

    // ── START GAME ───────────────────────────────────────────────────────────
    if (action === 'start_game') {
      if (!roomId) return json({ error: 'roomId required' }, 400)

      // Get members in room
      const { data: members } = await supabase
        .from('room_members')
        .select('user_id')
        .eq('room_id', roomId)

      if (!members || members.length < 3) {
        return json({ error: 'Need at least 3 players' }, 400)
      }

      const playerIds = members.map((m: Record<string, unknown>) => m.user_id as string)
      const spyIndex = Math.floor(Math.random() * playerIds.length)
      const word = pickWord()
      const turnOrder = shuffle(playerIds)
      const turnDeadline = new Date(Date.now() + 60_000).toISOString()

      const roles: Record<string, string> = {}
      playerIds.forEach((id: string, i: number) => {
        roles[id] = i === spyIndex ? 'spy' : 'civil'
      })

      // Deactivate any previous game
      await supabase
        .from('games')
        .update({ status: 'finished' } as Record<string, unknown>)
        .eq('room_id', roomId)
        .neq('status', 'finished')

      const { data: game, error: gameErr } = await supabase
        .from('games')
        .insert({
          room_id: roomId,
          status: 'hints',
          word,
          roles,
          turn_order: turnOrder,
          current_turn_index: 0,
          turn_deadline: turnDeadline,
          round: 1,
          votes: {},
          hints: [],
        })
        .select()
        .maybeSingle()

      if (gameErr) return json({ error: gameErr.message }, 500)

      // Award +5 chispas to each player for starting a game
      await Promise.allSettled(
        playerIds.map((id: string) =>
          supabase.rpc('add_chispas', {
            p_user_id: id,
            p_amount: 5,
            p_reason: 'game_start',
            p_reference_id: (game as Record<string, unknown>)?.id ?? roomId,
          })
        )
      )

      return json({ success: true, gameId: (game as Record<string, unknown>)?.id })
    }

    // ── SUBMIT HINT ──────────────────────────────────────────────────────────
    if (action === 'submit_hint') {
      if (!gameId) return json({ error: 'gameId required' }, 400)
      const hint = payload.hint as string
      if (!hint?.trim()) return json({ error: 'hint required' }, 400)

      const { data: game } = await supabase
        .from('games')
        .select('*')
        .eq('id', gameId)
        .maybeSingle() as { data: Record<string, unknown> | null }

      if (!game) return json({ error: 'Game not found' }, 404)
      if (game.status !== 'hints') return json({ error: 'Not in hints phase' }, 400)

      const turnOrder = game.turn_order as string[]
      const currentIdx = game.current_turn_index as number
      if (turnOrder[currentIdx] !== userId) return json({ error: 'Not your turn' }, 403)

      const hints = [...(game.hints as unknown[]), { userId, hint: hint.trim() }]
      const nextIdx = currentIdx + 1

      let update: Record<string, unknown>
      if (nextIdx >= turnOrder.length) {
        // Move to discussion
        update = {
          hints,
          current_turn_index: 0,
          status: 'discussion',
          turn_deadline: new Date(Date.now() + 120_000).toISOString(),
        }
      } else {
        update = {
          hints,
          current_turn_index: nextIdx,
          turn_deadline: new Date(Date.now() + 60_000).toISOString(),
        }
      }

      await supabase.from('games').update(update).eq('id', gameId)
      return json({ success: true })
    }

    // ── SUBMIT VOTE ──────────────────────────────────────────────────────────
    if (action === 'submit_vote') {
      if (!gameId) return json({ error: 'gameId required' }, 400)
      const targetId = payload.targetId as string
      if (!targetId) return json({ error: 'targetId required' }, 400)

      const { data: game } = await supabase
        .from('games')
        .select('*')
        .eq('id', gameId)
        .maybeSingle() as { data: Record<string, unknown> | null }

      if (!game) return json({ error: 'Game not found' }, 404)
      if (game.status !== 'voting') return json({ error: 'Not in voting phase' }, 400)

      const votes = { ...(game.votes as Record<string, string>), [userId]: targetId }
      const turnOrder = game.turn_order as string[]

      let update: Record<string, unknown> = { votes }

      if (Object.keys(votes).length >= turnOrder.length) {
        // Count votes
        const tally: Record<string, number> = {}
        Object.values(votes).forEach((v) => { tally[v] = (tally[v] ?? 0) + 1 })
        const eliminated = Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0]
        const roles = game.roles as Record<string, string>
        const spyEliminated = roles[eliminated] === 'spy'

        if (spyEliminated) {
          update = { votes, status: 'finished', winner: 'civils' }
          // +20 chispas to each civil
          const civils = Object.entries(roles).filter(([, r]) => r === 'civil').map(([id]) => id)
          await Promise.allSettled(
            civils.map((id) =>
              supabase.rpc('add_chispas', {
                p_user_id: id,
                p_amount: 20,
                p_reason: 'game_win',
                p_reference_id: gameId,
              })
            )
          )
        } else {
          // Spy survived → spy_guess phase
          update = {
            votes,
            status: 'spy_guess',
            turn_deadline: new Date(Date.now() + 30_000).toISOString(),
          }
        }
      }

      await supabase.from('games').update(update).eq('id', gameId)
      return json({ success: true })
    }

    // ── SPY GUESS ────────────────────────────────────────────────────────────
    if (action === 'spy_guess') {
      if (!gameId) return json({ error: 'gameId required' }, 400)
      const guess = (payload.guess as string)?.trim().toLowerCase()
      if (!guess) return json({ error: 'guess required' }, 400)

      const { data: game } = await supabase
        .from('games')
        .select('*')
        .eq('id', gameId)
        .maybeSingle() as { data: Record<string, unknown> | null }

      if (!game) return json({ error: 'Game not found' }, 404)
      if (game.status !== 'spy_guess') return json({ error: 'Not in spy_guess phase' }, 400)

      const roles = game.roles as Record<string, string>
      if (roles[userId] !== 'spy') return json({ error: 'Only spy can guess' }, 403)

      const word = (game.word as string).toLowerCase()
      const correct = guess === word || word.includes(guess) || guess.includes(word)

      const update: Record<string, unknown> = {
        status: 'finished',
        winner: correct ? 'spy' : 'civils',
        spy_guess: guess,
      }

      await supabase.from('games').update(update).eq('id', gameId)

      if (correct) {
        await supabase.rpc('add_chispas', {
          p_user_id: userId,
          p_amount: 30,
          p_reason: 'spy_win',
          p_reference_id: gameId,
        })
      }

      return json({ success: true, correct, word: game.word })
    }

    // ── NEXT ROUND (discussion → voting) ────────────────────────────────────
    if (action === 'start_voting') {
      if (!gameId) return json({ error: 'gameId required' }, 400)

      await supabase
        .from('games')
        .update({
          status: 'voting',
          votes: {},
          turn_deadline: new Date(Date.now() + 60_000).toISOString(),
        })
        .eq('id', gameId)
        .eq('status', 'discussion')

      return json({ success: true })
    }

    return json({ error: `Unknown action: ${action}` }, 400)
  } catch (err) {
    console.error('game-action error:', err)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    )
  }
})
