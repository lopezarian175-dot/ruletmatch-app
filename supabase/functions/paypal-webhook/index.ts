// Supabase Edge Function — paypal-webhook
// Handles PayPal IPN/Webhook for chispas pack purchases
// Body: PayPal webhook event (payment.sale.completed, etc.)

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

// Chispas packs map: custom_id → amount
const PACK_AMOUNTS: Record<string, number> = {
  starter:    500,
  popular:   1500,
  pro:       3500,
  whale:     8000,
}

async function verifyPayPalWebhook(
  headers: Headers,
  rawBody: string,
  webhookId: string,
  accessToken: string,
  mode: string
): Promise<boolean> {
  const baseUrl = mode === 'live'
    ? 'https://api.paypal.com'
    : 'https://api.sandbox.paypal.com'

  const verifyRes = await fetch(`${baseUrl}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      auth_algo:         headers.get('paypal-auth-algo'),
      cert_url:         headers.get('paypal-cert-url'),
      transmission_id:  headers.get('paypal-transmission-id'),
      transmission_sig: headers.get('paypal-transmission-sig'),
      transmission_time: headers.get('paypal-transmission-time'),
      webhook_id: webhookId,
      webhook_event: JSON.parse(rawBody),
    }),
  })

  const result = await verifyRes.json() as { verification_status?: string }
  return result.verification_status === 'SUCCESS'
}

async function getPayPalAccessToken(clientId: string, clientSecret: string, mode: string): Promise<string> {
  const baseUrl = mode === 'live'
    ? 'https://api.paypal.com'
    : 'https://api.sandbox.paypal.com'

  const res = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
    },
    body: 'grant_type=client_credentials',
  })

  const data = await res.json() as { access_token?: string }
  return data.access_token ?? ''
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
    const rawBody = await req.text()

    const clientId     = Deno.env.get('PAYPAL_CLIENT_ID') ?? ''
    const clientSecret = Deno.env.get('PAYPAL_CLIENT_SECRET') ?? ''
    const webhookId    = Deno.env.get('PAYPAL_WEBHOOK_ID') ?? ''
    const mode         = Deno.env.get('PAYPAL_MODE') ?? 'sandbox'

    // Skip verification in sandbox/placeholder mode
    let verified = mode === 'sandbox' && clientId === 'sandbox_placeholder'

    if (!verified && clientId && clientSecret && webhookId) {
      const accessToken = await getPayPalAccessToken(clientId, clientSecret, mode)
      verified = await verifyPayPalWebhook(req.headers, rawBody, webhookId, accessToken, mode)
    }

    if (!verified) {
      console.warn('PayPal webhook verification failed')
      return json({ error: 'Webhook verification failed' }, 401)
    }

    const event = JSON.parse(rawBody) as Record<string, unknown>
    const eventType = event.event_type as string

    // Only process completed payments
    if (eventType !== 'PAYMENT.SALE.COMPLETED' && eventType !== 'CHECKOUT.ORDER.APPROVED') {
      return json({ received: true, processed: false })
    }

    const resource = event.resource as Record<string, unknown>
    const customId = (
      (resource.custom_id as string) ??
      ((resource.purchase_units as Array<Record<string, unknown>>)?.[0]?.custom_id as string)
    )?.trim()

    const payerId = (
      (resource.payer as Record<string, unknown>)?.payer_id as string ??
      ((resource.payer as Record<string, unknown>)?.external_payer_id as string)
    )

    if (!customId) {
      console.warn('No custom_id in PayPal event', event)
      return json({ received: true, processed: false })
    }

    // custom_id format: "packId:userId"
    const [packId, userId] = customId.split(':')
    const chispasAmount = PACK_AMOUNTS[packId]

    if (!chispasAmount || !userId) {
      console.warn('Unknown pack or missing userId:', customId)
      return json({ received: true, processed: false })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    )

    // Idempotency: check if already processed
    const transactionId = (resource.id as string) ?? (resource.transaction_id as string) ?? ''
    if (transactionId) {
      const { data: existing } = await supabase
        .from('chispas_transactions')
        .select('id')
        .eq('reference_id', transactionId)
        .maybeSingle()

      if (existing) {
        return json({ received: true, processed: false, reason: 'already_processed' })
      }
    }

    // Add chispas via RPC
    const { error: rpcErr } = await supabase.rpc('add_chispas', {
      p_user_id: userId,
      p_amount: chispasAmount,
      p_reason: `pack_${packId}`,
      p_reference_id: transactionId || `paypal_${Date.now()}`,
    })

    if (rpcErr) {
      console.error('add_chispas RPC error:', rpcErr)
      return json({ error: rpcErr.message }, 500)
    }

    // Unlock paywall if buying any pack
    await supabase
      .from('users')
      .update({ paywall_likes_unlocked: true })
      .eq('id', userId)

    console.log(`PayPal payment processed: user=${userId} pack=${packId} chispas=+${chispasAmount} payer=${payerId}`)
    return json({ success: true, userId, packId, chispasAmount })
  } catch (err) {
    console.error('paypal-webhook error:', err)
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    )
  }
})
