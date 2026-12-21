import EntriesSelect from "../EntriesSelect.jsx";
import { getAppointmentBookingType } from "../appointmentFeed.js";
import { filterFollowUps } from "./followUpFilters.js";
import { buildFollowUpPatients, followUpPatient, followUpDemographics, recordId } from "./followUpPatients.js";
import { usePortalLocale, usePortalTranslator, PortalText, PortalElement } from "../../common/PortalTranslation";
import React, { useEffect, useMemo, useState } from "react";
import { useDoctorUser } from "../doctorApi.js";
import axios from "../../../axiosConfig.js";
import {
  CalendarDays,
  CheckCircle,
  Download,
  Plus,
  Search,
  Users,
  X,
} from "lucide-react";
import { API_BASE_URL, getAuthHeaders } from "../doctorApi.js";
import "./FollowUp.css";
import { downloadDirectoryCsv, followUpExportColumns } from "../../../utils/directoryExport.js";
import useSocketRefresh from "../../../hooks/useSocketRefresh";

const FOLLOWUP_BASE_URL = `${API_BASE_URL}/followups`;

function FollowUp() {
  const portalLocale = usePortalLocale();
  const translateUi = usePortalTranslator();
  const authUser = useDoctorUser();
  const [followUps, setFollowUps] = useState([]);
  const [appointmentPatients, setAppointmentPatients] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [filteredPatients, setFilteredPatients] = useState([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [filterClinic, setFilterClinic] = useState("all");
  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const clearFilters = () => {
    setDateFrom(""); setDateTo(""); setFilterClinic("all");
    setFilterStatus("all"); setFilterType("all"); setSearchTerm("");
  };
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showAddModal, setShowAddModal] = useState(false);
  const [activeActionsId, setActiveActionsId] = useState(null);
  const [viewFollowUp, setViewFollowUp] = useState(null);
  const [editFollowUp, setEditFollowUp] = useState(null);
  const [status, setStatus] = useState("idle");
  const [apiError, setApiError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [newPatient, setNewPatient] = useState({
    patientId: "",
    appointmentId: "",
    followUpDate: "",
    followUpTime: "",
    followUpType: "routine",
    notes: "",
  });

  const getStoredAuthUser = () => {
    try {
      return JSON.parse(localStorage.getItem("userData") || "null");
    } catch {
      return null;
    }
  };

  const getDoctorId = () => {
    const user = authUser || getStoredAuthUser() || {};
    return user.doctor_id || user.doctorId || user.id || user._id || user.user_id || user.userId || "";
  };

  const getDoctorName = () => {
    const user = authUser || getStoredAuthUser() || {};
    return user.name || user.full_name || user.doctor_name || "Doctor";
  };

  const unwrapApiArray = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.followUps)) return payload.followUps;
    if (Array.isArray(payload?.followups)) return payload.followups;
    if (Array.isArray(payload?.data?.followUps)) return payload.data.followUps;
    if (Array.isArray(payload?.data?.followups)) return payload.data.followups;
    if (Array.isArray(payload?.appointments)) return payload.appointments;
    if (Array.isArray(payload?.data?.appointments)) return payload.data.appointments;
    if (Array.isArray(payload?.results)) return payload.results;
    return [];
  };

  const getPatient = followUpPatient;
  const getDoctor = (record) => record.doctor || record.doctor_details || {};

  const getPatientId = (record) => {
    const patient = getPatient(record);
    return recordId(record.patient_id || record.patientId || record.patient || patient);
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString(portalLocale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const normalizeDateInput = (dateStr) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    if (Number.isNaN(date.getTime())) return String(dateStr).slice(0, 10);
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  };

  const normalizeStatus = (value) => {
    const statusValue = String(value || "pending").toLowerCase().replace(/[\s-]+/g, "_");
    if (statusValue === "completed" || statusValue === "complete") return "completed";
    if (["pending", "scheduled", "upcoming", "due_today", "booked", "arrived", "in_progress", "missed", "cancelled"].includes(statusValue)) return statusValue;
    return statusValue;
  };

  const normalizeType = (value) => {
    const type = String(value || "routine").toLowerCase();
    if (type === "urgent") return "urgent";
    if (type === "consultation") return "consultation";
    return "routine";
  };

  const buildAppointmentPatients = buildFollowUpPatients;

  const normalizeFollowUp = (followUp, index, patients, visits = []) => {
    const patient = getPatient(followUp);
    const doctor = getDoctor(followUp);
    const patientId = getPatientId(followUp);
    const appointmentId = recordId(followUp.appointment_id || followUp.appointmentId || followUp.appointment);
    const walkinId = recordId(followUp.walkin_id || followUp.walkinId);
    const linkedVisit = visits.find((visit) => {
      const visitId = recordId(visit.id || visit._id || visit.appointment_id || visit.appointmentId);
      return (appointmentId && appointmentId === visitId && visit.__appointmentSource !== 'walkin') || (walkinId && walkinId === visitId && visit.__appointmentSource === 'walkin');
    });
    const followUpClinic = followUp.clinic || followUp.clinic_details || followUp.clinic_id || {};
    const visitClinic = linkedVisit?.clinic || linkedVisit?.clinic_details || linkedVisit?.clinic_id || {};
    const clinic = followUpClinic && typeof followUpClinic === "object" ? followUpClinic : {};
    const linkedClinic = visitClinic && typeof visitClinic === "object" ? visitClinic : {};
    const matchedPatient = patients.find((item) =>
      (patientId && String(item.patientId) === String(patientId)) ||
      (recordId(followUp.walkin_id) && String(item.walkinId) === String(recordId(followUp.walkin_id)))
    );

    return {
      id: followUp.id || followUp.followup_id || followUp.follow_up_id || followUp._id || index,
      doctorId: recordId(followUp.doctor_id || followUp.doctorId || doctor),
      clinicId: String(followUp.clinic_id?._id || followUp.clinic_id?.id || followUp.clinic_id || followUp.clinicId || clinic.id || clinic._id || linkedVisit?.clinic_id?._id || linkedVisit?.clinic_id?.id || linkedVisit?.clinic_id || linkedVisit?.clinicId || linkedClinic.id || linkedClinic._id || ""),
      clinicName: followUp.clinic_name || followUp.clinicName || clinic.clinic_name || clinic.name || linkedVisit?.clinic_name || linkedClinic.clinic_name || linkedClinic.name || "",
      patientId,
      walkinId: recordId(followUp.walkin_id),
      appointmentType: linkedVisit ? getAppointmentBookingType(linkedVisit) : walkinId ? 'walkin' : null,
      appointmentId: followUp.appointment_id || followUp.appointmentId || "",
      name:
        followUp.patient_name ||
        patient.name ||
        patient.fullName || patient.full_name ||
        matchedPatient?.name ||
        "N/A",
      ...followUpDemographics(followUp, matchedPatient),
      phone:
        followUp.phone_number ||
        followUp.phone ||
        patient.phoneNumber || patient.phone_number ||
        patient.phone ||
        matchedPatient?.phone ||
        "N/A",
      lastVisit: followUp.previous_visit_date || followUp.last_visit || followUp.lastVisit || null,
      actualVisit: followUp.actual_visit_date || null,
      reason: followUp.reason || '',
      linkedAppointmentId: recordId(followUp.follow_up_appointment_id || followUp.follow_up_walkin_id),
      followUpDate: followUp.follow_up_date || followUp.followUpDate || followUp.date,
      followUpTime: followUp.followup_time || followUp.follow_up_time || followUp.followUpTime || followUp.time || "",
      followUpStatus: normalizeStatus(followUp.status || followUp.followup_status || followUp.followUpStatus),
      followUpType: normalizeType(
        followUp.follow_up_type ||
        followUp.type ||
        followUp.followup_type ||
        followUp.followUpType
      ),
      notes: followUp.notes || followUp.reason || followUp.description || matchedPatient?.issue || "N/A",
      doctor: followUp.doctor_name || doctor.name || doctor.full_name || getDoctorName(),
    };
  };

  const loadAppointmentPatients = async (doctorId, signal) => {
    const options = {
      headers: getAuthHeaders(),
      params: { doctor_id: doctorId },
      signal,
    };
    const [response, walkins] = await Promise.all([
      axios.get(`${API_BASE_URL}/appointments`, options),
      axios.get(`${API_BASE_URL}/walkin-appointments`, options),
    ]);

    const appointments = unwrapApiArray(response.data).filter((appointment) => {
      const doctor = getDoctor(appointment);
      const appointmentDoctorId = appointment.doctor_id || appointment.doctorId || doctor.id || doctor._id;
      return !appointmentDoctorId || String(appointmentDoctorId) === String(doctorId);
    });

    const walkinAppointments = unwrapApiArray(walkins.data).map((row) => ({ ...row, __appointmentSource: 'walkin' }));
    const visits = [...appointments, ...walkinAppointments];
    const patients = buildAppointmentPatients(visits);
    setAppointmentPatients(patients);
    return { patients, visits };
  };

  const loadFollowUps = async (doctorId, signal, patients, visits) => {
    const response = await axios.get(FOLLOWUP_BASE_URL, {
      headers: getAuthHeaders(),
      params: { doctor_id: doctorId },
      signal,
    });

    const rows = unwrapApiArray(response.data)
      .map((row, index) => normalizeFollowUp(row, index, patients, visits))
      .filter((followUp) => !followUp.doctorId || String(followUp.doctorId) === String(doctorId));

    setFollowUps(rows);
  };

  const loadData = async (signal) => {
    const doctorId = getDoctorId();
    if (!doctorId) {
      setApiError("Doctor id not found. Please login again.");
      setStatus("failed");
      return;
    }

    try {
      setStatus("loading");
      setApiError("");
      const clinicResponse = await axios.get(`${API_BASE_URL}/clinics`, {
        headers: getAuthHeaders(), params: { doctor_id: doctorId }, signal,
      }).catch((clinicError) => {
        if (axios.isCancel(clinicError)) throw clinicError;
        return { data: [] };
      });
      const clinicRows = Array.isArray(clinicResponse.data) ? clinicResponse.data : clinicResponse.data?.clinics || clinicResponse.data?.data?.clinics || clinicResponse.data?.data || [];
      setClinics(clinicRows.map((clinic) => ({ id: String(clinic.id || clinic._id || clinic.clinic_id || ""), name: clinic.clinic_name || clinic.name || "Clinic" })).filter((clinic) => clinic.id));
      const { patients, visits } = await loadAppointmentPatients(doctorId, signal);
      await loadFollowUps(doctorId, signal, patients, visits);
      setStatus("succeeded");
    } catch (error) {
      if (axios.isCancel(error)) return;
      setApiError(error.response?.data?.message || error.response?.data?.error || error.message || "Failed to load follow-ups");
      setStatus("failed");
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    loadData(controller.signal);
    return () => controller.abort();
  }, [authUser]);
  useSocketRefresh(() => loadData(), ['followups:updated'], Boolean(authUser), { initial: false, fallbackIntervalMs: 30000 });

  const clinicScopedFollowUps = useMemo(() => {
    if (filterClinic === "all") return followUps;
    const selectedClinic = clinics.find((clinic) => clinic.id === filterClinic);
    return followUps.filter((followUp) => {
      if (followUp.clinicId) return followUp.clinicId === filterClinic;
      return Boolean(selectedClinic && followUp.clinicName && followUp.clinicName.trim().toLocaleLowerCase() === selectedClinic.name.trim().toLocaleLowerCase());
    });
  }, [followUps, filterClinic, clinics]);

  useEffect(() => {
    setFilteredPatients(filterFollowUps(clinicScopedFollowUps, { filterStatus, filterType, searchTerm, dateFrom, dateTo }));
  }, [clinicScopedFollowUps, filterStatus, filterType, searchTerm, dateFrom, dateTo]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filterStatus, filterType, searchTerm, dateFrom, dateTo, filterClinic]);

  const selectedPatient = useMemo(
    () => appointmentPatients.find((patient) => String(patient.id) === String(newPatient.patientId)),
    [appointmentPatients, newPatient.patientId]
  );

  const handleStatusChange = async (followUpId, newStatus) => {
    const current = followUps.find((patient) => patient.id === followUpId);
    if (!current) return;

    const previous = followUps;
    setFollowUps((prev) =>
      prev.map((patient) =>
        patient.id === followUpId ? { ...patient, followUpStatus: newStatus } : patient
      )
    );

    try {
      await axios.put(
        `${FOLLOWUP_BASE_URL}/${followUpId}`,
        {
          doctor_id: getDoctorId(),
          patient_id: current.patientId,
          appointment_id: current.appointmentId || undefined,
          follow_up_date: normalizeDateInput(current.followUpDate),
          follow_up_time: current.followUpTime || undefined,
          follow_up_type: current.followUpType,
          type: current.followUpType,
          status: newStatus,
          notes: current.notes,
        },
        { headers: getAuthHeaders() }
      );
    } catch (error) {
      setFollowUps(previous);
      alert(translateUi(error.response?.data?.message || error.response?.data?.error || "Failed to update follow-up status"));
    }
  };

  const resetForm = () => {
    setNewPatient({
      patientId: "",
      appointmentId: "",
      followUpDate: "",
      followUpTime: "",
      followUpType: "routine",
      notes: "",
    });
  };

  const handleAddPatient = async () => {
    const doctorId = getDoctorId();

    if (!newPatient.patientId || !newPatient.followUpDate) {
      alert(translateUi("Please select patient and follow-up date"));
      return;
    }

    const payload = {
      doctor_id: doctorId,
      patient_id: selectedPatient?.patientId || undefined,
      appointment_id: selectedPatient?.walkinId ? undefined : newPatient.appointmentId || selectedPatient?.appointmentId || undefined,
      walkin_id: selectedPatient?.walkinId || undefined,
      follow_up_date: newPatient.followUpDate,
      follow_up_time: newPatient.followUpTime || undefined,
      follow_up_type: newPatient.followUpType,
      type: newPatient.followUpType,
      status: "pending",
      reason: newPatient.notes || selectedPatient?.issue || "",
      notes: newPatient.notes || selectedPatient?.issue || "",
    };

    try {
      setIsSaving(true);
      await axios.post(FOLLOWUP_BASE_URL, payload, { headers: getAuthHeaders() });
      await loadData();
      setShowAddModal(false);
      resetForm();
    } catch (error) {
      alert(translateUi(error.response?.data?.message || error.response?.data?.error || "Failed to add follow-up"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteFollowUp = async (followUpId) => {
    if (!window.confirm(translateUi("Cancel this follow-up?"))) return;

    if (String(followUpId).startsWith("demo-")) {
      setActiveActionsId(null);
      return;
    }

    try {
      await axios.patch(`${FOLLOWUP_BASE_URL}/${followUpId}/cancel`, { doctor_id: getDoctorId() }, { headers: getAuthHeaders() });
      await loadData();
      setActiveActionsId(null);
    } catch (error) {
      alert(translateUi(error.response?.data?.message || error.response?.data?.error || "Failed to cancel follow-up"));
    }
  };

  const openEditFollowUp = (followUp) => {
    setEditFollowUp({
      ...followUp,
      form: {
        followUpDate: normalizeDateInput(followUp.followUpDate),
        followUpTime: followUp.followUpTime || "",
        followUpType: followUp.followUpType,
        followUpStatus: followUp.followUpStatus,
        notes: followUp.notes === "N/A" ? "" : followUp.notes || "",
      },
    });
    setViewFollowUp(null);
    setActiveActionsId(null);
  };

  const updateEditFollowUp = (field, value) => {
    setEditFollowUp((previous) => ({
      ...previous,
      form: { ...previous.form, [field]: value },
    }));
  };

  const handleUpdateFollowUp = async (event) => {
    event.preventDefault();
    if (!editFollowUp) return;

    const updated = {
      ...editFollowUp,
      followUpDate: editFollowUp.form.followUpDate,
      followUpTime: editFollowUp.form.followUpTime,
      followUpType: editFollowUp.form.followUpType,
      followUpStatus: editFollowUp.form.followUpStatus,
      notes: editFollowUp.form.notes || "N/A",
    };

    if (String(editFollowUp.id).startsWith("demo-")) {
      setEditFollowUp(null);
      return;
    }

    try {
      setIsSaving(true);
      await axios.put(
        `${FOLLOWUP_BASE_URL}/${editFollowUp.id}`,
        {
          doctor_id: getDoctorId(),
          patient_id: editFollowUp.patientId,
          appointment_id: editFollowUp.appointmentId || undefined,
          follow_up_date: updated.followUpDate,
          follow_up_time: updated.followUpTime || undefined,
          follow_up_type: updated.followUpType,
          type: updated.followUpType,
          notes: updated.notes,
        },
        { headers: getAuthHeaders() }
      );
      await loadData();
      setEditFollowUp(null);
    } catch (error) {
      alert(translateUi(error.response?.data?.message || error.response?.data?.error || "Failed to update follow-up"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewPatient((prev) => ({
      ...prev,
      [name]: value,
      ...(name === "patientId"
        ? {
            appointmentId:
              appointmentPatients.find((patient) => String(patient.id) === String(value))?.appointmentId || "",
          }
        : {}),
    }));
  };

  const getStatusClass = (status) => {
    switch (status) {
      case "completed": return "fup-status-badge-completed";
      case "scheduled": return "fup-status-badge-scheduled";
      default: return "fup-status-badge-pending";
    }
  };

  const getTypeClass = (type) => {
    switch (type) {
      case "urgent": return "fup-type-badge-urgent";
      case "consultation": return "fup-type-badge-consultation";
      default: return "fup-type-badge-routine";
    }
  };

  const getUpcomingCount = () => {
    const today = new Date();
    const nextWeek = new Date();
    nextWeek.setDate(today.getDate() + 7);

    return clinicScopedFollowUps.filter((p) => {
      const followUpDate = new Date(p.followUpDate);
      return followUpDate >= today && followUpDate <= nextWeek && p.followUpStatus !== "completed";
    }).length;
  };

  const getInitials = (name) =>
    String(name || "NA")
      .split(" ")
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();

  const getDueTodayCount = () => {
    const today = new Date().toDateString();
    return clinicScopedFollowUps.filter((patient) => {
      const date = new Date(patient.followUpDate);
      return !Number.isNaN(date.getTime()) && date.toDateString() === today;
    }).length;
  };

  const formatFollowUpDateTime = (patient) => {
    const date = formatDate(patient.followUpDate);
    return patient.followUpTime ? `${date}, ${patient.followUpTime}` : date;
  };

  const displayRows = filteredPatients;
  const handleExportFollowUps = () => {
    if (status !== "succeeded" || !displayRows.length || invalidDateRange) return;
    try {
      downloadDirectoryCsv(displayRows, followUpExportColumns, "follow-ups");
    } catch {
      alert(translateUi("Unable to export follow-ups. Please try again."));
    }
  };
  const totalPages = Math.max(1, Math.ceil(displayRows.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const firstRowIndex = displayRows.length ? (safeCurrentPage - 1) * pageSize : 0;
  const paginatedRows = displayRows.slice(firstRowIndex, firstRowIndex + pageSize);
  const lastRowIndex = Math.min(firstRowIndex + pageSize, displayRows.length);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const getVisiblePageNumbers = () => {
    const maxVisible = 5;
    let start = Math.max(1, safeCurrentPage - Math.floor(maxVisible / 2));
    const end = Math.min(totalPages, start + maxVisible - 1);
    start = Math.max(1, end - maxVisible + 1);
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  };
  const totalCount = displayRows.length;
  const pendingCount = clinicScopedFollowUps.filter((p) => ['pending', 'upcoming'].includes(p.followUpStatus)).length;
  const todayCount = clinicScopedFollowUps.filter((p) => p.followUpStatus === 'due_today').length;
  const completedCount = clinicScopedFollowUps.filter((p) => p.followUpStatus === "completed").length;
  const getPriorityLabel = (type) => (type === "consultation" ? "Medium" : type.charAt(0).toUpperCase() + type.slice(1));

  return (
    <div className="fup-container fup-screen">
      <header className="fup-page-header">
        <div>
          <h1><PortalText text={"Patient Follow-up Management"} /></h1>
          <p><PortalText text={"Track, schedule, and manage patient follow-ups efficiently."} /></p>
        </div>

        <div className="fup-header-actions">
          <button className="fup-export-button" type="button" onClick={handleExportFollowUps} disabled={status !== "succeeded" || !displayRows.length || invalidDateRange}>
            <Download size={15} /><PortalText text={" Export"} /></button>
          <button className="fup-add-button" onClick={() => setShowAddModal(true)} type="button">
            <Plus size={16} /><PortalText text={" Add Follow-up"} /></button>
        </div>
      </header>

      {apiError && (
        <div className="fup-api-error" role="alert">
          {translateUi(apiError)}
        </div>
      )}

      <section className="fup-stats-cards fup-screenshot-stats">
        <article className="fup-stat-card">
          <div className="fup-stat-top">
            <span className="fup-stat-icon fup-blue"><Users size={18} /></span>
            <span className="fup-trend muted"><PortalText text={"Live data"} /></span>
          </div>
          <p><PortalText text={"Total Patients"} /></p>
          <strong aria-live="polite">{status === 'loading' ? '…' : totalCount.toLocaleString(portalLocale)}</strong>
        </article>

        <article className="fup-stat-card">
          <div className="fup-stat-top">
            <span className="fup-stat-icon fup-orange"><CalendarDays size={18} /></span>
            <span className="fup-trend muted"><PortalText text={"Live data"} /></span>
          </div>
          <p><PortalText text={"Upcoming"} /></p>
          <strong>{pendingCount.toLocaleString(portalLocale)}</strong>
        </article>

        <article className="fup-stat-card">
          <div className="fup-stat-top">
            <span className="fup-stat-icon fup-blue"><CalendarDays size={18} /></span>
            <span className="fup-trend muted"><PortalText text={"Live data"} /></span>
          </div>
          <p><PortalText text={"Due Today"} /></p>
          <strong>{todayCount.toLocaleString(portalLocale)}</strong>
        </article>

        <article className="fup-stat-card">
          <div className="fup-stat-top">
            <span className="fup-stat-icon fup-green"><CheckCircle size={18} /></span>
            <span className="fup-trend muted"><PortalText text={"Live data"} /></span>
          </div>
          <p><PortalText text={"Completed"} /></p>
          <strong>{completedCount.toLocaleString(portalLocale)}</strong>
        </article>
        {[
          ['Booked', 'booked'], ['Arrived', 'arrived'], ['In Progress', 'in_progress'], ['Missed', 'missed'],
        ].map(([label, value]) => <article className="fup-stat-card" key={value}><div className="fup-stat-top"><span className="fup-stat-icon fup-blue"><CalendarDays size={18} /></span></div><p><PortalText text={label} /></p><strong>{followUps.filter(item => item.followUpStatus === value).length.toLocaleString(portalLocale)}</strong></article>)}
      </section>

      <section className="fup-list-card">
        <div className="fup-toolbar">
          <label data-search-field className="fup-search-box">
            <Search size={18} />
            <PortalElement as="input"
              type="search"
              placeholder="Search patient..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </label>

          <div className="fup-toolbar-actions">
            <select className="fup-filter-select" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
              <PortalElement as="option" value="all"><PortalText text={"All priorities"} /></PortalElement>
              <PortalElement as="option" value="routine"><PortalText text={"Routine"} /></PortalElement>
              <PortalElement as="option" value="urgent"><PortalText text={"Urgent"} /></PortalElement>
              <PortalElement as="option" value="consultation"><PortalText text={"Consultation"} /></PortalElement>
            </select>
            <select className="fup-filter-select" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <PortalElement as="option" value="all"><PortalText text={"Status"} /></PortalElement>
              <PortalElement as="option" value="pending"><PortalText text={"Pending"} /></PortalElement>
              <PortalElement as="option" value="scheduled"><PortalText text={"Scheduled"} /></PortalElement>
              <PortalElement as="option" value="upcoming"><PortalText text={"Upcoming"} /></PortalElement>
              <PortalElement as="option" value="due_today"><PortalText text={"Due Today"} /></PortalElement>
              <PortalElement as="option" value="booked"><PortalText text={"Booked"} /></PortalElement>
              <PortalElement as="option" value="arrived"><PortalText text={"Arrived"} /></PortalElement>
              <PortalElement as="option" value="in_progress"><PortalText text={"In Progress"} /></PortalElement>
              <PortalElement as="option" value="completed"><PortalText text={"Completed"} /></PortalElement>
              <PortalElement as="option" value="missed"><PortalText text={"Missed"} /></PortalElement>
              <PortalElement as="option" value="cancelled"><PortalText text={"Cancelled"} /></PortalElement>
            </select>
            <button className="fup-date-button" type="button" aria-expanded={showFilters} aria-controls="followup-filter-panel" onClick={() => setShowFilters(value => !value)}><PortalText text={"Date Range "} /><CalendarDays size={15} />
            </button>
          </div>
        </div>

        {showFilters && (
          <section id="followup-filter-panel" className="fup-filter-panel" aria-label={translateUi("Follow-up filters")}>
            <label><PortalText text="From date" /><input type="date" value={dateFrom} max={dateTo || undefined} onChange={event => setDateFrom(event.target.value)} aria-invalid={invalidDateRange} /></label>
            <label><PortalText text="To date" /><input type="date" value={dateTo} min={dateFrom || undefined} onChange={event => setDateTo(event.target.value)} aria-invalid={invalidDateRange} /></label>
            <label><PortalText text="Clinic" /><select value={filterClinic} onChange={event => setFilterClinic(event.target.value)}>
              <option value="all">{translateUi("All clinics")}</option>
              {clinics.map(clinic => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}
            </select></label>
            <button type="button" onClick={clearFilters}><PortalText text="Clear filters" /></button>
            {invalidDateRange && <p role="alert"><PortalText text="From date must be on or before To date." /></p>}
          </section>
        )}
        {(dateFrom || dateTo || filterClinic !== "all") && <div className="fup-applied-filters" role="status">
          {dateFrom && <span><PortalText text="From date" />: {formatDate(dateFrom)}</span>}
          {dateTo && <span><PortalText text="To date" />: {formatDate(dateTo)}</span>}
          {filterClinic !== "all" && <span>{clinics.find(clinic => clinic.id === filterClinic)?.name}</span>}
          <button type="button" onClick={clearFilters}><PortalText text="Clear filters" /></button>
        </div>}

        <div className="fup-table-scroll">
          <table className="fup-followup-table">
            <thead>
              <tr>
                <th><PortalText text={"Patient"} /></th>
                <th><PortalText text={"Age/Gen"} /></th>
                <th><PortalText text={"Next Follow-up"} /></th>
                <th><PortalText text={"Clinic"} /></th>
                <th><PortalText text="Appointment type" /></th>
                <th><PortalText text={"Doctor"} /></th>
                <th><PortalText text={"Priority"} /></th>
                <th><PortalText text={"Status"} /></th>
                <th><PortalText text={"Actions"} /></th>
              </tr>
            </thead>
            <tbody>
              {status === "loading" ? (
                <tr>
                  <td colSpan="9" className="fup-empty-cell"><PortalText text={"Loading follow-ups..."} /></td>
                </tr>
              ) : paginatedRows.length ? (
                paginatedRows.map((patient) => (
                  <tr key={patient.id}>
                    <td>
                      <div className="fup-patient-compact">
                        <span>{getInitials(patient.name)}</span>
                        <strong>{patient.name}</strong>
                      </div>
                    </td>
                    <td>{patient.age ?? <PortalText text={"N/A"} />}, {patient.gender || <PortalText text={"N/A"} />}</td>
                    <td>
                      <span className="fup-date-inline">
                        <CalendarDays size={14} /> {formatFollowUpDateTime(patient)}
                      </span>
                    </td>
                    <td>{patient.clinicName || clinics.find((clinic) => clinic.id === patient.clinicId)?.name || <PortalText text={"N/A"} />}</td>
                    <td>{patient.appointmentType ? <PortalText text={patient.appointmentType === "walkin" ? "Walk-in" : "Online"} /> : <PortalText text="N/A" />}</td>
                    <td>{patient.doctor}</td>
                    <td>
                      <span className={`fup-type-badge ${getTypeClass(patient.followUpType)}`}>
                        {getPriorityLabel(patient.followUpType)}
                      </span>
                    </td>
                    <td>
                      <span className={`fup-status-badge ${getStatusClass(patient.followUpStatus)}`}>
                        {patient.followUpStatus.replace(/_/g, " ").replace(/\b\w/g, letter => letter.toUpperCase())}
                      </span>
                    </td>
                    <td>
                      <div className="fup-row-actions">
                        {activeActionsId === patient.id ? (
                          <>
                            {['pending', 'upcoming', 'due_today', 'missed'].includes(patient.followUpStatus) && <PortalElement as="button" type="button" title="Update" aria-label={`Update ${patient.name}`} onClick={() => openEditFollowUp(patient)}>
                              <i className="fa-solid fa-pen"></i>
                            </PortalElement>}
                            <PortalElement as="button" type="button" title="View" aria-label={`View ${patient.name}`} onClick={() => { setViewFollowUp(patient); setActiveActionsId(null); }}>
                              <i className="fa-solid fa-eye"></i>
                            </PortalElement>
                            {['pending', 'upcoming', 'due_today', 'missed'].includes(patient.followUpStatus) && <PortalElement as="button" type="button" className="danger" title="Cancel" aria-label={`Cancel follow-up for ${patient.name}`} onClick={() => handleDeleteFollowUp(patient.id)}>
                              <i className="fa-solid fa-trash"></i>
                            </PortalElement>}
                            <PortalElement as="button" type="button" title="Close" aria-label="Close actions" onClick={() => setActiveActionsId(null)}>
                              <i className="fa-solid fa-ellipsis-vertical"></i>
                            </PortalElement>
                          </>
                        ) : (
                          <PortalElement as="button" type="button" className="fup-more-btn" title="More actions" aria-label={`More actions for ${patient.name}`} onClick={() => setActiveActionsId(patient.id)}>
                            <i className="fa-solid fa-ellipsis-vertical"></i>
                          </PortalElement>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="9" className="fup-empty-cell"><PortalText text={"No follow-ups found"} /></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <footer className="fup-table-footer">
          <span><PortalText text={"Showing "} />{displayRows.length ? firstRowIndex + 1 : 0}<PortalText text={" to "} />{lastRowIndex}<PortalText text={" of "} />{displayRows.length}<PortalText text={" entries"} /></span>
          <PortalElement as="div" className="fup-pagination" aria-label="Follow-up table pagination"><EntriesSelect value={pageSize} onChange={size => { setPageSize(size); setCurrentPage(1); }} />
            <PortalElement as="button"
              type="button"
              aria-label="Previous page"
              disabled={safeCurrentPage === 1}
              onClick={() => setCurrentPage(page => Math.max(1, page - 1))}><span aria-hidden="true">&#8249;</span></PortalElement>
            {getVisiblePageNumbers().map((pageNumber) => (
              <button
                type="button"
                key={pageNumber}
                className={pageNumber === safeCurrentPage ? "active" : ""}
                aria-current={pageNumber === safeCurrentPage ? "page" : undefined}
                onClick={() => setCurrentPage(pageNumber)}
              >
                {pageNumber}
              </button>
            ))}
            <PortalElement as="button"
              type="button"
              aria-label="Next page"
              disabled={safeCurrentPage === totalPages}
              onClick={() => setCurrentPage(page => Math.min(totalPages, page + 1))}><span aria-hidden="true">&#8250;</span></PortalElement>
          </PortalElement>
        </footer>
      </section>

      {showAddModal && (
        <div className="fup-modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="fup-modal" onClick={(event) => event.stopPropagation()}>
            <div className="fup-modal-header">
              <h2 className="fup-modal-title"><PortalText text={"Add New Follow-up"} /></h2>
              <PortalElement as="button" className="fup-modal-close" onClick={() => setShowAddModal(false)} type="button" aria-label="Close add follow-up">
                <X size={20} aria-hidden="true" />
              </PortalElement>
            </div>

            <div className="fup-modal-body">
              <div className="fup-form-group">
                <label className="fup-form-label"><PortalText text={"Patient *"} /></label>
                <select name="patientId" className="fup-form-input" value={newPatient.patientId} onChange={handleInputChange}>
                  <PortalElement as="option" value=""><PortalText text={"Select patient"} /></PortalElement>
                  {appointmentPatients.map((patient) => (
                    <option key={patient.id} value={patient.id}>
                      {patient.name} - {patient.phone}
                    </option>
                  ))}
                </select>
              </div>

              {selectedPatient && (
                <div className="fup-form-group">
                  <label className="fup-form-label"><PortalText text={"Last Appointment Issue"} /></label>
                  <input type="text" className="fup-form-input" value={selectedPatient.issue} disabled />
                </div>
              )}

              <div className="fup-form-group">
                <label className="fup-form-label"><PortalText text={"Follow-up Date *"} /></label>
                <input type="date" name="followUpDate" className="fup-form-input" value={newPatient.followUpDate} onChange={handleInputChange} />
              </div>

              <div className="fup-form-group">
                <label className="fup-form-label"><PortalText text={"Priority"} /></label>
                <select name="followUpType" className="fup-form-input" value={newPatient.followUpType} onChange={handleInputChange}>
                  <PortalElement as="option" value="routine"><PortalText text={"Routine"} /></PortalElement>
                  <PortalElement as="option" value="urgent"><PortalText text={"Urgent"} /></PortalElement>
                  <PortalElement as="option" value="consultation"><PortalText text={"Medium"} /></PortalElement>
                </select>
              </div>

              <div className="fup-form-group">
                <label className="fup-form-label"><PortalText text={"Notes"} /></label>
                <PortalElement as="textarea" name="notes" className="fup-form-textarea" value={newPatient.notes} onChange={handleInputChange} placeholder="Additional notes..." rows="3"></PortalElement>
              </div>
            </div>

            <div className="fup-modal-footer">
              <button className="fup-btn-secondary" onClick={() => setShowAddModal(false)} disabled={isSaving} type="button"><PortalText text={"Cancel"} /></button>
              <button className="fup-btn-primary" onClick={handleAddPatient} disabled={isSaving} type="button">
                {isSaving ? <PortalText text={"Saving..."} /> : <PortalText text={"Add Follow-up"} />}
              </button>
            </div>
          </div>
        </div>
      )}

      {editFollowUp && (
        <div className="fup-modal-overlay" role="dialog" aria-modal="true" onClick={() => setEditFollowUp(null)}>
          <form className="fup-modal" onSubmit={handleUpdateFollowUp} onClick={(event) => event.stopPropagation()}>
            <div className="fup-modal-header">
              <div>
                <h2 className="fup-modal-title"><PortalText text={"Update Follow-up"} /></h2>
                <p>{editFollowUp.name}</p>
              </div>
              <PortalElement as="button" className="fup-modal-close" type="button" onClick={() => setEditFollowUp(null)} aria-label="Close">×</PortalElement>
            </div>
            <div className="fup-modal-body">
              <div className="fup-form-group">
                <label className="fup-form-label"><PortalText text={"Follow-up Date *"} /></label>
                <input required type="date" className="fup-form-input" value={editFollowUp.form.followUpDate} onChange={(event) => updateEditFollowUp("followUpDate", event.target.value)} />
              </div>
              <div className="fup-form-row">
                <div className="fup-form-group fup-form-half">
                  <label className="fup-form-label"><PortalText text={"Priority"} /></label>
                  <select className="fup-form-input" value={editFollowUp.form.followUpType} onChange={(event) => updateEditFollowUp("followUpType", event.target.value)}>
                    <PortalElement as="option" value="routine"><PortalText text={"Routine"} /></PortalElement>
                    <PortalElement as="option" value="urgent"><PortalText text={"Urgent"} /></PortalElement>
                    <PortalElement as="option" value="consultation"><PortalText text={"Medium"} /></PortalElement>
                  </select>
                </div>
                <div className="fup-form-group fup-form-half"><label className="fup-form-label"><PortalText text={"Status"} /></label><div className="fup-form-input">{editFollowUp.form.followUpStatus.replace(/_/g, ' ')}</div></div>
              </div>
              <div className="fup-form-group">
                <label className="fup-form-label"><PortalText text={"Notes"} /></label>
                <textarea className="fup-form-textarea" rows="3" value={editFollowUp.form.notes} onChange={(event) => updateEditFollowUp("notes", event.target.value)} />
              </div>
            </div>
            <div className="fup-modal-footer">
              <button className="fup-btn-secondary" type="button" onClick={() => setEditFollowUp(null)}><PortalText text={"Cancel"} /></button>
              <button className="fup-btn-primary" type="submit" disabled={isSaving}>{isSaving ? <PortalText text={"Saving..."} /> : <PortalText text={"Update Follow-up"} />}</button>
            </div>
          </form>
        </div>
      )}

      {viewFollowUp && (
        <div className="fup-modal-overlay" role="dialog" aria-modal="true" onClick={() => setViewFollowUp(null)}>
          <div className="fup-modal fup-view-modal" onClick={(event) => event.stopPropagation()}>
            <div className="fup-modal-header">
              <div>
                <h2 className="fup-modal-title"><PortalText text={"Follow-up Details"} /></h2>
                <p>{viewFollowUp.name}</p>
              </div>
              <PortalElement as="button" className="fup-modal-close" type="button" onClick={() => setViewFollowUp(null)} aria-label="Close">×</PortalElement>
            </div>
            <div className="fup-modal-body fup-detail-grid">
              <div><span><PortalText text={"Patient"} /></span><strong>{viewFollowUp.name}</strong></div>
              <div><span><PortalText text="Patient ID" /></span><strong>{viewFollowUp.patientId || <PortalText text="Accountless walk-in" />}</strong></div>
              <div><span><PortalText text="Previous visit" /></span><strong>{viewFollowUp.lastVisit ? formatDate(viewFollowUp.lastVisit) : '—'}</strong></div>
              <div><span><PortalText text="Actual visit" /></span><strong>{viewFollowUp.actualVisit ? formatDate(viewFollowUp.actualVisit) : '—'}</strong></div>
              <div><span><PortalText text={"Age / Gender"} /></span><strong>{viewFollowUp.age ?? <PortalText text={"N/A"} />} / {viewFollowUp.gender || <PortalText text={"N/A"} />}</strong></div>
              <div><span><PortalText text={"Next Follow-up"} /></span><strong>{formatFollowUpDateTime(viewFollowUp)}</strong></div>
              <div><span><PortalText text="Appointment type" /></span><strong>{viewFollowUp.appointmentType ? <PortalText text={viewFollowUp.appointmentType === "walkin" ? "Walk-in" : "Online"} /> : <PortalText text="N/A" />}</strong></div>
              <div><span><PortalText text={"Doctor"} /></span><strong>{viewFollowUp.doctor}</strong></div>
              <div><span><PortalText text={"Priority"} /></span><strong>{getPriorityLabel(viewFollowUp.followUpType)}</strong></div>
              <div><span><PortalText text={"Status"} /></span><strong>{viewFollowUp.followUpStatus}</strong></div>
              <div><span><PortalText text="Linked appointment ID" /></span><strong>{viewFollowUp.linkedAppointmentId || '—'}</strong></div>
              <div className="wide-field"><span><PortalText text="Reason" /></span><strong>{viewFollowUp.reason || '—'}</strong></div>
              <div className="wide-field"><span><PortalText text={"Notes"} /></span><strong>{viewFollowUp.notes || <PortalText text={"N/A"} />}</strong></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default FollowUp;
