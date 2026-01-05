import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import {
    startOfWeek, endOfWeek, addDays, format, addWeeks, subWeeks,
    isSameDay, parseISO, startOfMonth, endOfMonth,
    addMonths, subMonths, eachDayOfInterval, isSameMonth, getDay
} from 'date-fns'
import { sv } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, User, Trash2, Shield, Link as LinkIcon, RefreshCw, Upload } from 'lucide-react'
import ICAL from 'ical.js'

// Constants
const START_HOUR = 8
const END_HOUR = 22
const HOUR_HEIGHT = 60
const TOTAL_HEIGHT = (END_HOUR - START_HOUR) * HOUR_HEIGHT

export function CalendarBooking({ onBack, isAdmin }) {
    const [currentDate, setCurrentDate] = useState(new Date())
    const [viewMode, setViewMode] = useState('week') // 'week' | 'month'
    const [bookings, setBookings] = useState([])
    const [loading, setLoading] = useState(true)
    const [selectedSlot, setSelectedSlot] = useState(null)

    // iCal State
    const [icalUrl, setIcalUrl] = useState(localStorage.getItem('ddk_ical_url') || '')
    const [externalBookings, setExternalBookings] = useState([])
    const [showIcalSettings, setShowIcalSettings] = useState(false)
    const [icalLoading, setIcalLoading] = useState(false)
    const [debugLog, setDebugLog] = useState('')

    // Derived dates
    const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 })
    const monthStart = startOfMonth(currentDate)
    const monthEnd = endOfMonth(currentDate)

    // Fetch range depends on view
    const fetchStart = viewMode === 'week' ? weekStart : startOfWeek(monthStart, { weekStartsOn: 1 })
    const fetchEnd = viewMode === 'week' ? endOfWeek(weekStart, { weekStartsOn: 1 }) : endOfWeek(monthEnd, { weekStartsOn: 1 })

    useEffect(() => {
        fetchBookings()
        loadCachedIcal()
    }, [currentDate, viewMode])

    // Auto-fetch removed to avoid error logs on load.
    // User initiates fetch manually or uses file upload.

    function loadCachedIcal() {
        const cached = localStorage.getItem('ddk_ical_events')
        if (cached) {
            try {
                const parsed = JSON.parse(cached).map(e => ({
                    ...e,
                    start: new Date(e.start),
                    end: new Date(e.end)
                }))
                setExternalBookings(parsed)
            } catch (e) {
                console.error('Failed to load cached iCal', e)
            }
        }
    }

    async function fetchBookings() {
        setLoading(true)
        const { data, error } = await supabase
            .from('bookings')
            .select('*')
            .gte('booking_date', fetchStart.toISOString())
            .lte('booking_date', fetchEnd.toISOString())

        if (error) console.error('Error fetching bookings:', error)
        else setBookings(data || [])
        setLoading(false)
    }

    const parseAndSetEvents = (icalText) => {
        try {
            const jcalData = ICAL.parse(icalText)
            const comp = new ICAL.Component(jcalData)
            const vevents = comp.getAllSubcomponents('vevent')

            const parsedEvents = vevents.map(vevent => {
                const event = new ICAL.Event(vevent)
                return {
                    id: 'ical-' + event.uid,
                    title: event.summary,
                    start: event.startDate.toJSDate(),
                    end: event.endDate.toJSDate(),
                    isExternal: true
                }
            })

            setExternalBookings(parsedEvents)
            localStorage.setItem('ddk_ical_events', JSON.stringify(parsedEvents))
            setDebugLog(prev => prev + `\nLyckades! ${parsedEvents.length} event laddade.`)
            alert(`Klart! ${parsedEvents.length} aktiviteter inlästa.`)
        } catch (e) {
            throw new Error('Kunde inte läsa iCal-data: ' + e.message)
        }
    }

    const fetchIcal = async () => {
        if (!icalUrl) return;
        setIcalLoading(true)
        setDebugLog('Startar hämtning via nätverk...')

        try {
            // Fix URL protocol
            let targetUrl = icalUrl
            if (targetUrl.startsWith('webcal://')) targetUrl = targetUrl.replace('webcal://', 'https://')

            setDebugLog(prev => prev + '\nURL: ' + targetUrl)

            // Use AllOrigins JSON endpoint
            const proxyUrl = 'https://api.allorigins.win/get?url=' + encodeURIComponent(targetUrl)

            const response = await fetch(proxyUrl)
            if (!response.ok) throw new Error('Proxy Network Error: ' + response.status)

            const data = await response.json()
            if (!data.contents) throw new Error('Ingen data från proxy (contents saknas)')

            const text = data.contents
            setDebugLog(prev => prev + `\nData mottagen (${text.length} tecken).`)

            if (!text.includes('BEGIN:VCALENDAR')) {
                setDebugLog(prev => prev + `\nHeadercheck misslyckades. Start: "${text.substring(0, 50)}..."`)
                throw new Error('Svaret var inte en giltig kalenderfil. SportAdmin kan ha blockerat anropet.')
            }

            parseAndSetEvents(text)

        } catch (err) {
            console.error("iCal Fetch Error:", err)
            setDebugLog(prev => prev + '\nFEL: ' + err.message)
            alert('Kunde inte hämta via länk (troligen blockerat av SportAdmin). Prova att ladda upp filen manuellt istället!')
        } finally {
            setIcalLoading(false)
        }
    }

    const handleFileUpload = (e) => {
        const file = e.target.files[0]
        if (!file) return;

        setIcalLoading(true)
        setDebugLog('Läser in uppladdad fil...')

        const reader = new FileReader()
        reader.onload = (evt) => {
            try {
                const text = evt.target.result
                setDebugLog(prev => prev + `\nFil inläst (${text.length} tecken).`)
                parseAndSetEvents(text)
            } catch (err) {
                setDebugLog(prev => prev + '\nFEL: ' + err.message)
                alert('Fel vid läsning av fil.')
            } finally {
                setIcalLoading(false)
            }
        }
        reader.onerror = () => {
            setDebugLog(prev => prev + '\nFEL: Kunde inte läsa filen.')
            setIcalLoading(false)
            alert('Kunde inte läsa filen.')
        }
        reader.readAsText(file)
    }

    const handleDelete = async (id) => {
        if (!confirm('Är du säker på att du vill ta bort bokningen?')) return;
        const { error } = await supabase.from('bookings').delete().eq('id', id)
        if (error) alert('Kunde inte ta bort.')
        else fetchBookings()
    }

    const saveIcalUrl = () => {
        localStorage.setItem('ddk_ical_url', icalUrl)
        fetchIcal()
    }

    // --- Week View Helpers ---
    const getPosition = (start, end) => {
        // Input: Date objects or Time strings
        let startH, startM, endH, endM;

        if (typeof start === 'string') { // Our DB format "HH:MM"
            [startH, startM] = start.split(':').map(Number);
            [endH, endM] = end.split(':').map(Number);
        } else { // Date objects from iCal
            startH = start.getHours();
            startM = start.getMinutes();
            endH = end.getHours();
            endM = end.getMinutes();
        }

        // Clip to visible hours
        if (endH < START_HOUR) return null; // Ends before view
        if (startH >= END_HOUR) return null; // Starts after view

        const effStartH = Math.max(startH, START_HOUR)
        const effStartM = startH < START_HOUR ? 0 : startM

        const effEndH = Math.min(endH, END_HOUR)

        const startMinutes = (effStartH - START_HOUR) * 60 + effStartM
        // Effective duration for display
        const displayDuration = ((effEndH * 60 + endM) - (effStartH * 60 + effStartM))

        return {
            top: (startMinutes / 60) * HOUR_HEIGHT,
            height: (displayDuration / 60) * HOUR_HEIGHT
        }
    }

    const handleGridClick = (date, e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        const y = e.clientY - rect.top
        const hoursOffset = y / HOUR_HEIGHT
        const clickedHour = START_HOUR + Math.floor(hoursOffset)
        const clickedMinutes = Math.floor((hoursOffset % 1) * 60)
        const snappedMinutes = Math.round(clickedMinutes / 15) * 15
        const timeString = `${String(clickedHour).padStart(2, '0')}:${String(snappedMinutes === 60 ? 0 : snappedMinutes).padStart(2, '0')}`
        setSelectedSlot({ date, defaultStart: timeString, existingBooking: null })
    }

    const handleNavigate = (direction) => {
        if (viewMode === 'week') {
            setCurrentDate(d => direction === 'prev' ? subWeeks(d, 1) : addWeeks(d, 1))
        } else if (viewMode === 'day') {
            setCurrentDate(d => direction === 'prev' ? addDays(d, -1) : addDays(d, 1))
        } else {
            setCurrentDate(d => direction === 'prev' ? subMonths(d, 1) : addMonths(d, 1))
        }
    }

    return (
        <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
            {/* Header */}
            <div className="calendar-header">
                <div className="calendar-view-toggles">
                    <button className={`btn ${viewMode === 'day' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setViewMode('day')} title="Dagvy">
                        Dag
                    </button>
                    <button className={`btn ${viewMode === 'week' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setViewMode('week')} title="Veckovy">
                        Vecka
                    </button>
                    <button className={`btn ${viewMode === 'month' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setViewMode('month')} title="Månadsvy">
                        Månad
                    </button>
                </div>

                <div className="calendar-nav">
                    <button className="btn btn-outline" onClick={() => handleNavigate('prev')}>
                        <ChevronLeft size={20} />
                    </button>
                    <h2 className="calendar-title">
                        {viewMode === 'week'
                            ? `v.${format(weekStart, 'w', { locale: sv })} ${format(weekStart, 'MMMM', { locale: sv })}`
                            : viewMode === 'day'
                                ? format(currentDate, 'EEEE d MMMM', { locale: sv })
                                : format(currentDate, 'MMMM yyyy', { locale: sv })}
                    </h2>
                    <button className="btn btn-outline" onClick={() => handleNavigate('next')}>
                        <ChevronRight size={20} />
                    </button>

                </div>

                <div style={{ width: '100px', textAlign: 'right' }}>
                    {isAdmin && (
                        <button
                            className="btn btn-outline"
                            onClick={() => setShowIcalSettings(!showIcalSettings)}
                            title="Importera iCal"
                        >
                            <LinkIcon size={16} />
                        </button>
                    )}
                </div>
            </div>

            {/* Admin Settings Drawer */}
            {isAdmin && showIcalSettings && (
                <div style={{ padding: '1rem', background: '#f8f9fa', borderBottom: '1px solid var(--border-light)' }}>
                    <h4 style={{ margin: '0 0 0.5rem 0' }}>SportAdmin Koppling (iCal)</h4>

                    {/* Option 1: URL */}
                    <div style={{ marginBottom: '1rem' }}>
                        <label style={{ fontSize: '0.8rem', fontWeight: 'bold' }}>Alternativ A: Länk (Hämta)</label>
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '4px' }}>
                            <input
                                value={icalUrl}
                                onChange={e => setIcalUrl(e.target.value)}
                                placeholder="https://..."
                                style={{ flex: 1, padding: '0.5rem' }}
                            />
                            <button className="btn btn-primary" onClick={saveIcalUrl}>Hämta</button>
                        </div>
                    </div>

                    {/* Option 2: File Upload */}
                    <div>
                        <label style={{ fontSize: '0.8rem', fontWeight: 'bold' }}>Alternativ B: Ladda upp fil</label>
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '4px', alignItems: 'center' }}>
                            <label className="btn btn-outline" style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Upload size={16} /> Välj .ics-fil
                                <input type="file" accept=".ics,.ical" onChange={handleFileUpload} style={{ display: 'none' }} />
                            </label>
                            <span style={{ fontSize: '0.8rem', color: '#666' }}>Ladda ner filen från SportAdmin och välj den här om länken krånglar.</span>
                        </div>
                    </div>

                    {/* Help Section */}
                    <div style={{ marginTop: '1.5rem', borderTop: '1px solid #ddd', paddingTop: '1rem' }}>
                        <h5 style={{ margin: '0 0 0.5rem 0' }}>Hur gör jag? 🧐</h5>
                        <ol style={{ fontSize: '0.8rem', color: '#555', paddingLeft: '1.2rem', lineHeight: '1.4' }}>
                            <li>Gå till <strong>SportAdmin</strong> (MedlemsAppen eller hemsidan).</li>
                            <li>Gå till <strong>Kalendern</strong> och klicka på <strong>"Prenumerera"</strong>.</li>
                            <li>Kopiera länken och klistra in i din webbläsare för att ladda ner en fil.</li>
                            <li>Ladda upp filen här via <strong>"Välj .ics-fil"</strong>.</li>
                        </ol>
                    </div>

                    {/* Debug Log */}
                    {debugLog && (
                        <pre style={{
                            marginTop: '1rem', padding: '0.5rem', background: '#e5e7eb',
                            borderRadius: '4px', fontSize: '0.7rem', maxHeight: '100px', overflow: 'auto'
                        }}>
                            {debugLog}
                        </pre>
                    )}
                </div>
            )}

            {/* --- WEEK VIEW --- */}
            {(viewMode === 'week' || viewMode === 'day') && (
                <div style={{ display: 'flex', overflowX: 'auto', position: 'relative' }}>
                    {/* Time Labels */}
                    <div style={{ width: '60px', flexShrink: 0, borderRight: '1px solid var(--border-light)' }}>
                        <div style={{ height: '50px', borderBottom: '1px solid var(--border-light)', background: 'var(--bg-main)' }}></div>
                        <div style={{ position: 'relative', height: TOTAL_HEIGHT }}>
                            {Array.from({ length: END_HOUR - START_HOUR + 1 }).map((_, i) => (
                                <div key={i} style={{ position: 'absolute', top: i * HOUR_HEIGHT - 10, right: '8px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                                    {(START_HOUR + i).toString().padStart(2, '0')}:00
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Week/Day Grid */}
                    <div style={{ display: 'flex', flexGrow: 1, minWidth: viewMode === 'week' ? '800px' : 'auto' }}>
                        {(viewMode === 'day' ? [0] : [0, 1, 2, 3, 4, 5, 6]).map(offset => {
                            const date = viewMode === 'day' ? currentDate : addDays(weekStart, offset)
                            const isToday = isSameDay(date, new Date())
                            // Local DB Bookings
                            const dayBookings = bookings.filter(b => isSameDay(parseISO(b.booking_date), date))
                            // External iCal Bookings
                            const dayExternal = externalBookings.filter(b => isSameDay(b.start, date))

                            return (
                                <div key={offset} style={{ flex: 1, borderRight: '1px solid var(--border-light)', minWidth: '100px' }}>
                                    <div style={{
                                        height: '50px', textAlign: 'center', borderBottom: '1px solid var(--border-light)',
                                        background: isToday ? 'var(--primary-light)' : 'var(--bg-main)',
                                        color: isToday ? 'white' : 'inherit', padding: '8px 0'
                                    }}>
                                        <div style={{ fontWeight: 'bold', textTransform: 'capitalize' }}>{format(date, 'EEE', { locale: sv })}</div>
                                        <div>{format(date, 'd')}</div>
                                    </div>
                                    <div style={{ position: 'relative', height: TOTAL_HEIGHT, cursor: 'crosshair' }} onClick={(e) => handleGridClick(date, e)}>
                                        {Array.from({ length: END_HOUR - START_HOUR }).map((_, i) => (
                                            <div key={i} style={{ position: 'absolute', top: i * HOUR_HEIGHT, left: 0, right: 0, height: 1, background: '#f0f0f0' }}></div>
                                        ))}

                                        {/* Render External Bookings (Background Layer) */}
                                        {dayExternal.map(ext => {
                                            const pos = getPosition(ext.start, ext.end)
                                            if (!pos) return null
                                            return (
                                                <div key={ext.id} style={{
                                                    position: 'absolute', top: `${pos.top}px`, left: '2px', right: '2px', height: `${pos.height - 2}px`,
                                                    backgroundColor: '#E5E7EB', // Gray
                                                    borderLeft: `4px solid #9CA3AF`,
                                                    borderRadius: '4px', padding: '2px 4px', fontSize: '0.75rem', overflow: 'hidden',
                                                    zIndex: 5, color: '#4B5563', pointerEvents: 'none' // Not clickable
                                                }}>
                                                    <div style={{ fontWeight: 'bold' }}>
                                                        {format(ext.start, 'HH:mm', { locale: sv })} - {format(ext.end, 'HH:mm', { locale: sv })}
                                                    </div>
                                                    <div>{ext.title}</div>
                                                </div>
                                            )
                                        })}

                                        {/* Render Internal Bookings (Foreground Layer) */}
                                        {dayBookings.map(booking => {
                                            const pos = getPosition(booking.booking_time, booking.end_time)
                                            if (!pos) return null
                                            const isCourse = booking.type === 'course'
                                            return (
                                                <div key={booking.id}
                                                    onClick={(e) => { e.stopPropagation(); if (isAdmin) setSelectedSlot({ date, defaultStart: null, existingBooking: booking }); }}
                                                    style={{
                                                        position: 'absolute', top: `${pos.top}px`, left: '2px', right: '2px', height: `${pos.height - 2}px`,
                                                        backgroundColor: isCourse ? '#DBEAFE' : '#FEE2E2',
                                                        borderLeft: `4px solid ${isCourse ? '#1E40AF' : '#991B1B'}`,
                                                        borderRadius: '4px', padding: '2px 4px', fontSize: '0.75rem', overflow: 'hidden',
                                                        cursor: isAdmin ? 'pointer' : 'default', zIndex: 10
                                                    }}>
                                                    <div style={{ fontWeight: 'bold' }}>{booking.booking_time.slice(0, 5)} - {booking.end_time?.slice(0, 5)}</div>
                                                    <div>{isCourse ? (booking.title || 'TRÄNING') : booking.customer_name}</div>
                                                    {!isCourse && booking.customer_phone && <div>{booking.customer_phone}</div>}
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}

            {/* --- MONTH VIEW --- */}
            {viewMode === 'month' && (
                <div style={{ padding: '1rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '1px', background: 'var(--border-light)', border: '1px solid var(--border-light)' }}>
                        {['Mån', 'Tis', 'Ons', 'Tor', 'Fre', 'Lör', 'Sön'].map(day => (
                            <div key={day} style={{ background: 'var(--bg-main)', padding: '0.5rem', textAlign: 'center', fontWeight: 'bold' }}>{day}</div>
                        ))}
                        {eachDayOfInterval({ start: fetchStart, end: fetchEnd }).map(date => {
                            const isToday = isSameDay(date, new Date())
                            const isCurrentMonth = isSameMonth(date, monthStart)
                            const dayBookings = bookings.filter(b => isSameDay(parseISO(b.booking_date), date))
                            const dayExternal = externalBookings.filter(b => isSameDay(b.start, date))

                            return (
                                <div key={date.toISOString()}
                                    className="calendar-cell"
                                    onClick={() => {
                                        setCurrentDate(date)
                                        setViewMode('week')
                                    }}
                                    style={{
                                        background: 'white', padding: '0.5rem', cursor: 'pointer',
                                        opacity: isCurrentMonth ? 1 : 0.4
                                    }}>
                                    <div style={{
                                        textAlign: 'right', fontWeight: 'bold', marginBottom: '4px',
                                        color: isToday ? 'var(--primary)' : 'inherit'
                                    }}>
                                        {format(date, 'd')}
                                    </div>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                        {dayExternal.slice(0, 2).map(ext => (
                                            <div key={ext.id} style={{
                                                fontSize: '0.7rem', padding: '2px', borderRadius: '2px',
                                                background: '#E5E7EB', color: '#666',
                                                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                                            }}>
                                                • {ext.title}
                                            </div>
                                        ))}
                                        {dayBookings.slice(0, 3).map(b => (
                                            <div key={b.id} style={{
                                                fontSize: '0.7rem', padding: '2px', borderRadius: '2px',
                                                background: b.type === 'course' ? '#DBEAFE' : '#FEE2E2',
                                                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'
                                            }}>
                                                {b.type === 'course' ? (b.title || 'Kurs') : b.customer_name}
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>
            )}

            {/* Booking Modal */}
            {selectedSlot && (
                <div style={{
                    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
                    background: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 100
                }}>
                    <div className="card modal-content" style={{ width: '500px', maxWidth: '95%' }}>
                        {selectedSlot.existingBooking ? (
                            <div>
                                <h3>Hantera Bokning</h3>
                                <p>Bokad av: <strong>{selectedSlot.existingBooking.customer_name}</strong></p>
                                <p>Tid: {selectedSlot.existingBooking.booking_time} - {selectedSlot.existingBooking.end_time}</p>
                                <button className="btn" style={{ backgroundColor: '#DC2626', color: 'white', marginTop: '1rem', width: '100%' }} onClick={() => { handleDelete(selectedSlot.existingBooking.id); setSelectedSlot(null); }}>
                                    <Trash2 size={16} /> Ta bort
                                </button>
                                <button className="btn btn-outline" style={{ marginTop: '0.5rem', width: '100%' }} onClick={() => setSelectedSlot(null)}>Stäng</button>
                            </div>
                        ) : (
                            <>
                                <h3>Boka {format(selectedSlot.date, 'd MMMM', { locale: sv })}</h3>
                                <BookingFormInner
                                    date={selectedSlot.date}
                                    initialStart={selectedSlot.defaultStart}
                                    isAdmin={isAdmin}
                                    onClose={() => setSelectedSlot(null)}
                                    onSuccess={() => { setSelectedSlot(null); fetchBookings(); }}
                                    // Check against BOTH internal and external
                                    existingBookings={bookings}
                                    externalBookings={externalBookings}
                                />
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}

function BookingFormInner({ date, initialStart, onClose, onSuccess, isAdmin, existingBookings, externalBookings = [] }) {
    const [formData, setFormData] = useState({ name: '', email: '', phone: '', title: '', type: 'user' })
    const [startTime, setStartTime] = useState(initialStart || '18:00')
    const [endTime, setEndTime] = useState(() => {
        const [h, m] = (initialStart || '18:00').split(':').map(Number)
        return `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`
    })

    const [isRecurring, setIsRecurring] = useState(false)
    const [recurWeeks, setRecurWeeks] = useState(1)
    const [recurDays, setRecurDays] = useState([getDay(date) === 0 ? 7 : getDay(date)])

    const [loading, setLoading] = useState(false)
    const [conflictError, setConflictError] = useState(null)

    const timeOptions = []
    for (let h = START_HOUR; h <= END_HOUR; h++) {
        for (let m = 0; m < 60; m += 15) {
            if (h === END_HOUR && m > 0) continue;
            timeOptions.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
        }
    }

    const toggleDay = (dayIndex) => {
        if (recurDays.includes(dayIndex)) setRecurDays(recurDays.filter(d => d !== dayIndex))
        else setRecurDays([...recurDays, dayIndex])
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        setLoading(true)
        setConflictError(null)

        const startInt = parseInt(startTime.replace(':', ''))
        const endInt = parseInt(endTime.replace(':', ''))
        if (endInt <= startInt) { alert('Sluttid fel.'); setLoading(false); return; }

        let datesToBook = [date]
        if (isRecurring && isAdmin && formData.type === 'course') {
            datesToBook = []
            for (let w = 0; w < recurWeeks; w++) {
                const weekBase = startOfWeek(addWeeks(date, w), { weekStartsOn: 1 })
                recurDays.forEach(d => {
                    const targetDate = addDays(weekBase, d - 1)
                    if (targetDate >= date) datesToBook.push(targetDate)
                })
            }
        }

        // 1. Check External Conflicts first (SportAdmin)
        const externalConflicts = []
        datesToBook.forEach(d => {
            const targetDateStr = format(d, 'yyyy-MM-dd')

            const conflicts = externalBookings.filter(ext => {
                if (!isSameDay(ext.start, d)) return false

                // Convert ext times to HHMM int format for comparison
                const extStartH = ext.start.getHours();
                const extStartM = ext.start.getMinutes();
                const extEndH = ext.end.getHours();
                const extEndM = ext.end.getMinutes();

                const extStartInt = extStartH * 100 + extStartM
                const extEndInt = extEndH * 100 + extEndM

                // Overlap check: (StartA < EndB) and (EndA > StartB)
                return (startInt < extEndInt && endInt > extStartInt)
            })

            if (conflicts.length > 0) {
                externalConflicts.push(`${targetDateStr}: Krockar med SportAdmin (${conflicts[0].title})`)
            }
        })

        if (externalConflicts.length > 0) {
            setConflictError(`KAN EJ BOKA:\n${externalConflicts.slice(0, 3).join('\n')}\n(SportAdmin-bokningar har förtur)`)
            setLoading(false)
            return
        }

        const rangeStart = datesToBook[0].toISOString()
        const rangeEnd = datesToBook[datesToBook.length - 1].toISOString()
        const { data: serverBookings } = await supabase.from('bookings').select('*')
            .gte('booking_date', rangeStart).lte('booking_date', rangeEnd)

        const conflicts = []
        datesToBook.forEach(d => {
            const dStr = format(d, 'yyyy-MM-dd')
            const dayConflicts = (serverBookings || []).filter(b => b.booking_date === dStr).filter(b => {
                const bStart = parseInt(b.booking_time.replace(':', '').slice(0, 4))
                const bEnd = parseInt(b.end_time.replace(':', '').slice(0, 4))
                return (startInt < bEnd && endInt > bStart)
            })
            if (dayConflicts.length > 0) conflicts.push(`${dStr} krockar`)
        })

        if (conflicts.length > 0) {
            setConflictError(`Krockar:\n${conflicts.slice(0, 3).join('\n')}...`)
            setLoading(false)
            return
        }

        const payloads = datesToBook.map(d => ({
            booking_date: format(d, 'yyyy-MM-dd'),
            booking_time: startTime,
            end_time: endTime,
            type: formData.type,
            status: 'confirmed',
            customer_name: formData.type === 'course' ? 'DDK' : formData.name,
            customer_email: formData.type === 'course' ? 'admin@ddk.se' : formData.email,
            customer_phone: formData.type === 'course' ? null : formData.phone,
            title: formData.type === 'course' ? (formData.title || 'TRÄNING') : null
        }))

        const { error } = await supabase.from('bookings').insert(payloads)

        setLoading(false)
        if (error) {
            alert('Fel vid sparande.')
            console.error(error)
        } else {
            alert(`Bokade ${payloads.length} tillfällen!`)
            onSuccess()
        }
    }

    return (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {conflictError && <div style={{ background: '#FEE2E2', color: '#991B1B', padding: '0.5rem', borderRadius: '4px', whiteSpace: 'pre-wrap', fontSize: '0.8rem' }}>{conflictError}</div>}

            <div style={{ display: 'flex', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                    <label>Start</label>
                    <select value={startTime} onChange={e => setStartTime(e.target.value)} style={{ width: '100%', padding: '0.5rem' }}>{timeOptions.map(t => <option key={t} value={t}>{t}</option>)}</select>
                </div>
                <div style={{ flex: 1 }}>
                    <label>Slut</label>
                    <select value={endTime} onChange={e => setEndTime(e.target.value)} style={{ width: '100%', padding: '0.5rem' }}>{timeOptions.map(t => <option key={t} value={t}>{t}</option>)}</select>
                </div>
            </div>

            {isAdmin && (
                <div style={{ marginBottom: '0.5rem', padding: '0.5rem', background: '#EFF6FF', borderRadius: '8px' }}>
                    <label style={{ fontWeight: 'bold', display: 'block', marginBottom: '0.5rem' }}>Typ</label>
                    <select value={formData.type} onChange={e => {
                        setFormData({ ...formData, type: e.target.value })
                        if (e.target.value !== 'course') setIsRecurring(false)
                    }} style={{ width: '100%', padding: '0.5rem' }}>
                        <option value="user">Vanlig</option>
                        <option value="course">Kurs/Blockera</option>
                    </select>

                    {formData.type === 'course' && (
                        <div style={{ marginTop: '1rem', borderTop: '1px solid #BFDBFE', paddingTop: '0.5rem' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: 'bold' }}>
                                <input type="checkbox" checked={isRecurring} onChange={e => setIsRecurring(e.target.checked)} />
                                Återkommande
                            </label>
                            {isRecurring && (
                                <div style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>
                                    <div style={{ marginBottom: '0.5rem' }}>
                                        <label>Vec:</label>
                                        <input type="number" min="1" max="52" value={recurWeeks} onChange={e => setRecurWeeks(Number(e.target.value))} style={{ width: '60px', marginLeft: '0.5rem' }} />
                                    </div>
                                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                        {['M', 'Ti', 'O', 'To', 'F', 'L', 'S'].map((d, i) => {
                                            const dayNum = i + 1
                                            const isSelected = recurDays.includes(dayNum)
                                            return (
                                                <div key={d} onClick={() => toggleDay(dayNum)} style={{
                                                    padding: '4px 8px', borderRadius: '15px', cursor: 'pointer', fontSize: '0.8rem',
                                                    background: isSelected ? '#1E40AF' : 'white', color: isSelected ? 'white' : 'black', border: '1px solid #1E40AF'
                                                }}>
                                                    {d}
                                                </div>
                                            )
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {formData.type === 'course' ? (
                <div><label>Titel</label><input placeholder="T.ex. Kurs" value={formData.title} onChange={e => setFormData({ ...formData, title: e.target.value })} /></div>
            ) : (
                <>
                    <div><label>Namn</label><input required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} /></div>
                    <div><label>Telefon</label><input required value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value })} /></div>
                    <div><label>E-post</label><input required type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} /></div>
                </>
            )}

            <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
                <button type="button" className="btn btn-outline" onClick={onClose} style={{ flex: 1 }}>Avbryt</button>
                <button type="submit" className="btn btn-primary" disabled={loading} style={{ flex: 1 }}>{loading ? 'Bokar...' : 'Boka'}</button>
            </div>
        </form>
    )
}
