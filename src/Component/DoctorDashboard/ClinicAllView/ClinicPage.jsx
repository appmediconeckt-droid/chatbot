import { normalizeClinicDoctor } from './clinicDoctorDetails.js';
import { usePortalTranslator, PortalTemplate, PortalText, PortalElement } from "../../common/PortalTranslation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDoctorUser } from "../doctorApi.js";
import axios from "../../../axiosConfig.js";
import {
  Pencil,
  Trash2,
  BedDouble,
  Building2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Hospital,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Star,
  Stethoscope,
  UsersRound,
  X,
} from "lucide-react";
import { API_BASE_URL, getAuthHeaders } from "../doctorApi.js";
import "./ClinicPage.css";
import ClinicFeeFields from '../ClinicFeeFields.jsx';
import { feeCurrency, validFee } from '../../../utils/consultationCurrency.js';

const CLINICS_BASE_URL = `${API_BASE_URL}/clinics`;
const DEFAULT_CLINIC_IMAGE = "https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1600&q=80";

const fallbackClinic = {
  id: "fallback-clinic",
  name: "Clinic Profile",
  subtitle: "Healthcare Facility",
  address: "Address not available",
  fullAddress: "Address not available",
  phone: "",
  email: "",
  website: "",
  image: DEFAULT_CLINIC_IMAGE,
  mapUrl: "",
  about: "Clinic information is not available.",
  mission: "Mission information is not available.",
  specialties: [],
  stats: {
    doctors: 0,
    departments: 0,
    patients: 0,
    beds: 0,
    emergency: "24/7",
    rating: "N/A",
  },
};

const getStoredAuthUser = () => {
  try {
    return JSON.parse(localStorage.getItem("userData") || "null");
  } catch {
    return null;
  }
};

const unwrapApiArray = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.clinics)) return payload.clinics;
  if (Array.isArray(payload?.data?.clinics)) return payload.data.clinics;
  if (Array.isArray(payload?.users)) return payload.users;
  if (Array.isArray(payload?.appointments)) return payload.appointments;
  if (Array.isArray(payload?.departments)) return payload.departments;
  if (Array.isArray(payload?.data?.users)) return payload.data.users;
  if (Array.isArray(payload?.data?.appointments)) return payload.data.appointments;
  if (Array.isArray(payload?.data?.departments)) return payload.data.departments;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
};

const getDoctorId = (user = {}) => (
  user.doctor_id ||
  user.doctorId ||
  user.id ||
  user._id ||
  user.user_id ||
  user.userId ||
  ""
);

const getAssetUrl = (value) => {
  if (!value) return "";
  const path = String(value).trim().replace(/\\/g, "/");
  if (path.startsWith("http") || path.startsWith("data:") || path.startsWith("blob:")) return path;
  if (/^(\/9j\/|iVBORw0KGgo|R0lGOD|UklGR)/.test(path)) return `data:image/jpeg;base64,${path}`;
  const apiOrigin = API_BASE_URL.replace(/\/api\/?$/, "");
  return `${apiOrigin}/${path.replace(/^\/+/, "")}`;
};

const getClinicPhotoUrl = clinic => clinic?.image || DEFAULT_CLINIC_IMAGE;
const handleClinicImageError = event => {
  if (event.currentTarget.dataset.failed) return;
  event.currentTarget.dataset.failed = 'true';
  event.currentTarget.src = '/favicon-96.png';
};

const bufferToDataUrl = (bufferValue) => {
  const bytes = Array.isArray(bufferValue?.data) ? bufferValue.data : bufferValue;
  if (!Array.isArray(bytes)) return "";

  let binary = "";
  for (let index = 0; index < bytes.length; index += 1) {
    binary += String.fromCharCode(bytes[index]);
  }

  return `data:image/jpeg;base64,${window.btoa(binary)}`;
};

const parsePhotoValue = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value.flatMap(parsePhotoValue);

  if (typeof value === "object") {
    if (value.type === "Buffer" || Array.isArray(value.data)) {
      return [bufferToDataUrl(value)].filter(Boolean);
    }

    const directPhoto = [
      value.url,
      value.secure_url,
      value.src,
      value.uri,
      value.path,
      value.file,
      value.filename,
      value.image,
      value.clinic_photo,
      value.clinic_image,
    ].filter(Boolean);
    const nestedPhoto = value.data && !Array.isArray(value.data) ? parsePhotoValue(value.data) : [];
    return [...directPhoto, ...nestedPhoto];
  }

  const text = String(value).trim();
  if (!text) return [];

  if ((text.startsWith("[") && text.endsWith("]")) || (text.startsWith("{") && text.endsWith("}"))) {
    try {
      return parsePhotoValue(JSON.parse(text));
    } catch {
      return [text];
    }
  }

  if (text.startsWith("\\x")) {
    try {
      const bytes = text
        .slice(2)
        .match(/.{1,2}/g)
        ?.map((hex) => parseInt(hex, 16));
      return [bufferToDataUrl(bytes)].filter(Boolean);
    } catch {
      return [text];
    }
  }

  return text.includes(",") ? text.split(",").map((item) => item.trim()).filter(Boolean) : [text];
};

const buildMapUrl = (clinic, address) => {
  const existingUrl = clinic.map_url || clinic.mapUrl || clinic.google_map_url || "";
  if (existingUrl) return existingUrl;

  const lat = clinic.latitude || clinic.lat || clinic.location_lat || clinic.location?.lat;
  const lng = clinic.longitude || clinic.lng || clinic.location_lng || clinic.location?.lng;
  if (lat && lng) return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  if (address) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return "";
};

const normalizeClinic = (clinic, index = 0) => {
  const photos = parsePhotoValue([
    clinic.clinic_photo,
    clinic.clinicPhotoBuffer,
    clinic.clinic_photos,
    clinic.clinicPhoto,
    clinic.clinicPhotos,
    clinic.clinic_photo_url,
    clinic.clinicPhotoUrl,
    clinic.clinic_photo_path,
    clinic.clinicPhotoPath,
    clinic.clinic_image,
    clinic.clinic_image_url,
    clinic.photo,
    clinic.photos,
    clinic.photo_data,
    clinic.photoData,
    clinic.image,
    clinic.images,
    clinic.image_url,
    clinic.image_urls,
    clinic.photo_url,
    clinic.photo_urls,
    clinic.uploaded_photo,
    clinic.uploaded_photos,
    clinic.media,
    clinic.logo,
    clinic.file_path,
    clinic.filePath,
  ].filter(Boolean)).map(getAssetUrl);

  const address = clinic.location || clinic.address || clinic.clinic_address || fallbackClinic.address;
  const rawSpecialties = clinic.specialties || clinic.key_specialties || clinic.departments || clinic.services;
  const specialties = Array.isArray(rawSpecialties)
    ? rawSpecialties
    : String(rawSpecialties || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

  return {
    raw: clinic,
    id: clinic.id || clinic.clinic_id || clinic._id || index,
    doctorId: clinic.doctor_id || clinic.doctorId || clinic.doctor?.id || clinic.doctor?._id || "",
    name: clinic.clinic_name || clinic.clinicName || clinic.name || fallbackClinic.name,
    subtitle: clinic.type || clinic.category || fallbackClinic.subtitle,
    address,
    fullAddress: clinic.full_address || clinic.fullAddress || clinic.address || address,
    phone: clinic.phone_number || clinic.phone || clinic.contact_number || fallbackClinic.phone,
    email: clinic.email || clinic.clinic_email || fallbackClinic.email,
    website: clinic.website || clinic.web_url || fallbackClinic.website,
    image: photos[0] || fallbackClinic.image,
    mapUrl: buildMapUrl(clinic, address),
    about: clinic.about || clinic.description || clinic.about_hospital || fallbackClinic.about,
    mission: clinic.mission || clinic.our_mission || fallbackClinic.mission,
    specialties: specialties.length ? specialties : fallbackClinic.specialties,
    stats: {
      doctors: clinic.doctors_count || clinic.doctor_count || clinic.total_doctors || fallbackClinic.stats.doctors,
      departments: clinic.departments_count || clinic.department_count || clinic.total_departments || fallbackClinic.stats.departments,
      patients: clinic.patients_count || clinic.patient_count || clinic.total_patients || fallbackClinic.stats.patients,
      beds: clinic.beds_count || clinic.bed_count || clinic.total_beds || fallbackClinic.stats.beds,
      emergency: clinic.emergency_status || clinic.emergency || fallbackClinic.stats.emergency,
      rating: clinic.rating || clinic.patient_rating || fallbackClinic.stats.rating,
    },
  };
};

export default function ClinicPage() {
  const translateUi = usePortalTranslator();
  const authUser = useDoctorUser();
  const user = useMemo(() => authUser || getStoredAuthUser() || {}, [authUser]);
  const doctorId = useMemo(() => getDoctorId(user), [user]);
  const userRole = String(user.role || "doctor").toLowerCase();

  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [editPhoto, setEditPhoto] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editMessage, setEditMessage] = useState("");
  const editDialogRef = useRef(null);
  const editButtonRef = useRef(null);
  const closeEditor = () => { if (!saving) { setEditing(false); setEditMessage(''); } };
  useEffect(() => {
    if (!editing) return;
    const dialog = editDialogRef.current;
    const editButton = editButtonRef.current;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => { dialog.close(); document.body.style.overflow = previousOverflow; editButton?.focus(); };
  }, [editing]);
  const [clinics, setClinics] = useState([]);
  const [activeClinicIndex, setActiveClinicIndex] = useState(0);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [activeTab, setActiveTab] = useState("Overview");
  const [clinicDoctors, setClinicDoctors] = useState([]);
  const [clinicDepartments, setClinicDepartments] = useState([]);
  const [clinicAppointments, setClinicAppointments] = useState([]);
  const [resourceStatus, setResourceStatus] = useState("idle");
  const [opdRanges, setOpdRanges] = useState([]);
  const [opdStatus, setOpdStatus] = useState("idle");

  const loadClinic = useCallback(async (signal) => {
    if (!doctorId) {
      setClinics([]);
      setActiveClinicIndex(0);
      setStatus("succeeded");
      return;
    }

    try {
      setStatus("loading");
      setError("");
      const response = await axios.get(CLINICS_BASE_URL, {
        headers: getAuthHeaders(),
        params: { doctor_id: doctorId, role: userRole },
        signal,
      });

      const rows = unwrapApiArray(response.data)
        .map(normalizeClinic)
        .filter((item) => !item.doctorId || String(item.doctorId) === String(doctorId));

      setClinics(rows);
      setActiveClinicIndex(0);
      setStatus("succeeded");
    } catch (err) {
      if (axios.isCancel(err)) return;
      setClinics([]);
      setActiveClinicIndex(0);
      setError(err.response?.data?.message || err.response?.data?.error || "Failed to load clinics. Please refresh and try again.");
      setStatus("failed");
    }
  }, [doctorId, userRole]);

  useEffect(() => {
    const controller = new AbortController();
    loadClinic(controller.signal);
    return () => controller.abort();
  }, [loadClinic]);

  const clinic = clinics[activeClinicIndex] || fallbackClinic;

  useEffect(() => {
    const controller = new AbortController();
    setOpdRanges([]);
    if (!doctorId || clinic.id === "fallback-clinic") {
      setOpdStatus("idle");
      return () => controller.abort();
    }
    setOpdStatus("loading");
    axios.get(`${API_BASE_URL}/availability/ranges`, {
      headers: getAuthHeaders(),
      params: { doctor_id: doctorId, clinic_id: clinic.id },
      signal: controller.signal,
    }).then(({ data }) => {
      setOpdRanges(unwrapApiArray(data));
      setOpdStatus("succeeded");
    }).catch((err) => {
      if (!axios.isCancel(err)) setOpdStatus("failed");
    });
    return () => controller.abort();
  }, [doctorId, clinic.id]);

  const opdSchedule = useMemo(() => {
    const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const formatTime = (value) => {
      const match = String(value || "").match(/^(\d{1,2}):(\d{2})/);
      if (!match) return "";
      const hour = Number(match[1]);
      if (hour > 23 || Number(match[2]) > 59) return "";
      return `${hour % 12 || 12}:${match[2]} ${hour < 12 ? "AM" : "PM"}`;
    };
    const entries = new Map();
    opdRanges.forEach((range) => {
      if (range.is_unavailable || range.blocked || range.status === "unavailable") return;
      const start = range.start_time || range.start;
      const end = range.end_time || range.end;
      const startLabel = formatTime(start);
      const endLabel = formatTime(end);
      if (!startLabel || !endLabel) return;
      const date = String(range.availability_date || range.date || "").slice(0, 10);
      if (date && date < todayKey) return;
      const weekday = Number(range.weekday);
      if (!date && (range.weekday == null || !Number.isInteger(weekday) || weekday < 0 || weekday > 6)) return;
      const hour = Number(String(start).split(":")[0]);
      const period = hour < 12 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
      const day = date || weekdays[weekday];
      const key = `${date ? `1-${date}` : `0-${weekday}`}|${start}|${end}`;
      entries.set(key, { day, period, time: `${startLabel} - ${endLabel}` });
    });
    return [...entries.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, entry]) => entry);
  }, [opdRanges]);

  useEffect(() => {
    const controller = new AbortController();

    const loadClinicResources = async () => {
      if (!clinic?.id || clinic.id === "fallback-clinic") {
        setClinicDoctors([]);
        setClinicDepartments([]);
        setClinicAppointments([]);
        return;
      }

      setResourceStatus("loading");
      setClinicDoctors([]);
      // Load this doctor's records across clinics, then scope them below. This
      // also keeps older appointments without clinic_id available for name matching.
      const params = { doctor_id: clinic.doctorId || doctorId };
      const requestConfig = { headers: getAuthHeaders(), params, signal: controller.signal };
      const [doctorResult, appointmentResult, walkinResult] = await Promise.allSettled([
        axios.get(`${API_BASE_URL}/auth/me`, requestConfig),
        axios.get(`${API_BASE_URL}/appointments`, requestConfig),
        axios.get(`${API_BASE_URL}/walkin-appointments`, requestConfig),
      ]);

      if (controller.signal.aborted) return;

      const matchesClinic = (item) => {
        const itemClinic = item.clinic_id || item.clinicId || item.clinic || item.hospital_id || item.hospitalId;
        const itemClinicId = typeof itemClinic === "object"
          ? itemClinic?._id || itemClinic?.id || itemClinic?.clinic_id
          : itemClinic;
        if (itemClinicId) return String(itemClinicId) === String(clinic.id);
        const itemClinicName = item.clinic_name || item.clinicName || itemClinic?.clinic_name || itemClinic?.name ||
          item.clinic_details?.clinic_name || item.clinic_details?.name;
        return Boolean(itemClinicName && clinic.name &&
          String(itemClinicName).trim().toLocaleLowerCase() === String(clinic.name).trim().toLocaleLowerCase());
      };

      const doctorRows = doctorResult.status === "fulfilled"
        ? [doctorResult.value.data.user].filter(Boolean)
        : [];
      const appointmentRows = appointmentResult.status === "fulfilled"
        ? unwrapApiArray(appointmentResult.value.data).filter(matchesClinic)
        : [];
      const walkinRows = walkinResult.status === "fulfilled"
        ? unwrapApiArray(walkinResult.value.data).filter(matchesClinic)
        : [];
      const departmentRows = Array.isArray(clinic.raw?.departments) ? clinic.raw.departments : [];

      setClinicDoctors(doctorRows);
      setClinicAppointments([...appointmentRows, ...walkinRows]);
      setClinicDepartments(departmentRows);
      setResourceStatus(appointmentResult.status === "rejected" || walkinResult.status === "rejected" ? "failed" : "succeeded");
    };

    loadClinicResources().catch((resourceError) => {
      if (axios.isCancel(resourceError)) return;
      setClinicDoctors([]);
      setClinicDepartments([]);
      setClinicAppointments([]);
      setResourceStatus("failed");
    });

    return () => controller.abort();
  }, [clinic.id, clinic.doctorId, doctorId]);

  const normalizedDoctors = useMemo(() => clinicDoctors.map(doctor => normalizeClinicDoctor(doctor, clinic.doctorId || doctorId, API_BASE_URL)).filter(Boolean), [clinicDoctors, clinic.doctorId, doctorId]);

  const departmentNames = useMemo(() => {
    const names = new Set();
    clinicDepartments.forEach((department) => {
      const name = department.department_name || department.name || department.title;
      if (name) names.add(String(name));
    });
    normalizedDoctors.forEach((doctor) => {
      if (doctor.specialty && doctor.specialty !== "General Physician") names.add(String(doctor.specialty));
    });
    clinicAppointments.forEach((appointment) => {
      const name = appointment.department_name || appointment.department || appointment.specialization;
      if (name) names.add(String(name));
    });
    return Array.from(names);
  }, [clinicDepartments, clinicAppointments, normalizedDoctors]);

  const patientCount = useMemo(() => {
    const ids = new Set();
    clinicAppointments.forEach((appointment, index) => {
      const patient = appointment.patient && typeof appointment.patient === "object" ? appointment.patient : {};
      const patientDetails = appointment.patient_details && typeof appointment.patient_details === "object" ? appointment.patient_details : {};
      const patientIdValue = appointment.patient_id ?? appointment.patientId ?? patient.id ?? patient._id ??
        patientDetails.id ?? patientDetails._id ?? (typeof appointment.patient === "string" ? appointment.patient : "") ??
        appointment.id ?? appointment._id;
      const id = typeof patientIdValue === "object"
        ? patientIdValue?._id || patientIdValue?.id || patientIdValue?.user_id
        : patientIdValue;
      // Patient Details identifies patients by their record ID. Phone based
      // merging can undercount distinct patient records that share a number.
      const key = id || `visit:${appointment.id || appointment._id || index}`;
      ids.add(String(key));
    });
    return ids.size;
  }, [clinicAppointments]);

  const facilities = useMemo(() => {
    const raw = clinic.raw?.facilities || clinic.raw?.services || clinic.raw?.amenities || [];
    if (Array.isArray(raw)) return raw.map((item) => typeof item === "string" ? item : item.name || item.title).filter(Boolean);
    return String(raw || "").split(",").map((item) => item.trim()).filter(Boolean);
  }, [clinic]);

  const stats = [
    { label: "Doctors", value: normalizedDoctors.length, icon: Stethoscope, tone: "blue" },
    { label: "Departments", value: departmentNames.length, icon: Building2, tone: "indigo" },
    { label: "Patients", value: resourceStatus === "loading" ? "…" : resourceStatus === "failed" ? "—" : patientCount, icon: UsersRound, tone: "gold" },
    { label: "Beds", value: clinic.stats.beds, icon: BedDouble, tone: "green" },
    { label: "Emergency", value: clinic.stats.emergency, icon: Hospital, tone: "red" },
  ];

  const changeClinic = (direction) => {
    if (!clinics.length || editing || saving) return;
    setActiveClinicIndex((currentIndex) => (
      (currentIndex + direction + clinics.length) % clinics.length
    ));
    setActiveTab("Overview");
    setDeleteError("");
  };

  const handleDeleteClinic = async () => {
    if (isDeleting || !clinics.length) return;
    if (!window.confirm(translateUi(`Delete ${clinic.name}? This cannot be undone. Clinics with staff, appointments or saved timings cannot be deleted.`))) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await axios.delete(`${CLINICS_BASE_URL}/${clinic.id}`, { headers: getAuthHeaders() });
      setClinics((rows) => rows.filter((item) => item.id !== clinic.id));
      setActiveClinicIndex(0);
      setActiveTab("Overview");
    } catch (error) {
      setDeleteError(error.response?.data?.message || "Clinic could not be deleted. Please try again.");
    } finally { setIsDeleting(false); }
  };

  const formatWebsiteUrl = (website = "") => {
    if (!website) return "#";
    return website.startsWith("http") ? website : `https://${website}`;
  };

  const saveClinic = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true); setEditMessage("");
    try {
      const body = new FormData();
      if (editForm.fee === '' || editForm.fee == null || !validFee(editForm.fee, feeCurrency(user) || 'INR')) throw new Error('Enter a valid clinic fee.');
      body.append('fee', editForm.fee);
      if (!validFee(editForm.videoConsultationAdditionalFee ?? 0, feeCurrency(user) || 'INR')) throw new Error('Enter a valid video additional fee.');
      body.append('videoConsultationAdditionalFee', editForm.videoConsultationAdditionalFee ?? 0);
      for (const field of ['clinic_name', 'phone_number', 'location']) {
        if (!editForm[field]?.trim()) throw new Error("Please fill all required fields.");
        body.append(field, editForm[field].trim());
      }
      if (!editForm.opening_time || !editForm.closing_time || editForm.opening_time === editForm.closing_time) throw new Error('Enter valid, different clinic opening and closing times.');
      body.append('opening_time', editForm.opening_time);
      body.append('closing_time', editForm.closing_time);
      if (editPhoto) body.append('clinic_photo', editPhoto);
      const { data } = await axios.patch(`${CLINICS_BASE_URL}/${clinic.id}`, body, { headers: getAuthHeaders() });
      if (!data.success || data.clinic?.fee == null || Number(data.clinic.fee) !== Number(editForm.fee) || Number(data.clinic?.videoConsultationAdditionalFee ?? 0) !== Number(editForm.videoConsultationAdditionalFee ?? 0)) throw new Error('Clinic fee was not saved. Refresh this page and retry. If the issue continues, contact support.');
      setClinics(rows => rows.map(row => row.id === clinic.id ? normalizeClinic({ ...row.raw, ...data.clinic }) : row));
      setEditing(false); setEditMessage("Clinic updated successfully.");
    } catch (error) {
      setEditMessage(error.response?.data?.message || error.message || "Could not update clinic.");
    } finally { setSaving(false); }
  };

  if (!clinics.length) return (
    <div className="doctor-clinic-profile-page">
      <h1><PortalText text={"Clinics / Hospitals"} /></h1>
      {error && <p role="alert">{translateUi(error)}</p>}
      <p>{status === "loading" || status === "idle" ? <PortalText text={"Loading clinics..."} /> : <PortalText text={"No clinics or hospitals added. Add one from Clinic Settings."} />}</p>
    </div>
  );

  return (
    <div className="doctor-clinic-profile-page">
      {error && <div className="doctor-clinic-profile-error">{translateUi(error)}</div>}
      <div className="doctor-clinic-management">
        <label><PortalText text={"Clinic / Hospital"} /><select disabled={saving || editing || isDeleting} value={activeClinicIndex} onChange={(event) => {
            setActiveClinicIndex(Number(event.target.value)); setActiveTab("Overview"); setDeleteError("");
          }}>
            {clinics.map((item, index) => <option key={item.id} value={index}>{item.name} — {item.address}</option>)}
          </select>
        </label>
      </div>
      {deleteError && <p className="doctor-clinic-profile-error" role="alert">{translateUi(deleteError)}</p>}

      {editMessage && !editing && <p role="status">{editMessage}</p>}
      {editing && <dialog ref={editDialogRef} className="clinic-edit-modal" aria-labelledby="clinic-edit-title" aria-describedby="clinic-edit-description" onCancel={event => { event.preventDefault(); closeEditor(); }} onClick={event => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeEditor();
      }}>
      <form className="clinic-edit-form" onSubmit={saveClinic} aria-busy={saving}>
        <header className="clinic-edit-modal-header">
          <div><h2 id="clinic-edit-title"><PortalText text="Edit Clinic" /></h2><p id="clinic-edit-description"><PortalText text={"Update your clinic details and consultation fee."} /></p></div>
          <PortalElement as="button" type="button" className="clinic-edit-close" aria-label="Close edit clinic" disabled={saving} onClick={closeEditor}><X size={20} aria-hidden="true" /></PortalElement>
        </header>
        <div className="clinic-edit-modal-body">
        {editMessage && <p className="clinic-edit-error" role="alert">{editMessage}</p>}
        <fieldset disabled={saving}>
          <div className="clinic-edit-details-grid">
          <label><PortalText text={"Clinic Name"} /><input autoFocus required maxLength={2000} value={editForm.clinic_name} onChange={e => setEditForm({ ...editForm, clinic_name: e.target.value })} /></label>
          <label><PortalText text={"Phone Number"} /><input required type="tel" maxLength={2000} value={editForm.phone_number} onChange={e => setEditForm({ ...editForm, phone_number: e.target.value })} /></label>
          </div>
          <label><PortalText text={"Address"} /><textarea required rows={3} maxLength={2000} value={editForm.location} onChange={e => setEditForm({ ...editForm, location: e.target.value })} /></label>
          <label><PortalText text="Opening Time" /><input required type="time" value={editForm.opening_time} onChange={e => setEditForm({ ...editForm, opening_time: e.target.value })} /></label>
          <label><PortalText text="Closing Time" /><input required type="time" value={editForm.closing_time} onChange={e => setEditForm({ ...editForm, closing_time: e.target.value })} /></label>
          <small><PortalText text="A closing time earlier than the opening time means the clinic closes the next day." /></small>
          <PortalElement as="section" className="clinic-edit-fee-section" aria-label="Consultation fee"><ClinicFeeFields value={editForm.fee} onChange={fee => setEditForm({ ...editForm, fee })} videoFee={editForm.videoConsultationAdditionalFee ?? 0} onVideoFeeChange={videoConsultationAdditionalFee => setEditForm({ ...editForm, videoConsultationAdditionalFee })} doctor={user} /></PortalElement>
          <label><PortalText text={"Clinic Photo (optional)"} /><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
            const file = e.target.files?.[0];
            if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
              setEditMessage("Choose a JPG, PNG or WebP image of 5 MB or smaller."); e.target.value = ''; setEditPhoto(null); return;
            }
            setEditPhoto(file || null); setEditMessage("");
          }} /></label>
        </fieldset>
        </div>
        <footer className="clinic-edit-form-actions">
          <button className="doctor-clinic-action doctor-clinic-cancel" disabled={saving} type="button" onClick={closeEditor}><PortalText text={"Cancel"} /></button>
          <button className="doctor-clinic-action doctor-clinic-edit" disabled={saving} type="submit">{saving ? <PortalText text={"Saving..."} /> : <PortalText text={"Save Changes"} />}</button>
        </footer>
      </form></dialog>}
      <section className="doctor-clinic-hero">
        <img
          src={getClinicPhotoUrl(clinic)}
          alt={clinic.name}
          key={getClinicPhotoUrl(clinic)}
          onError={handleClinicImageError}
        />
        <div className="doctor-clinic-hero-overlay" />
        <PortalElement as="div" className="doctor-clinic-image-actions" role="group" aria-label="Clinic actions">
          <PortalElement as="button" ref={editButtonRef} type="button" className="doctor-clinic-image-action" aria-label="Edit Clinic" title="Edit Clinic" disabled={saving || isDeleting || editing} onClick={() => {
            setEditForm({ clinic_name: clinic.name, phone_number: clinic.phone, location: clinic.raw?.location || clinic.address, opening_time: clinic.raw?.opening_time?.slice(0, 5) || '', closing_time: clinic.raw?.closing_time?.slice(0, 5) || '', fee: clinic.raw?.fee ?? user.consultationFee ?? '', videoConsultationAdditionalFee: clinic.raw?.videoConsultationAdditionalFee ?? 0 });
            setEditPhoto(null); setEditMessage(''); setEditing(true);
          }}><Pencil size={18} aria-hidden="true" /></PortalElement>
          <button type="button" className="doctor-clinic-image-action doctor-clinic-image-delete" aria-label={isDeleting ? 'Deleting clinic' : 'Delete Clinic'} title={isDeleting ? 'Deleting...' : 'Delete Clinic'} aria-busy={isDeleting} disabled={isDeleting || editing || saving} onClick={handleDeleteClinic}>
            <Trash2 size={18} aria-hidden="true" />
          </button>
        </PortalElement>

        <div className="doctor-clinic-hero-content">
          <div className="doctor-clinic-status-row">
            <span className="doctor-clinic-open-badge"><PortalText text={"Open Now"} /></span>
            <span className="doctor-clinic-type-badge">{clinic.subtitle}</span>
          </div>

          <h1>{clinic.name}</h1>
          <div className="doctor-clinic-hero-meta">
            <span>
              <MapPin size={14} />
              {clinic.address}
            </span>
            {clinic.mapUrl && <a href={clinic.mapUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}><PortalText text={"View on map"} /></a>}
            <span>
              <Star size={14} fill="currentColor" />
              {clinic.stats.rating !== "N/A" ? <PortalTemplate text={"{0} Rating"} values={[clinic.stats.rating]} /> : <PortalText text={"No rating available"} />}
            </span>
          </div>
        </div>

        {clinics.length > 1 && (
          <>
            <PortalElement as="button"
              type="button"
              className="doctor-clinic-switch-btn doctor-clinic-switch-prev"
              onClick={() => changeClinic(-1)}
              aria-label="Previous clinic"
              disabled={isDeleting}
            >
              <ChevronLeft size={20} />
            </PortalElement>
            <PortalElement as="button"
              type="button"
              className="doctor-clinic-switch-btn doctor-clinic-switch-next"
              onClick={() => changeClinic(1)}
              aria-label="Next clinic"
              disabled={isDeleting}
            >
              <ChevronRight size={20} />
            </PortalElement>
          </>
        )}
      </section>

      <PortalElement as="nav" className="doctor-clinic-tabs" aria-label="Clinic sections">
        {[
          "Overview",
          "Departments",
          // "Facilities", // Re-enable when this tab is needed.
          // "Reviews", // Re-enable when this tab is needed.
          "Contact",
        ].map((tab) => (
          <button type="button" className={activeTab === tab ? "is-active" : ""} key={tab} onClick={() => setActiveTab(tab)}>
            {<PortalText text={tab} />}
          </button>
        ))}
      </PortalElement>

      <div className="doctor-clinic-profile-body">
        {status === "loading" && <div className="doctor-clinic-profile-state"><PortalText text={"Loading clinic profile..."} /></div>}

        {(activeTab === "Overview") && <PortalElement as="section" className="doctor-clinic-stats" aria-label="Clinic summary">
          {stats.map((item) => {
            const Icon = item.icon;
            return (
              <article className="doctor-clinic-stat-card" key={item.label}>
                <span className={`doctor-clinic-stat-icon doctor-clinic-stat-${item.tone}`}>
                  <Icon size={20} />
                </span>
                <strong>{item.value}</strong>
                <p>{<PortalText text={item.label} />}</p>
              </article>
            );
          })}
        </PortalElement>}
        {activeTab === "Overview" && resourceStatus === "failed" && <p className="doctor-clinic-profile-error" role="status"><PortalText text="Patient count could not be loaded from appointments and walk-in records." /></p>}

        {(activeTab === "Overview" || activeTab === "Contact") && <section className="doctor-clinic-info-grid">
          {activeTab === "Overview" && (
          <article className="doctor-clinic-panel doctor-clinic-about">
            <h2><PortalText text={"About Hospital"} /></h2>
            <p>{clinic.about}</p>

            <h3><PortalText text={"Our Mission"} /></h3>
            <p>{clinic.mission}</p>

            <h3><PortalText text={"Key Specialties"} /></h3>
            <div className="doctor-clinic-specialties">
              {clinic.specialties.map((item) => (
                <span key={item}>{item}</span>
              ))}
              {!clinic.specialties.length && <span><PortalText text={"No specialties available"} /></span>}
            </div>
          </article>
          )}

          {(activeTab === "Overview" || activeTab === "Contact") && <aside className="doctor-clinic-panel doctor-clinic-contact">
            <h2><PortalText text={"Contact Information"} /></h2>
            <div className="doctor-clinic-contact-list">
              <span>
                <MapPin size={15} />
                {clinic.fullAddress}
              </span>
              {clinic.phone && <a href={`tel:${clinic.phone}`}>
                <Phone size={15} />
                {clinic.phone}
              </a>}
              {clinic.email && <a href={`mailto:${clinic.email}`}>
                <Mail size={15} />
                {clinic.email}
              </a>}
              {clinic.website && <a href={formatWebsiteUrl(clinic.website)} target="_blank" rel="noreferrer">
                <ExternalLink size={15} />
                {clinic.website}
              </a>}
            </div>

            <div className="doctor-clinic-hours">
              <h3><PortalText text={"Hours"} /></h3>
              <p><span><PortalText text="Clinic Hours" /></span><strong>{clinic.raw?.opening_time && clinic.raw?.closing_time ? `${clinic.raw.opening_time.slice(0, 5)} - ${clinic.raw.closing_time.slice(0, 5)}${clinic.raw.closing_time < clinic.raw.opening_time ? ' (+1 day)' : ''}` : <PortalText text="Not configured" />}</strong></p>
              <p>
                <span><PortalText text={"Emergency"} /></span>
                <strong><PortalText text={"24/7 Open"} /></strong>
              </p>
              <p>
                <span><PortalText text={"OPD Timings"} /></span>
                {opdStatus === "loading" && <strong><PortalText text="Loading..." /></strong>}
                {opdStatus === "failed" && <strong><PortalText text="Unable to load timings" /></strong>}
                {opdStatus !== "loading" && opdStatus !== "failed" && !opdSchedule.length && <strong><PortalText text="No timings configured" /></strong>}
              </p>
              {opdSchedule.map((entry) => (
                <p key={`${entry.day}-${entry.period}-${entry.time}`}>
                  <span><PortalText text={entry.day} /> · <PortalText text={entry.period} /></span>
                  <strong>{entry.time}</strong>
                </p>
              ))}
            </div>
          </aside>}
        </section>}

        {activeTab === "Departments" && (
          <section className="doctor-clinic-panel doctor-clinic-tab-panel">
            <h2><PortalText text={"Departments"} /></h2>
            <div className="doctor-clinic-specialties">
              {departmentNames.map((department) => <span key={department}>{department}</span>)}
              {!departmentNames.length && <p><PortalText text={"No departments found for this clinic."} /></p>}
            </div>
          </section>
        )}

        {activeTab === "Facilities" && (
          <section className="doctor-clinic-panel doctor-clinic-tab-panel">
            <h2><PortalText text={"Facilities"} /></h2>
            <div className="doctor-clinic-specialties">
              {facilities.map((facility) => <span key={facility}>{facility}</span>)}
              {!facilities.length && <p><PortalText text={"No facility information available."} /></p>}
            </div>
          </section>
        )}

        {activeTab === "Reviews" && (
          <section className="doctor-clinic-panel doctor-clinic-tab-panel">
            <h2><PortalText text={"Reviews"} /></h2>
            <p>{clinic.stats.rating !== "N/A" ? <PortalTemplate text={"Current clinic rating: {0}"} values={[clinic.stats.rating]} /> : <PortalText text={"No review data available."} />}</p>
          </section>
        )}
      </div>

      <span className="doctor-clinic-trust">
        <ShieldCheck size={14} /><PortalText text={"Verified clinic profile"} /></span>
    </div>
  );
}
