import '../../../common/session/session.css';
import { providerMinutes } from '../../../common/session/sessionState';
import TimeChoices, { useBookingChoices } from '../../../common/session/TimeChoices';
import ProviderPaymentChoices from '../../../common/ProviderPaymentChoices.jsx';
import { isOnlinePayment, payForAppointment, useProviderPaymentOptions } from '../../../../utils/providerPayments.js';
import { useEffect, useMemo, useRef, useState } from "react";
import axiosInstance from "../../../../axiosConfig";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "./AppointmentBookingModal.css";
import "../Counselor/ConsultantsReference.css";
import { feeCurrency, formatFee } from "../../../../utils/consultationCurrency.js";

const modes = [
  { id: "chat", label: "Chat", icon: "fa-comment-dots" },
  { id: "voice", label: "Voice", icon: "fa-phone" },
  { id: "video", label: "Video", icon: "fa-video" },
];

const indiaToday = () => new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
const asMinutes = (value) => {
  const [hours, minutes] = String(value || "").split(":").map(Number);
  return Number.isFinite(hours) && Number.isFinite(minutes) ? hours * 60 + minutes : null;
};
const timeLabel = (value) => {
  const [hours, minutes] = String(value || "").split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return value;
  const suffix = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${suffix}`;
};

export default function ConsultantAppointmentBookingModal({ consultant, initialDate, onClose }) {
  const consultantId = consultant?._id || consultant?.id;
  const [availability, setAvailability] = useState([]);
  const [bookedTimes, setBookedTimes] = useState([]);
  const [availabilityError, setAvailabilityError] = useState("");
  const [refreshAvailability, setRefreshAvailability] = useState(0);
  const [loadingAvailability, setLoadingAvailability] = useState(true);
  const [selectedDate, setSelectedDate] = useState(initialDate || indiaToday());
  const [selectedTime, setSelectedTime] = useState("");
  const [mode, setMode] = useState("chat");
  // The consultant sets the length; the availability reply has the latest value.
  const [sessionLength, setSessionLength] = useState(() => providerMinutes(consultant));
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const time = useBookingChoices(consultantId);
  const choice = time.choice;
  const providerPayments = useProviderPaymentOptions(consultantId);
  // A session is booked only after the server has confirmed the payment.
  const payments = useMemo(() => ({ ...providerPayments,
    methods: providerPayments.methods.filter((item) => isOnlinePayment(item.id)),
    displayMethods: providerPayments.displayMethods?.filter((item) => isOnlinePayment(item.id)) }), [providerPayments]);
  const [pickedMethod, setPickedMethod] = useState("");
  const paymentMethod = payments.methods.some((item) => item.id === pickedMethod) ? pickedMethod : payments.methods[0]?.id || "";
  // Sent again with the same key, a request never makes a second booking.
  const requestKey = useRef("");

  useEffect(() => {
    let active = true;
    if (!consultantId) {
      setAvailability([]);
      setLoadingAvailability(false);
      return undefined;
    }
    setLoadingAvailability(true);
    setAvailabilityError("");
    axiosInstance.get(`/api/consultant-availability/${consultantId}`)
      .then(({ data }) => { if (active) { if (!Array.isArray(data?.slots) || !Array.isArray(data?.bookedTimes)) throw new Error("Invalid availability response"); setAvailability(data.slots); setBookedTimes(data.bookedTimes); if (data.sessionMinutes) setSessionLength(providerMinutes(data)); } })
      .catch(() => { if (active) setAvailabilityError("Could not load availability. Please try again."); })
      .finally(() => { if (active) setLoadingAvailability(false); });
    return () => { active = false; };
  }, [consultantId, refreshAvailability]);

  const chosenMinutes = choice?.minutes || sessionLength;
  // A session of the chosen length must not overlap another booked session.
  const isBooked = (date, time) => {
    const start = asMinutes(time);
    return start !== null && bookedTimes.some((slot) => slot.date === date &&
      asMinutes(slot.time) < start + chosenMinutes && asMinutes(slot.time) + (Number(slot.minutes) || 60) > start);
  };

  const hasSchedule = availability.length > 0;
  const dates = useMemo(() => {
    const week = Array.from({ length: 7 }, (_, offset) => {
      const date = new Date(`${indiaToday()}T12:00:00`);
      date.setDate(date.getDate() + offset);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    });
    // Scheduled days after this week must be bookable too.
    const later = availability.map((slot) => String(slot.date).slice(0, 10)).filter((iso) => iso > week[6]);
    return [...week, ...[...new Set(later)].sort()].map((iso) => {
    const date = new Date(`${iso}T12:00:00`);
    const daySlots = availability.filter((slot) => String(slot.date).slice(0, 10) === iso);
    return {
      iso,
      day: date.toLocaleDateString("en", { weekday: "short" }),
      label: date.toLocaleDateString("en", { month: "short", day: "numeric" }),
      number: date.getDate(),
      available: !hasSchedule || daySlots.length > 0,
      count: daySlots.length,
    };
    });
  }, [availability, hasSchedule]);

  useEffect(() => {
    if (hasSchedule && !availability.some((slot) => String(slot.date).slice(0, 10) === selectedDate)) {
      const firstDate = dates.find((date) => date.available);
      if (firstDate) setSelectedDate(firstDate.iso);
    }
  }, [availability, dates, hasSchedule, selectedDate]);

  const timeSlots = useMemo(() => {
    const rows = availability.filter((slot) => String(slot.date).slice(0, 10) === selectedDate);
    return rows.flatMap((slot) => {
      const start = asMinutes(slot.startTime);
      const end = asMinutes(slot.endTime);
      const duration = sessionLength;
      if (start === null || end === null || end <= start) return [];
      const result = [];
      for (let minute = start; minute + chosenMinutes <= end; minute += duration) {
        const time = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
        if (Date.parse(`${selectedDate}T${time}:00+05:30`) > Date.now()) result.push(time);
      }
      return result;
    });
  }, [availability, selectedDate, sessionLength, chosenMinutes]);
  useEffect(() => { requestKey.current = ""; }, [choice?.key, paymentMethod, selectedDate, selectedTime, mode]);

  const fee = choice?.price ?? 0;
  const currency = feeCurrency(consultant || {}) || "INR";
  const selectedDateInfo = dates.find((date) => date.iso === selectedDate);
  const displayName = consultant?.fullName || consultant?.name || "Consultant";
  const location = consultant?.address
    ? [consultant.address.line1, consultant.address.city, consultant.address.state].filter(Boolean).join(", ")
    : consultant?.location || "Online consultation";
  const initials = displayName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "C";

  const book = async () => {
    if (!selectedDate || !selectedTime || !notes.trim()) {
      setError("Choose a date, time and add a short reason for the appointment.");
      return;
    }
    if (availabilityError || loadingAvailability) {
      setError("Please wait until availability has loaded.");
      return;
    }
    if (isBooked(selectedDate, selectedTime)) {
      setError("This time is already booked. Please choose another time.");
      return;
    }
    if (hasSchedule && !timeSlots.includes(selectedTime)) {
      setError("Choose one of the consultant's available slots.");
      return;
    }
    if (!choice) {
      setError("Choose a session time.");
      return;
    }
    if (choice.needsPayment && !paymentMethod) {
      setError("Choose a payment method.");
      return;
    }
    setBusy(true);
    setError("");
    requestKey.current ||= globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    let booked = false;
    try {
      const { data: saved } = await axiosInstance.post("/api/appointments", {
        counselorId: consultantId,
        appointment_date: selectedDate,
        appointment_time: selectedTime,
        consultation_mode: mode,
        notes: `${notes.trim()} | ${modes.find((item) => item.id === mode)?.label} consultation (${choice.name})`,
        idempotency_key: requestKey.current,
        ...(choice.needsPayment ? { payment_method: paymentMethod } : {}),
        ...choice.body,
      });
      booked = true;
      if (choice.needsPayment && saved?.status === "awaiting_payment") await payForAppointment(String(saved._id || saved.id), paymentMethod);
      setComplete(true);
    } catch (requestError) {
      // Without a server message the reply was lost. The same request can be sent
      // again safely, because the server returns the booking it already saved.
      const message = requestError.response?.data?.message || (requestError.config ? "" : requestError.message);
      setError(message || "The server did not reply. Please try again; you will not be booked or charged twice.");
      // An unfinished payment is retried for the same appointment.
      if (booked ? requestError.slotReleased : message) requestKey.current = "";
      if (["REMAINING_TIME_AVAILABLE", "PRICE_CHANGED", "NOT_ENOUGH_REMAINING_TIME", "NO_REMAINING_TIME", "FREE_SESSION_NOT_AVAILABLE"].includes(requestError.response?.data?.code)) time.reload();
      else if (requestError.slotReleased) setRefreshAvailability((value) => value + 1);
      else if (!booked && requestError.response?.status === 409) { setSelectedTime(""); setRefreshAvailability((value) => value + 1); }
    } finally {
      setBusy(false);
    }
  };

  return <div className="abm-modal-overlay consultant-abm-overlay" onClick={onClose}>
    <section className={`abm-modal-container consultant-abm-container${complete ? " consultant-abm-container-success" : ""}`} onClick={(event) => event.stopPropagation()}>
      <button className="abm-modal-close-btn" type="button" onClick={onClose} aria-label="Close booking"><i className="fa-solid fa-xmark" /></button>
      {complete ? <div className="consultant-abm-success" role="status"><div className="consultant-abm-success-icon"><i className="fa-solid fa-check" /></div><h2>Appointment request sent</h2><p><strong>{displayName}</strong> will review your request for {selectedDateInfo?.label} at {timeLabel(selectedTime)}.</p><button className="abm-confirm" type="button" onClick={onClose}>Done</button></div> : <div className="abm-page">
        <h1 className="consultant-abm-title">Book a consultation</h1>
        {error && <div className="consultant-abm-error" role="alert">{error}</div>}
        <div className="abm-grid consultant-abm-grid">
          <div className="abm-left">
            <div className="abm-header">
              <div className="abm-card">
                <div className="abm-doctor-top">
                  {consultant?.profilePhoto?.url || (typeof consultant?.profilePhoto === "string" && consultant.profilePhoto) ? <img className="abm-avatar-img" src={consultant.profilePhoto?.url || consultant.profilePhoto} alt={displayName} /> : <div className="abm-avatar consultant-abm-avatar">{initials}</div>}
                  <div className="abm-doctor-info"><div className="abm-doctor-name">{displayName}</div><div className="abm-doctor-specialty">{consultant?.qualification || consultant?.professionalDesignation || "Mental wellness consultant"}</div><div className="abm-doctor-rating">★ {Number(consultant?.rating || 0).toFixed(1)} <span>({consultant?.ratingCount || 0} ratings)</span></div></div>
                </div>
                <div className="abm-doctor-divider" />
                <div className="abm-doctor-badges"><span className="abm-info-pill"><i className="fa-solid fa-language" /> {Array.isArray(consultant?.languages) ? consultant.languages.join(", ") || "Languages not listed" : consultant?.languages || "Languages not listed"}</span><span className="abm-info-pill"><i className="fa-solid fa-circle-check" /> {consultant?.available || consultant?.consultationAvailable ? "Available for appointments" : "Appointment requests accepted"}</span></div>
              </div>
              <div className="abm-card consultant-abm-details"><h3><i className="fa-solid fa-location-dot" /> Consultant details</h3><p><b>Location:</b> {location}</p><p><b>Availability:</b> {hasSchedule ? "Scheduled time slots" : "Flexible appointment time"}</p><p><b>Experience:</b> {consultant?.experience || "Not specified"}</p></div>
            </div>

            <div className="abm-card consultant-abm-mode-card"><h3>Choose how to talk</h3><div className="consultant-abm-modes">{modes.map((item) => <button type="button" key={item.id} className={`consultant-abm-mode${mode === item.id ? " selected" : ""}`} onClick={() => setMode(item.id)}><i className={`fa-solid ${item.icon}`} /><span>{item.label}</span></button>)}</div>
              <p className="consultant-abm-included">Chat, voice and video are all included in your session time.</p>
            </div>

            <div className="abm-card"><TimeChoices booking={time} disabled={busy} /></div>

            <div className="abm-card consultant-abm-calendar"><div className="consultant-abm-calendar-heading"><h3>Choose appointment date</h3><span>{new Date(`${selectedDate}T12:00:00`).toLocaleDateString("en", { month: "long", year: "numeric" })}</span></div>
              <div className="abm-legend"><span className="abm-legend-item"><i className="abm-legend-dot available" /> Available</span><span className="abm-legend-item"><i className="abm-legend-dot unavailable" /> No slots</span><span className="abm-legend-item"><i className="abm-legend-dot selected" /> Selected</span></div>
              {loadingAvailability ? <div className="abm-availability-state"><i className="fa-solid fa-spinner fa-spin" /> Loading consultant availability...</div> : availabilityError ? <div role="alert">{availabilityError} <button type="button" onClick={() => setRefreshAvailability((value) => value + 1)}>Retry</button></div> : <div className="abm-dates">{dates.map((date) => <button type="button" key={date.iso} disabled={!date.available} className={`abm-date ${date.available ? "available" : "unavailable"}${date.iso === selectedDate ? " selected" : ""}`} onClick={() => { setSelectedDate(date.iso); setSelectedTime(""); }}><span className="abm-date-day">{date.day}</span><span className="abm-date-num">{date.number}</span><span className="abm-date-slots">{hasSchedule ? `${date.count || 0} slots` : "Flexible"}</span></button>)}</div>}
              <div className="consultant-abm-time-area"><h4>{hasSchedule ? `Available times for ${selectedDateInfo?.day || "selected date"}, ${selectedDateInfo?.label || ""}` : "Choose a suitable time"}</h4>
                {!loadingAvailability && !availabilityError && (hasSchedule ? <div className="consultant-abm-times">{timeSlots.length ? [...new Set(timeSlots)].map((time) => <button type="button" key={time} disabled={isBooked(selectedDate, time)} className={`abm-time${selectedTime === time ? " selected" : ""}`} onClick={() => setSelectedTime(time)}><span>{timeLabel(time)}</span><small>{isBooked(selectedDate, time) ? "Booked" : "Available"}</small></button>) : <p className="abm-availability-state">No consultant slots are open on this date. Please try another date.</p>}</div> : <label className="consultant-abm-manual-time">Appointment time<input type="time" value={selectedTime} onChange={(event) => setSelectedTime(event.target.value)} />{selectedTime && <small role="status">{isBooked(selectedDate, selectedTime) ? "Booked — choose another time" : "Available"}</small>}</label>)}
                {!loadingAvailability && !availabilityError && !hasSchedule && bookedTimes.some((slot) => slot.date === selectedDate) && <div className="consultant-abm-times" aria-label="Booked times">{[...new Set(bookedTimes.filter((slot) => slot.date === selectedDate).map((slot) => slot.time))].sort().map((time) => <button type="button" className="abm-time" disabled key={time}><span>{timeLabel(time)}</span><small>Booked</small></button>)}</div>}
              </div>
              <label className="consultant-abm-notes">What would you like help with?<textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Briefly describe what you would like to discuss" rows={3} /></label>
            </div>
            {choice?.needsPayment && <ProviderPaymentChoices options={payments} value={paymentMethod} onChange={setPickedMethod} disabled={busy} />}
          </div>

          <aside className="abm-summary"><h3 className="abm-summary-title">Booking summary</h3><div className="abm-summary-doctor">{displayName}</div><div className="abm-timeline">
            {[{ title: "Date & time", value: selectedTime ? `${selectedDateInfo?.day}, ${selectedDateInfo?.label} · ${timeLabel(selectedTime)}` : "Choose a date and time", icon: "fa-calendar" }, { title: "Location", value: location, icon: "fa-location-dot" }, { title: "Consultation mode", value: modes.find((item) => item.id === mode)?.label, icon: modes.find((item) => item.id === mode)?.icon }, { title: "Session length", value: choice?.name || "Choose a session time", icon: "fa-clock" }, { title: "Fee", value: choice?.kind === "remaining" ? "From your remaining time" : choice?.kind === "free" ? "Free session" : formatFee(fee, currency), icon: "fa-credit-card" }].map((item) => <div className="abm-step" key={item.title}><div className="abm-step-icon"><i className={`fa-solid ${item.icon}`} /></div><div className="abm-step-body"><div className="abm-step-label">{item.title}</div><div className="abm-step-value">{item.value}</div></div></div>)}
          </div><div className="abm-total"><span className="abm-total-label">Session fee</span><span className="abm-total-amount">{formatFee(fee, currency)}</span></div><small className="consultant-abm-duration">{choice?.kind === "remaining" ? "Nothing to pay. The time is taken from what you already bought." : choice?.needsPayment ? "You pay now, once. Minutes you do not use stay with you for another appointment with this professional." : choice?.kind === "free" ? "Nothing to pay for your free session." : "The fee is taken from your wallet when the session starts."} Only the time you talk is counted.</small><button className="abm-confirm" type="button" onClick={book} disabled={busy || !choice || time.loading || (choice.needsPayment && !paymentMethod) || loadingAvailability || !!availabilityError || !selectedTime || isBooked(selectedDate, selectedTime) || !notes.trim()}>{busy ? "Please wait..." : choice?.needsPayment ? `Pay ${formatFee(fee, currency)} & book` : "Confirm appointment request"}<i className="fa-solid fa-arrow-right" /></button></aside>
        </div>
      </div>}
    </section>
  </div>;
}
