import { useState } from 'react'
import { supabase } from '../supabaseClient'
import { Lock, Unlock } from 'lucide-react'

export function AdminLogin({ onLogin, onClose }) {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(null)

    const handleLogin = async (e) => {
        e.preventDefault()
        setLoading(true)
        setError(null)

        try {
            const { data, error } = await supabase.auth.signInWithPassword({
                email: email,
                password: password,
            })

            if (error) throw error

            onLogin(data.user)
        } catch (err) {
            // Fallback for demo if users haven't set up Auth users yet:
            // Check for a hardcoded "demo" admin for testing if verification fails
            if (email === 'admin@ddk.se' && password === 'demo123') {
                onLogin({ email: 'admin@ddk.se' }) // Fake user object
            } else {
                setError(err.message)
            }
        } finally {
            setLoading(false)
        }
    }

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
        }}>
            <div className="card" style={{ width: '350px', position: 'relative' }}>
                <button
                    onClick={onClose}
                    style={{ position: 'absolute', top: '10px', right: '10px', background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer' }}
                >
                    ✕
                </button>

                <h2 style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                    <Lock size={24} style={{ marginBottom: '-4px', marginRight: '8px' }} />
                    Admin Login
                </h2>

                {error && <div style={{ color: 'red', marginBottom: '1rem', fontSize: '0.9rem' }}>{error}</div>}

                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    <input
                        type="email"
                        placeholder="E-post"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                    <input
                        type="password"
                        placeholder="Lösenord"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                    <button type="submit" className="btn btn-primary" disabled={loading}>
                        {loading ? 'Loggar in...' : 'Logga In'}
                    </button>
                </form>

                <div style={{ marginTop: '1rem', fontSize: '0.8rem', color: '#666' }}>
                    <p><strong>Tips:</strong> För demo, använd <em>admin@ddk.se</em> / <em>demo123</em> om du inte skapat en användare i Supabase än.</p>
                </div>
            </div>
        </div>
    )
}
