import React from "react";
import { useCounselorTranslation } from "../../../../i18n/LanguageContext";
import { indiaDate, nextAvailabilityError } from "../../../../utils/nextAvailability.js";

const DIRECT_MESSAGE = "I am currently not available, so this appointment has been canceled.";
const OFFER_MESSAGE = "I am currently not available. Please book a time when I am available.";

// onSubmit resolves to an error message, or "" when the appointment was canceled.
export default function CancelAppointmentDialog({ patientName, onSubmit, onClose }) {
  const { t } = useCounselorTranslation();
  const [form, setForm] = React.useState({ date: indiaDate(), startTime: "", endTime: "" });
  const [offerTime, setOfferTime] = React.useState(false);
  // null until the consultant edits it, so the default follows the chosen option.
  const [customMessage, setCustomMessage] = React.useState(null);
  const defaultMessage = t(offerTime ? OFFER_MESSAGE : DIRECT_MESSAGE);
  const message = customMessage ?? defaultMessage;
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState("");
  const dialogRef = React.useRef(null);
  React.useEffect(() => {
    const previousFocus = document.activeElement;
    dialogRef.current?.querySelector("input")?.focus();
    return () => previousFocus?.focus?.();
  }, []);

  const close = () => { if (!busy) onClose(); };
  const change = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setError("");
  };
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    const invalid = offerTime ? nextAvailabilityError(form) : "";
    if (invalid) { setError(invalid); return; }
    setBusy(true);
    setError("");
    const failure = await onSubmit(message.trim() || defaultMessage, offerTime ? form : null);
    setBusy(false);
    if (failure) setError(failure);
    else onClose();
  };

  return <div className="apt-detail-backdrop" onClick={close}>
    <form className="apt-detail-dialog apt-reject-dialog" role="dialog" aria-modal="true" aria-labelledby="apt-cancel-title" ref={dialogRef} noValidate
      onSubmit={submit} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === "Escape") close(); }}>
      <h2 id="apt-cancel-title">{t("Cancel appointment")}{patientName ? `: ${patientName}` : ""}</h2>
      <p>{t(offerTime ? "The user will see your message and the time when you are available, and can book again in that time." : "The appointment will be canceled and the user will see your message.")}</p>
      <label className="apt-offer-time"><input type="checkbox" checked={offerTime} disabled={busy} onChange={(event) => { setOfferTime(event.target.checked); setError(""); }} />{t("Also offer another available time")}</label>
      {offerTime && <div className="apt-alternative-time apt-availability-window">
        <label>{t("Available date")}<input type="date" name="date" min={indiaDate()} value={form.date} onChange={change} required /></label>
        <label>{t("Available from")}<input type="time" name="startTime" value={form.startTime} onChange={change} required /></label>
        <label>{t("Available until")}<input type="time" name="endTime" value={form.endTime} onChange={change} required /></label>
      </div>}
      <label className="apt-reject-reason">{t("Message to user")}<textarea value={message} onChange={(event) => setCustomMessage(event.target.value)} maxLength={500} rows={4} /></label>
      {error && <p className="apt-cancel-error" role="alert">{t(error)}</p>}
      <div className="couns-table-actions">
        <button type="submit" className="stitch-btn-reject" disabled={busy}>{t(busy ? "Cancelling..." : offerTime ? "Cancel and send time" : "Cancel appointment")}</button>
        <button type="button" className="apt-keep-request" disabled={busy} onClick={close}>{t("Keep appointment")}</button>
      </div>
    </form>
  </div>;
}
