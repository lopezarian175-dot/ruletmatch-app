import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const CHISPAS_PACKS: Record<string, number> = {
  'pack_250': 250,
  'pack_700': 700,
  'pack_1600': 1600,
  'pack_4000': 4000,
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const body = await req.text()
    const event = JSON.parse(body)

    // Verificar que es un pago completado
    if (event.event_type !== 'PAYMENT.CAPTURE.COMPLETED') {
      return new Response(JSON.stringify({ received: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const orderId = event.resource?.supplementary_data?.related_ids?.order_id
    const amount = parseFloat(event.resource?.amount?.value || '0')
    const currency = event.resource?.amount?.currency_code

    if (!orderId || currency !== 'USD') {
      return new Response(JSON.stringify({ error: 'invalid_payment' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Buscar el pago pendiente
    const { data: payment } = await supabase
      .from('payments')
      .select('*')
      .eq('processor_ref', orderId)
      .eq('status', 'pending')
      .maybeSingle()

    if (!payment) {
      console.warn('Payment not found for order:', orderId)
      return new Response(JSON.stringify({ received: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    // Marcar como completado
    await supabase
      .from('payments')
      .update({ status: 'completed' })
      .eq('id', payment.id)

    // Procesar según tipo de producto
    if (payment.product_type === 'chispas_pack') {
      const chispas = CHISPAS_PACKS[payment.product_id] || payment.chispas_granted
      await supabase.rpc('add_chispas', {
        p_user_id: payment.user_id,
        p_amount: chispas,
        p_reason: 'purchase',
      })
    } else if (payment.product_type === 'paywall_likes') {
      await supabase
        .from('users')
        .update({ paywall_likes_unlocked: true })
        .eq('id', payment.user_id)
    }

    // Notificación in-app
    const title = payment.product_type === 'paywall_likes'
      ? '🔓 ¡Desbloqueado!'
      : `🔥 +${payment.chispas_granted} chispas` 

    const body_text = payment.product_type === 'paywall_likes'
      ? 'Ya podés ver quién te dio like'
      : 'Tu recarga fue acreditada'

    await supabase.from('notifications').insert({
      user_id: payment.user_id,
      type: 'milestone',
      title,
      body: body_text,
      data: { payment_id: payment.id },
    })

    console.log(`Payment processed: ${payment.id} for user ${payment.user_id}`)

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (err) {
    console.error('paypal-webhook error:', err)
    return new Response(JSON.stringify({ error: 'internal_error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
