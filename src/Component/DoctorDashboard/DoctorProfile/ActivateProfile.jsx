import { phoneCountryForLocation } from '../../../utils/locationApi.js';
import LocationSelect from '../../common/LocationSelect.jsx';
import { usePortalTranslator, PortalText, PortalElement } from "../../common/PortalTranslation";
import { formatPhoneWithCountryCode } from '../../../utils/phoneDisplay.js';
import { getProfileCompletion, getLocalPhoneMaxLength, limitPhoneDigits, normalizePhoneNumber } from "../../../utils/profileCompletion";
import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import AvatarBuilder from "../../PatientProfile/AvatarBuilder.jsx";
import CameraCapture from "../../common/CameraCapture/CameraCapture.jsx";
import { PROFILE_PHOTO_ACCEPT, avatarFile, avatarUrlOf, profilePhotoError } from "../../../utils/profilePhotoFile.js";
import { useDoctorUser } from "../doctorApi.js";
import axios from "../../../axiosConfig.js";
import "bootstrap/dist/css/bootstrap.min.css";
import "bootstrap-icons/font/bootstrap-icons.css";
import "./ActivateProfile.css";
import ProfileCompletion from "../../common/ProfileCompletion.jsx";
import DoctorPrescriptionSignature from "./DoctorPrescriptionSignature.jsx";
import { API_BASE_URL, getAuthHeaders } from "../doctorApi.js";
import { EDUCATION_OPTIONS, SPECIALIZATION_OPTIONS } from "../../../utils/professionalOptions.js";

const PERSONAL_REQUIRED_FIELDS = [
  "name",
  "email",
  "mobile",
  "dob",
  "gender",
  "aadhaarNumber",
  "panNumber",
  "permanentAddress",
];

const PROFESSIONAL_REQUIRED_FIELDS = [
  "qualification",
  "experience",
  "languages",
  "about",
  "expertise",
];

const CONSULTATION_MODES = [["online", "Online"], ["offline", "Offline"]];

const parseConsultationModes = (value) => {
  const modes = String(value || "").split(",").map((item) => item.trim().toLowerCase());
  return CONSULTATION_MODES.map(([mode]) => mode).filter((mode) => modes.includes(mode) || modes.includes("both"));
};

const hasProfileValue = (value) => {
  if (Array.isArray(value)) {
    return value.some((item) => String(item ?? "").trim() !== "");
  }
  return value !== null && value !== undefined && String(value).trim() !== "";
};

const isCompletePermanentAddress = (value) =>
  Boolean(value && typeof value === "object" && ["line1", "city", "state", "pincode", "country"].every((key) => String(value[key] || "").trim()));

const isSectionComplete = (profileData, requiredFields) =>
  requiredFields.every((field) => {
    if (field === "aadhaarNumber") return /^\d{12}$/.test(String(profileData?.aadhaarNumber || "").replace(/[ -]/g, ""));
    if (field === "panNumber") return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(String(profileData?.panNumber || "").trim().toUpperCase());
    if (field === "permanentAddress") return isCompletePermanentAddress(profileData?.permanentAddress);
    return hasProfileValue(profileData?.[field]);
  });

export default function DoctorProfileFlow() {
  const translateUi = usePortalTranslator();
  const authUser = useDoctorUser();
  const [savedProfileData, setSavedProfileData] = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [photoDialog, setPhotoDialog] = useState("");
  const [certificateFile, setCertificateFile] = useState(null);
  const [certificateName, setCertificateName] = useState('');
  const [profile, setProfile] = useState({
    // PERSONAL DETAILS
    name: "",
    email: "",
    mobile: "",
    dob: "",
    gender: "",
    currentAddress: "",
    aadhaarNumber: "",
    panNumber: "",
    permanentAddress: { line1: "", line2: "", city: "", state: "", pincode: "", country: "India" },
    photo: null,

    // PROFESSIONAL DETAILS
    qualification: "",
    experience: "",
    languages: "",
    about: "",
    expertise: "",
  });

  // Completion is derived from the current profile values so it can never
  // become stale after loading, editing, or saving the profile.
  const [editingSection, setEditingSection] = useState(null);
  const [editFormData, setEditFormData] = useState({});
  const [isEditMode, setIsEditMode] = useState(false);
  const [profileStatus, setProfileStatus] = useState("loading");
  const [profileError, setProfileError] = useState("");
  const [savedContact, setSavedContact] = useState({ email: "", mobile: "" });
  const [verification, setVerification] = useState({
    email: { otp: "", sent: false, verified: true, loading: false, message: "" },
    mobile: { otp: "", sent: false, verified: true, loading: false, message: "" },
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const storedAuthUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("userData") || "null");
    } catch {
      return null;
    }
  })();
  const currentUser = authUser || storedAuthUser || {};
  const doctorId = currentUser.doctor_id || currentUser.doctorId || currentUser.id || currentUser._id || currentUser.user_id || currentUser.userId;

  const getImageUrl = (value) => {
    if (!value) return null;
    if (/^(https?:|data:|blob:)/i.test(value)) return value;
    return `${API_BASE_URL.replace(/\/api\/?$/, "")}/${String(value).replace(/^\/+/, "")}`;
  };

  const formatAddress = (value) => {
    if (!value || typeof value !== "object") return value || "";
    return [value.line1, value.line2, value.city, value.state, value.pincode, value.country]
      .filter((part) => part !== null && part !== undefined && String(part).trim() !== "")
      .join(", ");
  };

  const mapApiProfile = (data = {}, fallback = {}) => {
    const source = data.user || data.profile || data.doctor || data;
    const value = (...keys) => {
      const sourceValue = keys.find((key) => source[key] !== undefined && source[key] !== null && String(source[key]).trim() !== "");
      if (sourceValue) return source[sourceValue];
      const fallbackValue = keys.find((key) => fallback[key] !== undefined && fallback[key] !== null && String(fallback[key]).trim() !== "");
      return fallbackValue ? fallback[fallbackValue] : "";
    };
    const dateOfBirth = value("dob", "date_of_birth", "dateOfBirth");
    const languages = value("languages", "known_languages", "language");
    const expertise = value("expertise", "specialization", "speciality", "specialization_name");
    const gender = String(value("gender") || "").toLowerCase();
    const rawPermanentAddress = source.permanentAddress ?? fallback.permanentAddress ?? {};
    const permanentAddress = typeof rawPermanentAddress === "string"
      ? { line1: rawPermanentAddress, line2: "", city: "", state: "", pincode: "", country: "India" }
      : { line1: "", line2: "", city: "", state: "", pincode: "", country: "India", ...(rawPermanentAddress || {}) };

    return {
      name: value("full_name", "fullName", "name"),
      email: value("email", "email_address"),
      mobile: value("phoneNumber", "mobile", "phone", "phone_number", "contact_number", "contactNumber"),
      phoneCountryCode: value('phoneCountryCode') || '+91',
      dob: dateOfBirth ? String(dateOfBirth).slice(0, 10) : "",
      gender: gender ? `${gender.charAt(0).toUpperCase()}${gender.slice(1)}` : "",
      currentAddress: value("address")?.line1 || value("current_address", "currentAddress") || "",
      address: source.address || { line1: '', city: '', state: '', pincode: '', country: 'India' },
      aadhaarNumber: value("aadhaarNumber", "aadharNumber", "adharNumber", "aadhaar", "aadhar", "adhar"),
      panNumber: value("panNumber", "pan").toUpperCase(),
      permanentAddress,
      consultationMode: Array.isArray(source.consultationMode) ? source.consultationMode.join(', ') : source.consultationMode || '',
      photo: getImageUrl(source.profilePhoto?.url || (typeof source.profilePhoto === "string" ? source.profilePhoto : "") || value("profileImage", "profilePic", "profile_pic", "profile_image", "profile_photo")),
      qualification: value("qualification", "medical_degree", "degree"),
      experience: source.experience ?? value("experience", "years_of_experience", "experience_years"),
      languages: Array.isArray(languages) ? languages.join(", ") : languages,
      about: value("aboutMe", "about_doctor", "about", "professional_summary", "bio"),
      expertise: Array.isArray(expertise) ? expertise.join(", ") : expertise,
    };
  };

  // Load the authenticated doctor's profile from the API. Local storage is a
  // fallback only, so the navbar profile always reflects backend data.
  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      const savedProfile = localStorage.getItem(`doctorProfile:${doctorId || "doctor"}`) || localStorage.getItem("doctorProfile");
      if (!doctorId) {
        if (savedProfile) setProfile(JSON.parse(savedProfile));
        setProfileStatus("failed");
        setProfileError("Doctor ID not found. Please login again.");
        return;
      }
      try {
        setProfileStatus("loading");
        setProfileError("");
        const response = await axios.get(`${API_BASE_URL}/auth/me`, {
          headers: getAuthHeaders(),
        });
        if (!active) return;
        const data = response.data?.data || response.data?.profile || response.data || {};
          const mappedProfile = mapApiProfile(data);
        setSavedProfileData(data.user || data);
        setProfile(mappedProfile);
        setSavedContact({ email: mappedProfile.email, mobile: mappedProfile.mobile });
        validateAllSections(mappedProfile);
        localStorage.setItem(`doctorProfile:${doctorId}`, JSON.stringify(mappedProfile));
        setProfileStatus("succeeded");
      } catch (error) {
        if (!active) return;
        if (savedProfile) {
          const cached = JSON.parse(savedProfile);
          setProfile(cached);
          validateAllSections(cached);
        }
        setProfileStatus("failed");
        setProfileError(error.response?.data?.message || error.response?.data?.error || "Failed to load doctor profile");
      }
    };
    loadProfile();
    return () => { active = false; };
  }, [doctorId]);

  const validatePersonal = (profileData = profile) => {
    return isSectionComplete(profileData, PERSONAL_REQUIRED_FIELDS);
  };

  const validateProfessional = (profileData = profile) => {
    return isSectionComplete(profileData, PROFESSIONAL_REQUIRED_FIELDS);
  };

  const validateAllSections = (profileData = profile) => {
    validatePersonal(profileData);
    validateProfessional(profileData);
  };

  const choosePhoto = (file) => {
    const invalid = profilePhotoError(file);
    setProfileError(invalid);
    if (invalid) return;
    setPhotoFile(file);
    setAvatarUrl("");
    const photo = URL.createObjectURL(file);
    setProfile((current) => ({ ...current, photo }));
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (file) choosePhoto(file);
  };

  const handleAvatarSelect = async (avatar) => {
    const url = avatarUrlOf(avatar);
    if (!url) return;
    try {
      const file = await avatarFile(url);
      if (file) { choosePhoto(file); return; }
      setPhotoFile(null);
      setAvatarUrl(url);
      setProfile((current) => ({ ...current, photo: url }));
    } catch {
      setProfileError("The avatar could not be prepared. Please try again.");
    }
  };

  const handleEditClick = (section) => {
    setEditingSection(section);
    setEditFormData(profile);
  };

  const handleInputChange = (e, field) => {
    const { value, type, checked } = e.target;
    setEditFormData({
      ...editFormData,
      [field]: type === "checkbox" ? checked : value,
    });
  };

  const handleSaveClick = () => {
    if (editingSection) {
      setProfile(editFormData);
      validateAllSections(editFormData);
      setEditingSection(null);
      setEditFormData({});
      setIsEditMode(false);
      alert(translateUi("Profile updated successfully!"));
    }
  };

  const handleCancelClick = () => {
    setEditingSection(null);
    setEditFormData({});
    if (savedProfileData) setProfile(mapApiProfile(savedProfileData));
    setPhotoFile(null);
    setAvatarUrl("");
    setCertificateFile(null);
    setCertificateName('');
    setIsEditMode(false);
  };

  const handleEditProfileClick = () => {
    setIsEditMode(true);
  };

  const contactChanged = (type) => String(profile[type] || "").trim() !== String(savedContact[type] || "").trim()
    || (type === 'mobile' && profile.phoneCountryCode !== (savedProfileData?.phoneCountryCode || '+91'));

  const updateContact = (type, value) => {
    if (type === 'mobile') value = limitPhoneDigits(value, profile.phoneCountryCode);
    setProfile((previous) => ({ ...previous, [type]: value }));
    setVerification((previous) => ({
      ...previous,
      [type]: { otp: "", sent: false, verified: false, loading: false, message: "Verification required" },
    }));
  };

  const callOtpEndpoint = async (action, payload) => {
    const response = await axios.post(`${API_BASE_URL}/auth/profile-change/${action === 'send' ? 'send-otp' : 'verify-otp'}`, {
      field: payload.type === 'phone' ? 'phone' : 'email',
      phoneCountryCode: profile.phoneCountryCode || '+91',
      newValue: payload.value,
      ...(action === 'verify' ? { otp: payload.otp } : {}),
    }, { headers: getAuthHeaders() });
    return response.data;
  };

  const sendContactOtp = async (type) => {
    const value = String(profile[type] || "").trim();
    if (type === "email" && !/^\S+@\S+\.\S+$/.test(value)) {
      setVerification((previous) => ({ ...previous, email: { ...previous.email, message: "Enter a valid email address" } }));
      return;
    }
    if (type === "mobile" && !normalizePhoneNumber(value, profile.phoneCountryCode, true).isValid) {
      setVerification((previous) => ({ ...previous, mobile: { ...previous.mobile, message: "Enter a valid phone number" } }));
      return;
    }
    setVerification((previous) => ({ ...previous, [type]: { ...previous[type], loading: true, message: "" } }));
    try {
      await callOtpEndpoint("send", {
        doctor_id: doctorId,
        type: type === "mobile" ? "phone" : "email",
        value,
        email: type === "email" ? value : undefined,
        phone: type === "mobile" ? value : undefined,
      });
      setVerification((previous) => ({
        ...previous,
        [type]: { ...previous[type], sent: true, verified: false, loading: false, message: `OTP sent to ${value}` },
      }));
    } catch (error) {
      setVerification((previous) => ({
        ...previous,
        [type]: { ...previous[type], loading: false, message: error.response?.data?.message || error.message || "Unable to send OTP" },
      }));
    }
  };

  const verifyContactOtp = async (type) => {
    const state = verification[type];
    if (!/^\d{4,6}$/.test(state.otp)) {
      setVerification((previous) => ({ ...previous, [type]: { ...previous[type], message: "Enter a valid OTP" } }));
      return;
    }
    setVerification((previous) => ({ ...previous, [type]: { ...previous[type], loading: true, message: "" } }));
    try {
      const value = String(profile[type] || "").trim();
      await callOtpEndpoint("verify", {
        doctor_id: doctorId,
        type: type === "mobile" ? "phone" : "email",
        value,
        otp: state.otp,
        email: type === "email" ? value : undefined,
        phone: type === "mobile" ? value : undefined,
      });
      setVerification((previous) => ({
        ...previous,
        [type]: { ...previous[type], verified: true, loading: false, message: "Verified successfully" },
      }));
    } catch (error) {
      setVerification((previous) => ({
        ...previous,
        [type]: { ...previous[type], verified: false, loading: false, message: error.response?.data?.message || error.message || "Invalid or expired OTP" },
      }));
    }
  };

  const saveProfileToApi = async () => {
    if (!savedProfileData?._id) { setProfileError("Load your profile before saving. Please reload the page."); return; }
    if (!normalizePhoneNumber(profile.mobile, profile.phoneCountryCode, true).isValid) {
      setProfileError('Enter a valid phone number for your country code.'); return;
    }
    if (profile.experience !== "" && profile.experience != null && (!Number.isInteger(Number(profile.experience)) || Number(profile.experience) < 0 || Number(profile.experience) > 100)) {
      setProfileError("Enter experience as a whole number between 0 and 100 years."); return;
    }
    const emailNeedsVerification = contactChanged("email") && !verification.email.verified;
    const mobileNeedsVerification = contactChanged("mobile") && !verification.mobile.verified;
    if (emailNeedsVerification || mobileNeedsVerification) {
      setProfileError("Please verify the changed email address and phone number before saving.");
      return;
    }
    if (draftProfile.aadhaarNumber && !/^\d{12}$/.test(draftProfile.aadhaarNumber)) {
      setProfileError("Aadhaar number must contain 12 digits."); return;
    }
    if (draftProfile.panNumber && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(draftProfile.panNumber)) {
      setProfileError("Enter a valid PAN number, for example ABCDE1234F."); return;
    }
    if (certificateName.trim() && !certificateFile) {
      setProfileError("Choose the certificate document to upload."); return;
    }
    try {
      setSavingProfile(true);
      setProfileError("");
      const formData = new FormData();
      for (const [key, value] of Object.entries(toApiProfile(profile))) {
        if (key === 'profilePhoto' || key === 'certifications') continue;
        formData.append(key, typeof value === 'object' ? JSON.stringify(value) : value ?? '');
      }
      if (photoFile) formData.append('profilePhoto', photoFile);
      else if (avatarUrl) formData.append('avatarUrl', avatarUrl);
      const certificates = savedProfileData?.certifications || [];
      certificates.forEach((cert, index) => {
        for (const key of ['_id', 'name', 'issuedBy', 'issueDate', 'expiryDate', 'documentUrl', 'documentPublicId', 'documentName']) {
          if (cert[key]) formData.append(`certifications[${index}][${key}]`, cert[key]);
        }
      });
      if (certificateFile) {
        if (!certificateName.trim()) throw new Error('Enter the certificate name before saving.');
        formData.append(`certifications[${certificates.length}][name]`, certificateName.trim());
        formData.append(`certifications[${certificates.length}][document]`, certificateFile);
      }
      const response = await axios.patch(`${API_BASE_URL}/auth/update/${savedProfileData._id}`, formData, { headers: getAuthHeaders() });
      const saved = response.data.user;
      if (!response.data.success || !saved) throw new Error(response.data.message || "Profile update failed");
      setSavedProfileData(saved);
      setProfile(mapApiProfile(saved));
      setAvatarUrl("");
      setPhotoFile(null);
      setCertificateFile(null);
      setCertificateName('');
      setSavedContact({ email: saved.email, mobile: saved.phoneNumber });
      setIsEditMode(false);
      setProfileStatus("succeeded");
      localStorage.setItem(`doctorProfile:${doctorId}`, JSON.stringify(mapApiProfile(saved)));
      window.dispatchEvent(new CustomEvent('profile-updated', { detail: { role: 'doctor' } }));
    } catch (error) {
      setProfileError(error.response?.data?.message || error.message || "Profile update failed");
    } finally {
      setSavingProfile(false);
    }
  };

  // Keep an older one-line address as it is until the doctor fills the new fields.
  const permanentAddressForApi = (address) => {
    const saved = savedProfileData?.permanentAddress;
    const untouched = typeof saved === "string" && saved.trim() && address?.line1 === saved
      && !["line2", "city", "state", "pincode"].some((key) => address[key]);
    return untouched ? saved : address;
  };

  const toApiProfile = (data) => ({
    role: 'doctor',
    fullName: data.name, email: data.email, phoneNumber: data.mobile,
    phoneCountryCode: data.phoneCountryCode || '+91',
    dateOfBirth: data.dob, gender: String(data.gender || '').toLowerCase(),
    address: { ...data.address, line1: data.currentAddress },
    aadhaarNumber: String(data.aadhaarNumber || "").replace(/[ -]/g, ""),
    panNumber: String(data.panNumber || "").trim().toUpperCase(),
    permanentAddress: permanentAddressForApi(data.permanentAddress),
    qualification: data.qualification, experience: data.experience,
    languages: String(data.languages || '').split(',').map((item) => item.trim()).filter(Boolean),
    specialization: String(data.expertise || '').split(',').map((item) => item.trim()).filter(Boolean),
    consultationMode: parseConsultationModes(data.consultationMode),
    aboutMe: data.about,
    profilePhoto: photoFile ? 'pending-upload' : data.photo,
    certifications: [...(savedProfileData?.certifications || []), ...(certificateFile ? [{ name: certificateName, documentUrl: 'pending-upload' }] : [])],
  });
  const draftProfile = toApiProfile(profile);
  const savedCompletion = savedProfileData
    ? getProfileCompletion({ ...savedProfileData, role: 'doctor' })
    : null;
  const visibleCompletion = savedProfileData && isEditMode
    ? getProfileCompletion({ ...savedProfileData, ...draftProfile, role: 'doctor' })
    : savedCompletion;

  const professionalKeys = ['qualification', 'experience', 'languages', 'aboutMe', 'specialization', 'consultationMode', 'certifications'];
  const sectionComplete = (professional) => {
    const fields = visibleCompletion?.fields?.filter((field) => professionalKeys.includes(field.key) === professional);
    return fields?.length > 0 && fields.every((field) => field.complete) ? 'Completed' : 'Incomplete';
  };
  const statusPersonal = sectionComplete(false);
  const statusProfessional = sectionComplete(true);

  // Patients see a doctor only when the profile is complete and an admin has
  // approved the clinic fee, so tell the doctor which step is still pending.
  const feeStatus = savedProfileData?.feeReview?.status || "pending";
  const visibility = !savedCompletion ? null
    : !savedCompletion.isComplete ? ["warning", "Patients cannot see your profile yet. Fill the remaining details in Edit Profile and save."]
    : savedProfileData.profileCompleted === false ? ["warning", "All details are filled. Open Edit Profile and click Save Changes once to activate your profile."]
    : feeStatus === "rejected" ? ["danger", "Your clinic fee was rejected by the admin. Update the clinic fee to send it for review again."]
    : feeStatus !== "approved" ? ["info", "Your profile is complete. Patients will see it after you add a clinic with a fee and the admin approves that fee."]
    : ["success", "Your profile is complete and visible to patients."];
  const renderCompletion = () => savedCompletion && (
    <div className="mb-3">
      <ProfileCompletion completion={visibleCompletion} editing={isEditMode} />
      {!isEditMode && <div className={`alert alert-${visibility[0]} mt-2 mb-0`} role="status">
        <PortalText text={visibility[1]} />
        {feeStatus === "rejected" && savedProfileData.feeReview?.note && <div>{savedProfileData.feeReview.note}</div>}
      </div>}
    </div>
  );

  // Render Professional Profile View
  const renderProfileView = () => {
    const sections = [
      {
        id: "personalDetails",
        title: "Personal Details",
        fields: [
          { label: "Full Name", key: "name" },
          { label: "Email", key: "email" },
          { label: "Mobile", key: "mobile" },
          { label: "Date of Birth", key: "dob" },
          { label: "Gender", key: "gender" },
          { label: "Current Address", key: "currentAddress" },
          { label: "Aadhaar Number", key: "aadhaarNumber" },
          { label: "PAN Number", key: "panNumber" },
          { label: "Permanent Address", key: "permanentAddress" },
        ]
      },
      {
        id: "professionalDetails",
        title: "Professional Details",
        fields: [
          { label: "Qualification", key: "qualification" },
          { label: "Experience", key: "experience" },
          { label: "Languages", key: "languages" },
          { label: "About", key: "about" },
          { label: "Expertise", key: "expertise" },
          { label: "Consultation Modes", key: "consultationMode" },
          { label: "Certificates", key: "certificates" },
        ]
      }
    ];

    return (
      <div className="profile-view-container doctor-profile-overview">
        <div className="doctor-overview-page-heading"><h1><PortalText text="My Profile" /></h1><p><PortalText text="Your personal information and professional background." /></p></div>
        <aside className="doctor-overview-sidebar">
        <div className="profile-header-section">
          <div className="profile-photo-container">
            {profile.photo ? (
              <img src={profile.photo} alt="Profile" className="profile-photo-large" />
            ) : (
              <div className="profile-photo-placeholder">
                <i className="bi bi-person-circle fs-1"></i>
              </div>
            )}
          </div>
          <div className="profile-info">
            <span className="doctor-overview-eyebrow"><PortalText text="DOCTOR PROFILE" /></span>
            <h2>{profile.name || <PortalText text={"Dr. Name"} />}</h2>
            <p className="text-muted">{profile.qualification || <PortalText text={"Qualification"} />}</p>
            <div className="profile-stats">
              <span className="stat-item">
                <i className="bi bi-briefcase me-1"></i>
                {profile.experience || "0"}<PortalText text={" Years Experience"} /></span>
              <span className="stat-item">
                <i className="bi bi-translate me-1"></i>
                {profile.languages || <PortalText text={"Not set"} />}
              </span>
            </div>
          </div>
          <button
            className="btn-edit-profile"
            onClick={handleEditProfileClick}
          >
            <i className="bi bi-pencil me-2"></i><PortalText text={"Edit Profile"} /></button>
        </div>

        <DoctorPrescriptionSignature profile={savedProfileData} loading={profileStatus === "loading"} onSaved={updated => setSavedProfileData(current => ({ ...current, ...updated }))} />
        </aside>

        <div className="profile-tables">
          {renderCompletion()}
          {sections.map((section) => (
            <div key={section.id} className="profile-section-card">
              <div className="section-header">
                <div className="doctor-overview-section-heading"><span className="doctor-overview-section-icon"><i className={`bi ${section.id === 'personalDetails' ? 'bi-person' : 'bi-briefcase'}`} aria-hidden="true" /></span><div><h4><PortalText text={section.title} /></h4><p><PortalText text={section.id === 'personalDetails' ? 'Contact information and personal details' : 'Qualifications, experience and expertise'} /></p></div></div>
                {/* <button
                  className="btn-edit-section"
                  onClick={() => handleEditClick(section.id)}
                >
                  <i className="bi bi-pencil me-1"></i>
                  Edit
                </button> */}
              </div>
              <div className="section-content">
                {section.fields.map((field) => (
                  <div key={field.key} className={`profile-field ${['currentAddress', 'about', 'expertise'].includes(field.key) ? 'doctor-overview-field-wide' : ''}`}>
                    <span className="field-label"><PortalText text={field.label} /></span>
                    <span className="field-value">
                      {field.key === 'certificates' ? (savedProfileData?.certifications || []).map((cert) => cert.name).filter(Boolean).join(', ') || <PortalText text="Not set" /> : field.key === 'expertise' && profile.expertise ? <span className="doctor-overview-specialties">{String(profile.expertise).split(',').map(item => item.trim()).filter(Boolean).map((item, index) => <span className="doctor-overview-specialty" key={`${item}-${index}`}>{item}</span>)}</span> : field.key === 'experience' && profile.experience !== '' && profile.experience != null ? <>{profile.experience} <PortalText text="Years" /></> : field.key === "currentAddress" ? formatAddress({ ...profile.address, line1: profile.currentAddress }) || <PortalText text={"Not set"} /> : field.key === "permanentAddress" ? formatAddress(profile.permanentAddress) || <PortalText text={"Not set"} /> : field.key === "aadhaarNumber" ? (profile.aadhaarNumber ? `•••• •••• ${profile.aadhaarNumber.slice(-4)}` : <PortalText text={"Not set"} />) : field.key === "panNumber" ? (profile.panNumber ? `${profile.panNumber.slice(0, 2)}***${profile.panNumber.slice(-2)}` : <PortalText text={"Not set"} />) : field.key === "mobile" ? formatPhoneWithCountryCode(profile.mobile, profile.phoneCountryCode) : profile[field.key] || <PortalText text={"Not set"} />}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Profile Completion Status */}
        
      </div>
    );
  };

  // Render Edit Form
  const renderEditForm = () => {
    return (
      <div className="profile-flow doctor-profile-edit-form">
        <div className="doctor-profile-edit-header">
          <div><h2 className="doctor-profile-edit-title"><PortalText text="Edit Profile" /></h2><p className="doctor-edit-subtitle"><PortalText text="Keep your personal information and professional details up to date." /></p></div>
          <button
            className="btn btn-outline-secondary"
            onClick={handleCancelClick}
          >
            <i className="bi bi-arrow-left me-1"></i><PortalText text={"Back to View"} /></button>
        </div>

        {renderCompletion()}

        {/* Progress Tracker */}
        <PortalElement as="div" className="progress-track" role="list" aria-label="Profile sections">
          <div role="listitem" className={`progress-step ${statusPersonal === "Completed" ? "active" : ""}`}>
            <div className="doctor-profile-step-number">{statusPersonal === "Completed" ? <PortalElement as="i" className="bi bi-check-lg" aria-label="Completed" /> : '1'}</div>
            <div className="doctor-profile-step-label"><PortalText text={"Personal"} /></div>
          </div>
          <div role="listitem" className={`progress-step ${statusProfessional === "Completed" ? "active" : ""}`}>
            <div className="doctor-profile-step-number">{statusProfessional === "Completed" ? <PortalElement as="i" className="bi bi-check-lg" aria-label="Completed" /> : '2'}</div>
            <div className="doctor-profile-step-label"><PortalText text={"Professional"} /></div>
          </div>
        </PortalElement>

        {/* PERSONAL DETAILS - Edit Mode */}
        <div className="profile-card">
          <div className="section-header">
            <div className="doctor-edit-section-heading"><div className="doctor-edit-section-icon"><i className="bi bi-person" aria-hidden="true" /></div><div><h3 className="section-title"><PortalText text="Personal Details" /></h3><p><PortalText text="Your contact information and address." /></p></div></div>
            <span className={`status-badge ${statusPersonal === "Completed" ? "status-completed" : "status-incomplete"}`}>
              {statusPersonal}
            </span>
          </div>

          <div className="doctor-edit-photo-row">
            <div className="doctor-edit-avatar">
              <span className="doctor-edit-avatar-image">
                {profile.photo ? <img src={profile.photo} alt="Profile" /> : <i className="bi bi-person" aria-hidden="true" />}
              </span>
            </div>
            <div><strong><PortalText text="Profile photo" /></strong><p><PortalText text="Add a clear photo so patients can recognise you." /></p>
              <button type="button" className="doctor-edit-upload-button" onClick={() => document.getElementById('photoInput').click()}><PortalText text="Upload Photo" /></button>
              <button type="button" className="doctor-edit-upload-button" onClick={() => setPhotoDialog("camera")}><PortalText text="Take a Photo" /></button>
              <button type="button" className="doctor-edit-upload-button" onClick={() => setPhotoDialog("avatar")}><PortalText text="Create Avatar" /></button>
              {photoDialog === "camera" && <CameraCapture onCapture={choosePhoto} onClose={() => setPhotoDialog("")} />}
              {photoDialog === "avatar" && createPortal(<AvatarBuilder userName="doctor" onSelect={handleAvatarSelect} onClose={() => setPhotoDialog("")} />, document.body)}
            </div>
            <input id="photoInput" type="file" className="d-none" accept={PROFILE_PHOTO_ACCEPT} onChange={handlePhotoUpload} />
          </div>
          <div className="doctor-edit-fields">
          <div className="row mt-3">
            <div className="col-md-4 mb-3">
              <label className="form-label"><PortalText text={"Full Name"} /></label>
              <PortalElement as="input"
                className="form-input form-control"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                placeholder="Enter your full name"
              />
            </div>

            <div className="col-md-4 mb-3">
              <label className="form-label"><PortalText text={"Email Address"} /></label>
              <PortalElement as="input"
                className="form-input form-control"
                type="email"
                value={profile.email}
                onChange={(e) => updateContact("email", e.target.value)}
                placeholder="Enter your email"
              />
              {contactChanged("email") && (
                <div className="profile-contact-verification">
                  <button type="button" onClick={() => sendContactOtp("email")} disabled={verification.email.loading}>
                    {verification.email.loading ? <PortalText text={"Please wait..."} /> : verification.email.sent ? <PortalText text={"Resend OTP"} /> : <PortalText text={"Send OTP"} />}
                  </button>
                  {verification.email.sent && !verification.email.verified && (
                    <><PortalElement as="input" inputMode="numeric" maxLength="6" value={verification.email.otp} onChange={(e) => setVerification((previous) => ({ ...previous, email: { ...previous.email, otp: e.target.value.replace(/\D/g, "") } }))} placeholder="OTP" /><button type="button" onClick={() => verifyContactOtp("email")}><PortalText text={"Verify"} /></button></>
                  )}
                  <small className={verification.email.verified ? "verified" : ""}>{verification.email.message}</small>
                </div>
              )}
            </div>

            <div className="col-md-4 mb-3">
              <label className="form-label"><PortalText text={"Mobile Number"} /></label>
              <div className="input-group doctor-profile-phone-group">
              <span className="input-group-text">{profile.phoneCountryCode || '+91'}</span>
              <PortalElement as="input"
                className="form-input form-control"
                type="tel"
                value={normalizePhoneNumber(profile.mobile, profile.phoneCountryCode, true).digits}
                inputMode="numeric"
                maxLength={getLocalPhoneMaxLength(profile.phoneCountryCode)}
                onChange={(e) => updateContact("mobile", e.target.value)}
                placeholder="Enter mobile number"
              />
              </div>
              {contactChanged("mobile") && (
                <div className="profile-contact-verification">
                  <button type="button" onClick={() => sendContactOtp("mobile")} disabled={verification.mobile.loading}>
                    {verification.mobile.loading ? <PortalText text={"Please wait..."} /> : verification.mobile.sent ? <PortalText text={"Resend OTP"} /> : <PortalText text={"Send OTP"} />}
                  </button>
                  {verification.mobile.sent && !verification.mobile.verified && (
                    <><PortalElement as="input" inputMode="numeric" maxLength="6" value={verification.mobile.otp} onChange={(e) => setVerification((previous) => ({ ...previous, mobile: { ...previous.mobile, otp: e.target.value.replace(/\D/g, "") } }))} placeholder="OTP" /><button type="button" onClick={() => verifyContactOtp("mobile")}><PortalText text={"Verify"} /></button></>
                  )}
                  <small className={verification.mobile.verified ? "verified" : ""}>{verification.mobile.message}</small>
                </div>
              )}
            </div>
          </div>

          <div className="row mt-3">
            <div className="col-md-3 mb-3">
              <label className="form-label"><PortalText text={"Date of Birth"} /></label>
              <input
                type="date"
                className="form-input form-control"
                value={profile.dob}
                onChange={(e) => setProfile({ ...profile, dob: e.target.value })}
              />
            </div>

            <div className="col-md-3 mb-3">
              <label className="form-label"><PortalText text={"Gender"} /></label>
              <select
                className="form-input form-control"
                value={profile.gender}
                onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
              >
                <PortalElement as="option" value=""><PortalText text={"Select Gender"} /></PortalElement>
                <PortalElement as="option" value="Male"><PortalText text={"Male"} /></PortalElement>
                <PortalElement as="option" value="Female"><PortalText text={"Female"} /></PortalElement>
                <PortalElement as="option" value="Other"><PortalText text={"Other"} /></PortalElement>
              </select>
            </div>


          </div>

          <div className="row mt-3">
            <div className="col-md-12 mb-3">
              <label className="form-label"><PortalText text={"Current Address"} /></label>
              <PortalElement as="textarea"
                className="form-input form-control"
                rows="2"
                value={profile.currentAddress}
                onChange={(e) => setProfile({ ...profile, currentAddress: e.target.value })}
                placeholder="Enter current address"
              />
            </div>
          </div>

          <div className="row mt-3">
            {['country', 'state', 'city', 'pincode'].map((field) => (
              <div className="col-md-3 mb-3" key={field}>
                <label className="form-label" htmlFor={`doctor-address-${field}`}>{field === 'pincode' ? <PortalText text={"PIN Code"} /> : field.charAt(0).toUpperCase() + field.slice(1)}</label>
                {field === 'pincode' ? <input id={`doctor-address-${field}`} className="form-input form-control" value={profile.address?.[field] || ''}
                  onChange={(event) => setProfile((previous) => ({ ...previous, address: { ...previous.address, [field]: event.target.value } }))} /> :
                  <LocationSelect id={`doctor-address-${field}`} className="form-input form-control" field={field} address={profile.address}
                    onChange={patch => {
                      const phone = phoneCountryForLocation(patch.country);
                      setProfile(previous => ({ ...previous, address: { ...previous.address, ...patch },
                        ...(phone ? { phoneCountryCode: phone.dial,
                          mobile: limitPhoneDigits(normalizePhoneNumber(previous.mobile, previous.phoneCountryCode, true).digits, phone.dial) } : {}) }));
                      if (phone) setVerification(previous => ({ ...previous, mobile: { otp: '', sent: false, verified: false, loading: false, message: 'Verification required' } }));
                    }} />}
              </div>
            ))}
          </div>

          <div className="row mt-3">
            <div className="col-md-6 mb-3">
              <label className="form-label" htmlFor="doctor-aadhaar-number"><PortalText text="Aadhaar Number" /></label>
              <input id="doctor-aadhaar-number" className="form-input form-control" type="text" inputMode="numeric" autoComplete="off" maxLength={14} value={profile.aadhaarNumber || ""}
                onChange={(event) => setProfile((previous) => ({ ...previous, aadhaarNumber: event.target.value.replace(/\D/g, "").slice(0, 12) }))} placeholder="12 digit Aadhaar number" />
              <small className="text-muted"><PortalText text="Used for account verification and kept private." /></small>
            </div>
            <div className="col-md-6 mb-3">
              <label className="form-label" htmlFor="doctor-pan-number"><PortalText text="PAN Number" /></label>
              <input id="doctor-pan-number" className="form-input form-control" type="text" autoComplete="off" maxLength={10} value={profile.panNumber || ""}
                onChange={(event) => setProfile((previous) => ({ ...previous, panNumber: event.target.value.toUpperCase().slice(0, 10) }))} placeholder="ABCDE1234F" />
            </div>
          </div>

          <div className="row mt-3">
            <div className="col-md-12 mb-2 d-flex flex-wrap align-items-center gap-3"><strong><PortalText text="Permanent Address" /></strong>
              <button type="button" className="doctor-edit-upload-button" onClick={() => setProfile((previous) => ({ ...previous, permanentAddress: {
                ...previous.permanentAddress, line1: previous.currentAddress || "",
                ...Object.fromEntries(["line2", "city", "state", "pincode", "country"].map((key) => [key, previous.address?.[key] || ""])),
              } }))}><PortalText text="Same as current address" /></button>
            </div>
            {[
              ["line1", "Address line 1", true], ["line2", "Address line 2", false],
              ["city", "City", true], ["state", "State", true],
              ["pincode", "PIN Code", true], ["country", "Country", true],
            ].map(([field, label, required]) => (
              <div className="col-md-6 mb-3" key={`permanent-${field}`}>
                <label className="form-label" htmlFor={`doctor-permanent-${field}`}><PortalText text={label} />{required ? " *" : ""}</label>
                <input id={`doctor-permanent-${field}`} className="form-input form-control" type="text" value={profile.permanentAddress?.[field] || ""} required={required}
                  onChange={(event) => setProfile((previous) => ({ ...previous, permanentAddress: { ...previous.permanentAddress, [field]: event.target.value } }))} />
              </div>
            ))}
          </div>




          </div>
        </div>

        {/* PROFESSIONAL DETAILS - Edit Mode */}
        <div className="profile-card">
          <div className="section-header">
            <div className="doctor-edit-section-heading"><div className="doctor-edit-section-icon"><i className="bi bi-briefcase" aria-hidden="true" /></div><div><h3 className="section-title"><PortalText text="Professional Details" /></h3><p><PortalText text="Your expertise, qualifications and credentials." /></p></div></div>
            <span className={`status-badge ${statusProfessional === "Completed" ? "status-completed" : "status-incomplete"}`}>
              {statusProfessional}
            </span>
          </div>

          <div className="doctor-edit-fields">
          <div className="row mt-3">
            <div className="col-md-6 mb-3">
              <label className="form-label" htmlFor="doctor-qualification"><PortalText text={"Qualification"} /></label>
              <PortalElement as="select"
                className="form-input form-control"
                id="doctor-qualification"
                value={profile.qualification}
                onChange={(e) => setProfile({ ...profile, qualification: e.target.value })}
              >
                <option value=""><PortalText text="Select qualification" /></option>
                {profile.qualification && !EDUCATION_OPTIONS.includes(profile.qualification) && <option value={profile.qualification}>{profile.qualification}</option>}
                {EDUCATION_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}
              </PortalElement>
            </div>
            <div className="col-md-6 mb-3">
              <label className="form-label" htmlFor="doctor-experience"><PortalText text={"Experience (Years)"} /></label>
              <input
                className="form-input form-control"
                id="doctor-experience"
                type="number"
                min="0"
                max="100"
                step="1"
                value={profile.experience}
                onChange={(e) => setProfile({ ...profile, experience: e.target.value })}
                placeholder="15"
              />
            </div>

          </div>

          <div className="row mt-3">
            <div className="col-md-6 mb-3">
              <label className="form-label"><PortalText text={"Languages Known"} /></label>
              <PortalElement as="input"
                className="form-input form-control"
                value={profile.languages}
                onChange={(e) => setProfile({ ...profile, languages: e.target.value })}
                placeholder="English, Spanish, French"
              />
            </div>
            <div className="col-md-6 mb-3">
              <label className="form-label"><PortalText text={"Specialization/Expertise"} /></label>
              <PortalElement as="select"
                className="form-input form-control"
                value={profile.expertise}
                onChange={(e) => setProfile({ ...profile, expertise: e.target.value })}
              >
                <option value=""><PortalText text="Select specialization" /></option>
                {profile.expertise && !SPECIALIZATION_OPTIONS.includes(profile.expertise) && <option value={profile.expertise}>{profile.expertise}</option>}
                {SPECIALIZATION_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}
              </PortalElement>
            </div>
          </div>

          <div className="row mt-3">
            <div className="col-md-12 mb-3">
              <label className="form-label"><PortalText text={"Professional Summary"} /></label>
              <PortalElement as="textarea"
                className="form-input form-control"
                rows="3"
                value={profile.about}
                onChange={(e) => setProfile({ ...profile, about: e.target.value })}
                placeholder="Experienced physician specializing in internal medicine..."
              />
            </div>
          </div>

          <div className="row mt-3">
            <div className="col-md-12 mb-3">
              <div className="form-label" id="doctor-consultation-mode"><PortalText text={"Consultation Modes"} /></div>
              <div className="d-flex gap-4" role="group" aria-labelledby="doctor-consultation-mode">
                {CONSULTATION_MODES.map(([mode, label]) => {
                  const selected = parseConsultationModes(profile.consultationMode);
                  return <label key={mode} className="d-inline-flex align-items-center gap-2">
                    <input type="checkbox" checked={selected.includes(mode)} onChange={(event) => setProfile({ ...profile,
                      consultationMode: (event.target.checked ? [...selected, mode] : selected.filter((item) => item !== mode)).join(', ') })} />
                    <PortalText text={label} />
                  </label>;
                })}
              </div>
            </div>
            <div className="col-md-6 mb-3">
              <label className="form-label" htmlFor="doctor-certificate-name"><PortalText text={"Certificate Name"} /></label>
              <PortalElement as="input" id="doctor-certificate-name" className="form-input form-control" value={certificateName} onChange={(event) => setCertificateName(event.target.value)} placeholder="Degree / registration certificate" />
            </div>
            <div className="col-md-6 mb-3">
              <label className="form-label" htmlFor="doctor-certificate-file"><PortalText text={"Certificate Document"} /></label>
              <input id="doctor-certificate-file" type="file" accept="image/*,.pdf" className="form-control" disabled={(savedProfileData?.certifications?.length || 0) >= 5}
                onChange={(event) => setCertificateFile(event.target.files?.[0] || null)} />
            </div>
            {(savedProfileData?.certifications || []).map((cert, index) => <div className="col-12 mb-2" key={cert._id || index}><i className="bi bi-file-earmark-check me-2" />{cert.name}</div>)}
          </div>



          </div>
        </div>
        <div className="doctor-profile-edit-actions">
          <button type="button" className="btn btn-secondary" onClick={handleCancelClick} disabled={savingProfile}><PortalText text="Cancel" /></button>
          <button type="button" className="save-btn" onClick={saveProfileToApi} disabled={savingProfile}>
            <i className="bi bi-check2 me-2" aria-hidden="true" />
            <PortalText text={savingProfile ? 'Saving...' : 'Save Changes'} />
          </button>
        </div>
        {/* FINAL STATUS */}
        
      </div>
    );
  };

  // Render Edit Modal for View Mode (for section-wise editing)
  const renderEditModal = () => {
    if (!editingSection) return null;

    return (
      <div className="modal-overlay" onClick={handleCancelClick}>
        <div className="edit-modal" onClick={(e) => e.stopPropagation()}>
          <div className="modal-header">
            <h3><PortalText text={"Edit "} />{editingSection.replace(/([A-Z])/g, ' $1').toUpperCase()}</h3>
            <button className="modal-close" onClick={handleCancelClick}>
              <i className="bi bi-x-lg"></i>
            </button>
          </div>
          <div className="modal-body">
            {Object.keys(editFormData).map((key) => {
              if (typeof editFormData[key] === 'boolean') {
                return (
                  <div key={key} className="mb-3">
                    <label className="form-label">
                      {key.replace(/([A-Z])/g, ' $1')}
                    </label>
                    <div className="form-check">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        checked={editFormData[key]}
                        onChange={(e) => handleInputChange(e, key)}
                      />
                      <label className="form-check-label">
                        {editFormData[key] ? <PortalText text={"Yes"} /> : <PortalText text={"No"} />}
                      </label>
                    </div>
                  </div>
                );
              } else {
                return (
                  <div key={key} className="mb-3">
                    <label className="form-label">
                      {key.replace(/([A-Z])/g, ' $1')}
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      value={editFormData[key] || ''}
                      onChange={(e) => handleInputChange(e, key)}
                    />
                  </div>
                );
              }
            })}
          </div>
          <div className="modal-footer">
            <button className="btn btn-secondary" onClick={handleCancelClick}><PortalText text={"Cancel"} /></button>
            <button className="btn btn-primary" onClick={handleSaveClick}><PortalText text={"Save Changes"} /></button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="doctor-profile-container">
      {profileStatus === "loading" && (
        <div className="alert alert-info" role="status"><PortalText text={"Loading doctor profile..."} /></div>
      )}
      {profileError && (
        <div className="alert alert-warning" role="alert">{translateUi(profileError)}</div>
      )}
      {isEditMode ? <>{renderEditForm()}<DoctorPrescriptionSignature profile={savedProfileData} loading={profileStatus === "loading"} onSaved={updated => setSavedProfileData(current => ({ ...current, ...updated }))} /></> : renderProfileView()}
      {renderEditModal()}
    </div>
  );
}
