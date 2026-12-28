import React from "react";
import "./AppointmentsTab.css";
import { FaRegUser, FaCalendarAlt, FaCheck, FaCheckCircle, FaClock, FaHistory, FaSearch, FaTimes, FaVideo, FaRegFileAlt } from "react-icons/fa";
import { getAppointmentPatientDisplay as getAppointmentDisplay } from "../appointmentPatient";
import { useCounselorTranslation } from "../../../../i18n/LanguageContext";
import ParticipantPhoto from "../../../common/ParticipantPhoto";

export default function AppointmentsTab({
  appointments = [],
  selectedDate,
  setSelectedDate,
  clearDateFilter,
  handleUpdateAppointmentStatus,
  loading = false,
}) {
  const { t, lang } = useCounselorTranslation();
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [selectedStatus, setSelectedStatus] = React.useState("all");
  const [searchTerm, setSearchTerm] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(10);
  React.useEffect(() => { setPage(1); }, [statusFilter, selectedStatus, searchTerm, selectedDate, pageSize]);
  const [detailAppointment, setDetailAppointment] = React.useState(null);
  const [rejectAppointment, setRejectAppointment] = React.useState(null);
  const [rejectReason, setRejectReason] = React.useState("");
  const [alternativeDate, setAlternativeDate] = React.useState("");
  const [alternativeTime, setAlternativeTime] = React.useState("");
  const detailDialogRef = React.useRef(null);
  React.useEffect(() => {
    if (!detailAppointment) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    detailDialogRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [detailAppointment]);


  const handleDateChange = (e) => {
    setSelectedDate(e.target.value);
  };

  const handleClearFilter = () => {
    if (clearDateFilter) {
      clearDateFilter();
      return;
    }

    setSelectedDate("");
  };

  const filteredAppointments = React.useMemo(() => {
    const now = new Date();
    return appointments.filter((apt) => {
      const date = new Date(apt.date);
      if (Number.isNaN(date.getTime())) return false;
      const matchesDate = !selectedDate || date.toISOString().split("T")[0] === selectedDate;
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "past"
          ? date < now
          : String(apt.status || "").toLowerCase() === statusFilter);
      const patientName = getAppointmentDisplay(apt).name.toLowerCase();
      const matchesSearch = [patientName, apt.notes, apt.symptoms, apt.diagnosis].filter(Boolean).join(" ").toLowerCase().includes(searchTerm.trim().toLowerCase());
      const appointmentStatus = String(apt.status || "pending").toLowerCase().replace("cancelled", "canceled");
      return matchesDate && matchesStatus && (selectedStatus === "all" || appointmentStatus === selectedStatus) && matchesSearch;
    });
  }, [appointments, selectedDate, statusFilter, selectedStatus, searchTerm]);
  const totalPages = Math.max(1, Math.ceil(filteredAppointments.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const firstRow = (currentPage - 1) * pageSize;
  const pageAppointments = filteredAppointments.slice(firstRow, firstRow + pageSize);

  const counts = React.useMemo(() => {
    const now = new Date();
    return {
      all: appointments.length,
      pending: appointments.filter((apt) => apt.status === "pending").length,
      confirmed: appointments.filter((apt) => apt.status === "confirmed").length,
      past: appointments.filter((apt) => new Date(apt.date) < now).length,
      today: appointments.filter((apt) => {
        const date = new Date(apt.date);
        return !Number.isNaN(date.getTime()) && date.toDateString() === now.toDateString();
      }).length,
    };
  }, [appointments]);

  const tabs = [
    { key: "all", label: t("all"), icon: FaCalendarAlt },
    { key: "pending", label: t("pending"), icon: FaClock },
    { key: "confirmed", label: t("confirmed"), icon: FaCheckCircle },
    { key: "past", label: t("past"), icon: FaHistory },
  ];

  const formatDateForDisplay = (dateString) => {
    if (!dateString) return "";

    return new Date(dateString).toLocaleDateString(lang || undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <div className="couns-tab-content-stitch counselor-appointments-reference" aria-busy={loading}>
      <div className="stitch-apt-layout stitch-apt-layout-cards-only">
        <div className="stitch-apt-left">
          <section className="stitch-apt-summary portal-page-header portal-page-header--summary">
            <div className="stitch-apt-summary-copy">
              <h1>{t("appointments")}</h1>
              <p>{t("Manage client sessions, review requests, and connect people with the right counselor.")}</p>
            </div>
            <div className="apt-banner-art" aria-hidden="true"><img src="/images/appointments-wellness.png" alt="" /><span>Better<br />Conversations<br />Brighter Tomorrows</span></div>
            <div className="stitch-apt-metrics">
              <div><i className="apt-metric-icon pending"><FaClock /></i><div><strong>{counts.pending}</strong><span>{t("pending")}</span><small>{t("Awaiting your response")}</small></div></div>
              <div><i className="apt-metric-icon confirmed"><FaCheckCircle /></i><div><strong>{counts.confirmed}</strong><span>{t("confirmed")}</span><small>{t("Upcoming sessions")}</small></div></div>
              <div><i className="apt-metric-icon today"><FaCalendarAlt /></i><div><strong>{counts.today}</strong><span>{t("today")}</span><small>{t("Sessions for today")}</small></div></div>
            </div>
          </section>

          <div className="stitch-apt-toolbar">
            <label data-search-field className="stitch-apt-search">
              <FaSearch aria-hidden="true" />
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder={t("Search patients by name, problem, or keyword...")}
                aria-label={t("search_patients")}
              />
            </label>
            <div className="stitch-apt-header-tools">
              <label className="couns-status-filter">
                <span>{t("status")}</span>
                <select value={selectedStatus} onChange={(event) => { setSelectedStatus(event.target.value); setStatusFilter("all"); }}>
                  <option value="all">{t("appointment_all_status")}</option>
                  <option value="pending">{t("pending")}</option>
                  <option value="confirmed">{t("confirmed")}</option>
                  <option value="completed">{t("completed")}</option>
                  <option value="canceled">{t("cancelled")}</option>
                </select>
              </label>
              <div className="stitch-date-filter">
                <input type="date" className="stitch-date-input" value={selectedDate || ""} onChange={handleDateChange} title={t("filter_by_date")} />
                {selectedDate && (
                  <button className="stitch-clear-filter" onClick={handleClearFilter} title={t("clear")} type="button">
                    <FaTimes size={10} />
                  </button>
                )}
              </div>
            </div>

            <div className="stitch-apt-filter-scroll">
              <div className="stitch-apt-filter-tabs">
                {tabs.map(({ key, label, icon: TabIcon }) => (
                  <button key={key} data-status={key} type="button" className={`stitch-apt-filter-tab ${statusFilter === key && selectedStatus === "all" ? "active" : ""}`} onClick={() => { setStatusFilter(key); setSelectedStatus("all"); }}>
                    {key !== "all" && React.createElement(TabIcon)}
                    <span>{label}</span>
                    <b>{counts[key]}</b>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="couns-appointments-table-wrap" role="region" aria-label={t("appointments")} tabIndex={0}>
            <table className="couns-appointments-table">
              <caption className="couns-appointments-caption">{t("appointments")}</caption>
              <thead><tr>{["Patient", "Date", "Time", "Session type", "Notes", "Status", "Actions"].map(label => <th scope="col" key={label}>{t(label)}</th>)}</tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={7} className="couns-appointments-empty" role="status">{t("Loading appointments...")}</td></tr>
                  : filteredAppointments.length === 0 ? <tr><td colSpan={7} className="couns-appointments-empty">
                    {selectedDate ? `${t("no_appointments_for_date")} ${formatDateForDisplay(selectedDate)}` : t("No appointments match your filters.")}
                  </td></tr> : pageAppointments.map(apt => {
                    const patient = getAppointmentDisplay(apt);
                    const appointmentDate = new Date(apt.date);
                    return <tr key={apt._id || apt.id}>
                      <td><div className="couns-table-patient">
                        <div className="stitch-apt-avatar"><ParticipantPhoto src={patient.avatarUrl || ""} name={patient.name} className="stitch-apt-avatar-img" fallback={<FaRegUser />} /></div>
                        <div><strong>{patient.name}</strong><span>{t(apt.follow_up_synced ? "Follow-up Session" : "initial_consultation")}</span></div>
                      </div></td>
                      <td className="couns-table-date"><time dateTime={appointmentDate.toISOString()}>{appointmentDate.toLocaleDateString(lang || undefined, { day: "numeric", month: "short", year: "numeric" })}</time></td>
                      <td className="couns-table-time">{appointmentDate.toLocaleTimeString(lang || undefined, { hour: "2-digit", minute: "2-digit" })}</td>
                      <td>{t(apt.sessionType || "Video Session")}</td>
                      <td className="couns-table-text">{apt.notes?.trim() || "--"}</td>
                      <td><span className={`status-badge-stitch ${apt.status || "pending"}`}>{t(String(apt.status || "pending").toLowerCase())}</span></td>
                      <td><div className="couns-table-actions">
                        {apt.status === "pending" && <>
                          <button className="stitch-btn-accept" type="button" onClick={() => handleUpdateAppointmentStatus(apt._id, "confirmed")}><FaCheck aria-hidden="true" />{t("accept")}</button>
                          <button className="stitch-btn-reject" type="button" onClick={() => { setRejectAppointment(apt); setRejectReason(""); setAlternativeDate(""); setAlternativeTime(""); }}><FaTimes aria-hidden="true" />{t("reject")}</button>
                        </>}
                        <button type="button" className="apt-view-details" onClick={() => setDetailAppointment(apt)}>{t("View Details")}</button>
                      </div></td>
                    </tr>;
                  })}
              </tbody>
            </table>
          </div>
          {!loading && <nav className="couns-appointments-pagination" aria-label="Appointment pagination">
            <span>{t("Showing")} {filteredAppointments.length ? firstRow + 1 : 0} {t("to")} {Math.min(firstRow + pageSize, filteredAppointments.length)} {t("of")} {filteredAppointments.length}</span>
            <div><label>{t("Show")} <select aria-label={t("Items per page")} value={pageSize} onChange={event => setPageSize(Number(event.target.value))}>{[10, 25, 50, 100].map(size => <option key={size} value={size}>{size}</option>)}</select> {t("entries")}</label>
              <button type="button" aria-label={t("Previous page")} disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}><span aria-hidden="true">&#8249;</span></button>
              <span>{t("Page")} {currentPage} {t("of")} {totalPages}</span>
              <button type="button" aria-label={t("Next page")} disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}><span aria-hidden="true">&#8250;</span></button>
            </div>
          </nav>}
        </div>
      </div>
      {detailAppointment && (
        <div className="apt-detail-backdrop" onClick={() => setDetailAppointment(null)}>
          <section className="apt-detail-dialog" role="dialog" aria-modal="true" aria-labelledby="apt-detail-title" tabIndex={-1} ref={detailDialogRef} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => {
            if (event.key === "Escape") setDetailAppointment(null);
            if (event.key === "Tab") {
              event.preventDefault();
              detailDialogRef.current?.querySelector("button")?.focus();
            }
          }}>
            <header className="apt-detail-header">
              <div><span className="apt-detail-eyebrow">{t("appointments")}</span><h2 id="apt-detail-title">{t("Appointment Details")}</h2></div>
              <button type="button" className="apt-detail-close" aria-label={t("Close appointment details")} onClick={() => setDetailAppointment(null)}><FaTimes aria-hidden="true" focusable="false" /></button>
            </header>
            <div className="apt-detail-patient">
              <div className="apt-detail-avatar"><ParticipantPhoto src={getAppointmentDisplay(detailAppointment).avatarUrl || ""} name={getAppointmentDisplay(detailAppointment).name} fallback={<FaRegUser />} /></div>
              <div><h3>{getAppointmentDisplay(detailAppointment).name}</h3><span>{t(detailAppointment.follow_up_synced ? "Follow-up Session" : "initial_consultation")}</span></div>
              <span className={`status-badge-stitch ${detailAppointment.status || "pending"}`}>{t(String(detailAppointment.status || "pending").toLowerCase())}</span>
            </div>
            <div className="apt-detail-schedule">
              <div><FaCalendarAlt /><div><span>{t("Date")}</span><strong>{new Date(detailAppointment.date).toLocaleDateString(lang || undefined, { weekday: "short", month: "long", day: "numeric", year: "numeric" })}</strong></div></div>
              <div><FaClock /><div><span>{t("Time")}</span><strong>{new Date(detailAppointment.date).toLocaleTimeString(lang || undefined, { hour: "2-digit", minute: "2-digit" })}</strong></div></div>
              <div><FaVideo /><div><span>{t("Session type")}</span><strong>{t(detailAppointment.sessionType || "Video Session")}</strong></div></div>
            </div>
            {detailAppointment.symptoms && <div className="apt-detail-section"><h4>{t("Symptoms")}</h4><p>{detailAppointment.symptoms}</p></div>}
            {detailAppointment.diagnosis && <div className="apt-detail-section"><h4>{t("Diagnosis")}</h4><p>{detailAppointment.diagnosis}</p></div>}
            {detailAppointment.notes && <div className="apt-detail-section"><h4><FaRegFileAlt />{t("Notes")}</h4><p>{detailAppointment.notes}</p></div>}
          </section>
        </div>
      )}
      {rejectAppointment && <div className="apt-detail-backdrop" onClick={() => setRejectAppointment(null)}><section className="apt-detail-dialog apt-reject-dialog" role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}><h2>Suggest another time</h2><p>The user will receive your reason and the next time you can consult.</p><div className="apt-alternative-time"><label>Available date<input type="date" min={new Date().toISOString().slice(0, 10)} value={alternativeDate} onChange={event => setAlternativeDate(event.target.value)} required /></label><label>Available from<input type="time" value={alternativeTime} onChange={event => setAlternativeTime(event.target.value)} required /></label></div><label className="apt-reject-reason">Message to user<textarea value={rejectReason} onChange={event => setRejectReason(event.target.value)} placeholder="Example: Consultant is currently not available, please select the next availability." rows={4} /></label><div className="couns-table-actions"><button type="button" className="stitch-btn-reject" disabled={!alternativeDate || !alternativeTime} onClick={() => { const readableDate = new Date(`${alternativeDate}T${alternativeTime}`).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }); const message = `${rejectReason.trim() || "Consultant is currently not available, please select the next availability."} I can consult you on ${readableDate}. Please select this or another available slot.`; handleUpdateAppointmentStatus(rejectAppointment._id, "canceled", message); setRejectAppointment(null); }}>Cancel and send time</button><button type="button" onClick={() => setRejectAppointment(null)}>Keep request</button></div></section></div>}
    </div>
  );
}
