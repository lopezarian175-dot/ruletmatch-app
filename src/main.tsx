import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'

// OneSignal — solo si la variable de entorno está presente
if (import.meta.env.VITE_ONESIGNAL_APP_ID) {
  import('react-onesignal').then(({ default: OneSignal }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    OneSignal.init({
      appId: import.meta.env.VITE_ONESIGNAL_APP_ID as string,
      allowLocalhostAsSecureOrigin: true,
    } as any).catch(() => {
      // OneSignal puede fallar en dev si no hay HTTPS — ignorar
    })
  }).catch(() => {})
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
