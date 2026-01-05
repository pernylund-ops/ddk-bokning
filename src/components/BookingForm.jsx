import { useState } from 'react'
import { supabase } from '../supabaseClient'
import { Calendar, Clock, User, Mail, Send } from 'lucide-react'

export function BookingForm({ onSuccess }) {
    const [loading, setLoading] = useState(false)
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        date: '',
        time: '',
        message: ''
    })

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value })
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setLoading(true)

        try {
            const { error } = await supabase
                .from('bookings')
                .insert([
                    {
                        customer_name: formData.name,
                        customer_email: formData.email,
                        booking_date: formData.date,
                        booking_time: formData.time,
                        message: formData.message
                    }
                ])

            if (error) throw error

            onSuccess()
            setFormData({ name: '', email: '', date: '', time: '', message: '' })
            alert('Tack för din bokning! Vi återkommer snart.')
        } catch (error) {
            console.error('Error:', error)
            alert('Något gick fel vid bokningen. Försök igen.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="glass-card" style={{ maxWidth: '500px', margin: '0 auto' }}>
            <h2 style={{ marginBottom: '1.5rem', textAlign: 'center' }}>Boka Tid</h2>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {/* Name Input */}
                <div className="input-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <User size={18} color="var(--primary)" /> Namn
                    </label>
                    <input
                        required
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        style={inputStyle}
                        placeholder="Ditt Namn"
                    />
                </div>

                {/* Email Input */}
                <div className="input-group">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <Mail size={18} color="var(--primary)" /> E-post
                    </label>
                    <input
                        required
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        style={inputStyle}
                        placeholder="din@email.com"
                    />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                    {/* Date Input */}
                    <div className="input-group">
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                            <Calendar size={18} color="var(--secondary)" /> Datum
                        </label>
                        <input
                            required
                            type="date"
                            name="date"
                            value={formData.date}
                            onChange={handleChange}
                            style={inputStyle}
                        />
                    </div>

                    {/* Time Input */}
                    <div className="input-group">
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                            <Clock size={18} color="var(--secondary)" /> Tid
                        </label>
                        <input
                            required
                            type="time"
                            name="time"
                            value={formData.time}
                            onChange={handleChange}
                            style={inputStyle}
                        />
                    </div>
                </div>

                <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={loading}
                    style={{ marginTop: '1rem' }}
                >
                    {loading ? 'Skickar...' : <>Skicka Bokning <Send size={18} /></>}
                </button>
            </div>
        </form>
    )
}

const inputStyle = {
    width: '100%',
    padding: '0.8rem',
    borderRadius: '8px',
    border: '1px solid var(--border-glass)',
    background: 'rgba(255, 255, 255, 0.05)',
    color: 'white',
    fontSize: '1rem',
    outline: 'none',
    boxSizing: 'border-box' // Fixes padding issues
}
