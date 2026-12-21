import useSocketRefresh from "../../../../hooks/useSocketRefresh";
import { PortalTemplate, PortalText, PortalElement } from "../../../common/PortalTranslation";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { FaArrowLeft, FaArrowRight, FaCalendarAlt, FaCamera, FaDownload, FaEye, FaFileMedical, FaNotesMedical, FaPrint, FaRedo, FaSpinner, FaTimes, FaUserMd } from "react-icons/fa";
import axiosInstance, { API_BASE_URL } from "../../../../axiosConfig";
import { getPrescriptionFestivalTheme } from "../../../common/prescriptionFestivalThemes";
import { useUserTranslation } from "../../../../i18n/LanguageContext";
import "./Prescriptions.css";
import "./PrescriptionsReference.css";
import ParticipantPhoto from "../../../common/ParticipantPhoto";
import { resolveProfileImage } from "../../../../utils/profileImage";
import PrescriptionDocument from "../../../common/PrescriptionDocument";
import { createPrescriptionPdf, downloadConsultationPrescription } from "../../../common/downloadPrescription";
import { getPrescriptionProviderLabel } from "../../../common/prescriptionProviderLabel";
import { getApprovedPrescriptionSignature } from "../../../common/prescriptionSignature";

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(date);
};

const verificationLabel = (status) => status === "verified" ? "Verified" : "Not Verified";

const getDoctorName = (prescription) =>
  prescription.psychiatrist?.name || prescription.doctor?.name || "Doctor";

const getPatientName = (prescription) =>
  prescription.patient?.name || prescription.patient?.fullName || "Patient";

const getRecordTitle = (prescription) =>
  prescription.diagnosis || prescription.problem || "Consultation details";

const getRecordStatus = (prescription) =>
  prescription.source === "appointment" ? "Completed" : verificationLabel(prescription.verificationStatus);

const getMedicineDuration = (medicine) =>
  medicine.duration || [medicine.durationValue, medicine.durationType].filter(Boolean).join(" ");

const getMedicineTiming = (medicine) => {
  const times = Array.isArray(medicine.timeOfDay) && medicine.timeOfDay.length
    ? medicine.timeOfDay
    : Array.isArray(medicine.timings)
      ? medicine.timings
      : [];
  return [times.join(", "), medicine.timing || medicine.when].filter(Boolean).join(" - ");
};

const hasFileActions = (prescription) =>
  prescription.source !== "appointment" && prescription.canViewFile !== false && prescription.id && !String(prescription.id).startsWith("appointment:");

export default function Prescriptions() {
  const { t } = useUserTranslation();
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);
  const [viewingId, setViewingId] = useState(null);
  const [printingId, setPrintingId] = useState(null);
  const [actionError, setActionError] = useState("");
  const [preview, setPreview] = useState(null);
  const [uploadingPhotoId, setUploadingPhotoId] = useState(null);
  const [activeDoctorKey, setActiveDoctorKey] = useState("");
  const [detailRecordId, setDetailRecordId] = useState("");

  const loadPrescriptions = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setError("");
      const response = await axiosInstance.get(`${API_BASE_URL}/api/prescriptions/my`);
      const records = response.data?.prescriptions || [];
      setPrescriptions((current) => {
        current.forEach((item) => item.localFileUrl && URL.revokeObjectURL(item.localFileUrl));
        return records;
      });
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Unable to load prescriptions");
    } finally {
      setLoading(false);
    }
  }, []);

  useSocketRefresh(() => loadPrescriptions(true), ["prescriptions:updated", "appointments:updated", "queueUpdated"]);

  const groupedPrescriptions = useMemo(() => {
    const groupsByDoctor = new Map();
    prescriptions.forEach((prescription) => {
      const doctorId = prescription.psychiatrist?.id || prescription.doctorId || getDoctorName(prescription);
      const key = String(doctorId || "doctor");
      const existing = groupsByDoctor.get(key) || {
        key,
        doctor: prescription.psychiatrist || prescription.doctor || { name: getDoctorName(prescription) },
        records: [],
      };
      existing.records.push(prescription);
      groupsByDoctor.set(key, existing);
    });
    return [...groupsByDoctor.values()].map((group) => ({
      ...group,
      records: group.records.sort((left, right) => new Date(right.issuedAt || 0) - new Date(left.issuedAt || 0)),
    }));
  }, [prescriptions]);

  useEffect(() => {
    setActiveDoctorKey((current) => current && groupedPrescriptions.some((group) => group.key === current) ? current : "");
    setDetailRecordId((current) =>
      current && groupedPrescriptions.some((group) => group.records.some((record) => String(record.id) === String(current)))
        ? current
        : "",
    );
  }, [groupedPrescriptions]);

  useEffect(() => () => {
    prescriptions.forEach((item) => item.localFileUrl && URL.revokeObjectURL(item.localFileUrl));
  }, [prescriptions]);

  const regeneratePrescriptionPdf = async (prescription) => {
    let patientPhoto = "";
    if (prescription.hasPatientPhoto) {
      const response = await axiosInstance.get(`${API_BASE_URL}/api/prescriptions/${prescription.id}/photo`, { responseType: "blob" });
      patientPhoto = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(response.data);
      });
    }
    const blob = await createPrescriptionPdf(prescription, undefined, {
      patientPhoto,
      watermarkImage: getPrescriptionFestivalTheme(prescription.festivalTheme).image,
    });
    return URL.createObjectURL(blob);
  };

  const loadPdfBlobUrl = async (prescription) => {
    if (prescription.medicines?.length) {
      return regeneratePrescriptionPdf(prescription);
    }
    try {
      const response = await axiosInstance.get(`${API_BASE_URL}/api/prescriptions/${prescription.id}/file`, { responseType: "blob" });
      const blob = response.data;
      return URL.createObjectURL(blob.type === "application/pdf" ? blob : new Blob([blob], { type: "application/pdf" }));
    } catch (fileError) {
      if (fileError.response?.status === 404 && prescription.medicines?.length) {
        return regeneratePrescriptionPdf(prescription);
      }
      throw fileError;
    }
  };

  const choosePatientPhoto = (prescription) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/jpeg,image/png,image/webp";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.size > 3 * 1024 * 1024) {
        setActionError("Patient photo must be smaller than 3 MB.");
        return;
      }
      try {
        setUploadingPhotoId(prescription.id);
        setActionError("");
        const formData = new FormData();
        formData.append("photo", file);
        await axiosInstance.post(`${API_BASE_URL}/api/prescriptions/${prescription.id}/photo`, formData);
        setPrescriptions((current) => current.map((item) => item.id === prescription.id ? {
          ...item,
          hasPatientPhoto: true,
          verificationStatus: "pending",
          rejectionReason: "",
        } : item));
      } catch (uploadError) {
        setActionError(uploadError.response?.data?.error || "Unable to upload patient photo");
      } finally {
        setUploadingPhotoId(null);
      }
    };
    input.click();
  };

  const closePreview = () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };

  const viewPrescription = async (prescription) => {
    if (!hasFileActions(prescription)) return;
    if (!prescription.hasPatientPhoto) {
      setActionError("Please upload your photo first to view this prescription.");
      return;
    }
    try {
      setViewingId(prescription.id);
      setActionError("");
      const url = await loadPdfBlobUrl(prescription);
      setPreview({ url, name: prescription.fileName || "Prescription.pdf" });
    } catch (viewError) {
      setActionError(viewError.message || "Unable to open prescription");
    } finally {
      setViewingId(null);
    }
  };

  const downloadPrescription = async (prescription) => {
    if (prescription.source === "appointment") {
      try {
        setDownloadingId(prescription.id);
        setActionError("");
        await downloadConsultationPrescription(prescription);
      } catch { setActionError("Unable to download prescription. Please try again."); }
      finally { setDownloadingId(null); }
      return;
    }
    if (!hasFileActions(prescription)) return;
    try {
      setDownloadingId(prescription.id);
      const blobUrl = await loadPdfBlobUrl(prescription);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = prescription.fileName || "Prescription.pdf";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      setActionError("Unable to download prescription. Please try again.");
    } finally {
      setDownloadingId(null);
    }
  };

  const printPrescription = async (prescription) => {
    if (!hasFileActions(prescription)) return;
    const printWindow = window.open("", "_blank");
    try {
      if (!printWindow) throw new Error("Allow pop-ups to print the prescription");
      printWindow.document.title = "Preparing prescription...";
      printWindow.document.body.innerHTML = '<p style="font-family:Arial;padding:24px">Preparing prescription for printing...</p>';
      setPrintingId(prescription.id);
      setActionError("");
      const url = await loadPdfBlobUrl(prescription);
      printWindow.addEventListener("load", () => {
        window.setTimeout(() => {
          printWindow.focus();
          printWindow.print();
          window.setTimeout(() => URL.revokeObjectURL(url), 30000);
        }, 700);
      }, { once: true });
      printWindow.location.replace(url);
    } catch (printError) {
      printWindow?.close();
      setActionError(printError.message || "Unable to print prescription");
    } finally {
      setPrintingId(null);
    }
  };

  const renderRecordDetails = (prescription) => {
    if (prescription.source === "appointment") return (
      <div className="rx-detail-panel">
        <div className="rx-card-actions rx-detail-actions" style={{ marginBottom: 20 }}>
          <button type="button" className="rx-download-btn" onClick={() => downloadPrescription(prescription)} disabled={downloadingId === prescription.id}>
            {downloadingId === prescription.id ? <FaSpinner className="spinning" /> : <FaDownload />} {downloadingId === prescription.id ? <PortalText text={"Downloading..."} /> : <PortalText text={"Download Prescription PDF"} />}
          </button>
        </div>
        <PrescriptionDocument record={prescription} />
      </div>
    );
    const medicines = prescription.medicines || [];
    const recommendedTests = prescription.recommendedTests || prescription.recommended_tests || [];
    const followUpDate = prescription.followUpDate || prescription.follow_up_date;
    const advice = prescription.advice || prescription.instructions;
    const additionalNotes = prescription.additionalNotes || prescription.additional_notes;
    const patientPhone = prescription.patient?.phone || prescription.patient?.mobile || prescription.patient?.phoneNumber;
    const patientEmail = prescription.patient?.email;
    const doctorSpecialization = Array.isArray(prescription.psychiatrist?.specialization)
      ? prescription.psychiatrist.specialization.join(", ")
      : prescription.psychiatrist?.specialization || prescription.psychiatrist?.qualification || "Doctor";
    return (
      <div className="rx-detail-panel">
        <div className="rx-detail-head">
          <span className={`rx-record-type ${prescription.source === "appointment" ? "appointment" : "pdf"}`}>
            {prescription.source === "appointment" ? <PortalText text={"Completed by doctor"} /> : <PortalText text={"PDF prescription"} />}
          </span>
          <h3><PortalText text={"Patient details"} /></h3>
          <p><FaCalendarAlt /> {formatDate(prescription.issuedAt)}</p>
        </div>

        <div className="rx-detail-summary">
          <div>
            <span><PortalText text={"Patient"} /></span>
            <strong>{getPatientName(prescription)}</strong>
            {(patientPhone || patientEmail) && <p>{[patientPhone, patientEmail].filter(Boolean).join(" · ")}</p>}
          </div>
          <div>
            <span>{getPrescriptionProviderLabel(prescription.psychiatrist || prescription.doctor, prescription)}</span>
            <strong>{getDoctorName(prescription)}</strong>
            <p>{doctorSpecialization}</p>
          </div>
          <div>
            <span><PortalText text={"Date"} /></span>
            <strong>{formatDate(prescription.issuedAt) || "-"}</strong>
            {prescription.appointmentTime && <p>{prescription.appointmentTime}</p>}
          </div>
          <div>
            <span><PortalText text={"Status"} /></span>
            <strong>{getRecordStatus(prescription)}</strong>
            <p>{followUpDate ? <PortalTemplate text={"Follow-up {0}"} values={[formatDate(followUpDate)]} /> : <PortalText text={"No follow-up required"} />}</p>
          </div>
        </div>

        <div className="rx-detail-block rx-problem-block">
          <h4><PortalText text={"Problem / Diagnosis"} /></h4>
          <p className="rx-preserve-lines">{getRecordTitle(prescription)}</p>
        </div>

        {medicines.length > 0 && (
          <div className="rx-detail-block">
            <h4><PortalText text={"Medicines / Tablets"} /></h4>
            <div className="rx-medicine-table-wrap">
              <table className="rx-medicine-table">
                <thead><tr><th>#</th><th><PortalText text={"Medicine"} /></th><th><PortalText text={"Dosage"} /></th><th><PortalText text={"Timing"} /></th><th><PortalText text={"Duration"} /></th></tr></thead>
                <tbody>
                  {medicines.map((medicine, index) => (
                    <tr key={`${prescription.id}-medicine-${index}`}>
                      <td>{index + 1}</td>
                      <td>{medicine.name || medicine.medicine || <PortalText text={"Medicine"} />}</td>
                      <td>{medicine.dosage || "-"}</td>
                      <td>{getMedicineTiming(medicine) || "-"}</td>
                      <td>{getMedicineDuration(medicine) || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {advice && (
          <div className="rx-detail-block">
            <h4><PortalText text={"Advice / Instructions"} /></h4>
            <p className="rx-preserve-lines">{advice}</p>
          </div>
        )}

        {additionalNotes && additionalNotes !== advice && (
          <div className="rx-detail-block">
            <h4><PortalText text={"Additional Notes"} /></h4>
            <p className="rx-preserve-lines">{additionalNotes}</p>
          </div>
        )}

        {(prescription.followUpRequired || followUpDate) && (
          <div className="rx-followup-box">
            <FaNotesMedical />
            <div><span><PortalText text={"Follow-up"} /></span><strong>{followUpDate ? formatDate(followUpDate) : <PortalText text={"Required"} />}</strong></div>
          </div>
        )}

        {recommendedTests.length > 0 && (
          <div className="rx-detail-block">
            <h4><PortalText text={"Recommended Tests"} /></h4>
            <div className="rx-tests-grid">
              {recommendedTests.map((test, index) => (
                <div className="rx-test-card" key={`${prescription.id}-test-${index}`}>
                  <strong>{test.testName || test.name || <PortalTemplate text={"Test {0}"} values={[index + 1]} />}</strong>
                  {test.completeBy && <span><PortalText text={"Complete by "} />{formatDate(test.completeBy)}</span>}
                  {test.reason && <p>{test.reason}</p>}
                  {test.instructions && <p>{test.instructions}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {getApprovedPrescriptionSignature(prescription, API_BASE_URL) && (
          <div className="rx-detail-block rx-consultant-signature">
            <h4><PortalText text={"Consultant signature"} /></h4>
            <img
              src={getApprovedPrescriptionSignature(prescription, API_BASE_URL)}
              alt="Consultant signature"
              onError={(event) => {
                const signatureSection = event.currentTarget.closest('.rx-consultant-signature');
                if (signatureSection) signatureSection.style.display = 'none';
              }}
            />
            <p>{getDoctorName(prescription)}</p>
          </div>
        )}

        {hasFileActions(prescription) && (
          <div className="rx-card-actions rx-detail-actions">
            <button type="button" className="rx-photo-btn" onClick={() => choosePatientPhoto(prescription)} disabled={uploadingPhotoId === prescription.id}>{uploadingPhotoId === prescription.id ? <FaSpinner className="spinning" /> : <FaCamera />} {prescription.hasPatientPhoto ? (t('change_photo') || <PortalText text={"Change Photo"} />) : (t('add_photo') || <PortalText text={"Add Photo"} />)}</button>
            <button type="button" className="rx-view-btn" onClick={() => viewPrescription(prescription)} disabled={viewingId === prescription.id}>{viewingId === prescription.id ? <FaSpinner className="spinning" /> : <FaEye />} {t('view') || <PortalText text={"View"} />}</button>
            <button type="button" className="rx-print-btn" onClick={() => printPrescription(prescription)} disabled={printingId === prescription.id || prescription.verificationStatus !== "verified"}>{printingId === prescription.id ? <FaSpinner className="spinning" /> : <FaPrint />} {t('print') || <PortalText text={"Print"} />}</button>
            <button type="button" className="rx-download-btn" onClick={() => downloadPrescription(prescription)} disabled={downloadingId === prescription.id || prescription.verificationStatus !== "verified"}>
              {downloadingId === prescription.id ? <FaSpinner className="spinning" /> : <FaDownload />} {downloadingId === prescription.id ? (t('downloading') || <PortalText text={"Downloading..."} />) : (t('download') || <PortalText text={"Download"} />)}
            </button>
          </div>
        )}
      </div>
    );
  };

  const activeDoctorGroup = groupedPrescriptions.find((group) => group.key === activeDoctorKey);
  const activeDetailRecord = activeDoctorGroup?.records.find((record) => String(record.id) === String(detailRecordId));

  return (
    <section className="rx-page rx-reference">
      <header className="rx-page-header portal-page-header">
        <div className="rx-page-heading">
          <div><h1>{t('my_prescriptions') || <PortalText text={"My Prescriptions"} />}</h1><span>{t('prescriptions_subtitle') || <PortalText text={"View and download prescriptions issued by your psychiatrist."} />}</span></div>
        </div>
        <button type="button" className="rx-refresh-btn" onClick={() => loadPrescriptions()} disabled={loading}><FaRedo className={loading ? "spinning" : ""} /> {t('refresh') || <PortalText text={"Refresh"} />}</button>
      </header>

      {actionError && <div className="rx-action-error">{actionError}<button type="button" onClick={() => setActionError("")}><FaTimes /></button></div>}

      {loading ? (
        <div className="rx-page-state"><FaSpinner className="spinning" /><p>{t('loading_prescriptions') || <PortalText text={"Loading prescriptions..."} />}</p></div>
      ) : error ? (
        <div className="rx-page-state rx-error"><FaFileMedical /><p>{error}</p><button onClick={loadPrescriptions}>{t('try_again') || <PortalText text={"Try again"} />}</button></div>
      ) : prescriptions.length === 0 ? (
        <div className="rx-page-state"><FaFileMedical /><h2>{t('no_prescriptions_yet') || <PortalText text={"No prescriptions yet"} />}</h2><p>{t('prescriptions_empty_state') || <PortalText text={"Prescriptions sent by your psychiatrist will appear here."} />}</p></div>
      ) : !activeDoctorGroup ? (
        <div className="rx-doctor-list">
          {groupedPrescriptions.map((group) => (
            <button
              type="button"
              className={`rx-doctor-card rx-doctor-select-card rx-provider-row ${getPrescriptionProviderLabel(group.doctor, group.records[0]) === "Consultant" ? "is-consultant" : ""}`}
              key={group.key}
              onClick={() => {
                setActiveDoctorKey(group.key);
                setDetailRecordId("");
              }}
            >
              <span className="rx-provider-icon"><ParticipantPhoto src={resolveProfileImage(group.doctor, API_BASE_URL)} name={group.doctor?.name || group.doctor?.fullName || "Provider"} className="rx-provider-photo" fallback={<FaUserMd aria-hidden="true" />} /></span>
              <div className="rx-provider-identity">
                <span className="rx-provider-role">{getPrescriptionProviderLabel(group.doctor, group.records[0])}</span>
                <h2>{group.doctor?.name || group.doctor?.fullName || <PortalText text={"Doctor"} />}</h2>
                <span className="rx-provider-count"><i aria-hidden="true"><FaFileMedical /></i><span><strong>{group.records.length}</strong> <PortalText text={group.records.length === 1 ? "record" : "records"} /></span></span>
              </div>
              <div className="rx-provider-latest"><span className="rx-provider-date-icon" aria-hidden="true"><FaCalendarAlt /></span><span><small><PortalText text="Latest prescription" /></small><time dateTime={group.records[0]?.issuedAt}>{formatDate(group.records[0]?.issuedAt) || "—"}</time></span></div>
              <span className="rx-provider-action"><span><PortalText text="View records" /></span><FaArrowRight aria-hidden="true" /></span>
            </button>
          ))}
        </div>
      ) : activeDetailRecord ? (
        <article className="rx-doctor-card rx-detail-page">
          <div className="rx-doctor-header rx-record-browser-header">
            <button type="button" className="rx-back-btn" onClick={() => setDetailRecordId("")}>
              <FaArrowLeft /><PortalText text={" Records"} /></button>
            <div className="rx-doctor-avatar"><ParticipantPhoto src={resolveProfileImage(activeDoctorGroup.doctor, API_BASE_URL)} name={activeDoctorGroup.doctor?.name || "Provider"} className="rx-provider-photo" fallback={<FaUserMd aria-hidden="true" />} /></div>
            <div>
              <span>{getPrescriptionProviderLabel(activeDetailRecord.psychiatrist || activeDetailRecord.doctor || activeDoctorGroup.doctor, activeDetailRecord)}</span>
              <h2>{activeDoctorGroup.doctor?.name || <PortalText text={"Doctor"} />}</h2>
              <p>{formatDate(activeDetailRecord.issuedAt)}<PortalText text={" patient record"} /></p>
            </div>
          </div>

          {renderRecordDetails(activeDetailRecord)}
          {activeDetailRecord.verificationStatus === "rejected" && activeDetailRecord.rejectionReason && <p className="rx-rejection"><PortalText text={"Photo rejected: "} />{activeDetailRecord.rejectionReason}</p>}
        </article>
      ) : (
        <article className="rx-doctor-card rx-record-browser">
          <div className="rx-doctor-header rx-record-browser-header">
            <button type="button" className="rx-back-btn" onClick={() => {
              setActiveDoctorKey("");
              setDetailRecordId("");
            }}>
              <FaArrowLeft /><PortalText text={" All providers"} /></button>
            <div className="rx-doctor-avatar"><ParticipantPhoto src={resolveProfileImage(activeDoctorGroup.doctor, API_BASE_URL)} name={activeDoctorGroup.doctor?.name || "Provider"} className="rx-provider-photo" fallback={<FaUserMd aria-hidden="true" />} /></div>
            <div>
              <span>{getPrescriptionProviderLabel(activeDoctorGroup.doctor, activeDoctorGroup.records[0])}</span>
              <h2>{activeDoctorGroup.doctor?.name || <PortalText text={"Doctor"} />}</h2>
              <p>{activeDoctorGroup.records.length}<PortalText text={" record"} />{activeDoctorGroup.records.length === 1 ? "" : "s"}</p>
            </div>
          </div>

          <div className="rx-record-table-section">
            <h3><PortalText text={"Date wise records"} /></h3>
            <div className="rx-record-table-wrap">
              <table className="rx-record-table">
                <thead>
                  <tr>
                    <th><PortalText text={"Date"} /></th>
                    <th><PortalText text={"Problem / Diagnosis"} /></th>
                    <th><PortalText text={"Status"} /></th>
                    <th><PortalText text={"Medicines"} /></th>
                    <th><PortalText text={"Follow-up"} /></th>
                    <th><PortalText text={"Action"} /></th>
                  </tr>
                </thead>
                <tbody>
                  {activeDoctorGroup.records.map((prescription) => {
                    const followUpDate = prescription.followUpDate || prescription.follow_up_date;
                    return (
                      <tr key={prescription.id}>
                        <td><span className="rx-table-date">{formatDate(prescription.issuedAt)}</span></td>
                        <td>{getRecordTitle(prescription)}</td>
                        <td><span className={`rx-table-status ${prescription.source === "appointment" ? "completed" : prescription.verificationStatus || "pending"}`}>{getRecordStatus(prescription)}</span></td>
                        <td>{(prescription.medicines || []).length || "-"}</td>
                        <td>{followUpDate ? formatDate(followUpDate) : <PortalText text={"Not required"} />}</td>
                        <td>
                          <button
                            type="button"
                            className="rx-table-view-btn"
                            onClick={() => { setDetailRecordId(prescription.id); loadPrescriptions(true); }}
                          >
                            <FaEye /><PortalText text={" View"} /></button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </article>
      )}

      {preview && (
        <div className="rx-preview-overlay" onMouseDown={(event) => event.target === event.currentTarget && closePreview()}>
          <PortalElement as="section" className="rx-preview-modal" role="dialog" aria-modal="true" aria-label="Prescription preview">
            <header><div><FaFileMedical /><span>{preview.name}</span></div><PortalElement as="button" type="button" onClick={closePreview} aria-label="Close prescription preview"><FaTimes /></PortalElement></header>
            <iframe src={preview.url} title={preview.name} />
          </PortalElement>
        </div>
      )}
    </section>
  );
}
