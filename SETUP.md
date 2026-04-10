# RuletMatch — Setup Guide

## Prerrequisitos

- Node.js 18+
- Android Studio instalado
- Git configurado
- Cuentas: Supabase, Vercel, PayPal Business, Firebase, OneSignal

---

## 1. Crear el proyecto

```bash
# Clonar / crear carpeta
mkdir ruletmatch-app && cd ruletmatch-app

# Copiar todos los archivos del scaffold a esta carpeta

# Instalar dependencias
npm install

# Inicializar Capacitor
npx cap init ruletmatch-app com.ruletmatch.app --web-dir dist

# Agregar Android
npx cap add android
```

---

## 2. Configurar Supabase

1. Ir a [app.supabase.com](https://app.supabase.com) → New Project
2. Nombre: `ruletmatch`, Región: `South America (São Paulo)` 
3. Copiar `Project URL` y `anon key` 
4. Ir a SQL Editor → pegar y ejecutar `supabase/schema.sql` 
5. En Edge Functions Secrets agregar:
   ```
   PAYPAL_CLIENT_SECRET=...
   PAYPAL_WEBHOOK_ID=...
   PAYPAL_MODE=sandbox
   FCM_SERVER_KEY=...
   ```

---

## 3. Configurar Firebase (FCM para Android)

1. Ir a [console.firebase.google.com](https://console.firebase.google.com)
2. New Project → `ruletmatch` 
3. Add Android app → package: `com.ruletmatch.app` 
4. Descargar `google-services.json` 
5. Copiar a `android/app/google-services.json` 

---

## 4. Configurar OneSignal (push web)

1. Ir a [onesignal.com](https://onesignal.com) → New App
2. Nombre: `RuletMatch Web` 
3. Platform: Web Push
4. Copiar `App ID` 

---

## 5. Crear .env.local

```bash
cp .env.local.example .env.local
# Llenar con los valores reales
```

---

## 6. Desplegar Edge Functions

```bash
# Instalar Supabase CLI
npm install -g supabase

# Login
supabase login

# Link al proyecto
supabase link --project-ref TU_PROJECT_REF

# Deploy functions
supabase functions deploy game-action
supabase functions deploy paypal-webhook
```

---

## 7. Configurar Vercel

1. Ir a [vercel.com](https://vercel.com) → New Project
2. Importar desde GitHub → `ruletmatch-app` 
3. En Environment Variables agregar las mismas que en `.env.local` 
4. Deploy

---

## 8. Build Android

```bash
# Build web
npm run build

# Sync a Capacitor
npx cap sync

# Abrir Android Studio
npx cap open android
```

En Android Studio:
- `Build → Generate Signed APK` 
- Crear keystore si no tenés
- Guardar el APK en `android/app/release/` 

---

## 9. Configurar webhook de PayPal

1. Ir a [developer.paypal.com](https://developer.paypal.com)
2. My Apps → Tu app → Webhooks
3. URL: `https://TU_SUPABASE_URL/functions/v1/paypal-webhook` 
4. Evento: `PAYMENT.CAPTURE.COMPLETED` 
5. Copiar Webhook ID → agregar a Supabase Secrets

---

## Scripts útiles

```bash
npm run dev          # Desarrollo web local
npm run build        # Build producción
npm run sync         # Build + sync Capacitor
npm run android      # Build + abrir Android Studio
```

---

## Estructura de branches

```
main  → producción (Vercel auto-deploy)
dev   → desarrollo (Vercel preview)
```
