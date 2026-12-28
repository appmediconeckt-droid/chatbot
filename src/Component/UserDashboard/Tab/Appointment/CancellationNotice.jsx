import { PortalText } from "../../../common/PortalTranslation";
import { cancellationNotice } from "../../../../utils/nextAvailability.js";

export default function CancellationNotice({ appointment, lang, onBookAgain }) {
  const notice = cancellationNotice(appointment);
  if (!notice) return null;
  const date = notice.date && new Date(`${notice.date}T12:00:00+05:30`)
    .toLocaleDateString(lang || "en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return <div className="user-cancellation-notice">
    {notice.message && <p><PortalText text={notice.message} /></p>}
    {date && <p><b><PortalText text="Consultant available" />:</b> <strong>{date}, {notice.time}</strong></p>}
    {notice.canBook && onBookAgain && <button type="button" onClick={() => onBookAgain(appointment)}><PortalText text="Book again" /></button>}
  </div>;
}
