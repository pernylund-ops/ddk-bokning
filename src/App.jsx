import { useState } from 'react'
import { Calendar, Music, Users, ArrowRight, ArrowLeft, Lock } from 'lucide-react'
import { CalendarBooking } from './components/CalendarBooking'
import { AdminLogin } from './components/AdminLogin'
import logo from './assets/logo.png'

function App() {
  const [view, setView] = useState('home') // 'home' | 'booking'
  const [adminUser, setAdminUser] = useState(null)
  const [showAdminLogin, setShowAdminLogin] = useState(false)

  const handleAdminLogout = () => {
    setAdminUser(null)
    alert('Utloggad')
  }

  return (
    <div className="container">
      <header style={{ textAlign: 'center', margin: '3rem 0' }}>
        <img src={logo} alt="Delsbo Dansklubb" className="header-logo" />
        <h1 style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>
          Delsbo Dansklubb
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.2rem' }}>
          Bokningssystem för medlemmar
        </p>
      </header>

      {view === 'home' ? (
        <main className="grid-cards" style={{ justifyContent: 'center', display: 'flex' }}>
          {/* Booking Card */}
          <div className="card" style={{ maxWidth: '600px', width: '100%' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
              <Calendar size={32} color="var(--primary)" />
              <h2>Boka Lokalen</h2>
            </div>
            <p style={{ color: 'var(--text-muted)', marginBottom: '2rem' }}>
              Se lediga tider i kalendern och boka din träningstid.
            </p>
            <button
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => setView('booking')}
            >
              Till Bokningskalendern <ArrowRight size={18} />
            </button>
          </div>
        </main>
      ) : (
        <main>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
            <button
              className="btn btn-outline"
              onClick={() => setView('home')}
            >
              <ArrowLeft size={18} /> Tillbaka
            </button>

            {adminUser && (
              <div style={{ background: '#DC2626', color: 'white', padding: '0.5rem 1rem', borderRadius: '20px', fontSize: '0.9rem' }}>
                Inloggad som Admin
              </div>
            )}
          </div>

          <CalendarBooking
            isAdmin={!!adminUser}
            onBack={() => setView('home')}
          />
        </main>
      )}

      <footer style={{ textAlign: 'center', marginTop: '4rem', color: 'var(--text-muted)', paddingBottom: '2rem' }}>
        <p>&copy; {new Date().getFullYear()} DDK. Built for dancers.</p>
        <div style={{ marginTop: '1rem' }}>
          {adminUser ? (
            <button onClick={handleAdminLogout} style={{ background: 'none', border: 'none', color: '#DC2626', cursor: 'pointer', textDecoration: 'underline' }}>
              Logga ut Admin
            </button>
          ) : (
            <button onClick={() => setShowAdminLogin(true)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px', margin: '0 auto' }}>
              <Lock size={12} /> Admin
            </button>
          )}
        </div>
      </footer>

      {showAdminLogin && (
        <AdminLogin
          onLogin={(user) => {
            setAdminUser(user)
            setShowAdminLogin(false)
          }}
          onClose={() => setShowAdminLogin(false)}
        />
      )}
    </div>
  )
}

export default App
