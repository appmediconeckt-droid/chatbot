import useSocketRefresh from "../../../../hooks/useSocketRefresh";
import React, { useCallback, useEffect, useState } from "react";
import { FaCheck, FaFilePrescription, FaRedo, FaSpinner, FaTimes, FaUser } from "react-icons/fa";
import axiosInstance, { API_BASE_URL } from "../../../../axiosConfig";
import { CircleCheck, Clock3, Image, ShieldCheck } from "lucide-react";
import PrescriptionDocument from "../../../common/PrescriptionDocument";
import { getPrescriptionFestivalTheme, PRESCRIPTION_FESTIVAL_THEMES } from "../../../common/prescriptionFestivalThemes";
import "./PrescriptionReviews.css";

const PrescriptionPreview = ({ item, patientPhoto, onClose, onThemeChange, savingTheme }) => {
  const theme = getPrescriptionFestivalTheme(item.festivalTheme);

  return (
    <div className="crx-preview-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="crx-preview-modal" role="dialog" aria-modal="true" aria-label="Prescription preview">
        <header>
          <div><FaFilePrescription /><strong>Prescription preview</strong><span>{theme.label} </span></div>
          <button className="crx-preview-close" type="button" onClick={onClose} aria-label="Close prescription preview" title="Close prescription preview"><FaTimes aria-hidden="true" /></button>
        </header>
        <div className="crx-theme-gallery-wrap">
          <div className="crx-theme-gallery-heading"><div><strong>Choose prescription theme</strong><span>Scroll and select a festival </span></div>{savingTheme && <FaSpinner className="spinning" />}</div>
          <div className="crx-theme-gallery" role="listbox" aria-label="Festival  themes">
            {PRESCRIPTION_FESTIVAL_THEMES.map((option) => {
              const selected = option.id === theme.id;
              return <button type="button" role="option" aria-selected={selected} className={selected ? "active" : ""} key={option.id} onClick={() => !selected && onThemeChange(option.id)} disabled={savingTheme}><span className="crx-theme-thumb"><img src={option.image} alt="" />{selected && <i><FaCheck /></i>}</span><b>{option.label}</b></button>;
            })}
          </div>
        </div>
        <div className="crx-preview-scroll">
          <div className="crx-prescription-document">
            <PrescriptionDocument record={item} watermarkImage={theme.image} patientPhoto={patientPhoto || ""} />
          </div>
        </div>
      </section>
    </div>
  );
};

export default function PrescriptionReviews() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [workingId, setWorkingId] = useState(null);
  const [photoUrls, setPhotoUrls] = useState({});
  const [photoErrors, setPhotoErrors] = useState({});
  const [previewItem, setPreviewItem] = useState(null);
  const [savingThemeId, setSavingThemeId] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [showDateFilter, setShowDateFilter] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const dateFilteredItems = items.filter((item) => {
    if (!fromDate && !toDate) return true;
    const date = new Date(item.issuedAt);
    if (!item.issuedAt || Number.isNaN(date.getTime())) return false;
    const localDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return (!fromDate || localDate >= fromDate) && (!toDate || localDate <= toDate);
  });
  const visibleItems = dateFilteredItems.filter((item) => statusFilter === "all" || item.verificationStatus === statusFilter);
  const pages = Math.max(1, Math.ceil(visibleItems.length / pageSize));
  const currentPage = Math.min(page, pages);
  const first = (currentPage - 1) * pageSize;
  const pageItems = visibleItems.slice(first, first + pageSize);
  useEffect(() => { setPage(1); }, [statusFilter, pageSize, fromDate, toDate]);

  const load = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError("");
      const response = await axiosInstance.get(`${API_BASE_URL}/api/prescriptions/review`);
      const records = response.data?.prescriptions || [];
      setItems(records);
      setPreviewItem((current) => current ? records.find((item) => String(item.id) === String(current.id)) || null : null);
      setPhotoUrls((current) => { Object.values(current).forEach((url) => URL.revokeObjectURL(url)); return {}; });
      setPhotoErrors({});
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Unable to load prescriptions");
    } finally { setLoading(false); }
  }, []);

  useSocketRefresh(() => load(true), ["prescriptions:updated"]);
  useEffect(() => {
    let active = true;
    const pending = items.filter((item) =>
      (item.hasPatientPhoto || ["pending", "verified", "rejected"].includes(item.verificationStatus)) &&
      !photoUrls[item.id] && !photoErrors[item.id]
    );
    Promise.all(pending.map(async (item) => {
      try {
        const response = await axiosInstance.get(`${API_BASE_URL}/api/prescriptions/${item.id}/photo?t=${Date.now()}`, { responseType: "blob" });
        if (!String(response.headers?.["content-type"] || "").startsWith("image/")) throw new Error("Invalid photo response");
        return { id: item.id, url: URL.createObjectURL(response.data) };
      } catch (photoError) {
        return { id: item.id, error: photoError.response?.status ? `Photo could not be loaded (${photoError.response.status})` : "Photo could not be loaded" };
      }
    })).then((results) => {
      if (!active) {
        results.forEach((result) => result.url && URL.revokeObjectURL(result.url));
        return;
      }
      const loaded = Object.fromEntries(results.filter((result) => result.url).map((result) => [result.id, result.url]));
      const failed = Object.fromEntries(results.filter((result) => result.error).map((result) => [result.id, result.error]));
      if (Object.keys(loaded).length) setPhotoUrls((current) => ({ ...current, ...loaded }));
      if (Object.keys(failed).length) setPhotoErrors((current) => ({ ...current, ...failed }));
    });
    return () => { active = false; };
  }, [items, photoUrls, photoErrors]);

  const retryPhoto = (id) => {
    setPhotoErrors((current) => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  };

  const review = async (item, action) => {
    if (item.verificationStatus !== "pending" || workingId) return;
    let reason = "";
    if (action === "reject") {
      reason = window.prompt("Why is this patient photo being rejected?")?.trim() || "";
      if (!reason) return;
    }
    try {
      setWorkingId(item.id); setError("");
      await axiosInstance.patch(`${API_BASE_URL}/api/prescriptions/${item.id}/verification`, { action, reason });
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, verificationStatus: action === "approve" ? "verified" : "rejected", rejectionReason: reason } : entry));
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Unable to review photo");
      if (requestError.response?.status === 409) load(true);
    } finally { setWorkingId(null); }
  };

  const updateFestivalTheme = async (item, festivalTheme) => {
    try {
      setSavingThemeId(item.id); setError("");
      await axiosInstance.patch(`${API_BASE_URL}/api/prescriptions/${item.id}/festival-theme`, { festivalTheme });
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, festivalTheme } : entry));
      setPreviewItem((current) => current?.id === item.id ? { ...current, festivalTheme } : current);
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Unable to save festival watermark");
    } finally { setSavingThemeId(null); }
  };

  return <section className="crx-page">
    <header className="crx-page-header portal-page-header"><div className="crx-heading-copy"><h1>Prescriptions</h1><p>Review patient photos before releasing final prescriptions.</p></div><div className="crx-header-art" aria-hidden="true"><i className="crx-art-leaf"/><div className="crx-art-paper"><span>℞</span><i/><i/><i/></div><ShieldCheck className="crx-art-shield"/></div><button type="button" onClick={() => load()} disabled={loading}><FaRedo className={loading ? "spinning" : ""}/> Refresh</button></header>
    {error && <div className="crx-error">{error}</div>}
    <section className="crx-requests" aria-label="Prescription requests">
    <div className="crx-list-heading"><div><h2>{items.length} prescription {items.length === 1 ? "request" : "requests"}</h2><p>Review and verify patient information, photos, and details before approval.</p></div><div className="crx-filter-controls"><div className="crx-filters" role="group" aria-label="Filter prescriptions by status">{[["all", "All"], ["pending", "Pending"], ["verified", "Verified"]].map(([value, label]) => <button type="button" key={value} aria-pressed={statusFilter === value} className={statusFilter === value ? "active" : ""} onClick={() => setStatusFilter(value)}>{label} ({value === "all" ? dateFilteredItems.length : dateFilteredItems.filter((item) => item.verificationStatus === value).length})</button>)}</div><div className="crx-date-filter-toggle"><button type="button" aria-expanded={showDateFilter} aria-controls="crx-date-filter-panel" onClick={() => setShowDateFilter((current) => !current)}>Date filter{(fromDate || toDate) ? " •" : ""}</button></div></div></div>
    {showDateFilter && <div id="crx-date-filter-panel" className="crx-date-filters" role="group" aria-label="Filter prescriptions by issued date">
      <label>From <input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} /></label>
      <label>To <input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} /></label>
      {(fromDate || toDate) && <button type="button" onClick={() => { setFromDate(""); setToDate(""); }}>Clear dates</button>}
    </div>}
    <div className="crx-table-wrap" role="region" aria-label="Prescription requests table" tabIndex={0}>
      <table className="crx-table">
        <caption className="crx-table-caption">Prescription requests and patient photo verification</caption>
        <thead><tr><th scope="col">Patient photo</th><th scope="col">Patient</th><th scope="col">Problem</th><th scope="col">Issued date</th><th scope="col">Medicines</th><th scope="col">Verification</th><th scope="col">Actions</th></tr></thead>
        <tbody>
          {loading ? <tr><td colSpan={7} className="crx-table-state" role="status"><FaSpinner className="spinning"/> Loading prescriptions...</td></tr>
            : visibleItems.length === 0 ? <tr><td colSpan={7} className="crx-table-state"><FaFilePrescription/> {items.length === 0 ? "No prescriptions issued yet." : "No prescriptions in this category."}</td></tr>
            : pageItems.map(item => <tr key={item.id}>
              <td><div className={`crx-photo ${photoErrors[item.id] ? "failed" : ""}`}>
                {photoUrls[item.id] && <span className="crx-photo-badge" aria-hidden="true"><Image size={14}/></span>}
                {photoUrls[item.id] ? <img src={photoUrls[item.id]} alt={`Patient for ${item.patient?.name || item.problem || "prescription"}`}/> : photoErrors[item.id] ? <button type="button" onClick={() => retryPhoto(item.id)} title="Retry loading photo"><FaRedo/><span>{photoErrors[item.id]}<br/>Retry</span></button> : item.hasPatientPhoto || item.verificationStatus === "pending" ? <FaSpinner className="spinning"/> : <FaUser/>}
              </div></td>
              <td className="crx-table-patient"><strong>{item.patient?.name || "Anonymous patient"}</strong></td>
              <td className="crx-table-problem">{item.problem || "--"}</td>
              <td className="crx-table-date">{item.issuedAt && !Number.isNaN(new Date(item.issuedAt).getTime()) ? new Date(item.issuedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "--"}</td>
              <td>{item.medicines?.length || 0}</td>
              <td><span className={`crx-status ${item.verificationStatus}`}>{item.verificationStatus === "verified" ? <CircleCheck size={13}/> : item.verificationStatus === "pending" ? <Clock3 size={13}/> : null}{String(item.verificationStatus || "photo_required").replace(/_/g, " ")}</span>{item.rejectionReason && <p className="crx-table-reason">{item.rejectionReason}</p>}</td>
              <td><div className="crx-actions"><button type="button" className="view" onClick={() => setPreviewItem(item)}>View</button>{item.verificationStatus === "pending" && <><button type="button" className="approve" onClick={() => review(item,"approve")} disabled={!item.hasPatientPhoto || workingId === item.id}><FaCheck/> Approve</button><button type="button" className="reject" onClick={() => review(item,"reject")} disabled={!item.hasPatientPhoto || workingId === item.id}><FaTimes/> Reject</button></>}</div></td>
            </tr>)}
        </tbody>
      </table>
    </div>
    {!loading && <nav className="crx-pagination" aria-label="Prescription requests pagination">
      <span>Showing {visibleItems.length ? first + 1 : 0} to {Math.min(first + pageSize, visibleItems.length)} of {visibleItems.length}</span>
      <div><label>Show <select aria-label="Items per page" value={pageSize} onChange={event => setPageSize(Number(event.target.value))}>{[10, 25, 50, 100].map(size => <option key={size} value={size}>{size}</option>)}</select> entries</label>
        <button type="button" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}><span aria-hidden="true">&#8249;</span></button>
        <span>Page {currentPage} of {pages}</span>
        <button type="button" aria-label="Next page" disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)}><span aria-hidden="true">&#8250;</span></button>
      </div>
    </nav>}
    </section>
    {previewItem && <PrescriptionPreview item={previewItem} patientPhoto={photoUrls[previewItem.id]} onClose={() => setPreviewItem(null)} onThemeChange={(festivalTheme) => updateFestivalTheme(previewItem, festivalTheme)} savingTheme={savingThemeId === previewItem.id} />}
  </section>;
}
