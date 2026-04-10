import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { useUserStore } from '@/stores/userStore'
import type { User } from '@/types'

type Gender = 'male' | 'female' | 'other'
type LookingFor = 'casual' | 'friends'

export default function Onboarding() {
  const navigate = useNavigate()
  const { setUser } = useUserStore()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [step, setStep] = useState(1)

  // Step 1
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null)
  const [username, setUsername] = useState('')
  const [age, setAge] = useState('')
  const [gender, setGender] = useState<Gender | null>(null)

  // Step 2
  const [lookingFor, setLookingFor] = useState<LookingFor | null>(null)
  const [tosAccepted, setTosAccepted] = useState(false)

  // UI
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const step1Valid =
    username.trim().length >= 2 &&
    Number(age) >= 18 &&
    Number(age) <= 99 &&
    gender !== null

  const step2Valid = lookingFor !== null && tosAccepted

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarFile(file)
    const prev = URL.createObjectURL(file)
    setAvatarPreview(prev)
  }

  const handleNext = () => {
    if (step1Valid) {
      setError(null)
      setStep(2)
    }
  }

  const handleSubmit = async () => {
    if (!step2Valid || isSubmitting) return
    setIsSubmitting(true)
    setError(null)

    try {
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) throw new Error('No hay sesión activa. Volvé a iniciar sesión.')

      let avatar_url: string | null = null

      if (avatarFile) {
        const ext = avatarFile.name.split('.').pop() ?? 'jpg'
        const path = `${authUser.id}.${ext}`
        const { error: uploadError } = await supabase.storage
          .from('avatars')
          .upload(path, avatarFile, { upsert: true })

        if (uploadError) {
          console.error('Avatar upload error:', uploadError)
          // Continuar sin avatar en lugar de bloquear el registro
        } else {
          const { data: { publicUrl } } = supabase.storage
            .from('avatars')
            .getPublicUrl(path)
          avatar_url = publicUrl
        }
      }

      const { data, error: insertError } = await supabase
        .from('users')
        .insert({
          id: authUser.id,
          username: username.trim(),
          age: Number(age),
          gender: gender!,
          looking_for: lookingFor!,
          avatar_url,
          tos_accepted_at: new Date().toISOString(),
        })
        .select()
        .maybeSingle()

      if (insertError) {
        if (insertError.code === '23505') {
          throw new Error('Ese nombre de usuario ya está en uso. Elegí otro.')
        }
        throw insertError
      }

      if (!data) throw new Error('Error al crear el perfil. Intentá de nuevo.')

      setUser(data as unknown as User)
      navigate('/', { replace: true })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Ocurrió un error. Intentá de nuevo.'
      setError(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="h-full w-full overflow-y-auto flex flex-col"
      style={{ background: '#08080E' }}
    >
      {/* Progress bar */}
      <div className="w-full px-6 pt-12 safe-top flex-shrink-0">
        <div className="flex gap-2 mb-8">
          {[1, 2].map((s) => (
            <div
              key={s}
              className="h-1 flex-1 rounded-full overflow-hidden"
              style={{ background: 'rgba(255,255,255,0.08)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: step >= s ? '100%' : '0%',
                  background: 'linear-gradient(90deg, #FF2442, #FF6B2B)',
                }}
              />
            </div>
          ))}
        </div>

        <p className="text-xs font-medium tracking-widest uppercase mb-1"
          style={{ color: '#FF2442' }}>
          Paso {step} de 2
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 px-6 pb-8">
        {step === 1 ? <Step1 /> : <Step2 />}
      </div>
    </div>
  )

  function Step1() {
    return (
      <div className="animate-fadeUp">
        <h1
          className="font-display text-5xl mb-1 leading-none"
          style={{ color: '#E2E2F0', letterSpacing: '0.02em' }}
        >
          TU PERFIL
        </h1>
        <p className="text-sm mb-8" style={{ color: '#5A5A72' }}>
          Así te van a ver en las salas
        </p>

        {/* Avatar upload */}
        <div className="flex justify-center mb-8">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="relative group"
            aria-label="Subir foto de perfil"
          >
            <div
              className="w-24 h-24 rounded-full flex items-center justify-center overflow-hidden transition-all duration-200"
              style={{
                background: avatarPreview ? 'transparent' : 'rgba(255,255,255,0.05)',
                border: '2px solid rgba(255,36,66,0.4)',
                boxShadow: avatarPreview ? '0 0 20px rgba(255,36,66,0.25)' : 'none',
              }}
            >
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-4xl">😊</span>
              )}
            </div>
            {/* Edit overlay */}
            <div
              className="absolute inset-0 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200"
              style={{ background: 'rgba(0,0,0,0.5)' }}
            >
              <span className="text-white text-xs font-semibold">Cambiar</span>
            </div>
            {/* Camera badge */}
            <div
              className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center text-sm"
              style={{ background: 'linear-gradient(135deg, #FF2442, #FF6B2B)' }}
            >
              📷
            </div>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        {/* Username */}
        <div className="mb-4">
          <label className="block text-xs font-semibold uppercase tracking-widest mb-2"
            style={{ color: '#5A5A72' }}>
            Nombre
          </label>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Tu nombre o apodo"
            maxLength={30}
            className="w-full px-4 py-3.5 rounded-xl text-sm font-medium outline-none transition-all duration-200"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#E2E2F0',
            }}
            onFocus={(e) => {
              e.target.style.border = '1px solid rgba(255,36,66,0.5)'
              e.target.style.background = 'rgba(255,36,66,0.04)'
            }}
            onBlur={(e) => {
              e.target.style.border = '1px solid rgba(255,255,255,0.08)'
              e.target.style.background = 'rgba(255,255,255,0.05)'
            }}
          />
        </div>

        {/* Age */}
        <div className="mb-6">
          <label className="block text-xs font-semibold uppercase tracking-widest mb-2"
            style={{ color: '#5A5A72' }}>
            Edad
          </label>
          <input
            type="number"
            value={age}
            onChange={(e) => setAge(e.target.value)}
            placeholder="18+"
            min={18}
            max={99}
            className="w-full px-4 py-3.5 rounded-xl text-sm font-medium outline-none transition-all duration-200"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#E2E2F0',
            }}
            onFocus={(e) => {
              e.target.style.border = '1px solid rgba(255,36,66,0.5)'
              e.target.style.background = 'rgba(255,36,66,0.04)'
            }}
            onBlur={(e) => {
              e.target.style.border = '1px solid rgba(255,255,255,0.08)'
              e.target.style.background = 'rgba(255,255,255,0.05)'
            }}
          />
          {age && Number(age) < 18 && (
            <p className="text-xs mt-1.5" style={{ color: '#FF2442' }}>
              Debés tener al menos 18 años
            </p>
          )}
        </div>

        {/* Gender */}
        <div className="mb-8">
          <label className="block text-xs font-semibold uppercase tracking-widest mb-3"
            style={{ color: '#5A5A72' }}>
            Género
          </label>
          <div className="grid grid-cols-3 gap-3">
            {[
              { value: 'male' as Gender,   label: 'Hombre', emoji: '👨' },
              { value: 'female' as Gender, label: 'Mujer',  emoji: '👩' },
              { value: 'other' as Gender,  label: 'Otro',   emoji: '⚧' },
            ].map((g) => (
              <button
                key={g.value}
                type="button"
                onClick={() => setGender(g.value)}
                className="flex flex-col items-center gap-1.5 py-3.5 rounded-xl transition-all duration-200"
                style={{
                  background: gender === g.value
                    ? 'rgba(255,36,66,0.12)'
                    : 'rgba(255,255,255,0.04)',
                  border: gender === g.value
                    ? '1px solid rgba(255,36,66,0.5)'
                    : '1px solid rgba(255,255,255,0.07)',
                  boxShadow: gender === g.value
                    ? '0 0 16px rgba(255,36,66,0.15)'
                    : 'none',
                }}
              >
                <span className="text-2xl">{g.emoji}</span>
                <span
                  className="text-xs font-semibold"
                  style={{ color: gender === g.value ? '#FF2442' : '#5A5A72' }}
                >
                  {g.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Next button */}
        <button
          type="button"
          onClick={handleNext}
          disabled={!step1Valid}
          className="w-full py-4 rounded-2xl font-bold text-base transition-all duration-200"
          style={{
            background: step1Valid
              ? 'linear-gradient(135deg, #FF2442, #FF6B2B)'
              : 'rgba(255,255,255,0.06)',
            color: step1Valid ? '#fff' : '#5A5A72',
            boxShadow: step1Valid ? '0 4px 20px rgba(255,36,66,0.35)' : 'none',
            cursor: step1Valid ? 'pointer' : 'not-allowed',
          }}
        >
          Siguiente →
        </button>
      </div>
    )
  }

  function Step2() {
    return (
      <div className="animate-fadeUp">
        <h1
          className="font-display text-5xl mb-1 leading-none"
          style={{ color: '#E2E2F0', letterSpacing: '0.02em' }}
        >
          ¿QUÉ BUSCÁS?
        </h1>
        <p className="text-sm mb-8" style={{ color: '#5A5A72' }}>
          Solo vos lo sabés — esto no se muestra en tu perfil
        </p>

        {/* Intent selection */}
        <div className="flex flex-col gap-4 mb-8">
          {[
            {
              value: 'casual' as LookingFor,
              emoji: '🔥',
              title: 'Encuentros casuales',
              desc: 'Conocer gente, pasarla bien, ver qué pasa',
            },
            {
              value: 'friends' as LookingFor,
              emoji: '🤝',
              title: 'Nuevas amistades',
              desc: 'Ampliar el círculo, sumar personas copadas',
            },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setLookingFor(opt.value)}
              className="w-full flex items-center gap-4 px-5 py-5 rounded-2xl text-left transition-all duration-200"
              style={{
                background: lookingFor === opt.value
                  ? 'rgba(255,36,66,0.1)'
                  : 'rgba(255,255,255,0.03)',
                border: lookingFor === opt.value
                  ? '1.5px solid rgba(255,36,66,0.55)'
                  : '1.5px solid rgba(255,255,255,0.07)',
                boxShadow: lookingFor === opt.value
                  ? '0 0 24px rgba(255,36,66,0.15)'
                  : 'none',
              }}
            >
              <span className="text-3xl flex-shrink-0">{opt.emoji}</span>
              <div className="flex-1 min-w-0">
                <p
                  className="font-bold text-sm mb-0.5"
                  style={{ color: lookingFor === opt.value ? '#FF2442' : '#E2E2F0' }}
                >
                  {opt.title}
                </p>
                <p className="text-xs leading-snug" style={{ color: '#5A5A72' }}>
                  {opt.desc}
                </p>
              </div>
              {/* Radio indicator */}
              <div
                className="w-5 h-5 rounded-full flex-shrink-0 flex items-center justify-center transition-all"
                style={{
                  border: lookingFor === opt.value
                    ? '2px solid #FF2442'
                    : '2px solid rgba(255,255,255,0.15)',
                  background: lookingFor === opt.value
                    ? '#FF2442'
                    : 'transparent',
                }}
              >
                {lookingFor === opt.value && (
                  <div className="w-2 h-2 rounded-full bg-white" />
                )}
              </div>
            </button>
          ))}
        </div>

        {/* TOS checkbox */}
        <button
          type="button"
          onClick={() => setTosAccepted(!tosAccepted)}
          className="w-full flex items-start gap-3 mb-8 text-left"
        >
          <div
            className="mt-0.5 w-5 h-5 rounded-md flex-shrink-0 flex items-center justify-center transition-all duration-200"
            style={{
              background: tosAccepted
                ? 'linear-gradient(135deg, #FF2442, #FF6B2B)'
                : 'rgba(255,255,255,0.05)',
              border: tosAccepted
                ? 'none'
                : '1.5px solid rgba(255,255,255,0.15)',
              boxShadow: tosAccepted ? '0 2px 8px rgba(255,36,66,0.4)' : 'none',
            }}
          >
            {tosAccepted && (
              <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                <path
                  d="M1 4L3.5 6.5L9 1"
                  stroke="white"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </div>
          <p className="text-sm leading-relaxed" style={{ color: '#8888A0' }}>
            Confirmo que tengo{' '}
            <span style={{ color: '#E2E2F0', fontWeight: 600 }}>18 años o más</span>
            {' '}y acepto los{' '}
            <span style={{ color: '#FF2442', fontWeight: 600 }}>términos de uso</span>
          </p>
        </button>

        {/* Error */}
        {error && (
          <div
            className="mb-5 px-4 py-3 rounded-xl text-sm font-medium"
            style={{
              background: 'rgba(255,36,66,0.1)',
              border: '1px solid rgba(255,36,66,0.25)',
              color: '#FF6B6B',
            }}
          >
            {error}
          </div>
        )}

        {/* Buttons */}
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => { setStep(1); setError(null) }}
            className="px-5 py-4 rounded-2xl font-semibold text-sm transition-all duration-200"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.08)',
              color: '#5A5A72',
            }}
          >
            ← Volver
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!step2Valid || isSubmitting}
            className="flex-1 py-4 rounded-2xl font-bold text-base transition-all duration-200 flex items-center justify-center gap-2"
            style={{
              background: step2Valid && !isSubmitting
                ? 'linear-gradient(135deg, #FF2442, #FF6B2B)'
                : 'rgba(255,255,255,0.06)',
              color: step2Valid && !isSubmitting ? '#fff' : '#5A5A72',
              boxShadow: step2Valid && !isSubmitting
                ? '0 4px 20px rgba(255,36,66,0.35)'
                : 'none',
              cursor: step2Valid && !isSubmitting ? 'pointer' : 'not-allowed',
            }}
          >
            {isSubmitting ? (
              <>
                <div
                  className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin"
                />
                Creando perfil...
              </>
            ) : (
              'Crear perfil 🎰'
            )}
          </button>
        </div>
      </div>
    )
  }
}
