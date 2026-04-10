export default function Splash() {
  return (
    <div className="h-full flex flex-col items-center justify-center bg-brand-dark gap-6">
      <div className="text-8xl animate-spin" style={{ animationDuration: '6s' }}>🎰</div>
      <h1 className="font-display text-5xl tracking-widest text-gradient">RuletMatch</h1>
      <p className="text-brand-muted text-sm tracking-widest uppercase">Jugá · Conectá · Matcheá</p>
      <button className="gradient-red text-white font-bold px-10 py-4 rounded-2xl text-sm mt-4 shadow-lg shadow-brand-red/30">
        Crear cuenta →
      </button>
    </div>
  )
}
