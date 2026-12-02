import React from "react";
import { PortalText } from "../common/PortalTranslation";
import "./PageSelect.css";

export default function PageSelect({ page, totalPages, onChange }) {
  return <label className="doctor-page-select"><span><PortalText text="Go to page" /></span><select aria-label="Go to page" value={page} onChange={event => onChange(Number(event.target.value))} disabled={totalPages <= 1}>{Array.from({ length: totalPages }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label>;
}
