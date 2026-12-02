import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import axios from '../../axiosConfig.js';
import useSocketRefresh from '../../hooks/useSocketRefresh.js';
import { PortalText } from '../common/PortalTranslation';

const PAGE_SIZE = 10;
export default function ReceptionistNotifications() {
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const requestId = useRef(0);
  const load = async () => {
    const id = ++requestId.current;
    try {
      const { data } = await axios.get('/api/notifications', { params: { page, limit: PAGE_SIZE } });
      if (id !== requestId.current) return;
      const count = Number(data.pagination?.total) || 0;
      const lastPage = Math.max(1, Math.ceil(count / PAGE_SIZE));
      if (page > lastPage) { setPage(lastPage); return; }
      setItems(data.notifications || []); setTotal(count); setUnread(Number(data.unreadCount) || 0); setError('');
    } catch {
      if (id === requestId.current) { setItems([]); setTotal(0); setError('Unable to load notifications. Please try again.'); }
    } finally { if (id === requestId.current) setLoading(false); }
  };
  useSocketRefresh(load, ['notification:new', 'notifications:updated'], true, { refreshKey: page });
  const updateRead = async (id) => {
    setBusy(true);
    try {
      await axios.patch(id ? `/api/notifications/${id}/read` : '/api/notifications/read-all');
      window.dispatchEvent(new Event('notifications:changed'));
      await load();
    } catch { setError('Unable to update notifications. Please try again.'); }
    finally { setBusy(false); }
  };
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const changePage = (nextPage) => {
    if (nextPage < 1 || nextPage > pages || nextPage === page) return;
    requestId.current += 1;
    setLoading(true);
    setError('');
    setPage(nextPage);
  };
  return <section className="rec-card rec-notifications">
    <div className="rec-card-heading"><div><h2><PortalText text="Your notifications" /></h2><p>{unread} <PortalText text="unread" /></p></div>
      <button type="button" className="rec-button" disabled={busy || unread === 0} onClick={() => updateRead()}><PortalText text="Mark all as read" /></button>
    </div>
    {error && <div className="rec-alert" role="alert"><PortalText text={error} /> <button type="button" className="rec-button compact" onClick={load}><PortalText text="Retry" /></button></div>}
    {loading ? <p role="status"><PortalText text="Loading notifications..." /></p> : !items.length && !error ? <p><PortalText text="No notifications found." /></p> : <div className="rec-notification-list">
      {items.map(item => <article key={item._id || item.id} className={`rec-notification-item ${item.isRead ? '' : 'is-unread'}`}>
        <span className="rec-notification-icon"><Bell size={18} /></span>
        <div className="rec-notification-content"><strong>{item.title}</strong><p>{item.message}</p>
          {item.createdAt && <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString('en-IN')}</time>}
          <div className="rec-notification-actions">
            {!item.isRead && <button type="button" className="rec-button compact" disabled={busy} onClick={() => updateRead(item._id || item.id)}><PortalText text="Mark as read" /></button>}
            {item.type === 'appointment' && <Link className="rec-button compact" to="/receptionist/appointments"><PortalText text="View appointments" /></Link>}
          </div>
        </div>
        {!item.isRead && <span className="rec-notification-dot" aria-label="Unread" />}
      </article>)}
    </div>}
    {!loading && total > 0 && <nav className="rec-pagination" aria-label="Notification pages"><span><PortalText text="Showing" /> {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} <PortalText text="of" /> {total}</span><div className="rec-notification-actions"><button type="button" className="rec-button compact" disabled={page <= 1} onClick={() => changePage(page - 1)}><PortalText text="Previous" /></button><span><PortalText text="Page" /> {page} <PortalText text="of" /> {pages}</span><button type="button" className="rec-button compact" disabled={page >= pages} onClick={() => changePage(page + 1)}><PortalText text="Next" /></button></div></nav>}
  </section>;
}
