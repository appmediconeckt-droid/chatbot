import { useCallback, useState } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../../../../axiosConfig';
import useSocketRefresh from '../../../../hooks/useSocketRefresh';
import AppointmentBookingModal from './AppointmentBookingModal';

export default function MyFollowUps() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const load = useCallback(async () => {
    const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
    try {
      const { data } = await axios.get(`${API_BASE_URL}/api/followups/mine`, { headers: { Authorization: `Bearer ${token}` } });
      setRows(Array.isArray(data) ? data : []); setError('');
    } catch { setError('Unable to load follow-ups. Please try again.'); }
    finally { setLoading(false); }
  }, []);
  useSocketRefresh(load, ['followups:updated'], true, { fallbackIntervalMs: 30000 });
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * pageSize;
  const visibleRows = rows.slice(start, start + pageSize);
  return <section className="patient-followups" aria-label="My follow-ups">
    <h2>My Follow-ups</h2>
    {error && <p role="alert">{error} <button type="button" onClick={load}>Retry</button></p>}
    {loading && <p>Loading follow-ups...</p>}
    {!loading && !error && !rows.length && <p>No follow-ups scheduled.</p>}
    {rows.length > 0 && <><div className="patient-followups__table-wrap"><table className="patient-followups__table"><thead><tr><th scope="col">Doctor</th><th scope="col">Follow-up date</th><th scope="col">Clinic</th><th scope="col">Reason</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>{visibleRows.map(row => {
      const doctor = row.doctor_id || {};
      const clinic = row.clinic_id?._id || row.clinic_id?.id || row.clinic_id;
      const id = row.id || row._id;
      const doctorId = doctor._id || doctor.id;
      const normalizedStatus = String(row.status || 'pending').toLowerCase().replace(/[\s-]+/g, '_');
      const hasBookedAppointment = Boolean(row.follow_up_appointment_id || row.follow_up_walkin_id);
      const displayStatus = hasBookedAppointment ? 'booked' : normalizedStatus;
      const bookableStatus = !hasBookedAppointment && ['pending', 'upcoming', 'due_today'].includes(normalizedStatus);
      const date = row.follow_up_date ? new Date(row.follow_up_date) : null;
      const dateLabel = date && Number.isFinite(date.getTime()) ? date.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }) : 'Not available';
      return <tr key={id}>
        <th scope="row">{doctor.fullName || 'Not available'}</th>
        <td>{dateLabel}</td><td>{row.clinic_id?.clinic_name || 'Not available'}</td><td>{row.reason || 'Not provided'}</td>
        <td><span className={`patient-followups__status patient-followups__status--${displayStatus}`}>{String(displayStatus).replace(/_/g, ' ')}</span></td>
        <td>{displayStatus === 'booked' ? <button type="button" className="patient-followups__booked-button" disabled>Booked</button> : normalizedStatus === 'missed' ? <span className="patient-followups__notice">Contact your clinic to reschedule</span> : bookableStatus && clinic && doctorId ? <button type="button" onClick={() => setBooking({ ...doctor, id: doctorId, followUpId: id, followUpClinicId: clinic })}>Book follow-up</button> : bookableStatus ? <span className="patient-followups__notice">Contact your clinic to book</span> : '—'}</td>
      </tr>;
    })}</tbody></table></div><nav className="patient-followups__pagination" aria-label="Follow-up pagination">
      <span>Showing {start + 1} to {Math.min(start + pageSize, rows.length)} of {rows.length}</span>
      <div><label>Show <select aria-label="Follow-ups per page" value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(1); }}>{[10, 25, 50, 100].map(size => <option key={size} value={size}>{size}</option>)}</select> entries</label>
        <button type="button" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>‹</button>
        <span>Page {currentPage} of {totalPages}</span>
        <button type="button" aria-label="Next page" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}>›</button>
      </div>
    </nav></>}
    {booking && <AppointmentBookingModal doctorData={booking} onFollowUpBooked={(followUpId) => setRows(currentRows => currentRows.map(row => String(row.id || row._id) === String(followUpId) ? { ...row, status: 'booked', follow_up_appointment_id: 'linked' } : row))} onClose={() => { setBooking(null); load(); }} />}
  </section>;
}
