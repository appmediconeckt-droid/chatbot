import React from "react";
import { PortalText } from "../common/PortalTranslation";
import "./PageSelect.css";

export default function EntriesSelect({ value, onChange }) {
  return <label className="doctor-page-select"><PortalText text="Show" /><select aria-label="Items per page" value={value} onChange={event => onChange(Number(event.target.value))}>{[10, 25, 50, 100].map(size => <option key={size} value={size}>{size}</option>)}</select><PortalText text="entries" /></label>;
}
