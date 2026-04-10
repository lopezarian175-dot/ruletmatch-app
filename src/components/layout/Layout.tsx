import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'

export default function Layout() {
  return (
    <div className="h-full w-full flex flex-col bg-brand-dark overflow-hidden">
      {/* Contenido principal */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden">
        <Outlet />
      </main>

      {/* Bottom navigation */}
      <Navbar />
    </div>
  )
}
