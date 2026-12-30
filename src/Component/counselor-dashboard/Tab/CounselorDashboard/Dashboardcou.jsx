import React, { useEffect, useState } from "react";
import { CalendarDays, Check, ChevronRight, Coins, Headphones, MessageCircle, UserRound, Users, Video } from "lucide-react";
import axios from "../../../../axiosConfig";
import { subscribeSocketRefresh } from "../../../../hooks/useSocketRefresh";
import { getAppointmentPatientDisplay } from "../../Dashboard/appointmentPatient";
import { useCounselorTranslation } from "../../../../i18n/LanguageContext";
import { indiaDay, appointmentDate, consultantDashboardData } from "./consultantDashboardData";
import IncomingVideoRequest from "./IncomingVideoRequest";
import "./ConsultantOverview.css";
import { formatEarning } from "../../../../utils/earningsCurrency.js";

const mode = appointment => {
  const raw = String(appointment.sessionType || appointment.consultation_mode || appointment.consultationMode || appointment.mode || "").toLowerCase();
  return raw.includes("video") ? "Video" : /voice|audio|phone/.test(raw) ? "Audio" : raw.includes("chat") ? "Chat" : "Consultation";
};
const dateLabel = (date, options) => { const parsed = new Date(date); return Number.isFinite(parsed.getTime()) ? parsed.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...options }) : "--"; };

export default function Dashboard({ counselorData, appointments, appointmentsLoading, appointmentsError, pendingRequests, requestsLoading, requestsError, incomingCall, onAcceptCall, onRejectCall, onCloseIncomingCall, onNavigate, onOpenChat }) {
  const { t, lang } = useCounselorTranslation();
  const [now, setNow] = useState(() => Date.now());
  const [earnings, setEarnings] = useState(null);
  const [earningsError, setEarningsError] = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState(null);
  const amount = value => formatEarning(value, displayCurrency, { minimumFractionDigits: 0 });
  const today = indiaDay(now);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 60000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const { data } = await axios.get("/api/wallet/counselor", { params: { from: `${today.slice(0, 7)}-01`, to: today } });
        if (!live) return;
        const rows = Array.isArray(data.earnings) ? data.earnings : [];
        setEarnings(rows);
        setDisplayCurrency(data.displayCurrency || null);
        setEarningsError(false);
      } catch { if (live) { setEarnings(null); setEarningsError(true); } }
    };
    const unsubscribe = subscribeSocketRefresh(load, ["wallet:updated"]);
    return () => { live = false; unsubscribe(); };
  }, [today]);
  const { todayAppointments, completed, next, todayEarnings, monthEarnings } = consultantDashboardData(appointments, earnings, now);
  const stats = [
    { label: "Today's appointments", value: appointmentsError ? "--" : appointmentsLoading ? "--" : todayAppointments.length, icon: CalendarDays },
    { label: "Pending chat requests", value: requestsError ? "--" : requestsLoading && !pendingRequests.length ? "--" : pendingRequests.length, icon: Users },
    { label: "Completed today", value: appointmentsError ? "--" : appointmentsLoading ? "--" : completed, icon: Check },
    { label: "Today's earnings", value: earnings ? amount(todayEarnings) : "--", icon: Coins },
  ];
  return <main className="consultant-overview">
    <header className="consultant-overview__welcome"><div><h1>{counselorData?.name || t("counselor")}</h1><p><CalendarDays size={16} />{new Date(now).toLocaleDateString(lang || "en-IN", { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Kolkata" })}</p></div><button type="button" className="consultant-overview__primary" onClick={() => onNavigate("appointments")}><CalendarDays size={16} /> View appointments</button></header>
    <div className="consultant-overview__stats">{stats.map(({label, value, icon: Icon}) => <div key={label} className="consultant-overview__stat"><span className="consultant-overview__icon">{React.createElement(Icon, {size: 21})}</span><div><span>{label}</span><strong>{value}</strong></div></div>)}</div>
    <div className="consultant-overview__top"><section className="consultant-overview__card"><div className="consultant-overview__head"><h2>Today's appointments</h2><button type="button" onClick={() => onNavigate("appointments")}>View all <ChevronRight size={15}/></button></div>{appointmentsLoading ? <p className="consultant-overview__empty">Loading appointments...</p> : appointmentsError ? <p className="consultant-overview__empty" role="alert">Unable to load appointments.</p> : todayAppointments.length ? <div className="consultant-overview__table-wrap"><table className="consultant-overview__table"><thead><tr><th>Patient</th><th>Time</th><th>Mode</th><th>Status</th><th>Action</th></tr></thead><tbody>{todayAppointments.slice(0, 5).map((appointment, index) => <tr key={appointment._id || appointment.id || index}><td><strong>{getAppointmentPatientDisplay(appointment).name}</strong></td><td>{dateLabel(appointmentDate(appointment), {hour: "numeric", minute: "2-digit"})}</td><td><span className="consultant-overview__mode">{mode(appointment) === "Video" ? <Video size={14}/> : mode(appointment) === "Audio" ? <Headphones size={14}/> : mode(appointment) === "Chat" ? <MessageCircle size={14}/> : null}{mode(appointment)}</span></td><td><span className="consultant-overview__status">{String(appointment.status || "pending").replace(/[_-]/g, " ")}</span></td><td><button type="button" className="consultant-overview__outline" onClick={() => onNavigate("appointments")}>View</button></td></tr>)}</tbody></table></div> : <p className="consultant-overview__empty">No appointments scheduled for today.</p>}</section>
    <IncomingVideoRequest key={incomingCall?.callId || 'no-call'} call={incomingCall} onAccept={onAcceptCall} onReject={onRejectCall} onClose={onCloseIncomingCall} /></div>
    <div className="consultant-overview__bottom"><section className="consultant-overview__card"><div className="consultant-overview__head"><h2>Upcoming session</h2></div>{appointmentsLoading ? <p className="consultant-overview__empty">Loading sessions...</p> : appointmentsError ? <p className="consultant-overview__empty">Unable to load sessions.</p> : next ? <><div className="consultant-overview__upcoming"><span className="consultant-overview__request-icon"><UserRound size={23}/></span><strong>{getAppointmentPatientDisplay(next).name}</strong><div><span><Video size={15}/> {mode(next)} consultation</span><span><CalendarDays size={15}/> {dateLabel(appointmentDate(next), {day: "numeric", month: "short", hour: "numeric", minute: "2-digit"})}</span></div></div><div className="consultant-overview__request-actions"><button type="button" onClick={() => onNavigate("appointments")}>View appointment</button><button type="button" onClick={() => onOpenChat(next)}>Open messages</button></div></> : <p className="consultant-overview__empty">No upcoming sessions yet.</p>}</section>
    <section className="consultant-overview__card"><div className="consultant-overview__head"><h2>Earnings overview</h2><button type="button" onClick={() => onNavigate("earnings")}>View earnings <ChevronRight size={15}/></button></div>{earningsError ? <p className="consultant-overview__empty" role="alert">Unable to load earnings.</p> : <div className="consultant-overview__earnings"><div><span className="consultant-overview__icon"><Coins size={21}/></span><div><small>Today's earnings</small><strong>{earnings ? amount(todayEarnings) : "--"}</strong></div></div><div><span className="consultant-overview__icon"><CalendarDays size={21}/></span><div><small>This month</small><strong>{earnings ? amount(monthEarnings) : "--"}</strong></div></div></div>}</section></div>
  </main>;
}
