import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Banco de palabras modo normal
const WORD_BANK_NORMAL = [
  'playa', 'hospital', 'aeropuerto', 'supermercado', 'gimnasio',
  'biblioteca', 'restaurante', 'cine', 'parque', 'escuela',
  'pizza', 'café', 'guitarra', 'bicicleta', 'celular',
  'cumpleaños', 'entrevista', 'mudanza', 'graduación', 'vacaciones',
  'casino', 'estadio', 'museo', 'zoológico', 'teatro',
  'traición', 'nostalgia', 'secreto', 'sorpresa', 'celos',
  'cocina', 'jardín', 'oficina', 'banco', 'farmacia',
  'concierto', 'boda', 'funeral', 'fiesta', 'reunión',
]

// Banco de palabras modo noche (v2 — ya cargado para futuro)
const WORD_BANK_NIGHT = [
  'hotel', 'spa privado', 'playa privada', 'suite de lujo', 'jacuzzi',
  'casino VIP', 'yate privado', 'cita romántica', 'cena a la luz de velas',
  'fiesta exclusiva', 'bar nocturno', 'discoteca', 'karaoke bar',
  'despedida de soltero', 'fiesta universitaria', 'carnaval',
  'picnic nocturno', 'crucero', 'cabaña en el bosque', 'mascarada',
]

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const { gameId, action, payload, userId } = await req.json()

    if (!gameId || !action || !userId) {
      return new Response(JSON.stringify({ error: 'missing_params' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Verificar usuario no baneado
    const { data: user } = await supabase
      .from('users').select('banned').eq('id', userId).maybeSingle()

    if (user?.banned) {
      return new Response(JSON.stringify({ error: 'banned' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Obtener estado del juego
    const { data: game } = await supabase
      .from('games').select('*').eq('id', gameId).maybeSingle()

    if (!game) {
      return new Response(JSON.stringify({ error: 'game_not_found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    let newState = { ...game.state }
    let result = {}

    switch (action) {
      case 'start_game': {
        // Obtener miembros de la sala
        const { data: members } = await supabase
          .from('room_members')
          .select('user_id')
          .eq('room_id', game.room_id)

        if (!members || members.length < 5) {
          return new Response(JSON.stringify({ error: 'not_enough_players' }), {
            status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }

        const playerIds = members.map(m => m.user_id)
        const spyCount = playerIds.length >= 8 ? 2 : 1

        // Asignar roles aleatoriamente
        const shuffled = [...playerIds].sort(() => Math.random() - 0.5)
        const spies = shuffled.slice(0, spyCount)
        const roles: Record<string, string> = {}
        playerIds.forEach(id => { roles[id] = spies.includes(id) ? 'spy' : 'civil' })

        // Seleccionar palabra
        const bank = game.mode === 'night' ? WORD_BANK_NIGHT : WORD_BANK_NORMAL
        const word = bank[Math.floor(Math.random() * bank.length)]

        // Orden de turnos aleatorio
        const turnOrder = [...playerIds].sort(() => Math.random() - 0.5)

        const deadline = new Date(Date.now() + 45 * 1000).toISOString()

        newState = {
          status: 'hints',
          word,
          round: 1,
          max_rounds: 2,
          turn_order: turnOrder,
          current_turn_index: 0,
          turn_deadline: deadline,
          roles,
          hints: {},
          votes: {},
          spy_guess: null,
          winner: null,
          started_at: new Date().toISOString(),
        }

        result = { word_for_civils: word, your_role: roles[userId] }
        break
      }

      case 'submit_hint': {
        if (newState.status !== 'hints') break
        if (newState.turn_order[newState.current_turn_index] !== userId) {
          return new Response(JSON.stringify({ error: 'not_your_turn' }), {
            status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
          })
        }

        const hint = payload.hint?.trim()
        if (!hint || hint.length > 100) break

        // Guardar pista
        if (!newState.hints[userId]) newState.hints[userId] = []
        newState.hints[userId].push(hint)

        // Avanzar turno
        newState = advanceTurn(newState)
        break
      }

      case 'timer_expired': {
        // Transición automática por timer
        if (newState.status === 'hints') {
          // Si hay turno pendiente, saltar
          newState = advanceTurn(newState)
        } else if (newState.status === 'discussion') {
          newState.status = 'voting'
          newState.turn_deadline = new Date(Date.now() + 30 * 1000).toISOString()
        } else if (newState.status === 'voting') {
          newState = resolveVoting(newState)
        } else if (newState.status === 'spy_guess') {
          newState.winner = 'civils'
          newState.status = 'finished'
        }
        break
      }

      case 'submit_vote': {
        if (newState.status !== 'voting') break

        const votedId = payload.voted_user_id
        if (!newState.turn_order.includes(votedId)) break

        newState.votes[userId] = votedId

        // Si todos votaron, resolver
        const allVoted = newState.turn_order.every((id: string) => newState.votes[id])
        if (allVoted) {
          newState = resolveVoting(newState)
        }
        break
      }

      case 'submit_guess': {
        if (newState.status !== 'spy_guess') break

        const guess = payload.guess?.trim().toLowerCase()
        const correct = guess === newState.word.toLowerCase()

        newState.spy_guess = guess
        newState.winner = correct ? 'spy' : 'civils'
        newState.status = 'finished'

        result = { Correct, word: newState.word }
        break
      }
    }

    // Guardar nuevo estado
    await supabase
      .from('games')
      .update({ state: newState, updated_at: new Date().toISOString() })
      .eq('id', gameId)

    // Si el juego terminó, otorgar chispas
    if (newState.status === 'finished' && newState.winner) {
      await grantChispas(supabase, newState, game.room_id)
    }

    return new Response(
      JSON.stringify({ success: true, state: newState, ...result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (err) {
    console.error('game-action error:', err)
    return new Response(JSON.stringify({ error: 'internal_error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})

// Avanzar al siguiente turno o fase
function advanceTurn(state: any) {
  const nextIndex = state.current_turn_index + 1

  // Si completó todos los turnos de la ronda
  if (nextIndex >= state.turn_order.length) {
    if (state.round < state.max_rounds) {
      // Siguiente ronda
      return {
        ...state,
        round: state.round + 1,
        current_turn_index: 0,
        turn_deadline: new Date(Date.now() + 45 * 1000).toISOString(),
      }
    } else {
      // Pasar a discusión
      return {
        ...state,
        status: 'discussion',
        current_turn_index: 0,
        turn_deadline: new Date(Date.now() + 60 * 1000).toISOString(),
      }
    }
  }

  return {
    ...state,
    current_turn_index: nextIndex,
    turn_deadline: new Date(Date.now() + 45 * 1000).toISOString(),
  }
}

// Resolver votación
function resolveVoting(state: any) {
  const voteCount: Record<string, number> = {}
  Object.values(state.votes).forEach((v: any) => {
    voteCount[v] = (voteCount[v] || 0) + 1
  })

  const maxVotes = Math.max(...Object.values(voteCount) as number[])
  const mostVoted = Object.entries(voteCount).filter(([, v]) => v === maxVotes)

  if (mostVoted.length > 1) {
    // Empate → Spy gana
    return { ...state, winner: 'spy', status: 'finished' }
  }

  const eliminatedId = mostVoted[0][0]
  const eliminatedRole = state.roles[eliminatedId]

  if (eliminatedRole === 'spy') {
    // Dar oportunidad al spy de adivinar
    return {
      ...state,
      status: 'spy_guess',
      eliminated_spy_id: eliminatedId,
      turn_deadline: new Date(Date.now() + 20 * 1000).toISOString(),
    }
  } else {
    // Civil eliminado → Spy gana
    return { ...state, winner: 'spy', status: 'finished' }
  }
}

// Otorgar chispas al terminar
async function grantChispas(supabase: any, state: any, roomId: string) {
  const { data: members } = await supabase
    .from('room_members').select('user_id').eq('room_id', roomId)

  if (!members) return

  for (const { user_id } of members) {
    const role = state.roles[user_id]
    let amount = 15 // base por completar partida

    if (state.winner === 'civils' && role === 'civil') amount += 25
    if (state.winner === 'spy' && role === 'spy') amount += 60
    if (state.winner === 'spy' && role === 'civil') amount += 15

    await supabase.rpc('add_chispas', { p_user_id: user_id, p_amount: amount, p_reason: 'win_game' })
  }
}
