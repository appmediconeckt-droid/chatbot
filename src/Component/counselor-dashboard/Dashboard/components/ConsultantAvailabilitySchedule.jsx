import React, { useEffect, useState } from "react";
import axiosInstance from "../../../../axiosConfig";

const today = () => new Date().toISOString().slice(0, 10);
export default function ConsultantAvailabilitySchedule() {
  const [slots, setSlots] = useState([]);
  const [form, setForm] = useState({ date: today(), startTime: "09:00", endTime: "17:00", slotDuration: 30 });
  const [message, setMessage] = useState("");
  const load = async () => { try { const { data } = await axiosInstance.get("/api/consultant-availability"); setSlots(data.slots || []); } catch { setMessage("Could not load your slots."); } };
  useEffect(() => { load(); }, []);
  const add = async event => { event.preventDefault(); setMessage(""); try { const { data } = await axiosInstance.post("/api/consultant-availability", form); setMessage("Availability slot added."); if (data.slot) setSlots(current => [...current, data.slot].sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))); else await load(); } catch (error) { setMessage(error.response?.data?.message || "Could not add slot."); } };
  const remove = async id => { try { await axiosInstance.delete(`/api/consultant-availability/${id}`); await load(); } catch { setMessage("Could not remove slot."); } };
  return <section className="couns-schedule-card">
    <h1>Consultation availability slots</h1><p>Tell users exactly when they can book you. If you reject a request, they will receive your reason and can select another slot.</p>
    <form onSubmit={add} className="couns-schedule-form"><label>Date<input type="date" min={today()} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} required /></label><label>From<input type="time" value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} required /></label><label>To<input type="time" value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} required /></label><label>Slot length<select value={form.slotDuration} onChange={e => setForm({ ...form, slotDuration: Number(e.target.value) })}><option value={15}>15 minutes</option><option value={30}>30 minutes</option><option value={45}>45 minutes</option><option value={60}>60 minutes</option></select></label><button type="submit">Add slot</button></form>
    {message && <p role="status">{message}</p>}
    <div className="couns-schedule-list">{slots.length ? slots.map(slot => <div key={slot._id}><span>{slot.date} · {slot.startTime}–{slot.endTime} ({slot.slotDuration} min slots)</span><button type="button" onClick={() => remove(slot._id)}>Remove</button></div>) : <p>No slots added yet.</p>}</div>
  </section>;
}
