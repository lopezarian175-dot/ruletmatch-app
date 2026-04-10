// Supabase Edge Function — match-notify
// Trigger: llamada HTTP POST cuando se detecta match mutuo
// Body: { matchId: string, user1Id: string, user2Id: string }

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

serve(async (req: Request) => {
  // Preflight CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS })
  }

  try {
    const { matchId, user1Id, user2Id } = await req.json() as {
      matchId: string
      user1Id: string
      user2Id: string
    }

    if (!matchId || !user1Id || !user2Id) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      )
    }

    // Admin client para operaciones sin RLS
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    )

    const oneSignalAppId  = Deno.env.get('ONESIGNAL_APP_ID') ?? ''
    const oneSignalApiKey = Deno.env.get('ONESIGNAL_API_KEY') ?? ''

    // ── 1. Obtener usernames ─────────────────────────────────────────────────

    const { data: users } = await supabaseAdmin
      .from('users')
      .select('id, username')
      .in('id', [user1Id, user2Id])

    const userMap: Record<string, string> = {}
    if (users) {
      for (const u of users) {
        userMap[u.id as string] = u.username as string
      }
    }

    const user1Name = userMap[user1Id] ?? 'alguien'
    const user2Name = userMap[user2Id] ?? 'alguien'

    // ── 2. Push notifications via OneSignal ──────────────────────────────────

    if (oneSignalAppId && oneSignalApiKey) {
      const pushPayloads = [
        {
          userId: user1Id,
          body: `¡Match con ${user2Name}! 💘 Escribile ahora`,
        },
        {
          userId: user2Id,
          body: `¡Match con ${user1Name}! 💘 Escribile ahora`,
        },
      ]

      await Promise.allSettled(
        pushPayloads.map(({ userId, body }) =>
          fetch('https://onesignal.com/api/v1/notifications', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Basic ${oneSignalApiKey}`,
            },
            body: JSON.stringify({
              app_id: oneSignalAppId,
              include_external_user_ids: [userId],
              headings: { en: 'RuletMatch 🎰' },
              contents: { en: body },
              data: { matchId, type: 'match' },
            }),
          })
        )
      )
    }

    // ── 3. Notificaciones in-app ─────────────────────────────────────────────

    const notificationsPayload = [
      {
        user_id: user1Id,
        type: 'match',
        title: '¡Match! 💘',
        body: `Matcheaste con ${user2Name}`,
        data: { matchId },
        read: false,
      },
      {
        user_id: user2Id,
        type: 'match',
        title: '¡Match! 💘',
        body: `Matcheaste con ${user1Name}`,
        data: { matchId },
        read: false,
      },
    ]

    await supabaseAdmin.from('notifications').insert(notificationsPayload)

    // ── 4. Otorgar +50 chispas a cada usuario ────────────────────────────────

    await Promise.allSettled([
      supabaseAdmin.rpc('add_chispas', {
        p_user_id: user1Id,
        p_amount: 50,
        p_reason: 'match',
        p_reference_id: matchId,
      }),
      supabaseAdmin.rpc('add_chispas', {
        p_user_id: user2Id,
        p_amount: 50,
        p_reason: 'match',
        p_reference_id: matchId,
      }),
    ])

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    console.error('match-notify error:', err)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    )
  }
})
