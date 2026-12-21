import { usePortalLocale, usePortalTranslator, PortalTemplate, PortalText, PortalElement } from "../../common/PortalTranslation";
import { medicineTiming, medicineDuration } from "../../common/prescriptionDetails.js";
import PatientProfileImage from "../../common/PatientProfileImage";
import { filterPatients, dateKey } from "./patientFilters.js";
// ===============================
// PatientDetailsPage.jsx (ReactJS)
// ===============================
import React, { useEffect, useRef, useState } from "react";
import { useDoctorUser } from "../doctorApi.js";
import axios from "../../../axiosConfig.js";
import { User, Phone, Calendar, Clock, Heart, Pill, Stethoscope, ChevronLeft, ChevronRight, RefreshCw, FileText, Download, Users, UserPlus, ClipboardList, X } from "lucide-react";
import "./PatientDetailsPage.css";
import { downloadDirectoryCsv, patientExportColumns } from '../../../utils/directoryExport.js';
import PatientPagination from "./PatientPagination.jsx";
import { patientCardDetails, appointmentDoctorName, appointmentVitals, isPatientDirectoryRecord, appointmentVisitDetails } from "./patientRecordDetails.js";
import { VitalsSummary } from '../../Receptionist/PatientVitals.jsx';
import { generatePrescriptionPDF } from "./pdfGenerator";
import { API_BASE_URL, getAuthHeaders } from "../doctorApi.js";
import { getAppointmentBookingType } from "../appointmentFeed.js";

export default function PatientDetailsPage() {
  const portalLocale = usePortalLocale();
  const translateUi = usePortalTranslator();
  const authUser = useDoctorUser();
  const [search, setSearch] = useState("");
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [showPatientList, setShowPatientList] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [patients, setPatients] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [clinicFilter, setClinicFilter] = useState("All");
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [patientPage, setPatientPage] = useState(1);
  const [recordPage, setRecordPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [patientPageSize, setPatientPageSize] = useState(10);
  const [recordPageSize, setRecordPageSize] = useState(10);

  // ===== Filter & Sort States =====
  const [genderFilter, setGenderFilter] = useState("All");
  const [bloodGroupFilter, setBloodGroupFilter] = useState("All");
  const [visitDateFilter, setVisitDateFilter] = useState("");
  const [sortBy, setSortBy] = useState("Newest First");

  const getStoredAuthUser = () => {
    try {
      return JSON.parse(localStorage.getItem("userData") || "null");
    } catch {
      return null;
    }
  };

  const extractDoctorId = (user) => {
    if (!user) return "";
    return user.doctor_id || user.doctorId || user.id || user._id || user.user_id || user.userId || "";
  };

  const storedDoctor = authUser || getStoredAuthUser();
  const doctorId = extractDoctorId(storedDoctor?.user || storedDoctor?.data?.user || storedDoctor);

  useEffect(() => {
    if (!doctorId) return;
    const controller = new AbortController();
    axios.get(`${API_BASE_URL}/clinics`, { headers: getAuthHeaders(), params: { doctor_id: doctorId }, signal: controller.signal })
      .then(({ data }) => {
        const rows = Array.isArray(data) ? data : data?.clinics || data?.data?.clinics || data?.data || [];
        setClinics(rows.map((clinic) => ({ id: String(clinic.id || clinic._id || clinic.clinic_id || ""), name: clinic.clinic_name || clinic.name || "Clinic" })).filter(clinic => clinic.id));
      }).catch((error) => { if (!axios.isCancel(error)) setClinics([]); });
    return () => controller.abort();
  }, [doctorId]);

  const unwrapApiArray = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    if (Array.isArray(payload?.appointments)) return payload.appointments;
    return [];
  };

  const formatDate = (value) => {
    if (!value) return "N/A";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString(portalLocale);
  };

  const formatTime = (value) => {
    if (!value) return "N/A";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleTimeString(portalLocale, { hour: "2-digit", minute: "2-digit" });
  };

  const parseMedicines = (value) => {
    if (Array.isArray(value)) return value;
    if (typeof value !== "string" || !value.trim()) return [];
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const formatMedicines = (appointment) => {
    if (appointment.medicine && String(appointment.medicine).trim()) {
      return String(appointment.medicine).trim();
    }
    const medicines = parseMedicines(appointment.medicines);
    if (!medicines.length) return appointment.tablets || appointment.medication || "N/A";
    return medicines.map((medicine) => {
      const timing = medicineTiming(medicine) || "Timing not specified";
      const durationText = medicineDuration(medicine);
      const duration = durationText ? ` - ${durationText}` : "";
      return `${medicine.name || "Medicine"}${medicine.dosage ? ` - ${medicine.dosage}` : ""} (${timing})${duration}`;
    }).join("\n");
  };

  const getMedicineDuration = (appointment) => {
    const medicines = parseMedicines(appointment.medicines);
    const durations = medicines.map(medicineDuration).filter(Boolean);
    return durations.length ? durations.join(", ") : appointment.days || appointment.duration || "N/A";
  };

  const hasFollowUp = (appointment) => {
    const value = appointment.follow_up_required ?? appointment.followUpRequired;
    return value === true || value === 1 || value === "1" || String(value).toLowerCase() === "true" || Boolean(appointment.follow_up_date || appointment.followUpDate);
  };

  const normalizeRecord = (appointment) => {
    const createdAt = appointment.appointment_date || appointment.date || appointment.created_at || appointment.createdAt;
    const appointmentTime = appointment.appointment_time || appointment.time || createdAt;
    return {
      id: appointment.id || appointment._id,
      clinicId: String(appointment.clinic_id?._id || appointment.clinic_id?.id || appointment.clinic_id || appointment.clinicId || appointment.clinic?.id || appointment.clinic?._id || ""),
      clinicName: appointment.clinic_name || appointment.clinic?.clinic_name || appointment.clinic?.name || appointment.clinic_details?.clinic_name || appointment.clinic_details?.name || "",
      prescriptionRecord: { ...appointment, doctorProfile: authUser || getStoredAuthUser() },
      timestamp: Date.parse(createdAt) || 0,
      dateKey: dateKey(createdAt),
      date: formatDate(createdAt),
      time: formatTime(appointmentTime),
      appointmentType: getAppointmentBookingType(appointment),
      ...appointmentVitals(appointment),
      vitals: appointment.vitals,
      ...appointmentVisitDetails(appointment),
      diagnosis: appointment.diagnosis || "N/A",
      tablets: formatMedicines(appointment),
      days: getMedicineDuration(appointment),
      doctor: appointmentDoctorName(appointment, authUser || getStoredAuthUser()),
      prescription: appointment.prescription || appointment.advice || appointment.additional_notes || appointment.additionalNotes || appointment.notes || "N/A",
      followUp: hasFollowUp(appointment)
        ? formatDate(appointment.follow_up_date || appointment.followUpDate || appointment.follow_up || appointment.followUp)
        : "Not required",
    };
  };

  const buildPatientsFromAppointments = (appointments) => {
    const byPatient = new Map();

    [...appointments].sort((a,b) => Date.parse(b.appointment_date || b.date || b.createdAt || 0) - Date.parse(a.appointment_date || a.date || a.createdAt || 0)).forEach((appointment) => {
      if (!isPatientDirectoryRecord(appointment)) return;
      const patient = patientCardDetails(appointment);
      const patientId = String(patient.id || `record-${appointment.id || appointment._id}`);
      const record = normalizeRecord(appointment);
      const existing = byPatient.get(patientId);

      const patientDetails = existing || {
        ...patient,
        profilePhoto: appointment.patient?.profilePhoto || appointment.patient?.avatarUrl || appointment.patient?.avatar || appointment.user?.profilePhoto,
        lastVisit: record.date,
        records: [],
      };

      if (existing) {
        for (const field of ['name', 'age', 'gender', 'phone', 'bloodGroup']) {
          if (['N/A', 'Unknown Patient', '', undefined, null].includes(patientDetails[field]) && !['N/A', 'Unknown Patient', '', undefined, null].includes(patient[field])) patientDetails[field] = patient[field];
        }
      }
      patientDetails.records.push(record);
      patientDetails.records.sort((a, b) => b.timestamp - a.timestamp);
      patientDetails.lastVisit = patientDetails.records[0]?.date || record.date;
      patientDetails.lastVisitKey = patientDetails.records[0]?.dateKey || record.dateKey;
      byPatient.set(patientId, patientDetails);
    });

    return Array.from(byPatient.values());
  };

  const patientBuilder = useRef(buildPatientsFromAppointments);
  patientBuilder.current = buildPatientsFromAppointments;

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    let inFlight = false;
    setStatus("loading");
    const loadPatients = async () => {
      if (inFlight || controller.signal.aborted) return;
      clearTimeout(timer);
      if (!doctorId) {
        setStatus("failed"); setError("Doctor ID not found. Please login again."); setPatients([]); return;
      }
      inFlight = true; setRefreshing(true);
      try {
        setError("");
        const responses = await Promise.allSettled(['/appointments', '/walkin-appointments'].map(path => axios.get(`${API_BASE_URL}${path}`, {
          headers: getAuthHeaders(), params: { doctor_id: doctorId, patient_directory: 'true' }, signal: controller.signal, timeout: 15000,
        })));
        if (controller.signal.aborted) return;
        if (responses.every(result => result.status === 'rejected')) throw responses[0].reason;
        if (responses.some(result => result.status === 'rejected')) setError('Some visit records could not load. Refresh to try again.');
        const appointments = responses.flatMap((result, index) => result.status === 'fulfilled' ? unwrapApiArray(result.value.data).map(record => ({ ...record, ...(index === 1 ? { __appointmentSource: 'walkin' } : {}), appointment_type: record.appointment_type || (index === 0 ? 'online' : 'walkin') })) : []).filter((appointment) => {
          const appointmentDoctorId = appointment.doctor_id || appointment.doctorId || appointment.doctor?.id || appointment.doctor?._id || appointment.counselor?._id || appointment.counselor?.id;
          return !appointmentDoctorId || String(typeof appointmentDoctorId === "object" ? appointmentDoctorId._id || appointmentDoctorId.id : appointmentDoctorId) === String(doctorId);
        });
        setPatients(patientBuilder.current(appointments)); setStatus("succeeded");
      } catch (error) {
        if (controller.signal.aborted) return;
        setStatus("failed"); setError(error.response?.data?.message || error.response?.data?.error || error.message || "Failed to load patient details"); setPatients([]);
      } finally {
        inFlight = false;
        if (!controller.signal.aborted) { setRefreshing(false); timer = setTimeout(loadPatients, 15000); }
      }
    };
    const onFocus = () => { if (document.visibilityState !== 'hidden') loadPatients(); };
    loadPatients();
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => { controller.abort(); clearTimeout(timer); window.removeEventListener('focus', onFocus); document.removeEventListener('visibilitychange', onFocus); };
  }, [doctorId, refreshKey]);

  useEffect(() => {
    if (!selectedPatient) return;
    const updated = patients.find(patient => patient.id === selectedPatient.id);
    if (!updated) { setSelectedPatient(null); setSelectedRecord(null); setShowPatientList(true); return; }
    setSelectedPatient(updated);
    setSelectedRecord(previous => previous ? updated.records.find(record => record.id === previous.id) || null : null);
  }, [patients, selectedPatient]);

  const selectedClinic = clinics.find(clinic => clinic.id === clinicFilter);
  const matchesClinicRecord = (record) => {
    if (clinicFilter === "All") return true;
    if (record.clinicId) return String(record.clinicId) === String(clinicFilter);
    return Boolean(record.clinicName && selectedClinic &&
      record.clinicName.trim().toLocaleLowerCase() === selectedClinic.name.trim().toLocaleLowerCase());
  };
  const filteredPatients = filterPatients(patients, { search, genderFilter, bloodGroupFilter, visitDateFilter, sortBy })
    .map(patient => clinicFilter === "All" ? patient : ({
      ...patient,
      records: patient.records.filter(matchesClinicRecord),
    }))
    .filter(patient => clinicFilter === "All" || patient.records.length > 0);
  const handleExportPatients = () => {
    if (status !== 'succeeded' || refreshing || !filteredPatients.length) return;
    try {
      downloadDirectoryCsv(filteredPatients, patientExportColumns, 'patients');
    } catch {
      alert(translateUi('Unable to export patients. Please try again.'));
    }
  };

  const patientTotalPages = Math.max(1, Math.ceil(filteredPatients.length / patientPageSize));
  const safePatientPage = Math.min(patientPage, patientTotalPages);
  const patientFirstIndex = filteredPatients.length ? (safePatientPage - 1) * patientPageSize : 0;
  const paginatedPatients = filteredPatients.slice(patientFirstIndex, patientFirstIndex + patientPageSize);
  const patientLastIndex = Math.min(patientFirstIndex + patientPageSize, filteredPatients.length);
  const selectedRecords = selectedPatient?.records.filter(matchesClinicRecord) || [];
  const recordTotalPages = Math.max(1, Math.ceil(selectedRecords.length / recordPageSize));
  const safeRecordPage = Math.min(recordPage, recordTotalPages);
  const recordFirstIndex = selectedRecords.length ? (safeRecordPage - 1) * recordPageSize : 0;
  const paginatedRecords = selectedRecords.slice(recordFirstIndex, recordFirstIndex + recordPageSize);
  const recordLastIndex = Math.min(recordFirstIndex + recordPageSize, selectedRecords.length);

  // Reset pagination when search OR any filter changes
  useEffect(() => {
    setPatientPage(1);
  }, [search, genderFilter, bloodGroupFilter, visitDateFilter, sortBy, clinicFilter]);

  useEffect(() => {
    if (patientPage > patientTotalPages) setPatientPage(patientTotalPages);
  }, [patientPage, patientTotalPages]);

  useEffect(() => {
    if (recordPage > recordTotalPages) setRecordPage(recordTotalPages);
  }, [recordPage, recordTotalPages]);

  const todaysAppointments = patients.reduce(
    (count, patient) => count + patient.records.filter((record) => record.dateKey === dateKey(new Date())).length,
    0
  );
  const pendingReports = patients.reduce(
    (count, patient) => count + patient.records.filter((record) => record.diagnosis === "N/A").length,
    0
  );

  const handlePatientClick = (patient) => {
    setSelectedPatient(patient);
    setSelectedRecord(null);
    setShowPatientList(false);
    setRecordPage(1);
  };

  const handleBackToPatients = () => {
    setShowPatientList(true);
    setSelectedPatient(null);
    setSelectedRecord(null);
  };

  const handleBackToRecords = () => {
    setSelectedRecord(null);
  };

  const handleDownloadPrescription = async () => {
    if (!selectedPatient || !selectedRecord) return;

    setIsDownloading(true);
    try {
      await generatePrescriptionPDF(selectedPatient, selectedRecord);
    } catch (error) {
      console.error("Error downloading prescription:", error);
      alert(translateUi("Failed to download prescription. Please try again."));
    } finally {
      setIsDownloading(false);
    }
  };

  // ===== Clear all filters =====
  const clearAllFilters = () => {
    setSearch("");
    setGenderFilter("All");
    setBloodGroupFilter("All");
    setVisitDateFilter("");
    setSortBy("Newest First");
    setClinicFilter("All");
  };

  const hasActiveFilters =
    search !== "" ||
    genderFilter !== "All" ||
    bloodGroupFilter !== "All" ||
    visitDateFilter !== "" ||
    sortBy !== "Newest First" ||
    clinicFilter !== "All";

  return (
    <div className="pd-container">
      {showPatientList && (
        <>
          <div className="pd-overview-header">
            <div>
              <h2 className="pd-title"><PortalText text={"Patients Medical Records"} /></h2>
              <p className="pd-subtitle"><PortalText text={"Comprehensive patient history and visit details"} /></p>
            </div>
            <div className="pd-header-actions"><button type="button" className="pd-refresh-btn" disabled={refreshing} onClick={() => setRefreshKey(value => value + 1)}><RefreshCw size={16} />{refreshing ? <PortalText text={"Refreshing..."} /> : <PortalText text={"Refresh"} />}</button><button type="button" className="pd-refresh-btn" onClick={handleExportPatients} disabled={status !== 'succeeded' || refreshing || filteredPatients.length === 0}><Download size={16} /><PortalText text="Export" /></button></div>
          </div>

          <div className="pd-stats-strip">
            <div className="pd-stat-tile">
              <div className="pd-stat-icon teal"><Users size={22} /></div>
              <small><PortalText text={"Total Patients"} /></small>
              <strong>{filteredPatients.length || 0}</strong>
            </div>
            <div className="pd-stat-tile">
              <div className="pd-stat-icon blue"><UserPlus size={22} /></div>
              <small><PortalText text={"New Admissions"} /></small>
              <strong>{patients.filter((patient) => patient.records.length === 1).length}</strong>
            </div>
            <div className="pd-stat-tile">
              <div className="pd-stat-icon red"><ClipboardList size={22} /></div>
              <small><PortalText text={"Pending Reports"} /></small>
              <strong>{pendingReports}</strong>
            </div>
            <div className="pd-stat-tile">
              <div className="pd-stat-icon slate"><Calendar size={22} /></div>
              <small><PortalText text={"Today's Appts"} /></small>
              <strong>{todaysAppointments}</strong>
            </div>
          </div>
        </>
      )}

      {error && status !== "failed" && <p className="pd-directory-error" role="alert">{translateUi(error)}</p>}
      <div className="pd-main-layout">
        {/* Patient List Section - Only shown when no patient selected */}
        {showPatientList && (
          <div className="pd-patient-list-section">
            <div className="pd-directory-header">
              <h3 className="pd-section-title"><PortalText text={"Patients Directory"} /></h3>
              <div data-search-field className="pd-directory-search">
                <PortalElement as="input"
                  type="search"
                  placeholder="Search patient"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            {/* ===== Working Filter Row ===== */}
            <div className="pd-directory-tools">
              <div className="pd-filter-row">
                <PortalElement as="select" className="pd-filter-select" value={clinicFilter} onChange={(e) => setClinicFilter(e.target.value)} aria-label="Filter by clinic">
                  <PortalElement as="option" value="All"><PortalText text="Clinic: All" /></PortalElement>
                  {clinics.map(clinic => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}
                </PortalElement>
                <PortalElement as="select"
                  className="pd-filter-select"
                  value={genderFilter}
                  onChange={(e) => setGenderFilter(e.target.value)}
                  aria-label="Filter by gender"
                >
                  <PortalElement as="option" value="All"><PortalText text={"Gender: All"} /></PortalElement>
                  <PortalElement as="option" value="Male"><PortalText text={"Male"} /></PortalElement>
                  <PortalElement as="option" value="Female"><PortalText text={"Female"} /></PortalElement>
                  <PortalElement as="option" value="Other"><PortalText text={"Other"} /></PortalElement>
                </PortalElement>

                <PortalElement as="select"
                  className="pd-filter-select"
                  value={bloodGroupFilter}
                  onChange={(e) => setBloodGroupFilter(e.target.value)}
                  aria-label="Filter by blood group"
                >
                  <PortalElement as="option" value="All"><PortalText text={"Blood Group: All"} /></PortalElement>
                  <PortalElement as="option" value="O+"><PortalText text={"O+"} /></PortalElement>
                  <PortalElement as="option" value="O-"><PortalText text={"O-"} /></PortalElement>
                  <PortalElement as="option" value="A+"><PortalText text={"A+"} /></PortalElement>
                  <PortalElement as="option" value="A-"><PortalText text={"A-"} /></PortalElement>
                  <PortalElement as="option" value="B+"><PortalText text={"B+"} /></PortalElement>
                  <PortalElement as="option" value="B-"><PortalText text={"B-"} /></PortalElement>
                  <PortalElement as="option" value="AB+"><PortalText text={"AB+"} /></PortalElement>
                  <PortalElement as="option" value="AB-"><PortalText text={"AB-"} /></PortalElement>
                </PortalElement>

                <label className="pd-visit-date-filter">
                  <PortalText text="Last visit date" />
                  <PortalElement as="input"
                    type="date"
                    className="pd-filter-select"
                    value={visitDateFilter}
                    onChange={(e) => setVisitDateFilter(e.target.value)}
                    aria-label="Filter by last visit date"
                  />
                </label>

                {hasActiveFilters && (
                  <PortalElement as="button"
                    type="button"
                    className="pd-clear-filters-btn"
                    onClick={clearAllFilters}
                    title="Clear all filters"
                  >
                    <X size={14} /><PortalText text={" Clear"} /></PortalElement>
                )}
              </div>

              <label className="pd-sort-control"><PortalText text={"Sort by:"} /><select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <PortalElement as="option" value={"Newest First"}><PortalText text={"Newest First"} /></PortalElement>
                  <PortalElement as="option" value={"Oldest First"}><PortalText text={"Oldest First"} /></PortalElement>
                  <PortalElement as="option" value={"Name A-Z"}><PortalText text={"Name A-Z"} /></PortalElement>
                </select>
              </label>
            </div>

            {error && status === "succeeded" && <p role="status">{translateUi(error)}</p>}
            {/* ===== Active Filter Summary ===== */}
            {hasActiveFilters && status === "succeeded" && (
              <div className="pd-filter-summary">
                <span><PortalText text={"Showing "} /><strong>{filteredPatients.length}</strong><PortalText text={" of"} />{" "}
                  <strong>{patients.length}</strong><PortalText text={" patients"} />{clinicFilter !== "All" && <> — {clinics.find(clinic => clinic.id === clinicFilter)?.name}: <strong>{filteredPatients.length}</strong> <PortalText text={"patients"} /></>}</span>
              </div>
            )}

            {status === "loading" ? (
              <div className="pd-empty-state">
                <FileText size={48} />
                <p><PortalText text={"Loading patients..."} /></p>
              </div>
            ) : status === "failed" ? (
              <div className="pd-empty-state">
                <FileText size={48} />
                <p>{translateUi(error)}</p>
              </div>
            ) : filteredPatients.length === 0 ? (
              <div className="pd-empty-state">
                <FileText size={48} />
                <p>
                  {hasActiveFilters
                    ? <PortalText text={"No patients match your filters. Try clearing them."} />
                    : <PortalText text={"No patients found for this doctor"} />}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="pd-clear-filters-btn"
                    onClick={clearAllFilters}
                    style={{ marginTop: 12 }}
                  >
                    <X size={14} /><PortalText text={" Clear Filters"} /></button>
                )}
              </div>
            ) : (
              <>
                <div className="pd-directory-table-scroll" role="region" aria-label={translateUi("Patients Directory")} tabIndex={0}>
                  <table className="pd-directory-table">
                    <thead>
                      <tr>
                        {["Patient", "Clinic / Hospital", "Age", "Gender", "Blood Group", "Last visit", "Doctor", "Visits", "Action"].map(label => (
                          <th scope="col" key={label}><PortalText text={label} /></th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedPatients.map(patient => (
                        <tr key={patient.id}>
                          <td>
                            <div className="pd-directory-patient">
                              <div className="pd-directory-avatar"><PatientProfileImage patient={patient} fallback={patient.name.charAt(0)} /></div>
                              <div className="pd-directory-identity">
                                <button type="button" className="pd-directory-name" onClick={() => handlePatientClick(patient)}>{patient.name}</button>
                                <span className="pd-directory-phone">{patient.phone}</span>
                              </div>
                            </div>
                          </td>
                          <td>{[...new Set(patient.records.map(record => record.clinicName || clinics.find(clinic => clinic.id === record.clinicId)?.name).filter(Boolean))].join(", ") || "N/A"}</td>
                          <td>{patient.age === "N/A" ? <PortalText text="Age not provided" /> : <PortalTemplate text="{0} years" values={[patient.age]} />}</td>
                          <td>{patient.gender === "N/A" ? <PortalText text="Gender not provided" /> : <PortalText text={patient.gender} />}</td>
                          <td>{patient.bloodGroup || "N/A"}</td>
                          <td>{patient.lastVisit}</td>
                          <td>{patient.records[0]?.doctor || appointmentDoctorName({}, authUser || getStoredAuthUser())}</td>
                          <td>{patient.records.length}</td>
                          <td><button type="button" className="pd-directory-view" onClick={() => handlePatientClick(patient)}><PortalText text="View visits" /><ChevronRight size={16} /></button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <PatientPagination page={safePatientPage} totalPages={patientTotalPages} total={filteredPatients.length} first={patientFirstIndex} last={patientLastIndex} label="patients" onChange={setPatientPage} pageSize={patientPageSize} onPageSizeChange={size => { setPatientPageSize(size); setPatientPage(1); }} />
              </>
            )}
          </div>
        )}

        {/* Selected Patient's Records Section */}
        {selectedPatient && !selectedRecord && (
          <div className="pd-records-section">
            <div className="pd-records-header">
              <button className="pd-back-btn" onClick={handleBackToPatients}>
                <ChevronLeft size={18} /><PortalText text={" Back to Patients"} /></button>
              <div className="pd-selected-patient-info">
                <div className="pd-patient-avatar-large">
                  {<PatientProfileImage patient={selectedPatient} fallback={selectedPatient.name.charAt(0)} />}
                </div>
                <div>
                  <h3 className="pd-patient-name-large">{selectedPatient.name}</h3>
                  <div className="pd-patient-details">
                    <span className="pd-age-gender"><User size={14} /><span>{selectedPatient.age === "N/A" ? <PortalText text={"Age not provided"} /> : <PortalTemplate text={"{0} years"} values={[selectedPatient.age]} />}</span><span>{selectedPatient.gender === "N/A" ? <PortalText text={"Gender not provided"} /> : selectedPatient.gender}</span></span>
                    <span><Phone size={14} /> {selectedPatient.phone}</span>
                    <span><Heart size={14} /><PortalText text={" Blood Group: "} />{selectedPatient.bloodGroup}</span>
                  </div>
                </div>
              </div>
            </div>

            <h3 className="pd-section-title">
              <Calendar size={20} /><PortalText text={" Visit History ("} />{selectedPatient.records.length}<PortalText text={" appointments)"} /></h3>

            {selectedPatient.records.length === 0 ? (
              <div className="pd-empty-state">
                <FileText size={48} />
                <p><PortalText text={"No visit records found for this patient"} /></p>
              </div>
            ) : (
              <div className="pd-records-table-container">
                <table className="pd-records-table">
                  <thead>
                    <tr>
                      <th><PortalText text={"Date"} /></th>
                      <th><PortalText text={"Clinic / Hospital"} /></th>
                      <th><PortalText text="Appointment type" /></th>
                      <th><PortalText text={"Problem"} /></th>
                      <th><PortalText text={"Doctor"} /></th>
                      <th><PortalText text={"Follow-up"} /></th>
                      <th><PortalText text={"Action"} /></th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedRecords.map((record) => (
                      <tr key={record.id} className="pd-record-row">
                        <td>
                          <div className="pd-date-cell">
                            <Calendar size={14} />
                            {record.date}
                          </div>
                          <div className="pd-time-cell">
                            <Clock size={14} />
                            {record.time}
                          </div>
                        </td>
                        <td>{record.clinicName || clinics.find(clinic => clinic.id === record.clinicId)?.name || "N/A"}</td>
                        <td><PortalText text={record.appointmentType === "walkin" ? "Walk-in" : "Online"} /></td>
                        <td className="pd-problem-cell">
                          {record.isEmergency && <span className="pd-emergency-visit"><PortalText text="Emergency appointment" /></span>}
                          <div className="pd-problem-tag">{record.problem}</div>
                        </td>
                        <td className="pd-doctor-cell">{record.doctor}</td>
                        <td>
                          <div className="pd-followup-badge">{record.followUp}</div>
                        </td>
                        <td>
                          <button
                            className="pd-view-detail-btn"
                            onClick={() => setSelectedRecord(record)}
                          >
                            <FileText size={14} /><PortalText text={" View Details"} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <PatientPagination page={safeRecordPage} totalPages={recordTotalPages} total={selectedRecords.length} first={recordFirstIndex} last={recordLastIndex} label="visits" onChange={setRecordPage} pageSize={recordPageSize} onPageSizeChange={size => { setRecordPageSize(size); setRecordPage(1); }} />
              </div>
            )}
          </div>
        )}

        {/* Record Details Section */}
        {selectedRecord && (
          <div className="pd-record-detail-section">
            <div className="pd-detail-header">
              <button className="pd-back-btn" onClick={handleBackToRecords}>
                <ChevronLeft size={18} /><PortalText text={" Back to Visits"} /></button>
              <h3 className="pd-section-title">
                <FileText size={20} /><PortalText text={" Visit Details"} /></h3>
            </div>

            <div className="pd-detail-card">
              <div className="pd-detail-patient-banner">
                <div className="pd-detail-avatar">{<PatientProfileImage patient={selectedPatient} fallback={selectedPatient.name.charAt(0)} />}</div>
                <div>
                  <h4 className="pd-detail-patient-name">{selectedPatient.name}</h4>
                  <div className="pd-detail-patient-meta">
                    <span className="pd-age-gender"><span>{selectedPatient.age === "N/A" ? <PortalText text={"Age not provided"} /> : <PortalTemplate text={"{0} years"} values={[selectedPatient.age]} />}</span><span>{selectedPatient.gender === "N/A" ? <PortalText text={"Gender not provided"} /> : selectedPatient.gender}</span></span>
                    
                    <span>{selectedPatient.bloodGroup}</span>
                    
                    <span>{selectedPatient.phone}</span>
                  </div>
                </div>
              </div>

              <div className="pd-detail-grid">
                <div className="pd-detail-column">
                  <h5 className="pd-detail-column-title"><PortalText text={"Visit Information"} /></h5>
                  <div className="pd-detail-item">
                    <span className="pd-detail-label"><PortalText text={"Date"} /></span>
                    <span className="pd-detail-value">
                      <Calendar size={14} /> {selectedRecord.date}
                    </span>
                  </div>
                  <div className="pd-detail-item">
                    <span className="pd-detail-label"><PortalText text={"Time"} /></span>
                    <span className="pd-detail-value">
                      <Clock size={14} /> {selectedRecord.time}
                    </span>
                  </div>
                  <div className="pd-detail-item">
                    <span className="pd-detail-label"><PortalText text="Appointment type" /></span>
                    <span className="pd-detail-value"><PortalText text={selectedRecord.appointmentType === "walkin" ? "Walk-in" : "Online"} /></span>
                  </div>
                  <div className="pd-detail-item">
                    <span className="pd-detail-label"><PortalText text={"Consulting Doctor"} /></span>
                    <span className="pd-detail-value pd-doctor-highlight">
                      <Stethoscope size={14} /> {selectedRecord.doctor}
                    </span>
                  </div>
                  <div className="pd-detail-item">
                    <span className="pd-detail-label"><PortalText text={"Follow-up Date"} /></span>
                    <span className="pd-detail-value pd-followup-highlight">
                      {selectedRecord.followUp}
                    </span>
                  </div>
                </div>

                <div className="pd-detail-column">
                  <h5 className="pd-detail-column-title"><PortalText text={"Vital Signs"} /></h5>
                  {selectedRecord.vitals && <VitalsSummary vitals={selectedRecord.vitals} />}
                  {!selectedRecord.vitals && <div className="pd-vitals-grid">
                    <div className="pd-vital-card">
                      <div className="pd-vital-icon bp-icon">
                        <Heart size={18} />
                      </div>
                      <div>
                        <div className="pd-vital-label"><PortalText text={"Blood Pressure"} /></div>
                        <div className="pd-vital-value">{selectedRecord.bp}<PortalText text={" mmHg"} /></div>
                      </div>
                    </div>
                    <div className="pd-vital-card">
                      <div className="pd-vital-icon pulse-icon">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
                        </svg>
                      </div>
                      <div>
                        <div className="pd-vital-label"><PortalText text={"Pulse Rate"} /></div>
                        <div className="pd-vital-value">{selectedRecord.pulse}<PortalText text={" bpm"} /></div>
                      </div>
                    </div>
                    <div className="pd-vital-card">
                      <div className="pd-vital-icon temp-icon">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/>
                        </svg>
                      </div>
                      <div>
                        <div className="pd-vital-label"><PortalText text={"Temperature"} /></div>
                        <div className="pd-vital-value">{selectedRecord.temperature}</div>
                      </div>
                    </div>
                  </div>}
                </div>

                <div className="pd-detail-column pd-medical-information">
                  <h5 className="pd-detail-column-title"><PortalText text={"Medical Information"} /></h5>
                  <div className="pd-detail-item">
                    <span className="pd-detail-label"><PortalText text={"Presenting Problem"} /></span>
                    {selectedRecord.isEmergency && <span className="pd-emergency-visit"><PortalText text="Emergency appointment" /></span>}
                    <span className="pd-detail-value pd-problem-value">{selectedRecord.problem}</span>
                  </div>
                  <div className="pd-detail-item">
                    <span className="pd-detail-label"><PortalText text={"Diagnosis"} /></span>
                    <span className="pd-detail-value">{selectedRecord.diagnosis}</span>
                  </div>
                </div>

                <div className="pd-detail-column pd-prescription-column">
                  <h5 className="pd-detail-column-title">
                    <Pill size={18} /><PortalText text={" Prescription"} /></h5>
                  <div className="pd-prescription-box">
                    <div className="pd-medication-list">
                      <div className="pd-medication-item">
                        <div className="pd-medication-name"><PortalText text={"Medication"} /></div>
                        <div className="pd-medication-details">{selectedRecord.tablets}</div>
                      </div>
                      <div className="pd-medication-item">
                        <div className="pd-medication-name"><PortalText text={"Duration"} /></div>
                        <div className="pd-medication-details">{selectedRecord.days}</div>
                      </div>
                    </div>
                    <div className="pd-instructions">
                      <h6><PortalText text={"Doctor's Instructions:"} /></h6>
                      <p>{selectedRecord.prescription}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pd-detail-actions">
                <button
                  className="pd-btn-primary"
                  onClick={handleDownloadPrescription}
                  disabled={isDownloading}
                >
                  {isDownloading ? (
                    <>
                      <span className="pd-spinner"></span><PortalText text={"Downloading..."} /></>
                  ) : (
                    <>
                      <Download size={16} /><PortalText text={"Download Prescription"} /></>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>


    </div>
  );
}
