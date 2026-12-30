import React, { useEffect, useState } from "react";
import axiosInstance from "../../../../axiosConfig";

const today = () => new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
export default function ConsultantAvailabilitySchedule() {
  const [slots, setSlots] = useState([]);
  const [form, setForm] = useState({ date: today(), startTime: "09:00", endTime: "17:00" });
  const [sessionMinutes, setSessionMinutes] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const load = async () => { setLoading(true); setLoadError(""); try { const { data } = await axiosInstance.get("/api/consultant-availability"); if (!Array.isArray(data?.slots)) throw new Error("Invalid response"); setSlots(data.slots); setSessionMinutes(data.sessionMinutes || 60); } catch (error) { setLoadError(error.response?.data?.message || error.response?.data?.error || "Could not load your slots. Please try again."); } finally { setLoading(false); } };
  useEffect(() => { load(); }, []);
  const add = async event => { event.preventDefault(); setMessage(""); try { const { data } = await axiosInstance.post("/api/consultant-availability", form); setMessage("Availability slot added."); if (data.slot) setSlots(current => [...current, data.slot].sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))); else await load(); } catch (error) { setMessage(error.response?.data?.message || "Could not add slot."); } };
  const remove = async id => { try { await axiosInstance.delete(`/api/consultant-availability/${id}`); await load(); } catch { setMessage("Could not remove slot."); } };
  return <section className="couns-schedule-card">
    <header className="couns-schedule-header">
      <h1>Consultation availability slots</h1>
      <p>Tell users exactly when they can book you. If you reject a request, they will receive your reason and can select another slot.</p>
    </header>
    <form onSubmit={add} className="couns-schedule-form">
      <label>Date
        <input type="date" min={today()} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required />
      </label>
      <label>From
        <input type="time" value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} required />
      </label>
      <label>To
        <input type="time" value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} required />
      </label>
      <button type="submit">Add slot</button>
    </form>
    {sessionMinutes && <p className="couns-schedule-note">Each slot is {sessionMinutes} minutes, the session time in your profile. You can change it there with your fee.</p>}
    {message && <p role="status" className="couns-schedule-message">{message}</p>}
    <div className="couns-schedule-list">{loading ? <p role="status">Loading slots...</p> : loadError ? <div role="alert"><span>{loadError}</span> <button type="button" onClick={load}>Retry</button></div> : slots.length ? slots.map(slot => <div key={slot._id}><span>{slot.date} · {slot.startTime}–{slot.endTime} ({slot.slotDuration} min slots)</span><button type="button" onClick={() => remove(slot._id)}>Remove</button></div>) : <p>No upcoming slots added yet. Select a date and time, then click Add slot.</p>}</div>
  </section>;
}
