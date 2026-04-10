import React from 'react'

// Placeholder pages — reemplazar con implementación real

const Placeholder = ({ name }: { name: string }) => (
  <div className="h-full flex items-center justify-center">
    <p className="text-brand-muted font-display text-2xl tracking-widest">{name}</p>
  </div>
)

export const Onboarding  = () => <Placeholder name="ONBOARDING" />
export const Lobby       = () => <Placeholder name="LOBBY" />
export const Room        = () => <Placeholder name="SALA" />
export const Match       = () => <Placeholder name="MATCH 💘" />
export const Chat        = () => <Placeholder name="CHAT PRIVADO" />
export const Profile     = () => <Placeholder name="PERFIL" />
export const MyProfile   = () => <Placeholder name="MI PERFIL" />
export const WhoLikedMe  = () => <Placeholder name="QUIÉN TE GUSTÓ" />
export const NotFound    = () => <Placeholder name="404" />
