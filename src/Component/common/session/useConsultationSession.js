import { useCallback, useEffect, useRef, useState } from 'react';
import axiosInstance from '../../../axiosConfig';
import useSocketRefresh from '../../../hooks/useSocketRefresh';
import { minutesLeft } from './sessionState';

const DAY_MS = 24 * 60 * 60 * 1000;

export const completeSessionWith = peerId =>
  axiosInstance.patch(`/api/chat/session/${encodeURIComponent(peerId)}/complete`);

// Minutes left, kept current while a call is using them.
export function useMinutesLeft(session) {
  const [now, setNow] = useState(() => Date.now());
  const counting = Boolean(session?.counting);
  useEffect(() => {
    if (!counting) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, [counting]);
  return minutesLeft(session, now);
}

// Session between the signed-in person and peerId. null until it is known, so
// a failed request never disables a working conversation; the server decides.
export default function useConsultationSession(peerId) {
  const id = /^[0-9a-f]{24}$/i.test(String(peerId || '')) ? String(peerId) : '';
  const [state, setState] = useState({ id: '', session: null });
  const current = useRef(id);
  current.current = id;

  const reload = useCallback(async () => {
    if (!id) return null;
    try {
      const { data } = await axiosInstance.get(`/api/chat/session/${id}`);
      if (current.current === id) setState({ id, session: data.session ? { ...data.session, loadedAt: Date.now() } : null });
      return data.session || null;
    } catch { return null; }
  }, [id]);

  useEffect(() => { void reload(); }, [reload]);
  // Calls open while the conversation is on screen.
  const callsOpenAt = state.id === id ? state.session?.callsOpenAt : null;
  useEffect(() => {
    const wait = callsOpenAt ? new Date(callsOpenAt).getTime() - Date.now() : 0;
    if (!(wait > 0) || wait > DAY_MS) return undefined;
    const timer = window.setTimeout(reload, wait + 1000);
    return () => window.clearTimeout(timer);
  }, [callsOpenAt, reload]);
  useSocketRefresh(reload, ['session:updated', 'chats:updated', 'appointments:updated'], Boolean(id), { initial: false, refreshKey: id });

  const complete = useCallback(async () => {
    const { data } = await completeSessionWith(id);
    await reload();
    return data;
  }, [id, reload]);

  const continuePerMinute = useCallback(async () => {
    try { await axiosInstance.post(`/api/chat/session/${id}/continue`); }
    finally { await reload(); }
  }, [id, reload]);

  return { session: state.id === id ? state.session : null, reload, complete, continuePerMinute };
}
