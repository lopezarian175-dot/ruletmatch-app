# RuletMatch — CLAUDE.md

> Contexto completo del proyecto para Claude Code y Windsurf Cascade.
> Leer este archivo antes de cualquier acción en el codebase.

---

## 🎯 Qué es RuletMatch

App social PWA + Android (Capacitor) de encuentros casuales donde el juego rompe el hielo antes del match.

**Core loop:**
```
Usuario entra al lobby → se une a sala → juega "Quién es el Spy" → 
da like discreto a alguien → si es mutuo → match → chat privado
```

**Clasificación pública:** "Social Gaming App" — nunca usar las palabras "citas", "hookup", "adultos" o "dating" en ningún lugar visible para procesadores de pago.

---

## 🏗️ Stack técnico

```
Frontend:    React 19 + Vite + Tailwind CSS
Mobile:      Capacitor 6 (Android APK)
Backend:     Supabase (DB + Auth + Realtime + Storage + Edge Functions)
Deploy web:  Vercel (auto-deploy desde main branch)
Push web:    OneSignal (free hasta 10k subscribers)
Push native: Firebase Cloud Messaging (FCM) via @capacitor/push-notifications
Pagos:       PayPal Business (principal) + dLocal (v2) + Paxum (reserva)
```

---

## 📁 Estructura del proyecto

```
ruletmatch/
├── CLAUDE.md
├── capacitor.config.ts
├── index.html
├── vite.config.ts
├── tailwind.config.js
├── package.json
│
├── android/                    # Generado por Capacitor — NO editar manualmente
│
├── public/
│   ├── manifest.json           # PWA manifest
│   ├── sw.js                   # Service worker
│   └── icons/                  # App icons (192, 512px)
│
├── src/
│   ├── main.tsx
│   ├── App.tsx                 # Router principal
│   ├── index.css
│   │
│   ├── lib/
│   │   ├── supabase.ts         # Cliente Supabase
│   │   ├── capacitor.ts        # Helpers Capacitor
│   │   └── constants.ts        # Constantes globales
│   │
│   ├── hooks/
│   │   ├── useAuth.ts          # Auth state
│   │   ├── useRoom.ts          # Sala + Realtime
│   │   ├── useGame.ts          # Estado del juego
│   │   ├── useMatch.ts         # Likes + matches
│   │   └── useChispas.ts       # Balance de chispas
│   │
│   ├── stores/
│   │   └── userStore.ts        # Zustand store global
│   │
│   ├── pages/
│   │   ├── Splash.tsx          # Pantalla inicial
│   │   ├── Onboarding.tsx      # 2 pasos: perfil + intención
│   │   ├── Lobby.tsx           # Lista de salas activas
│   │   ├── Room.tsx            # Sala de juego + chat
│   │   ├── Match.tsx           # Pantalla de celebración 💘
│   │   ├── Chat.tsx            # Chat privado 1:1
│   │   ├── Profile.tsx         # Perfil público
│   │   ├── MyProfile.tsx       # Mi perfil + chispas
│   │   ├── WhoLikedMe.tsx      # Paywall "ver quién te gustó"
│   │   └── NotFound.tsx
│   │
│   ├── components/
│   │   ├── layout/
│   │   │   ├── Navbar.tsx      # Bottom nav
│   │   │   └── Layout.tsx
│   │   ├── room/
│   │   │   ├── RoomCard.tsx    # Card en lobby
│   │   │   ├── ChatMessage.tsx
│   │   │   ├── PlayerChip.tsx  # Avatar + nombre en sala
│   │   │   └── LikePanel.tsx   # Panel de likes discretos
│   │   ├── game/
│   │   │   ├── GameBar.tsx     # Timer + ronda
│   │   │   ├── SpyReveal.tsx   # Pantalla de resultado
│   │   │   └── VotingPanel.tsx
│   │   ├── ui/
│   │   │   ├── Button.tsx
│   │   │   ├── Avatar.tsx
│   │   │   ├── Badge.tsx
│   │   │   ├── Modal.tsx
│   │   │   └── Toast.tsx
│   │   └── paywall/
│   │       └── PaywallModal.tsx
│   │
│   └── types/
│       └── index.ts            # Tipos TypeScript globales
│
└── supabase/
    ├── migrations/             # SQL migrations
    └── functions/
        ├── game-action/        # Lógica del juego Spy
        ├── paypal-webhook/     # Webhook de PayPal
        └── match-notify/       # Notificaciones de match
```

---

## 🗄️ Base de datos (Supabase)

**Proyecto:** ruletmatch (crear en app.supabase.com)
**Región:** sa-east-1 (São Paulo — más cercano a LATAM)

### Tablas principales

```sql
-- USUARIOS
create table users (
  id uuid primary key references auth.users,
  username text not null,
  age int not null check (age >= 18),
  gender text not null, -- 'male' | 'female' | 'other'
  looking_for text not null, -- 'casual' | 'friends'
  avatar_url text,
  bio text,
  plan text default 'free', -- 'free' | 'vip'
  chispas int default 0,
  total_chispas int default 0, -- histórico para nivel de llama
  streak_days int default 0,
  last_login_date date,
  banned boolean default false,
  ban_until timestamp,
  ban_reason text,
  reports_count int default 0,
  tos_accepted_at timestamp,
  created_at timestamp default now()
);

-- SALAS
create table rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  game_type text default 'spy', -- 'spy' | 'free_chat'
  mode text default 'normal', -- 'normal' | 'night' (v2)
  max_players int default 8,
  is_permanent boolean default false,
  is_active boolean default true,
  created_by uuid references users,
  last_activity timestamp default now(),
  created_at timestamp default now()
);

-- MIEMBROS DE SALA
create table room_members (
  room_id uuid references rooms on delete cascade,
  user_id uuid references users on delete cascade,
  joined_at timestamp default now(),
  primary key (room_id, user_id)
);

-- MENSAJES DE SALA
create table messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references rooms on delete cascade,
  user_id uuid references users on delete cascade,
  content text not null,
  type text default 'text', -- 'text' | 'system' | 'gift'
  metadata jsonb, -- para regalos: { gift_type, recipient_id }
  created_at timestamp default now()
);

-- LIKES
create table likes (
  from_user_id uuid references users on delete cascade,
  to_user_id uuid references users on delete cascade,
  room_id uuid references rooms,
  created_at timestamp default now(),
  primary key (from_user_id, to_user_id)
);

-- MATCHES
create table matches (
  id uuid primary key default gen_random_uuid(),
  user1_id uuid references users on delete cascade,
  user2_id uuid references users on delete cascade,
  created_at timestamp default now(),
  unique(user1_id, user2_id)
);

-- MENSAJES PRIVADOS
create table private_messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid references matches on delete cascade,
  sender_id uuid references users on delete cascade,
  content text not null,
  read_at timestamp,
  created_at timestamp default now()
);

-- ESTADO DEL JUEGO
create table games (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references rooms on delete cascade unique,
  type text default 'spy',
  mode text default 'normal',
  state jsonb not null default '{}',
  updated_at timestamp default now()
);

-- PAGOS
create table payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users on delete cascade,
  processor text not null, -- 'paypal' | 'dlocal' | 'paxum'
  product_type text not null, -- 'chispas_pack' | 'paywall_likes'
  amount_usd numeric not null,
  chispas_granted int default 0,
  status text default 'pending', -- 'pending' | 'completed' | 'failed'
  processor_ref text,
  created_at timestamp default now()
);

-- TRANSACCIONES DE CHISPAS
create table chispas_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users on delete cascade,
  amount int not null, -- positivo = ganó, negativo = gastó
  reason text not null, -- 'login_daily' | 'match' | 'win_game' | 'purchase' | 'gift_sent'
  reference_id uuid,
  created_at timestamp default now()
);

-- REPORTES
create table reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references users on delete cascade,
  reported_user_id uuid references users on delete cascade,
  reason text not null, -- 'inappropriate' | 'harassment' | 'spam' | 'minor'
  context text, -- room_id o match_id
  reviewed boolean default false,
  action_taken text,
  created_at timestamp default now()
);

-- PUSH SUBSCRIPTIONS
create table push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users on delete cascade,
  onesignal_id text,
  fcm_token text,
  platform text not null, -- 'web' | 'android'
  active boolean default true,
  created_at timestamp default now()
);

-- NOTIFICACIONES IN-APP
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users on delete cascade,
  type text not null, -- 'match' | 'like' | 'message' | 'gift' | 'milestone'
  title text not null,
  body text not null,
  data jsonb,
  read boolean default false,
  created_at timestamp default now()
);
```

### RLS (Row Level Security)

```sql
-- Patrón base — mismo approach que Nervia
alter table users enable row level security;
alter table rooms enable row level security;
alter table messages enable row level security;
alter table likes enable row level security;
alter table matches enable row level security;
alter table private_messages enable row level security;

-- Helper function
create or replace function get_user_id()
returns uuid language sql security definer
as $$ select auth.uid() $$;

-- Ejemplos de políticas
create policy "users can read all profiles"
  on users for select using (true);

create policy "users can update own profile"
  on users for update using (auth.uid() = id);

create policy "messages visible to room members"
  on messages for select using (
    exists (
      select 1 from room_members
      where room_id = messages.room_id
      and user_id = auth.uid()
    )
  );

create policy "private messages visible to match parties"
  on private_messages for select using (
    exists (
      select 1 from matches
      where id = private_messages.match_id
      and (user1_id = auth.uid() or user2_id = auth.uid())
    )
  );
```

---

## 🎮 Edge Functions

### 1. game-action
Maneja todas las transiciones del juego Spy.

```
POST /functions/v1/game-action
Body: { gameId, action, payload, userId }

Actions:
  'start_game'    → asigna roles, selecciona palabra
  'submit_hint'   → guarda pista del turno
  'submit_vote'   → registra voto
  'submit_guess'  → intento del spy de adivinar
  'timer_expired' → transición automática de fase
```

**Estado del juego (games.state jsonb):**
```json
{
  "status": "waiting|hints|discussion|voting|spy_guess|finished",
  "word": "playa",
  "round": 1,
  "max_rounds": 2,
  "turn_order": ["uuid1", "uuid2", "uuid3"],
  "current_turn_index": 0,
  "turn_deadline": "ISO timestamp",
  "roles": { "uuid1": "civil", "uuid2": "spy" },
  "hints": { "uuid1": ["pista ronda 1", "pista ronda 2"] },
  "votes": { "uuid1": "uuid2" },
  "spy_guess": null,
  "winner": null,
  "started_at": "ISO timestamp"
}
```

### 2. paypal-webhook
Recibe confirmaciones de pago de PayPal.

```
POST /functions/v1/paypal-webhook
Headers: { PayPal-Transmission-Sig: ... }

Acciones:
  → Verificar firma del webhook
  → Actualizar payments.status = 'completed'
  → Sumar chispas al usuario
  → Crear chispas_transaction
  → Enviar notificación in-app
```

### 3. match-notify
Se dispara cuando se detecta un match mutuo.

```
Trigger: after insert on likes
  → Verificar si existe like inverso
  → Si sí → crear registro en matches
  → Enviar push notification a ambos usuarios
  → Crear notification in-app para ambos
  → Otorgar chispas por match (+50 c/u)
```

---

## 💰 Sistema de Chispas

**Regla crítica:** `chispas` es el saldo actual (sube y baja). `total_chispas` es el histórico acumulado (solo sube, define el nivel de llama).

```typescript
// Nivel de llama basado en total_chispas
function getFlameLevel(totalChispas: number) {
  if (totalChispas < 500)   return { level: 1, name: 'Chispa',   icon: '🕯️' }
  if (totalChispas < 2000)  return { level: 2, name: 'Brasas',   icon: '🔥' }
  if (totalChispas < 5000)  return { level: 3, name: 'Llama',    icon: '🌋' }
  if (totalChispas < 10000) return { level: 4, name: 'Incendio', icon: '⚡' }
  return                           { level: 5, name: 'Candela',  icon: '💫' }
}

// Ganancias
const CHISPAS_REWARDS = {
  login_daily:    10,
  complete_game:  15,
  win_game:       25,
  match:          50,
  send_fire:      5,
  invite_friend:  100,
  streak_7:       150,
  streak_30:      500,
}

// Costos de regalos
const GIFT_COSTS = {
  wink: 0,       // 😉 gratis
  flower: 0,     // 🌸 gratis
  rose: 40,      // 🌹
  kiss: 80,      // 💋
  chocolate: 150,// 🍫
  heart: 250,    // 💖
  champagne: 400,// 🥂
  crown: 700,    // 👑
}
```

---

## 💳 Pagos (PayPal)

**Packs de chispas:**
```typescript
const CHISPAS_PACKS = [
  { id: 'pack_250',  chispas: 250,  price_usd: 1.99 },
  { id: 'pack_700',  chispas: 700,  price_usd: 4.99 }, // más popular
  { id: 'pack_1600', chispas: 1600, price_usd: 9.99 },
  { id: 'pack_4000', chispas: 4000, price_usd: 19.99 },
]

// Paywall único MVP
const PAYWALL_LIKES = { price_usd: 2.99, product: 'paywall_likes' }
```

**Flujo de pago:**
```
Frontend → crea PayPal Order via API
        → redirige a PayPal Checkout
        → PayPal confirma → webhook a Edge Function
        → Edge Function → suma chispas → notifica usuario
```

**Variables de entorno necesarias:**
```
PAYPAL_CLIENT_ID=
PAYPAL_CLIENT_SECRET=
PAYPAL_WEBHOOK_ID=
PAYPAL_MODE=sandbox|live
```

---

## 📱 Capacitor (Android)

**Config:** `capacitor.config.ts`
```typescript
import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ruletmatch.app',
  appName: 'RuletMatch',
  webDir: 'dist',
  server: { androidScheme: 'https' },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert']
    },
    SplashScreen: {
      launchShowDuration: 2000,
      backgroundColor: '#08080E',
      splashFullScreen: true,
    }
  }
};
```

**Plugins instalados:**
```
@capacitor/android
@capacitor/push-notifications  → FCM nativo
@capacitor/camera              → foto de perfil
@capacitor/haptics             → vibración en match
@capacitor/status-bar          → barra oscura
@capacitor/splash-screen       → splash al abrir
```

**Detección de plataforma:**
```typescript
import { Capacitor } from '@capacitor/core'

export const isAndroid = Capacitor.getPlatform() === 'android'
export const isWeb = Capacitor.getPlatform() === 'web'
export const isNative = Capacitor.isNativePlatform()
```

**Build flow:**
```bash
npm run build
npx cap sync
# Abrir Android Studio → Build → Generate Signed APK
```

---

## 🔔 Notificaciones

**Web (PWA):** OneSignal
```typescript
// src/lib/onesignal.ts
import OneSignal from 'react-onesignal'

export const initOneSignal = () => {
  OneSignal.init({
    appId: import.meta.env.VITE_ONESIGNAL_APP_ID,
    notifyButton: { enable: false },
  })
}

// Pedir permiso SOLO después del primer match
export const requestPermissionAfterMatch = () => {
  OneSignal.showSlidedownPrompt()
}
```

**Android nativo:** Firebase Cloud Messaging
```typescript
// src/lib/pushNative.ts
import { PushNotifications } from '@capacitor/push-notifications'

export const initPushNative = async (userId: string) => {
  await PushNotifications.requestPermissions()
  await PushNotifications.register()

  PushNotifications.addListener('registration', async ({ value: token }) => {
    // Guardar FCM token en Supabase
    await supabase.from('push_subscriptions').upsert({
      user_id: userId,
      fcm_token: token,
      platform: 'android'
    })
  })
}
```

**Notificación killer de retención:**
```
"👀 Valeria está en sala ahora"
→ Cuando alguien que te dio like entra a una sala
→ CTR más alto de todas las notificaciones
→ Trigger: insert en room_members WHERE user existe en likes.to_user_id
```

---

## 🛡️ Moderación

```typescript
// Reglas en sala (enforced en frontend + DB)
const ROOM_RULES = {
  maxCharsPerMessage: 300,
  maxMessagesPerMinute: 20,
  allowImages: false,        // SOLO texto en sala pública
  allowLinks: false,
}

// Reglas en chat privado
const PRIVATE_CHAT_RULES = {
  allowImages: true,         // Solo entre matches confirmados
  allowLinks: false,
  maxMessagesPerMinute: 60,
}

// Ban automático
const BAN_RULES = {
  reportsFor48hBan: 5,       // 5 reportes → ban 48hs automático
  reportsForFlag: 3,         // 3 reportes → flag para revisión manual
}
```

---

## 🌐 Variables de entorno

```
# .env.local
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_ONESIGNAL_APP_ID=
VITE_PAYPAL_CLIENT_ID=
VITE_APP_URL=https://ruletmatch.com

# Supabase Edge Functions Secrets (panel de Supabase)
PAYPAL_CLIENT_SECRET=
PAYPAL_WEBHOOK_ID=
PAYPAL_MODE=sandbox
FCM_SERVER_KEY=
ONESIGNAL_API_KEY=
ONESIGNAL_APP_ID=
```

---

## 🚀 Deploy

**Web:**
```
GitHub repo → Vercel auto-deploy desde main
Branch: main → producción
Branch: dev  → preview
```

**Android:**
```
npm run build → npx cap sync → Android Studio → APK
APK disponible en: ruletmatch.com/download
```

---

## ⚠️ Reglas críticas del proyecto

1. **NUNCA** usar `.single()` en Supabase — siempre `.maybeSingle()`
2. **NUNCA** confiar en el cliente para operaciones de chispas — siempre Edge Function
3. **NUNCA** mostrar la palabra del juego en el cliente antes de que el juego empiece
4. **SIEMPRE** verificar `banned = false` antes de permitir acceder a salas
5. **SIEMPRE** verificar `age >= 18` en el onboarding server-side
6. **NUNCA** mencionar "citas", "dating", "adultos" en UI visible o meta tags
7. **SIEMPRE** usar transacciones atómicas en Edge Functions para operaciones de chispas
8. **NUNCA** subir `.env.local` al repositorio
9. Las salas sin actividad por 30 minutos se archivan (`is_active = false`)
10. El estado del juego (`games.state`) solo se modifica desde Edge Functions

---

## 📋 Estado del proyecto

**Fase actual:** Pre-desarrollo — diseño y arquitectura completa
**Próximo paso:** Scaffold inicial del proyecto
**MVP timeline:** 6 semanas
**Repositorio:** Por crear en GitHub

### Checklist de setup:
- [ ] Crear repo GitHub: ruletmatch
- [ ] Crear proyecto Supabase (sa-east-1)
- [ ] Crear cuenta PayPal Business
- [ ] Crear proyecto Firebase (para FCM)
- [ ] Crear cuenta OneSignal
- [ ] Configurar Vercel → GitHub
- [ ] Registrar dominio ruletmatch.com
- [ ] Scaffold inicial con Vite + React + Tailwind + Capacitor

---

*Última actualización: Abril 2026*
*Generado en base al análisis /godmode ×2 + 8 decisiones técnicas*
