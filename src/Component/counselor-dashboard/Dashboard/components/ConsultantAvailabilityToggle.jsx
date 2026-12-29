import React, { useEffect, useState } from "react";
import axiosInstance from "../../../../axiosConfig";
import { subscribeSocketRefresh } from "../../../../hooks/useSocketRefresh";
import "./ConsultantAvailabilityToggle.css";

export default function ConsultantAvailabilityToggle() {
  const [available, setAvailable] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => subscribeSocketRefresh(async () => {
    try {
      const { data } = await axiosInstance.get("/api/auth/me");
      setAvailable((data.profile || data.user || data).consultationAvailable === true);
      setError("");
    } catch {
      setError("Could not load availability.");
    }
  }, ["profile:updated"]), []);

  const toggle = async () => {
    setBusy(true);
    setError("");
    try {
      const { data } = await axiosInstance.patch("/api/auth/me/consultation-availability", { available: !available });
      setAvailable(data.available);
    } catch {
      setError("Could not update availability. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <div className="couns-availability-control">
    <span className="couns-availability-label">{available === null ? "Loading…" : available ? "Available" : "Not available"}</span>
    <button type="button" role="switch" aria-label="Available for consultation" aria-checked={available === true} disabled={busy || available === null} onClick={toggle} className={`couns-availability-switch ${available ? "is-on" : ""}`}><span /></button>
    {error && <span className="couns-availability-error" role="alert">{error}</span>}
  </div>;
}
