import { TimeBalance } from "../../common/session/TimeChoices";
import { timeText } from "../../common/session/bookingChoices";
import EntriesSelect from "../EntriesSelect.jsx";
import { usePortalLocale, usePortalTranslator, PortalTemplate, PortalText, PortalElement } from "../../common/PortalTranslation";
import React, { useEffect, useRef, useState } from "react";
import DoctorVitalsButton from '../DoctorVitalsButton.jsx';
import { useDoctorUser } from "../doctorApi.js";
import axios from "../../../axiosConfig.js";
import { API_BASE_URL, getAuthHeaders } from "../doctorApi.js";
import "./Appointment List.css";
import { downloadDirectoryCsv, appointmentExportColumns } from '../../../utils/directoryExport.js';
import { getAppointmentPatientDetails } from "./patientDetails.js";
import { getAppointmentSource, getAppointmentApiId, mergeAppointmentLists, getAppointmentCancellationState, isActiveDoctorAppointment } from "../appointmentFeed.js";
import { todayAppointmentDate, getAppointmentListSummary, matchesAppointmentDate, getConsultationDurationMs, getAppointmentListType } from "./appointmentListSummary.js";

const getPatientInitials = (name = "") => {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length || words[0].toUpperCase() === "N/A") return "P";
  return words.slice(0, 2).map((word) => word[0]?.toUpperCase()).join("");
};

function PatientAvatar({ name, avatarUrl, size = "sm" }) {
  const [imageFailed, setImageFailed] = useState(false);
  const shouldShowImage = Boolean(avatarUrl) && !imageFailed;

  return (
    <span className={`appointment-patient-avatar ${size}`}>
      {shouldShowImage ? (
        <img
          src={avatarUrl}
          alt={`${name || "Patient"} avatar`}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span>{getPatientInitials(name)}</span>
      )}
    </span>
  );
}

function AppointmentReview({ value }) {
  if (!value?.stars) return <span className="appointment-review-empty"><PortalText text="Not rated" /></span>;
  return <div className="appointment-review">
    <strong><i className="fa-solid fa-star" aria-hidden="true" /> {value.stars} / 5</strong>
    <p>{value.review || <PortalText text="No written review" />}</p>
  </div>;
}

export default function AppointmentList() {
  const tableScrollRef = useRef(null);
  const bottomScrollRef = useRef(null);
  const [tableScrollWidth, setTableScrollWidth] = useState(0);
  const [showStickyScroll, setShowStickyScroll] = useState(false);

  useEffect(() => {
    const container = tableScrollRef.current;
    const table = container?.querySelector("table");
    if (!container || !table) return;
    const updateWidth = () => setTableScrollWidth(table.scrollWidth);
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(container);
    observer.observe(table);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const container = tableScrollRef.current;
    if (!container) return;
    const updateVisibility = () => {
      const rect = container.getBoundingClientRect();
      setShowStickyScroll(rect.top < window.innerHeight && rect.bottom > window.innerHeight && container.scrollWidth > container.clientWidth);
    };
    const observer = new ResizeObserver(updateVisibility);
    observer.observe(container);
    window.addEventListener("scroll", updateVisibility, true);
    window.addEventListener("resize", updateVisibility);
    updateVisibility();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateVisibility, true);
      window.removeEventListener("resize", updateVisibility);
    };
  }, [tableScrollWidth]);

  const portalLocale = usePortalLocale();
  const translateUi = usePortalTranslator();
  const authUser = useDoctorUser();
  const [appointments, setAppointments] = useState([]);
  const [clinics, setClinics] = useState([]);
  const [clinicFilter, setClinicFilter] = useState("all");
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchText, setSearchText] = useState("");
  const [selectedRows, setSelectedRows] = useState([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [dateMode, setDateMode] = useState("single");
  const [endDate, setEndDate] = useState("");
  const [draftDate, setDraftDate] = useState("");
  const [draftEndDate, setDraftEndDate] = useState("");
  const [useDateRange, setUseDateRange] = useState(false);
  const [appointmentTab, setAppointmentTab] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [activeActionsId, setActiveActionsId] = useState(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [viewAppointment, setViewAppointment] = useState(null);
  const [editAppointment, setEditAppointment] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [paymentSettings, setPaymentSettings] = useState({ onlinePayment: true, upiBank: false, cash: true });
  const [newAppointment, setNewAppointment] = useState({
    patientName: "",
    phone: "",
    appointmentDate: new Date().toISOString().split("T")[0],
    appointmentTime: "",
    test: "",
    location: "",
    type: "Clinic",
    status: "Pending",
    paymentMethod: "cash",
    paymentAmount: "",
    paymentReference: "",
    paymentStatus: "pending",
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

  useEffect(() => {
    const controller = new AbortController();
    const doctorId = getDoctorId();
    if (!doctorId) return () => controller.abort();
    axios.get(`${API_BASE_URL}/clinics`, {
      headers: getAuthHeaders(),
      params: { doctor_id: doctorId },
      signal: controller.signal,
    }).then(({ data }) => {
      const rows = Array.isArray(data) ? data : data?.clinics || data?.data?.clinics || data?.data || [];
      setClinics(rows.map((clinic) => ({
        id: String(clinic.id || clinic._id || clinic.clinic_id || ""),
        name: clinic.clinic_name || clinic.name || "Clinic",
      })).filter((clinic) => clinic.id));
    }).catch((loadError) => {
      if (!axios.isCancel(loadError)) setClinics([]);
    });
    return () => controller.abort();
  }, [authUser]);


  const loadPaymentSettings = () => {
    try {
      const stored = JSON.parse(localStorage.getItem(`doctorPaymentSettings:${getDoctorId() || "doctor"}`) || "null");
      const next = { onlinePayment: true, upiBank: false, cash: true, ...(stored || {}) };
      setPaymentSettings(next);
      return next;
    } catch {
      return { onlinePayment: true, upiBank: false, cash: true };
    }
  };

  const getEnabledPaymentMethods = (settings = paymentSettings) => [
    settings.cash && { value: "cash", label: "Cash" },
    settings.upiBank && { value: "upi", label: "UPI" },
    (settings.creditCard ?? settings.onlinePayment) && { value: "credit_card", label: "Credit Card" },
    (settings.debitCard ?? settings.onlinePayment) && { value: "debit_card", label: "Debit Card" },
  ].filter(Boolean);

  useEffect(() => {
    let active = true;
    const refreshPaymentSettings = async () => {
      try {
        const { data } = await axios.get('/api/payments/preferences');
        const methods = data.methods || [];
        const next = { cash: methods.includes('cash'), creditCard: methods.includes('credit_card'), debitCard: methods.includes('debit_card'), onlinePayment: methods.includes('credit_card') || methods.includes('debit_card'), upiBank: methods.includes('upi') };
        if (active) {
          setPaymentSettings(next);
          localStorage.setItem(`doctorPaymentSettings:${getDoctorId() || 'doctor'}`, JSON.stringify(next));
        }
      } catch { /* Keep the last available preferences until the next refresh. */ }
    };
    refreshPaymentSettings();
    window.addEventListener('provider-payment-settings-updated', refreshPaymentSettings);
    return () => { active = false; window.removeEventListener('provider-payment-settings-updated', refreshPaymentSettings); };
  }, []);

  const openNewAppointmentModal = () => {
    const settings = loadPaymentSettings();
    const firstMethod = getEnabledPaymentMethods(settings)[0]?.value || "";
    setNewAppointment((previous) => ({ ...previous, paymentMethod: firstMethod, paymentAmount: "", paymentReference: "", paymentStatus: "pending" }));
    setShowNewModal(true);
  };

  const unwrapApiArray = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.appointments)) return payload.appointments;
    if (Array.isArray(payload?.data?.appointments)) return payload.data.appointments;
    if (Array.isArray(payload?.results)) return payload.results;
    return [];
  };

  const formatDate = (value) => {
    if (!value) return "N/A";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString(portalLocale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const formatDateForInput = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const formatDateLabel = (value) => {
    if (!value) return "All Dates";
    const date = new Date(`${value}T00:00:00`);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString(portalLocale, {
      month: "short",
      day: "2-digit",
      year: "numeric",
    });
  };

  const formatTime = (value) => {
    if (!value) return "N/A";
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleTimeString(portalLocale, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    }

    const [hours, minutes] = String(value).split(":");
    if (!hours || !minutes) return "N/A";
    if (!Number.isFinite(Number(hours)) || !Number.isFinite(Number(minutes)) || Number(hours) < 0 || Number(hours) > 23 || Number(minutes) < 0 || Number(minutes) > 59) return "N/A";
    const time = new Date();
    time.setHours(Number(hours), Number(minutes), 0, 0);
    return time.toLocaleTimeString(portalLocale, {
      hour: "2-digit",
      minute: "2-digit",
        hour12: true,
    });
  };

  const getDoctor = (appointment) => appointment.doctor || appointment.doctor_details || {};
  const getClinic = (appointment) => appointment.clinic || appointment.clinic_details || appointment.clinic_id || {};

  const normalizeStatus = (value) => {
    const statusValue = String(value || "Pending").toLowerCase();
    if (statusValue === "confirmed" || statusValue === "accepted" || statusValue === "active") return "Confirmed";
    if (statusValue === "completed" || statusValue === "complete") return "Completed";
    if (statusValue === "cancelled" || statusValue === "canceled") return "Cancelled";
    return "Pending";
  };

  const normalizeType = (value) => {
    const mode = String(value || "").toLowerCase();
    if (mode === "offline" || mode === "clinic" || mode === "in-clinic") return "Clinic";
    if (mode === "video" || mode === "video-call") return "Video Call";
    if (mode === "voice" || mode === "voice-call") return "Voice Call";
    if (mode === "online") return "Online";
    return value || "N/A";
  };

  const normalizeAppointment = (appointment, index) => {
    const doctor = getDoctor(appointment);
    const clinic = getClinic(appointment);
    const source = getAppointmentSource(appointment);
    const apiId = getAppointmentApiId(appointment) || index;

    return {
      id: `${source}:${apiId}`,
      apiId,
      apiSource: source,
      vitalsAppointment: appointment,
      vitals: appointment.vitals,
      appointmentType: getAppointmentListType(appointment),
      consultationDurationMs: getConsultationDurationMs(appointment),
      doctorId: appointment.doctor_id || appointment.doctorId || appointment.counselor?._id || appointment.counselor?.id || doctor.id || doctor._id,
      tokenNumber:
        appointment.token_number ||
        appointment.tokenNumber ||
        appointment.token ||
        appointment.appointment_token ||
        appointment.appointmentToken ||
        "N/A",
      doctorName:
        appointment.doctor_name ||
        doctor.name ||
        doctor.full_name ||
        "N/A",
      clinicName:
        appointment.clinic_name ||
        clinic.name ||
        clinic.clinic_name ||
        "N/A",
      clinicId: String(appointment.clinic_id?._id || appointment.clinic_id?.id || appointment.clinic_id || appointment.clinicId || clinic.id || clinic._id || ""),
      date: formatDate(appointment.appointment_date || appointment.date || appointment.created_at),
      rawDate: formatDateForInput(appointment.appointment_date || appointment.date || appointment.created_at),
      time: formatTime(appointment.appointment_time || appointment.time || appointment.created_at),
      rawTime: appointment.appointment_time || appointment.time || appointment.created_at,
      type: normalizeType(appointment.consultation_mode || appointment.type || appointment.mode),
      status: getAppointmentCancellationState(appointment).completed ? 'Completed' : normalizeStatus(appointment.appointment_status || appointment.status),
      active: isActiveDoctorAppointment(appointment),
      isEmergency: String(appointment.priority || '').toLowerCase() === 'emergency',
      emergencyReason: appointment.emergency_reason || appointment.emergencyReason || '',
      awaitingEmergency: String(appointment.priority || '').toLowerCase() === 'emergency' && !appointment.appointment_time,
      delayMinutes: Number(appointment.delay_minutes || appointment.delayMinutes || 0),
      delayReason: appointment.delay_reason || appointment.delayReason || '',
      estimatedTime: appointment.estimated_appointment_time || appointment.estimatedAppointmentTime || '',
      originalTime: appointment.original_appointment_time || appointment.originalAppointmentTime || '',
      test:
        appointment.test_name ||
        appointment.reason ||
        appointment.issue ||
        appointment.symptoms ||
        appointment.department ||
        normalizeType(appointment.consultation_mode || appointment.type || appointment.mode),
      ...getAppointmentPatientDetails(appointment, API_BASE_URL),
      paymentMethod: String(appointment.payment_method || appointment.paymentMethod || "").toLowerCase(),
      paymentAmount: String(appointment.payment_method).toLowerCase() === "free" ? "0" : appointment.payment_amount || appointment.amount_paid || appointment.consultation_fee || appointment.paymentAmount || "",
      paymentReference: appointment.payment_reference || appointment.transaction_id || appointment.upi_reference || appointment.paymentReference || "",
      paymentStatus: String(appointment.payment_status || appointment.paymentStatus || "pending").toLowerCase(),
      doctorRating: appointment.doctorRating,
      clinicRating: appointment.clinicRating,
      sessionTime: appointment.consultation_time || null,
    };
  };

  useEffect(() => {
    const controller = new AbortController();
    let fetchVersion = 0;

    const loadAppointments = async (silent = false) => {
      const version = ++fetchVersion;
      const doctorId = getDoctorId();
      if (!doctorId) {
        setError("Doctor id not found. Please login again.");
        setStatus("failed");
        return;
      }

      try {
        if (!silent) setStatus("loading");
        setError("");
        const options = {
          headers: getAuthHeaders(),
          params: { doctor_id: doctorId },
          signal: controller.signal,
        };
        const [response, walkinResponse] = await Promise.all([
          axios.get(`${API_BASE_URL}/appointments`, options),
          axios.get(`${API_BASE_URL}/walkin-appointments`, options),
        ]);
        if (controller.signal.aborted || version !== fetchVersion) return;

        const rows = mergeAppointmentLists(unwrapApiArray(response.data),
          unwrapApiArray(walkinResponse.data).map((record) => ({ ...record, __appointmentSource: "walkin" })))
          .map(normalizeAppointment)
          .filter((appointment) => !appointment.doctorId || String(appointment.doctorId) === String(doctorId));

        setAppointments(rows);
        setStatus("succeeded");
      } catch (error) {
        if (controller.signal.aborted || version !== fetchVersion) return;
        if (axios.isCancel(error)) return;
        setError(error.response?.data?.message || error.response?.data?.error || error.message || "Failed to load appointments");
        setStatus("failed");
      }
    };

    loadAppointments();
    const refresh = () => { if (document.visibilityState !== 'hidden') loadAppointments(true); };
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { controller.abort(); window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [authUser, reloadKey]);

  const getUiStatus = (appointmentStatus) => {
    if (appointmentStatus === "Confirmed") {
      return { label: "Confirmed", className: "confirmed", icon: "fa-solid fa-calendar-check" };
    }
    if (appointmentStatus === "Completed") {
      return { label: "Completed", className: "completed", icon: "fa-solid fa-circle-check" };
    }
    if (appointmentStatus === "Cancelled") {
      return { label: "Cancelled", className: "cancelled", icon: "fa-solid fa-circle-xmark" };
    }
    return { label: "Pending", className: "pending", icon: "fa-solid fa-clock" };
  };

  const getAppointmentTime = (appointment) => {
    if (appointment.awaitingEmergency) return "Emergency ? time not assigned";
    const bookedTime = appointment.originalTime || appointment.rawTime;
    return bookedTime && bookedTime !== "N/A" ? formatTime(bookedTime) : appointment.time;
  };

  const clinicAppointments = appointments.filter((appointment) => {
    if (clinicFilter === "all") return true;
    if (appointment.clinicId) return appointment.clinicId === clinicFilter;
    const selectedClinic = clinics.find((clinic) => clinic.id === clinicFilter);
    return Boolean(selectedClinic && appointment.clinicName !== "N/A" &&
      appointment.clinicName.trim().toLocaleLowerCase() === selectedClinic.name.trim().toLocaleLowerCase());
  });
  const filteredAppointments = clinicAppointments.filter((appointment) => {
    const matchesTab = appointmentTab === "all" || appointment.appointmentType === appointmentTab;
    const matchesStatus = statusFilter === 'Active' ? appointment.active : statusFilter === "All" || appointment.status === statusFilter;
    const matchesDate = matchesAppointmentDate(appointment.rawDate, selectedDate, dateMode === "range" ? endDate : selectedDate);
    const query = searchText.trim().toLowerCase();
    const matchesSearch =
      !query ||
      [appointment.tokenNumber, appointment.patientName, appointment.phone, appointment.test, appointment.location, appointment.appointmentType]
        .join(" ")
        .toLowerCase()
        .includes(query);
    return matchesTab && matchesStatus && matchesDate && matchesSearch;
  });
  const summary = getAppointmentListSummary(clinicAppointments, selectedDate, dateMode === "range" ? endDate : selectedDate);
  const totalPages = Math.max(1, Math.ceil(filteredAppointments.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const firstRowIndex = filteredAppointments.length ? (safeCurrentPage - 1) * pageSize : 0;
  const paginatedAppointments = filteredAppointments.slice(firstRowIndex, firstRowIndex + pageSize);
  const lastRowIndex = Math.min(firstRowIndex + pageSize, filteredAppointments.length);

  const handleExportAppointments = () => {
    if (status !== 'succeeded' || !filteredAppointments.length) return;
    try {
      downloadDirectoryCsv(filteredAppointments, appointmentExportColumns, 'appointments');
    } catch {
      alert(translateUi('Unable to export appointments. Please try again.'));
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, searchText, selectedDate, endDate, dateMode, appointmentTab, clinicFilter]);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const allVisibleSelected =
    paginatedAppointments.length > 0 &&
    paginatedAppointments.every((appointment) => selectedRows.includes(appointment.id));

  const toggleAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedRows((prev) => prev.filter((id) => !paginatedAppointments.some((appointment) => appointment.id === id)));
      return;
    }

    setSelectedRows((prev) => Array.from(new Set([...prev, ...paginatedAppointments.map((appointment) => appointment.id)])));
  };

  const toggleRow = (id) => {
    setSelectedRows((prev) => (prev.includes(id) ? prev.filter((rowId) => rowId !== id) : [...prev, id]));
  };

  const updateNewAppointment = (field, value) => {
    setNewAppointment((prev) => ({ ...prev, [field]: value }));
  };

  const getFormTime = (appointment) => {
    if (!appointment?.rawTime || appointment.rawTime === "N/A") return "";
    const date = new Date(appointment.rawTime);
    if (!Number.isNaN(date.getTime())) {
      return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
    }
    return String(appointment.rawTime).slice(0, 5);
  };

  const appointmentToForm = (appointment) => ({
    patientName: appointment.patientName === "N/A" ? "" : appointment.patientName,
    phone: appointment.phone === "N/A" ? "" : appointment.phone,
    appointmentDate: appointment.rawDate || new Date().toISOString().split("T")[0],
    appointmentTime: getFormTime(appointment),
    test: appointment.test === "N/A" ? "" : appointment.test,
    location: appointment.location === "N/A" ? "" : appointment.location,
    type: appointment.type === "N/A" ? "Clinic" : appointment.type,
    status: appointment.status || "Confirmed",
    paymentMethod: appointment.paymentMethod || "",
    paymentAmount: appointment.paymentAmount || "",
    paymentReference: appointment.paymentReference || "",
    paymentStatus: appointment.paymentStatus || "pending",
  });

  const buildAppointmentFromForm = (form, existing = {}) => ({
    ...existing,
    id: existing.id || `local-${Date.now()}`,
    appointmentType: existing.appointmentType || "walkin",
    doctorId: existing.doctorId || getDoctorId(),
    patientName: form.patientName || "New Patient",
    doctorName: existing.doctorName || "N/A",
    clinicName: existing.clinicName || "N/A",
    phone: form.phone || "N/A",
    date: formatDate(form.appointmentDate),
    rawDate: form.appointmentDate,
    time: formatTime(form.appointmentTime),
    rawTime: `${form.appointmentDate}T${form.appointmentTime || "00:00"}`,
    type: form.type,
    status: form.status,
    test: form.test || form.type,
    location: form.location || "N/A",
    paymentMethod: form.paymentMethod,
    paymentAmount: form.paymentAmount,
    paymentReference: form.paymentReference,
    paymentStatus: form.paymentStatus,
  });

  const handleCreateAppointment = (event) => {
    event.preventDefault();
    if (!newAppointment.paymentMethod) return alert(translateUi("Enable and select a payment method in Payment Settings first."));
    if (!(Number(newAppointment.paymentAmount) > 0)) return alert(translateUi("Enter a valid payment amount."));
    if (newAppointment.paymentMethod !== "cash" && !newAppointment.paymentReference.trim()) {
      return alert(translateUi("Enter the UPI or online transaction reference number."));
    }
    const localAppointment = buildAppointmentFromForm(newAppointment);

    setAppointments((prev) => [localAppointment, ...prev]);
    setSelectedDate(newAppointment.appointmentDate);
    setShowNewModal(false);
    setNewAppointment({
      patientName: "",
      phone: "",
      appointmentDate: new Date().toISOString().split("T")[0],
      appointmentTime: "",
      test: "",
      location: "",
      type: "Clinic",
      status: "Pending",
      paymentMethod: getEnabledPaymentMethods()[0]?.value || "",
      paymentAmount: "",
      paymentReference: "",
      paymentStatus: "pending",
    });
  };

  const openEditAppointment = (appointment) => {
    const settings = loadPaymentSettings();
    const enabledMethods = getEnabledPaymentMethods(settings);
    const form = appointmentToForm(appointment);
    if (!enabledMethods.some((method) => method.value === form.paymentMethod)) {
      form.paymentMethod = enabledMethods[0]?.value || "";
      form.paymentReference = "";
    }
    setEditAppointment({ id: appointment.id, form });
    setViewAppointment(null);
    setActiveActionsId(null);
  };

  const updateEditAppointment = (field, value) => {
    setEditAppointment((prev) => ({ ...prev, form: { ...prev.form, [field]: value } }));
  };

  const handleUpdateAppointment = (event) => {
    event.preventDefault();
    if (!editAppointment.form.paymentMethod) return alert(translateUi("Select a payment method."));
    if (!(Number(editAppointment.form.paymentAmount) > 0)) return alert(translateUi("Enter a valid payment amount."));
    if (editAppointment.form.paymentMethod !== "cash" && !editAppointment.form.paymentReference.trim()) {
      return alert(translateUi("Enter the UPI or online transaction reference number."));
    }
    setAppointments((prev) =>
      prev.map((appointment) =>
        appointment.id === editAppointment.id
          ? buildAppointmentFromForm(editAppointment.form, appointment)
          : appointment
      )
    );
    setSelectedDate(editAppointment.form.appointmentDate);
    setEditAppointment(null);
  };

  const handleDeleteAppointment = async (appointment) => {
    if (!window.confirm(translateUi(`Delete appointment for ${appointment.patientName}?`))) return;
    setAppointments((prev) => prev.filter((item) => item.id !== appointment.id));
    setSelectedRows((prev) => prev.filter((id) => id !== appointment.id));
    setActiveActionsId(null);

    if (String(appointment.id).startsWith("local-")) return;

    try {
      await axios.delete(`${API_BASE_URL}/${appointment.apiSource === "walkin" ? "walkin-appointments" : "appointments"}/${appointment.apiId || appointment.id}`, {
        headers: getAuthHeaders(),
      });
    } catch (error) {
      setError(error.response?.data?.message || error.response?.data?.error || "Appointment removed locally. Delete API failed.");
    }
  };

  const clearAllFilters = () => {
    setAppointmentTab("all");
    setStatusFilter("All");
    setClinicFilter("all");
    setSearchText("");
    setSelectedDate("");
    setEndDate("");
    setDateMode("single");
  };

  const activeFilterChips = [
    clinicFilter !== "all" && {
      key: "clinic",
      label: `Clinic: ${clinics.find((clinic) => clinic.id === clinicFilter)?.name || "Selected clinic"}`,
      onClear: () => setClinicFilter("all"),
    },
    statusFilter !== "All" && {
      key: "status",
      label: `Status: ${statusFilter}`,
      onClear: () => setStatusFilter("All"),
    },
    selectedDate && {
      key: "date",
      label: `Date: ${formatDateLabel(selectedDate)}${dateMode === "range" ? ` - ${formatDateLabel(endDate)}` : ""}`,
      onClear: () => { setSelectedDate(""); setEndDate(""); setDateMode("single"); },
    },
    searchText.trim() && {
      key: "search",
      label: `Search: ${searchText.trim()}`,
      onClear: () => setSearchText(""),
    },
  ].filter(Boolean);

  return (
    <div className="appointment-page">
      <section className="appointment-header">
        <div><h1><PortalText text={"Appointments"} /></h1></div>
        <button type="button" className="appointment-export-btn" onClick={handleExportAppointments} disabled={status !== 'succeeded' || filteredAppointments.length === 0}><i className="fa-solid fa-download" aria-hidden="true" /><PortalText text="Export" /></button>
      </section>

      <PortalElement as="nav" className="appointment-source-tabs" aria-label="Appointment type">
        {[{key:"all",label:"All Appointments",count:summary.total}, {key:"online",label:"Online Appointments",count:summary.online}, {key:"walkin",label:"Walk-in Appointments",count:summary.walkin}].map((tab) => (
          <button type="button" key={tab.key} className={`${tab.key} ${appointmentTab === tab.key ? "active" : ""}`} aria-pressed={appointmentTab === tab.key} onClick={() => setAppointmentTab(tab.key)}>
            {<PortalText text={tab.label} />}<span>{tab.count}</span>
          </button>
        ))}
      </PortalElement>

      <PortalElement as="section" className="appointment-summary-grid" aria-label="Appointment summary for selected date">
        <article className="appointment-summary-card total"><span className="appointment-summary-icon"><i className="fa-solid fa-users" aria-hidden="true" /></span><div><strong>{summary.total}</strong><h2><PortalText text={"Total Appointments"} /></h2><p>{!selectedDate ? <PortalText text="All dates" /> : dateMode === "range" ? `${formatDateLabel(selectedDate)} - ${formatDateLabel(endDate)}` : formatDateLabel(selectedDate)}</p></div></article>
        <article className="appointment-summary-card online"><span className="appointment-summary-icon"><i className="fa-solid fa-wifi" aria-hidden="true" /></span><div><strong>{summary.online}</strong><h2><PortalText text={"Online Appointments"} /></h2><p>{summary.total ? Math.round(summary.online / summary.total * 100) : 0}<PortalText text={"% of total"} /></p></div></article>
        <article className="appointment-summary-card walkin"><span className="appointment-summary-icon"><i className="fa-solid fa-person-walking" aria-hidden="true" /></span><div><strong>{summary.walkin}</strong><h2><PortalText text={"Walk-in Appointments"} /></h2><p>{summary.total ? Math.round(summary.walkin / summary.total * 100) : 0}<PortalText text={"% of total"} /></p></div></article>
        <article className="appointment-summary-card average"><span className="appointment-summary-icon"><i className="fa-regular fa-clock" aria-hidden="true" /></span><div><h2><PortalText text={"Avg. Consultation Time"} /></h2><strong>{summary.averageMinutes === null ? "?" : <PortalTemplate text={"{0} min"} values={[summary.averageMinutes]} />}</strong><p><PortalText text={"Per completed patient"} /></p></div></article>
      </PortalElement>

      <PortalElement as="section" className="appointment-toolbar appointment-list-controls" aria-label="Appointment filters">
        <h2>{dateMode === "single" && selectedDate === todayAppointmentDate() ? <PortalText text={"Today's Appointments"} /> : <PortalText text={"Appointments"} />} <span>({filteredAppointments.length})</span></h2>
        <div className="appointment-list-filter-controls">
          <label className="appointment-status-selector">
            <i className="fa-solid fa-hospital" aria-hidden="true" />
            <PortalElement as="select" aria-label="Filter by clinic" value={clinicFilter} onChange={(event) => setClinicFilter(event.target.value)}>
              <PortalElement as="option" value="all"><PortalText text="All clinics" /></PortalElement>
              {clinics.map((clinic) => <option key={clinic.id} value={clinic.id}>{clinic.name}</option>)}
            </PortalElement>
          </label>
          <div data-search-field className="appointment-search-input">
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <PortalElement as="input" type="search" aria-label="Search appointments" placeholder="Search by name, phone, token..." value={searchText} onChange={(event) => setSearchText(event.target.value)} />
          </div>
          <label className="appointment-status-selector"><i className="fa-solid fa-filter" aria-hidden="true" />
            <PortalElement as="select" aria-label="Filter by appointment status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <PortalElement as="option" value="Active"><PortalText text="Active" /></PortalElement>
              <PortalElement as="option" value={"All"}><PortalText text={"All"} /></PortalElement><PortalElement as="option" value={"Pending"}><PortalText text={"Pending"} /></PortalElement><PortalElement as="option" value={"Confirmed"}><PortalText text={"Confirmed"} /></PortalElement><PortalElement as="option" value={"Completed"}><PortalText text={"Completed"} /></PortalElement><PortalElement as="option" value={"Cancelled"}><PortalText text={"Cancelled"} /></PortalElement>
            </PortalElement>
          </label>
          <button type="button" className="clear-filters-btn" onClick={clearAllFilters} disabled={activeFilterChips.length === 0}><PortalText text={"Clear"} /></button>
          <details className="appointment-date-filter" onToggle={(event) => {
            if (event.currentTarget.open) { setDraftDate(selectedDate); setDraftEndDate(endDate); setUseDateRange(dateMode === "range"); }
          }} onKeyDown={(event) => { if (event.key === "Escape") event.currentTarget.open = false; }}>
            <summary><i className="fa-regular fa-calendar" aria-hidden="true" />
              <span>{selectedDate ? `${formatDateLabel(selectedDate)}${dateMode === "range" ? ` - ${formatDateLabel(endDate)}` : ""}` : <PortalText text="Date filter" />}</span>
              <i className="fa-solid fa-chevron-down" aria-hidden="true" />
            </summary>
            <form className="appointment-date-panel" onSubmit={(event) => {
              event.preventDefault();
              setSelectedDate(draftDate); setEndDate(useDateRange ? draftEndDate : draftDate); setDateMode(useDateRange ? "range" : "single");
              event.currentTarget.closest("details").open = false;
            }}>
              <h2><PortalText text="Filter by date" /></h2>
              <label className="appointment-range-toggle"><input type="checkbox" checked={useDateRange} onChange={(event) => { setUseDateRange(event.target.checked); setDraftEndDate(draftDate); }} /><PortalText text="Select a date range" /></label>
              <div className="appointment-date-fields">
                <label><span><PortalText text={useDateRange ? "From" : "Date"} /></span>
                  <PortalElement as="input" type="date" required aria-label={useDateRange ? "Start date" : "Appointment date"} value={draftDate}
                    onChange={(event) => { setDraftDate(event.target.value); if (event.target.value > draftEndDate) setDraftEndDate(event.target.value); }} />
                </label>
                {useDateRange && <label><span><PortalText text="To" /></span>
                  <PortalElement as="input" type="date" required aria-label="End date" min={draftDate} value={draftEndDate} onChange={(event) => setDraftEndDate(event.target.value)} />
                </label>}
              </div>
              <div className="appointment-date-panel-actions">
                <button type="button" onClick={(event) => { setSelectedDate(""); setEndDate(""); setDateMode("single"); event.currentTarget.closest("details").open = false; }}><PortalText text="Clear" /></button>
                <button type="submit"><PortalText text="Apply" /></button>
              </div>
            </form>
          </details>
        </div>
      </PortalElement>

      {status === "failed" && (
        <div className="appointment-alert" role="alert">
          {translateUi(error)}
        </div>
      )}

      <section ref={tableScrollRef} onScroll={(event) => { if (bottomScrollRef.current) bottomScrollRef.current.scrollLeft = event.currentTarget.scrollLeft; }} className="appointment-table-shell" tabIndex={0} role="region" aria-label="Appointments table">
        <table className="appointment-table">
          <thead>
            <tr>
              <th className="check-cell"><input type="checkbox" checked={allVisibleSelected} onChange={toggleAllVisible} /></th>
              <th><PortalText text="Patient Name" /></th>
              <th><PortalText text="Token" /></th>
              <th className="appointment-time-column"><PortalText text="Time" /></th>
              <th className="appointment-date-column"><PortalText text="Appointment Date" /></th>
              <th><PortalText text={"Type"} /></th>
              <th className="test-column"><PortalText text={"Test"} /></th>
              <th className="location-column"><PortalText text={"Location"} /></th>
              <th><PortalText text={"Status"} /></th>
              <th><PortalText text="Vitals" /></th>
              <th className="review-column"><PortalText text="Doctor Review" /></th>
              <th className="review-column"><PortalText text="Clinic Review" /></th>
              <th className="more-cell"><i className="fa-solid fa-ellipsis-vertical"></i></th>
            </tr>
          </thead>
          <tbody>
            {status === "loading" ? (
              <tr>
                <td colSpan="13" className="appointment-empty"><PortalText text={"Loading appointments..."} /></td>
              </tr>
            ) : filteredAppointments.length === 0 ? (
              <tr>
                <td colSpan="13" className="appointment-empty"><PortalText text={"No appointments found"} /></td>
              </tr>
            ) : (
              paginatedAppointments.map((appointment, index) => {
                const statusMeta = getUiStatus(appointment.status);
                const isSelected = selectedRows.includes(appointment.id);
                return (
                  <tr key={appointment.id} className={`${isSelected ? "selected" : ""} ${appointment.isEmergency ? "doctor-emergency-row" : ""}`}>
                    <td className="check-cell">
                      <input type="checkbox" checked={isSelected} onChange={() => toggleRow(appointment.id)} />
                    </td>
                    <td>
                      <div className="appointment-patient-cell">
                        <PatientAvatar name={appointment.patientName} avatarUrl={appointment.patientAvatarUrl} />
                        <div className="appointment-patient-copy">
                          <span>{appointment.patientName}</span>
                          <small className="appointment-patient-phone">{appointment.phone}</small>
                          {appointment.isEmergency && <span className="doctor-emergency-badge"><i className="fa-solid fa-triangle-exclamation" aria-hidden="true" /><PortalText text={"Emergency"} /></span>}
                        </div>
                      </div>
                    </td>
                    <td>
                      {appointment.tokenNumber && appointment.tokenNumber !== "N/A"
                        ? <span className="token-badge">{appointment.tokenNumber}</span>
                        : <span className="token-empty">—</span>}
                    </td>
                    <td className="appointment-time-column"><span>{getAppointmentTime(appointment)}</span></td>
                    <td className="appointment-date-column">
                      {appointment.rawDate ? <time dateTime={appointment.rawDate}>{appointment.date}</time> : "N/A"}
                    </td>
                    <td><span className={`appointment-source-badge ${appointment.appointmentType}`}><i className={`fa-solid ${appointment.appointmentType === "walkin" ? "fa-person-walking" : "fa-wifi"}`} aria-hidden="true" />{appointment.appointmentType === "walkin" ? <PortalText text={"Walk-in"} /> : <PortalText text={"Online"} />}</span></td>
                    <td className="test-cell">{appointment.test}</td>
                    <td className="location-cell">{appointment.location}</td>
                    <td>
                      <span className={`status-pill ${statusMeta.className}`}>
                        <i className={statusMeta.icon}></i>
                        {<PortalText text={statusMeta.label} />}
                      </span>
                    </td>
                    <td className="appointment-vitals-cell">
                      <DoctorVitalsButton appointment={appointment} onSaved={(vitals) => {
                        setAppointments((current) => current.map((row) => row.id === appointment.id ? { ...row, vitals, vitalsAppointment: { ...row.vitalsAppointment, vitals } } : row));
                        setViewAppointment((current) => current?.id === appointment.id ? { ...current, vitals } : current);
                      }} />
                    </td>
                    <td className="appointment-review-cell"><AppointmentReview value={appointment.doctorRating} /></td>
                    <td className="appointment-review-cell"><AppointmentReview value={appointment.clinicRating} /></td>
                    <td className="more-cell">
                      {activeActionsId === appointment.id ? (
                        <div className="row-actions">
                          <PortalElement as="button" type="button" title="Refresh" onClick={() => setReloadKey((key) => key + 1)}><i className="fa-solid fa-rotate-left"></i></PortalElement>
                          <PortalElement as="button" type="button" title="Update" onClick={() => openEditAppointment(appointment)}><i className="fa-solid fa-pen"></i></PortalElement>
                          <PortalElement as="button" type="button" title="View" onClick={() => { setViewAppointment(appointment); setActiveActionsId(null); }}><i className="fa-solid fa-eye"></i></PortalElement>
                          <PortalElement as="button" type="button" className="danger" title="Delete" onClick={() => handleDeleteAppointment(appointment)}><i className="fa-solid fa-trash"></i></PortalElement>
                          <PortalElement as="button" type="button" onClick={() => setActiveActionsId(null)} title="Close"><i className="fa-solid fa-ellipsis-vertical"></i></PortalElement>
                        </div>
                      ) : (
                        <PortalElement as="button" type="button" className="more-btn" aria-label="More actions" onClick={() => setActiveActionsId(appointment.id)}>
                          <i className="fa-solid fa-ellipsis-vertical"></i>
                        </PortalElement>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </section>

      <div ref={bottomScrollRef} className="appointment-sticky-scroll" style={{ visibility: showStickyScroll ? "visible" : "hidden" }} role="region" aria-label="Scroll appointments horizontally" tabIndex={0} onScroll={(event) => { if (tableScrollRef.current) tableScrollRef.current.scrollLeft = event.currentTarget.scrollLeft; }}>
        <div style={{ width: tableScrollWidth, height: 1 }} />
      </div>
      <section className="appointment-pagination">
        <p><PortalText text={"Showing "} /><strong>{filteredAppointments.length ? firstRowIndex + 1 : 0}</strong><PortalText text={" to "} /><strong>{lastRowIndex}</strong><PortalText text={" of "} /><strong>{filteredAppointments.length}</strong><PortalText text={" appointments"} /></p>
        <div className="appointment-pagination-buttons"><EntriesSelect value={pageSize} onChange={size => { setPageSize(size); setCurrentPage(1); }} />
          <PortalElement as="button" type="button" aria-label="Previous page" disabled={safeCurrentPage === 1} onClick={() => setCurrentPage(page => Math.max(1, page - 1))}><span aria-hidden="true">&#8249;</span></PortalElement>
          {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
            <button type="button" key={page} className={page === safeCurrentPage ? "active" : ""} onClick={() => setCurrentPage(page)}>{page}</button>
          ))}
          <PortalElement as="button" type="button" aria-label="Next page" disabled={safeCurrentPage === totalPages} onClick={() => setCurrentPage(page => Math.min(totalPages, page + 1))}><span aria-hidden="true">&#8250;</span></PortalElement>
        </div>
      </section>

      {showNewModal && (
        <div className="appointment-modal-backdrop" role="dialog" aria-modal="true" onClick={() => setShowNewModal(false)}>
          <form className="appointment-modal" onSubmit={handleCreateAppointment} onClick={(event) => event.stopPropagation()}>
            <div className="appointment-modal-header">
              <div>
                <h2><PortalText text={"New Appointment"} /></h2>
                <p><PortalText text={"Create appointment details. API connection can be wired after UI approval."} /></p>
              </div>
              <PortalElement as="button" type="button" onClick={() => setShowNewModal(false)} aria-label="Close">
                <i className="fa-solid fa-xmark"></i>
              </PortalElement>
            </div>

            <div className="appointment-form-grid">
              <label><PortalText text={"Patient Name"} /><PortalElement as="input"
                  required
                  value={newAppointment.patientName}
                  onChange={(event) => updateNewAppointment("patientName", event.target.value)}
                  placeholder="Enter patient name"
                />
              </label>
              <label><PortalText text={"Phone No"} /><PortalElement as="input"
                  value={newAppointment.phone}
                  onChange={(event) => updateNewAppointment("phone", event.target.value)}
                  placeholder="Enter phone number"
                />
              </label>
              <label><PortalText text={"Appointment Date"} /><input
                  type="date"
                  required
                  value={newAppointment.appointmentDate}
                  onChange={(event) => updateNewAppointment("appointmentDate", event.target.value)}
                />
              </label>
              <label><PortalText text={"Appointment Time"} /><input
                  type="time"
                  required
                  value={newAppointment.appointmentTime}
                  onChange={(event) => updateNewAppointment("appointmentTime", event.target.value)}
                />
              </label>
              <label><PortalText text={"Test / Reason"} /><PortalElement as="input"
                  value={newAppointment.test}
                  onChange={(event) => updateNewAppointment("test", event.target.value)}
                  placeholder="Digestive Disorders"
                />
              </label>
              <label className="wide-field"><PortalText text={"Location"} /><PortalElement as="input"
                  value={newAppointment.location}
                  onChange={(event) => updateNewAppointment("location", event.target.value)}
                  placeholder="Patient location"
                />
              </label>
              <label><PortalText text={"Type"} /><select value={newAppointment.type} onChange={(event) => updateNewAppointment("type", event.target.value)}>
                  <PortalElement as="option" value={"Clinic"}><PortalText text={"Clinic"} /></PortalElement>
                  <PortalElement as="option" value={"Video Call"}><PortalText text={"Video Call"} /></PortalElement>
                  <PortalElement as="option" value={"Voice Call"}><PortalText text={"Voice Call"} /></PortalElement>
                  <PortalElement as="option" value={"Online"}><PortalText text={"Online"} /></PortalElement>
                </select>
              </label>
              <label><PortalText text={"Status"} /><select value={newAppointment.status} onChange={(event) => updateNewAppointment("status", event.target.value)}>
                  <PortalElement as="option" value="Pending"><PortalText text={"Pending"} /></PortalElement>
                  <PortalElement as="option" value="Confirmed"><PortalText text={"Confirmed"} /></PortalElement>
                  <PortalElement as="option" value="Completed"><PortalText text={"Completed"} /></PortalElement>
                  <PortalElement as="option" value="Cancelled"><PortalText text={"Cancelled"} /></PortalElement>
                </select>
              </label>
              <div className="appointment-payment-section wide-field">
                <div className="appointment-payment-heading"><span><i className="fa-solid fa-wallet" /><PortalText text={" Payment Details"} /></span><small><PortalText text={"Methods enabled in Doctor Settings"} /></small></div>
                {getEnabledPaymentMethods().length ? (
                  <div className="appointment-payment-grid">
                    <label><PortalText text={"Payment Method"} /><select value={newAppointment.paymentMethod} onChange={(event) => updateNewAppointment("paymentMethod", event.target.value)}>{getEnabledPaymentMethods().map((method) => <option key={method.value} value={method.value}>{<PortalText text={method.label} />}</option>)}</select></label>
                    <label>{newAppointment.paymentMethod === "cash" ? <PortalText text={"Cash Amount"} /> : <PortalText text={"Payment Amount"} />}<PortalElement as="input" type="number" min="1" step="0.01" required value={newAppointment.paymentAmount} onChange={(event) => updateNewAppointment("paymentAmount", event.target.value)} placeholder="Enter amount" /></label>
                    {newAppointment.paymentMethod !== "cash" && <label>{newAppointment.paymentMethod === "upi" ? <PortalText text={"UPI Reference ID"} /> : <PortalText text={"Transaction ID"} />}<PortalElement as="input" required value={newAppointment.paymentReference} onChange={(event) => updateNewAppointment("paymentReference", event.target.value)} placeholder="Enter payment reference" /></label>}
                    <label><PortalText text={"Payment Status"} /><select value={newAppointment.paymentStatus} onChange={(event) => updateNewAppointment("paymentStatus", event.target.value)}><PortalElement as="option" value="pending"><PortalText text={"Pending"} /></PortalElement><PortalElement as="option" value="paid"><PortalText text={"Paid"} /></PortalElement><PortalElement as="option" value="partial"><PortalText text={"Partially Paid"} /></PortalElement></select></label>
                  </div>
                ) : <p className="appointment-payment-empty"><PortalText text={"No payment method is enabled. Enable one from Settings → Payment."} /></p>}
              </div>
            </div>

            <div className="appointment-modal-actions">
              <button type="button" className="modal-cancel-btn" onClick={() => setShowNewModal(false)}><PortalText text={"Cancel"} /></button>
              <button type="submit" className="modal-save-btn"><PortalText text={"Create Appointment"} /></button>
            </div>
          </form>
        </div>
      )}

      {editAppointment && (
        <div className="appointment-modal-backdrop" role="dialog" aria-modal="true" onClick={() => setEditAppointment(null)}>
          <form className="appointment-modal" onSubmit={handleUpdateAppointment} onClick={(event) => event.stopPropagation()}>
            <div className="appointment-modal-header">
              <div>
                <h2><PortalText text={"Update Appointment"} /></h2>
                <p><PortalText text={"Edit appointment details for the selected patient."} /></p>
              </div>
              <PortalElement as="button" type="button" onClick={() => setEditAppointment(null)} aria-label="Close">
                <i className="fa-solid fa-xmark"></i>
              </PortalElement>
            </div>

            <div className="appointment-form-grid">
              <label><PortalText text={"Patient Name"} /><input required value={editAppointment.form.patientName} onChange={(event) => updateEditAppointment("patientName", event.target.value)} />
              </label>
              <label><PortalText text={"Phone No"} /><input value={editAppointment.form.phone} onChange={(event) => updateEditAppointment("phone", event.target.value)} />
              </label>
              <label><PortalText text={"Appointment Date"} /><input type="date" required value={editAppointment.form.appointmentDate} onChange={(event) => updateEditAppointment("appointmentDate", event.target.value)} />
              </label>
              <label><PortalText text={"Appointment Time"} /><input type="time" required value={editAppointment.form.appointmentTime} onChange={(event) => updateEditAppointment("appointmentTime", event.target.value)} />
              </label>
              <label><PortalText text={"Test / Reason"} /><input value={editAppointment.form.test} onChange={(event) => updateEditAppointment("test", event.target.value)} />
              </label>
              <label className="wide-field"><PortalText text={"Location"} /><input value={editAppointment.form.location} onChange={(event) => updateEditAppointment("location", event.target.value)} />
              </label>
              <label><PortalText text={"Type"} /><select value={editAppointment.form.type} onChange={(event) => updateEditAppointment("type", event.target.value)}>
                  <PortalElement as="option" value={"Clinic"}><PortalText text={"Clinic"} /></PortalElement>
                  <PortalElement as="option" value={"Video Call"}><PortalText text={"Video Call"} /></PortalElement>
                  <PortalElement as="option" value={"Voice Call"}><PortalText text={"Voice Call"} /></PortalElement>
                  <PortalElement as="option" value={"Online"}><PortalText text={"Online"} /></PortalElement>
                </select>
              </label>
              <label><PortalText text={"Status"} /><select value={editAppointment.form.status} onChange={(event) => updateEditAppointment("status", event.target.value)}>
                  <PortalElement as="option" value="Pending"><PortalText text={"Pending"} /></PortalElement>
                  <PortalElement as="option" value="Confirmed"><PortalText text={"Confirmed"} /></PortalElement>
                  <PortalElement as="option" value="Completed"><PortalText text={"Completed"} /></PortalElement>
                  <PortalElement as="option" value="Cancelled"><PortalText text={"Cancelled"} /></PortalElement>
                </select>
              </label>
              <div className="appointment-payment-section wide-field">
                <div className="appointment-payment-heading"><span><i className="fa-solid fa-wallet" /><PortalText text={" Payment Details"} /></span><small><PortalText text={"Methods enabled in Doctor Settings"} /></small></div>
                <div className="appointment-payment-grid">
                  <label><PortalText text={"Payment Method"} /><select value={editAppointment.form.paymentMethod} onChange={(event) => { updateEditAppointment("paymentMethod", event.target.value); updateEditAppointment("paymentReference", ""); }}>{getEnabledPaymentMethods().map((method) => <option key={method.value} value={method.value}>{<PortalText text={method.label} />}</option>)}</select></label>
                  <label>{editAppointment.form.paymentMethod === "cash" ? <PortalText text={"Cash Amount"} /> : <PortalText text={"Payment Amount"} />}<input type="number" min="1" step="0.01" required value={editAppointment.form.paymentAmount} onChange={(event) => updateEditAppointment("paymentAmount", event.target.value)} /></label>
                  {editAppointment.form.paymentMethod !== "cash" && <label>{editAppointment.form.paymentMethod === "upi" ? <PortalText text={"UPI Reference ID"} /> : <PortalText text={"Transaction ID"} />}<input required value={editAppointment.form.paymentReference} onChange={(event) => updateEditAppointment("paymentReference", event.target.value)} /></label>}
                  <label><PortalText text={"Payment Status"} /><select value={editAppointment.form.paymentStatus} onChange={(event) => updateEditAppointment("paymentStatus", event.target.value)}><PortalElement as="option" value="pending"><PortalText text={"Pending"} /></PortalElement><PortalElement as="option" value="paid"><PortalText text={"Paid"} /></PortalElement><PortalElement as="option" value="partial"><PortalText text={"Partially Paid"} /></PortalElement></select></label>
                </div>
              </div>
            </div>

            <div className="appointment-modal-actions">
              <button type="button" className="modal-cancel-btn" onClick={() => setEditAppointment(null)}><PortalText text={"Cancel"} /></button>
              <button type="submit" className="modal-save-btn"><PortalText text={"Save Changes"} /></button>
            </div>
          </form>
        </div>
      )}

      {viewAppointment && (
        <div className="appointment-modal-backdrop" role="dialog" aria-modal="true" onClick={() => setViewAppointment(null)}>
          <div className="appointment-modal appointment-view-modal" onClick={(event) => event.stopPropagation()}>
            <div className="appointment-modal-header">
              <div className="appointment-view-heading">
                <PatientAvatar name={viewAppointment.patientName} avatarUrl={viewAppointment.patientAvatarUrl} size="lg" />
                <div>
                  <h2><PortalText text={"Appointment Details"} /></h2>
                  <p>{viewAppointment.patientName}</p>
                </div>
              </div>
              <PortalElement as="button" type="button" onClick={() => setViewAppointment(null)} aria-label="Close">
                <i className="fa-solid fa-xmark"></i>
              </PortalElement>
            </div>

            <div className="appointment-detail-grid">
              <div className="wide-field"><span><PortalText text="Appointment ID" /></span><strong>{viewAppointment.apiId || viewAppointment.id}</strong></div>
              <section className="appointment-detail-review"><h3><PortalText text="Doctor Review" /></h3><AppointmentReview value={viewAppointment.doctorRating} /></section>
              <section className="appointment-detail-review"><h3><PortalText text="Clinic Review" /></h3><AppointmentReview value={viewAppointment.clinicRating} /></section>
              <div><span><PortalText text={"Time"} /></span><strong>{getAppointmentTime(viewAppointment)}</strong></div>
              <div><span><PortalText text={"Token"} /></span><strong>{viewAppointment.tokenNumber}</strong></div>
              <div><span><PortalText text={"Patient"} /></span><strong>{viewAppointment.patientName}</strong></div>
              {viewAppointment.isEmergency && <div className="doctor-emergency-reason"><span><PortalText text={"Emergency reason"} /></span><strong>{viewAppointment.emergencyReason || <PortalText text={"Emergency appointment"} />}</strong></div>}
              <div><span><PortalText text={"Phone No"} /></span><strong>{viewAppointment.phone}</strong></div>
              <div><span><PortalText text={"Test"} /></span><strong>{viewAppointment.test}</strong></div>
              <div><span><PortalText text={"Status"} /></span><strong>{<PortalText text={getUiStatus(viewAppointment.status).label} />}</strong></div>
              <div><span><PortalText text={"Payment Method"} /></span><strong>{viewAppointment.paymentMethod ? viewAppointment.paymentMethod.toUpperCase() : <PortalText text={"N/A"} />}</strong></div>
              <div><span><PortalText text={"Amount"} /></span><strong>{viewAppointment.paymentAmount ? `₹${viewAppointment.paymentAmount}` : <PortalText text={"N/A"} />}</strong></div>
              <div><span><PortalText text={"Payment Status"} /></span><strong>{viewAppointment.paymentStatus || <PortalText text={"N/A"} />}</strong></div>
              {viewAppointment.sessionTime?.allottedSeconds != null && <div><span><PortalText text={"Session time"} /></span><strong>{timeText(viewAppointment.sessionTime.allottedSeconds)} (<PortalText text="used" /> {timeText(viewAppointment.sessionTime.usedSeconds)})</strong></div>}
              {viewAppointment.sessionTime?.balance && <div className="wide-field"><span><PortalText text={"Consultation time"} /></span><TimeBalance balance={viewAppointment.sessionTime.balance} /></div>}
              {viewAppointment.paymentReference && <div><span><PortalText text={"Payment Reference"} /></span><strong>{viewAppointment.paymentReference}</strong></div>}
              <div className="wide-field"><span><PortalText text={"Location"} /></span><strong>{viewAppointment.location}</strong></div>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}
