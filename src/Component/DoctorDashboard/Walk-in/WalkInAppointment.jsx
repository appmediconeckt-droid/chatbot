import EntriesSelect from "../EntriesSelect.jsx";
import { usePortalTranslator, usePortalLocale, PortalText, PortalElement } from "../../common/PortalTranslation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { todayAppointmentDate } from '../AppointmentList/appointmentListSummary.js';
import { getAppointmentCancellationState, isActiveDoctorAppointment } from '../appointmentFeed.js';
import { useLocation } from "react-router-dom";
import { useDoctorUser } from "../doctorApi.js";
import axios from "../../../axiosConfig.js";
import { CheckCircle, Clock, XCircle, Users, Stethoscope, CircleCheck, CircleX, Search, CalendarDays, SlidersHorizontal, Link2, X } from "lucide-react";
import { API_BASE_URL, getAuthHeaders } from "../doctorApi.js";
import "./WalkInAppointment.css";

const WALKIN_BASE_URL = `${API_BASE_URL}/walkin-appointments`;

export default function WalkInAppointment() {
  const translateUi = usePortalTranslator();
  const portalLocale = usePortalLocale();
  const location = useLocation();
  const authUser = useDoctorUser();
  const [appointments, setAppointments] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [status, setStatus] = useState("idle");
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // ===== Filter States =====
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState(todayAppointmentDate);
  const [doctorFilter, setDoctorFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const feedVersion = useRef(0);

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    gender: "",
    problem: "",
    doctor: "",
    department: "",
    priority: "Low",
  });
  const [errors, setErrors] = useState({});

  const getStoredAuthUser = () => {
    try {
      return JSON.parse(localStorage.getItem("userData") || "null");
    } catch (error) {
      return null;
    }
  };

  const extractDoctorId = (user) => {
    if (!user) return "";
    return user.doctor_id || user.doctorId || user.id || user._id || user.user_id || user.userId || "";
  };

  const queryDoctorId = new URLSearchParams(location.search).get("doctorId");
  const isQrForm = location.pathname === "/walkinappointment/form";
  const doctorId = queryDoctorId || extractDoctorId(authUser || getStoredAuthUser());

  const unwrapApiArray = (payload) => {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.data?.data)) return payload.data.data;
    if (Array.isArray(payload?.appointments)) return payload.appointments;
    if (Array.isArray(payload?.walkins)) return payload.walkins;
    return [];
  };

  const formatAppointmentDate = (value) => {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleDateString(portalLocale);
  };

  const formatAppointmentTime = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleTimeString(portalLocale, { hour: "2-digit", minute: "2-digit" });
  };

  const normalizeAppointment = (item) => {
    const createdAt = item.appointment_date || item.date || item.created_at || item.createdAt;
    return {
      id: item.id || item._id,
      name:
        item.patient_name ||
        item.patientName ||
        item.walkin_patient_name ||
        item.walkinPatientName ||
        item.visitor_name ||
        item.visitorName ||
        item.name ||
        item.full_name ||
        "",
      phone: item.phone_number || item.phone || item.contact_number || "",
      gender: item.gender || "Not specified",
      problem: item.problem || item.symptoms || item.reason || item.description || "",
      type: item.type || "WALK_IN",
      active: isActiveDoctorAppointment({ ...item, __appointmentSource: 'walkin' }),
      status: getAppointmentCancellationState({ ...item, __appointmentSource: 'walkin' }).completed ? 'COMPLETED' : (
        item.appointment_status ||
        item.appointmentStatus ||
        item.walkin_status ||
        item.queue_status ||
        item.status ||
        "BOOKED"
      ).toUpperCase().replace(/[\s-]+/g, "_"),
      date: formatAppointmentDate(createdAt),
      rawDate: createdAt,
      time: item.time || item.appointment_time || formatAppointmentTime(createdAt),
      doctor: item.doctor_name || item.doctor?.name || item.doctor || "Not assigned",
      department: item.department || item.dept || "Not assigned",
      priority: item.priority || "Not specified",
      token:
        item.token_number ||
        item.tokenNumber ||
        item.token_no ||
        item.tokenNo ||
        item.walkin_token ||
        item.walkinToken ||
        item.queue_token ||
        item.queueToken ||
        item.appointment_token ||
        item.appointmentToken ||
        item.token ||
        "",
    };
  };

  const loadAppointments = async (silent = false) => {
    const version = ++feedVersion.current;
    if (!doctorId) {
      setApiError("Doctor ID not found. Please login again.");
      setAppointments([]);
      return;
    }

    try {
      if (!silent) setStatus("loading");
      setApiError("");
      const response = await axios.get(WALKIN_BASE_URL, {
        headers: getAuthHeaders(),
        params: { doctor_id: doctorId },
      });
      if (version !== feedVersion.current) return;
      setAppointments(unwrapApiArray(response.data).map(normalizeAppointment));
      setStatus("succeeded");
    } catch (error) {
      if (version !== feedVersion.current) return;
      setApiError(error.response?.data?.message || error.response?.data?.error || error.message || "Failed to load walk-in appointments");
      setAppointments([]);
      setStatus("failed");
    }
  };

  useEffect(() => {
    if (isQrForm) return;
    loadAppointments();
    const refresh = () => { if (document.visibilityState !== 'hidden') loadAppointments(true); };
    const timer = window.setInterval(refresh, 10000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { feedVersion.current++; window.clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [doctorId, isQrForm]);

  useEffect(() => {
    if (isQrForm) setShowModal(true);
  }, [isQrForm]);

  // ===== Filter + Search Logic =====
  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      // Search: name + phone
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (apt.name || "").toLowerCase().includes(q) ||
        String(apt.phone || "").toLowerCase().includes(q);

      // Date filter
      let matchesDate = true;
      if (dateFilter) {
        const aptDate = apt.rawDate ? new Date(apt.rawDate) : null;
        if (!aptDate || Number.isNaN(aptDate.getTime())) {
          matchesDate = false;
        } else {
          const yyyy = aptDate.getFullYear();
          const mm = String(aptDate.getMonth() + 1).padStart(2, "0");
          const dd = String(aptDate.getDate()).padStart(2, "0");
          matchesDate = `${yyyy}-${mm}-${dd}` === dateFilter;
        }
      }

      // Doctor filter
      const matchesDoctor =
        !doctorFilter || apt.doctor === doctorFilter;

      // Department filter
      const matchesDepartment =
        !departmentFilter || apt.department === departmentFilter;

      // Status filter
      const matchesStatus =
        statusFilter === 'ACTIVE' ? apt.active : !statusFilter || apt.status === statusFilter;

      return matchesSearch && matchesDate && matchesDoctor && matchesDepartment && matchesStatus;
    });
  }, [appointments, searchQuery, dateFilter, doctorFilter, departmentFilter, statusFilter]);

  // ===== Doctor dropdown options =====
  const doctorOptions = useMemo(() => {
    const set = new Set();
    appointments.forEach((apt) => {
      if (apt.doctor && apt.doctor !== "Not assigned") set.add(apt.doctor);
    });
    return Array.from(set).sort();
  }, [appointments]);

  // ===== Department dropdown options =====
  const departmentOptions = useMemo(() => {
    const set = new Set();
    appointments.forEach((apt) => {
      if (apt.department && apt.department !== "Not assigned") set.add(apt.department);
    });
    return Array.from(set).sort();
  }, [appointments]);

  // ===== Reset pagination when filters change =====
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, dateFilter, doctorFilter, departmentFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredAppointments.length / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const firstRowIndex = filteredAppointments.length ? (safeCurrentPage - 1) * pageSize : 0;
  const paginatedAppointments = filteredAppointments.slice(firstRowIndex, firstRowIndex + pageSize);
  const lastRowIndex = Math.min(firstRowIndex + pageSize, filteredAppointments.length);

  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const openModal = () => {
    setShowModal(true);
    setErrors({});
  };

  const closeModal = () => {
    setShowModal(false);
    setFormData({
      name: "",
      phone: "",
      gender: "",
      problem: "",
      doctor: "",
      department: "",
      priority: "Low",
    });
    setErrors({});
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
    if (errors[name]) {
      setErrors({
        ...errors,
        [name]: ""
      });
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Name is required";
    }

    if (!formData.phone.trim()) {
      newErrors.phone = "Phone number is required";
    } else if (!/^\d{10}$/.test(formData.phone)) {
      newErrors.phone = "Please enter a valid 10-digit phone number";
    }

    if (!formData.problem.trim()) {
      newErrors.problem = "Problem description is required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const submitRequest = async () => {
    if (!validateForm()) {
      return;
    }

    if (!doctorId) {
      setApiError("Doctor ID not found. Please login again.");
      return;
    }

    const payload = {
      patient_name: formData.name.trim(),
      phone_number: formData.phone.trim(),
      symptoms: formData.problem.trim(),
      doctor_id: doctorId,
      gender: formData.gender || "Not specified",
      doctor_name: formData.doctor.trim(),
      department: formData.department.trim(),
      priority: formData.priority,
      status: "booked",
    };

    try {
      setSubmitting(true);
      setApiError("");
      const response = await axios.post(WALKIN_BASE_URL, payload, {
        headers: getAuthHeaders(),
      });
      closeModal();
      await loadAppointments();
    } catch (error) {
      setApiError(error.response?.data?.message || error.response?.data?.error || error.message || "Failed to create walk-in appointment");
    } finally {
      setSubmitting(false);
    }
  };

  const cancelAppointment = async (id) => {
    try {
      setApiError("");
      const response = await axios.patch(`${WALKIN_BASE_URL}/${id}`, {
        status: "cancelled",
        doctor_id: doctorId,
      }, {
        headers: getAuthHeaders(),
      });
      const updatedAppointment = response.data?.data || response.data?.appointment || response.data;
      setAppointments(appointments.map(apt =>
        apt.id === id ? normalizeAppointment({ ...apt, ...updatedAppointment, status: "CANCELLED" }) : apt
      ));
    } catch (error) {
      setApiError(error.response?.data?.message || error.response?.data?.error || error.message || "Failed to cancel appointment");
    }
  };

  const deleteAppointment = async (id) => {
    if (window.confirm(translateUi("Are you sure you want to delete this appointment?"))) {
      try {
        setApiError("");
        await axios.delete(`${WALKIN_BASE_URL}/${id}`, {
          headers: getAuthHeaders(),
          data: { doctor_id: doctorId },
        });
        setAppointments(appointments.filter(apt => apt.id !== id));
      } catch (error) {
        setApiError(error.response?.data?.message || error.response?.data?.error || error.message || "Failed to delete appointment");
      }
    }
  };

  const renderStatusBadge = (status) => {
    switch(status) {
      case "BOOKED": return <span className="walkin-status waiting"><i></i><PortalText text={" Waiting"} /></span>;
      case "WAITING": return <span className="walkin-status waiting"><i></i><PortalText text={" Waiting"} /></span>;
      case "IN_CONSULTATION": return <span className="walkin-status consulting"><Stethoscope size={13} /><PortalText text={" In Consultation"} /></span>;
      case "COMPLETED": return <span className="walkin-status completed"><CheckCircle size={13} /><PortalText text={" Completed"} /></span>;
      case "CANCELLED": return <span className="walkin-status cancelled"><XCircle size={13} /><PortalText text={" Cancelled"} /></span>;
      default: return <span className="walkin-status waiting"><i></i><PortalText text={" Waiting"} /></span>;
    }
  };

  const getStatusCount = (status) => {
    return appointments.filter(apt => apt.status === status).length;
  };

  const getToken = (apt) => apt.token || "—";
  const currentToken = appointments.length ? getToken(appointments[0]) : "—";
  const waitingCount = appointments.filter(apt => ["BOOKED", "WAITING"].includes(apt.status)).length;
  const consultationCount = getStatusCount("IN_CONSULTATION");
  const completedCount = getStatusCount("COMPLETED");
  const cancelledCount = getStatusCount("CANCELLED");
  const nextDoctor = appointments.find((appointment) =>
    ["BOOKED", "WAITING", "IN_CONSULTATION"].includes(appointment.status)
  )?.doctor || "—";

  // ===== Clear all filters =====
  const clearAllFilters = () => {
    setSearchQuery("");
    setDateFilter("");
    setDoctorFilter("");
    setDepartmentFilter("");
    setStatusFilter("");
  };

  const hasActiveFilters =
    searchQuery !== "" ||
    dateFilter !== "" ||
    doctorFilter !== "" ||
    departmentFilter !== "" ||
    statusFilter !== "";

  return (
    <div className={`walkin-main walkin-portal ${isQrForm ? "walkin-qr-page" : ""}`}>
      {showModal && (
        <div className="walkin-modal-overlay" onClick={closeModal}>
          <div className="walkin-modal" onClick={(event) => event.stopPropagation()}>
            <div className="walkin-modal-header">
              <div>
                <h3><PortalText text={"New Walk-in Appointment"} /></h3>
                <p><PortalText text={"Add same-day patient details to the live queue."} /></p>
              </div>
              <button className="walkin-modal-close" onClick={closeModal} type="button">
                &times;
              </button>
            </div>

            <div className="walkin-modal-body walkin-form-grid">
              <div className="walkin-form-group">
                <label htmlFor="name"><PortalText text={"Patient Name "} /><span>*</span></label>
                <PortalElement as="input" type="text" id="name" name="name" value={formData.name} onChange={handleInputChange} placeholder="Michael Johnson" className={errors.name ? "walkin-input-error" : ""} />
                {errors.name && <div className="walkin-error-message">{errors.name}</div>}
              </div>
              <div className="walkin-form-group">
                <label htmlFor="phone"><PortalText text={"Phone Number "} /><span>*</span></label>
                <input type="tel" id="phone" name="phone" value={formData.phone} onChange={handleInputChange} placeholder="1234567890" className={errors.phone ? "walkin-input-error" : ""} />
                {errors.phone && <div className="walkin-error-message">{errors.phone}</div>}
              </div>
              <div className="walkin-form-group">
                <label htmlFor="gender"><PortalText text={"Gender"} /></label>
                <select id="gender" name="gender" value={formData.gender} onChange={handleInputChange}>
                  <PortalElement as="option" value=""><PortalText text={"Select Gender"} /></PortalElement>
                  <PortalElement as="option" value="Male"><PortalText text={"Male"} /></PortalElement>
                  <PortalElement as="option" value="Female"><PortalText text={"Female"} /></PortalElement>
                  <PortalElement as="option" value="Other"><PortalText text={"Other"} /></PortalElement>
                </select>
              </div>
              <div className="walkin-form-group">
                <label htmlFor="doctor"><PortalText text={"Doctor"} /></label>
                <PortalElement as="input" id="doctor" name="doctor" value={formData.doctor} onChange={handleInputChange} placeholder="Enter doctor name" />
              </div>
              <div className="walkin-form-group">
                <label htmlFor="department"><PortalText text={"Department"} /></label>
                <select id="department" name="department" value={formData.department} onChange={handleInputChange}>
                  <PortalElement as="option" value=""><PortalText text={"Select Department"} /></PortalElement>
                  <PortalElement as="option" value="General Medicine"><PortalText text={"General Medicine"} /></PortalElement>
                  <PortalElement as="option" value="Orthopedics"><PortalText text={"Orthopedics"} /></PortalElement>
                  <PortalElement as="option" value="Cardiology"><PortalText text={"Cardiology"} /></PortalElement>
                  <PortalElement as="option" value="Pediatrics"><PortalText text={"Pediatrics"} /></PortalElement>
                </select>
              </div>
              <div className="walkin-form-group">
                <label htmlFor="priority"><PortalText text={"Priority"} /></label>
                <select id="priority" name="priority" value={formData.priority} onChange={handleInputChange}>
                  <PortalElement as="option" value="Low"><PortalText text={"Low"} /></PortalElement>
                  <PortalElement as="option" value="Med"><PortalText text={"Med"} /></PortalElement>
                  <PortalElement as="option" value="High"><PortalText text={"High"} /></PortalElement>
                </select>
              </div>
              <div className="walkin-form-group walkin-wide-field">
                <label htmlFor="problem"><PortalText text={"Problem/Symptoms "} /><span>*</span></label>
                <PortalElement as="textarea" id="problem" name="problem" value={formData.problem} onChange={handleInputChange} placeholder="Describe the problem or symptoms" rows="3" className={errors.problem ? "walkin-input-error" : ""} />
                {errors.problem && <div className="walkin-error-message">{errors.problem}</div>}
              </div>
            </div>

            <div className="walkin-modal-footer">
              <button className="walkin-btn-secondary" onClick={closeModal} type="button"><PortalText text={"Cancel"} /></button>
              <button className="walkin-primary-btn" onClick={submitRequest} disabled={submitting} type="button">
                <CheckCircle size={18} /> {submitting ? <PortalText text={"Creating..."} /> : <PortalText text={"Create Appointment"} />}
              </button>
            </div>
          </div>
        </div>
      )}

      <header className="walkin-page-header">
        <div>
          <h1><PortalText text={"Walk-in Appointments"} /></h1>
          <p><PortalText text={"Manage same-day patient appointments and live queue status."} /></p>
        </div>
      </header>

      {apiError && <div className="walkin-api-error">{translateUi(apiError)}</div>}

      <section className="walkin-summary-grid">
        <article><div className="blue"><Users size={20} /></div><strong>{appointments.length}</strong><span><PortalText text={"Total Walk-ins"} /></span></article>
        <article><div className="orange"><Clock size={20} /></div><strong>{waitingCount}</strong><span><PortalText text={"Waiting"} /></span></article>
        <article><div className="green"><Stethoscope size={20} /></div><strong>{consultationCount}</strong><span><PortalText text={"In Consultation"} /></span></article>
        <article><div className="teal"><CircleCheck size={20} /></div><strong>{completedCount}</strong><span><PortalText text={"Completed"} /></span></article>
        <article><div className="red"><CircleX size={20} /></div><strong>{cancelledCount}</strong><span><PortalText text={"Cancelled"} /></span></article>
      </section>

      <section className="walkin-live-bar">
        <div className="walkin-live-label"><Link2 size={18} /><PortalText text={" Live Queue Status"} /></div>
        <div className="walkin-live-stat"><span><PortalText text={"Current Token"} /></span><strong>{currentToken}</strong></div>
        <div className="walkin-live-stat"><span><PortalText text={"Avg Wait"} /></span><strong className="orange-text">—</strong></div>
        <div className="walkin-live-stat"><span><PortalText text={"Next Doctor Available"} /></span><strong>{nextDoctor}</strong></div>
        <div className="walkin-live-stat"><span><PortalText text={"Est. Max Wait"} /></span><strong>—</strong></div>
      </section>

      <section className="walkin-table-card">
        {/* ===== Working Filters Toolbar ===== */}
        <div className="walkin-table-toolbar">
          <label data-search-field>
            <Search size={16} />
            <PortalElement type="search" as="input"
              placeholder="Search patient name, phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </label>

          <label>
            <CalendarDays size={16} />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </label>

          <PortalElement as="select"
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            aria-label="Filter by doctor"
          >
            <PortalElement as="option" value=""><PortalText text={"All Doctors"} /></PortalElement>
            {doctorOptions.map((doctor) => (
              <option key={doctor} value={doctor}>{doctor}</option>
            ))}
          </PortalElement>

          <PortalElement as="select"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filter by department"
          >
            <PortalElement as="option" value=""><PortalText text={"All Departments"} /></PortalElement>
            {departmentOptions.map((dept) => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </PortalElement>

          <PortalElement as="select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            <PortalElement as="option" value=""><PortalText text={"Status: All"} /></PortalElement>
            <PortalElement as="option" value="ACTIVE"><PortalText text="Active" /></PortalElement>
            <PortalElement as="option" value="BOOKED"><PortalText text={"Waiting / Booked"} /></PortalElement>
            <PortalElement as="option" value="WAITING"><PortalText text={"Waiting"} /></PortalElement>
            <PortalElement as="option" value="IN_CONSULTATION"><PortalText text={"In Consultation"} /></PortalElement>
            <PortalElement as="option" value="COMPLETED"><PortalText text={"Completed"} /></PortalElement>
            <PortalElement as="option" value="CANCELLED"><PortalText text={"Cancelled"} /></PortalElement>
          </PortalElement>

          {hasActiveFilters && (
            <PortalElement as="button"
              type="button"
              className="walkin-clear-filters-btn"
              onClick={clearAllFilters}
              title="Clear all filters"
            >
              <X size={14} /><PortalText text={" Clear"} /></PortalElement>
          )}
        </div>

        {/* ===== Filter Summary ===== */}
        {hasActiveFilters && status === "succeeded" && (
          <div className="walkin-filter-summary"><PortalText text={"Showing "} /><strong>{filteredAppointments.length}</strong><PortalText text={" of "} /><strong>{appointments.length}</strong><PortalText text={" appointments"} /></div>
        )}

        <div className="walkin-table-wrapper">
          <table className="walkin-appointment-table">
            <thead>
              <tr>
                <th><PortalText text={"Token"} /></th>
                <th><PortalText text={"Patient"} /></th>
                <th><PortalText text={"Time"} /></th>
                <th><PortalText text={"Priority"} /></th>
                <th><PortalText text={"Status"} /></th>
                <th><PortalText text={"Actions"} /></th>
              </tr>
            </thead>
            <tbody>
              {status === "loading" ? (
                <tr><td colSpan="6" className="walkin-empty-row"><PortalText text={"Loading appointments..."} /></td></tr>
              ) : filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan="6" className="walkin-empty-row">
                    {hasActiveFilters
                      ? <PortalText text={"No appointments match your filters. Try clearing them."} />
                      : <PortalText text={"No walk-in appointments found"} />}
                  </td>
                </tr>
              ) : (
                paginatedAppointments.map((apt) => (
                  <tr key={apt.id}>
                    <td className="walkin-token">{getToken(apt)}</td>
                    <td>
                      <div className="walkin-patient-cell">
                        <span>{apt.name?.split(" ").map((part) => part[0]).slice(0, 2).join("") || <PortalText text={"NA"} />}</span>
                        <div><strong>{apt.name}</strong><small>{apt.phone}</small></div>
                      </div>
                    </td>
                    <td><div className="walkin-time-cell"><strong>{apt.time || "—"}</strong></div></td>
                    <td><span className={`walkin-priority ${String(apt.priority).toLowerCase()}`}>{translateUi(apt.priority)}</span></td>
                    <td>{renderStatusBadge(apt.status)}</td>
                    <td>
                      <div className="walkin-action-buttons">
                        <button
                          onClick={() => cancelAppointment(apt.id)}
                          className="walkin-action-btn walkin-btn-cancel"
                          type="button"
                        ><PortalText text={"Cancel"} /></button>
                        <button
                          onClick={() => deleteAppointment(apt.id)}
                          className="walkin-action-btn walkin-btn-delete"
                          type="button"
                        ><PortalText text={"Delete"} /></button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="walkin-pagination"><EntriesSelect value={pageSize} onChange={size => { setPageSize(size); setCurrentPage(1); }} />
          <span><PortalText text={"Showing "} />{filteredAppointments.length ? firstRowIndex + 1 : 0}<PortalText text={" to "} />{lastRowIndex}<PortalText text={" of "} />{filteredAppointments.length}<PortalText text={" entries"} /></span>
          <div>
            <PortalElement as="button" type="button" aria-label="Previous page" disabled={safeCurrentPage === 1} onClick={() => setCurrentPage(page => Math.max(1, page - 1))}><span aria-hidden="true">&#8249;</span></PortalElement>
            {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
              <button type="button" key={page} className={page === safeCurrentPage ? "active" : ""} onClick={() => setCurrentPage(page)}>{page}</button>
            ))}
            <PortalElement as="button" type="button" aria-label="Next page" disabled={safeCurrentPage === totalPages} onClick={() => setCurrentPage(page => Math.min(totalPages, page + 1))}><span aria-hidden="true">&#8250;</span></PortalElement>
          </div>
        </div>
      </section>
    </div>
  );
}
