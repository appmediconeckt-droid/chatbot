import { useState } from "react";
import axios from "axios";
import { FaArrowLeft, FaCheck, FaEye, FaEyeSlash, FaTimes } from "react-icons/fa";
import { Link, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../axiosConfig";
import footerHorizontalLogo from "../assets/humaeli-logo-horizontal-cropped.png";
import { isStrongPassword, STRONG_PASSWORD_ERROR } from "../utils/passwordStrength";
import LicenceUpload from "./LicenceUpload";
import "./ProfessionalOnboarding.css";

const categories = {
  "Clinical mental health": ["Psychiatrist", "Clinical psychologist", "Psychotherapist", "Mental health clinician"],
  "Counselling professionals": ["Counsellor", "Relationship counsellor", "Grief counsellor", "Parenting counsellor", "Life transitions counsellor"],
  "Preventive mental wellness coaches": ["Life coach", "Resilience coach", "Emotional intelligence coach", "Mindset coach", "Personal development coach"],
  "Complementary wellness practitioners": ["Mindfulness teacher", "Meditation instructor", "Yoga therapist", "Breathwork facilitator"],
  "Corporate and institutional wellness consultants": ["EAP professional", "Organizational psychologist", "Workplace wellness consultant", "Mental health trainer"],
};
const categoryDescriptions = {
  "Clinical mental health": "Psychiatrists, clinical psychologists, psychotherapists and mental health clinicians.",
  "Counselling professionals": "Qualified counsellors supporting stress, relationships, grief, parenting, emotional difficulties and life transitions.",
  "Preventive mental wellness coaches": "Certified life, resilience, emotional intelligence, mindset and personal development coaches.",
  "Complementary wellness practitioners": "Mindfulness teachers, meditation instructors, yoga therapists and breathwork facilitators.",
  "Corporate and institutional wellness consultants": "EAP professionals, organizational psychologists, workplace wellness consultants and mental health trainers.",
};
const qualificationOptionsFor = (category, designation) => {
  if (designation === "Psychiatrist") return ["MD Psychiatry", "DNB Psychiatry", "MBBS with Psychiatry specialization", "Other"];
  if (designation === "Clinical psychologist") return ["MA Clinical Psychology", "MSc Clinical Psychology", "MPhil Clinical Psychology", "RCI recognized qualification", "Other"];
  if (category === "Clinical mental health") return ["MA Psychology", "MSc Psychology", "PsyD", "Other"];
  if (category === "Counselling professionals") return ["MA Counselling Psychology", "MSc Counselling Psychology", "PG Diploma in Counselling", "Other"];
  if (category === "Preventive mental wellness coaches") return ["ICF accredited coaching certification", "Certified life coach", "Other"];
  if (category === "Complementary wellness practitioners") return ["Certified practitioner training", "Yoga therapy certification", "Other"];
  if (category === "Corporate and institutional wellness consultants") return ["Organizational Psychology degree", "EAP / workplace wellness certification", "Other"];
  return ["Other"];
};
const specializations = ["Anxiety", "Depression", "OCD", "Sleep", "ADHD", "Stress", "Grief", "Relationships", "Parenting", "Emotional difficulties", "Life transitions"];
const languages = ["English", "Hindi", "Marathi", "Spanish", "Arabic", "French", "Portuguese", "Urdu"];
const ageGroups = ["Children", "Adolescents 15+", "Adults", "Seniors"];
const onlineModes = ["Chat", "Voice", "Video"];
const categoryOptions = Object.keys(categories);
const calculateAge = (dateOfBirth) => {
  if (!dateOfBirth) return "";
  const birthDate = new Date(`${dateOfBirth}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return "";
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  if (today.getMonth() < birthDate.getMonth() || (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())) age -= 1;
  return age >= 0 ? age : "";
};

export default function ProfessionalOnboarding({ onBackToRole }) {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [otpOpen, setOtpOpen] = useState(false);
  const [otp, setOtp] = useState("");
  const [emailVerified, setEmailVerified] = useState(false);
  const [emailVerificationToken, setEmailVerificationToken] = useState("");
  const [data, setData] = useState({
    fullName: "", email: "", phoneNumber: "", password: "", confirmPassword: "", dateOfBirth: "", gender: "", 
    category: "Clinical mental health", otherCategory: "", designation: "Psychiatrist", otherDesignation: "", qualification: "", otherQualification: "", experience: "", licenseNumber: "", issuedBy: "", licenseDocument: null, selectedSpecializations: [], otherSpecialization: "",
    country: "India", timezone: "IST, UTC+5:30", languages: ["English", "Hindi"], ageGroups: ["Adolescents 15+", "Adults", "Seniors"], onlineModes: ["Chat", "Voice", "Video"], addressLine1: "", addressLine2: "", city: "", state: "", pincode: "",
  });
  const update = (key, value) => setData((previous) => ({ ...previous, [key]: value }));
  const toggle = (key, value) => setData((previous) => ({ ...previous, [key]: previous[key].includes(value) ? previous[key].filter((item) => item !== value) : [...previous[key], value] }));
  const designationOptions = categories[data.category] || [];
  const qualificationOptions = qualificationOptionsFor(data.category, data.designation);
  const isDoctor = data.category === "Clinical mental health" && data.designation === "Psychiatrist";
  const age = calculateAge(data.dateOfBirth);

  const validateStep = () => {
    if (step === 0) {
      if (!data.fullName.trim()) return "Enter your full name.";
      if (!data.dateOfBirth || age === "") return "Enter a valid date of birth.";
      if (age < 18) return "Professional accounts are available to people aged 18 and over.";
      if (!data.gender) return "Choose your gender.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return "Enter a valid email address.";
      if (!emailVerified) return "Verify your email before continuing.";
      if (data.phoneNumber.replace(/\D/g, "").length < 7) return "Enter a valid phone number.";
      if (!isStrongPassword(data.password)) return STRONG_PASSWORD_ERROR;
      if (data.password !== data.confirmPassword) return "Passwords do not match.";
    }
    if (step === 1) {
      if (!data.category || (data.category === "Other" && !data.otherCategory.trim())) return "Choose or enter your professional category.";
      if (!data.designation || (data.designation === "Other" && !data.otherDesignation.trim())) return "Choose or enter your current designation.";
      if (!(data.qualification === "Other" ? data.otherQualification.trim() : data.qualification.trim())) return "Choose or enter your qualification.";
      if (!data.experience || Number(data.experience) < 0) return "Enter your years of experience.";
      if (!data.licenseNumber.trim()) return "Enter your licence or registration number.";
      if (!data.issuedBy.trim()) return "Enter the issuing authority.";
      if (!data.selectedSpecializations.length) return "Choose at least one specialization.";
    }
    if (step === 2) {
      if (!data.country || !data.timezone) return "Choose your country and time zone.";
      if (!data.languages.length || !data.ageGroups.length || (!isDoctor && !data.onlineModes.length)) return isDoctor ? "Choose languages and target age groups." : "Choose languages, age groups, and at least one online mode.";
      if (!data.addressLine1.trim() || !data.city.trim() || !data.state.trim() || !data.pincode.trim()) return "Enter your complete practice address, including address line, city, state and pincode.";
    }
    return "";
  };

  const sendCode = async () => {
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return setError("Enter a valid email address first.");
    setBusy(true);
    try {
      await axios.post(`${API_BASE_URL}/api/auth/send-email-otp`, { email: data.email.trim().toLowerCase() });
      setOtp("");
      setOtpOpen(true);
    } catch (requestError) { setError(requestError.response?.data?.message || "Could not send the email code. Try again."); }
    finally { setBusy(false); }
  };
  const verifyCode = async () => {
    setBusy(true); setError("");
    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/verify-email-otp`, { email: data.email.trim().toLowerCase(), otp });
      setEmailVerified(true);
      setEmailVerificationToken(response.data.emailVerificationToken || "");
      setOtpOpen(false);
    } catch (requestError) { setError(requestError.response?.data?.message || "That code could not be verified."); }
    finally { setBusy(false); }
  };
  const submit = async () => {
    const message = validateStep();
    if (message) return setError(message);
    setBusy(true); setError("");
    try {
      const body = new FormData();
      const fields = {
        fullName: data.fullName.trim(), email: data.email.trim().toLowerCase(), phoneNumber: data.phoneNumber,
        dateOfBirth: data.dateOfBirth, age, gender: data.gender,
        password: data.password, confirmPassword: data.confirmPassword, role: isDoctor ? "doctor" : "counsellor", accountRole: isDoctor ? "doctor" : "consultant",
        qualification: (data.qualification === "Other" ? data.otherQualification : data.qualification).trim(), specialization: data.selectedSpecializations.join(","), experience: data.experience,
        location: `${data.city}, ${data.state}`, consultationMode: "online,offline",
        languages: data.languages.join(","), aboutMe: `${data.designation} | ${data.category}. Licence: ${data.licenseNumber}, issued by ${data.issuedBy}.`,
        emailVerificationToken, professionalCategory: data.category === "Other" ? data.otherCategory.trim() : data.category, professionalDesignation: data.designation === "Other" ? data.otherDesignation.trim() : data.designation,
        country: data.country, timezone: data.timezone, targetAgeGroups: data.ageGroups.join(","), onlineModes: isDoctor ? "" : data.onlineModes.join(","),
        practiceType: "both", address: JSON.stringify({ line1: data.addressLine1, line2: data.addressLine2, city: data.city, state: data.state, pincode: data.pincode, country: data.country }),
      };
      Object.entries(fields).forEach(([key, value]) => body.append(key, String(value)));
      body.append("licenseRegistrationNumber", data.licenseNumber.trim());
      body.append("licenseIssuedBy", data.issuedBy.trim());
      if (data.licenseDocument) body.append("certificationDocuments", data.licenseDocument);
      await axios.post(`${API_BASE_URL}/api/auth/complete-registration`, body, { headers: { "Content-Type": "multipart/form-data" } });
      navigate("/login", { replace: true, state: { email: data.email.trim().toLowerCase(), registered: true } });
    } catch (requestError) { setError(requestError.response?.data?.message || "Account creation failed. Please check your details and try again."); }
    finally { setBusy(false); }
  };
  const next = () => {
    const message = validateStep();
    if (message) return setError(message);
    setError("");
    if (step === 2) submit(); else setStep((current) => current + 1);
  };

  return (
    <main className="pro-onboard-page">
      <header className="pro-onboard-header"><img src={footerHorizontalLogo} alt="Humaeli" /><span>{String(step + 1).padStart(2, "0")} · {step === 0 ? "Account" : step === 1 ? "Professional profile" : "Practice setup"}</span><span>English</span></header>
      <section className="pro-onboard-shell">
        <aside className="pro-onboard-side">
          <div className="pro-onboard-eyebrow"> PROFESSIONAL ONBOARDING</div>
          <h1>Bring your expertise to Humaeli.</h1>
          <p>Build your professional profile, set your practice preferences and submit your fees for review.</p>
          <ol>{["Account", "Professional profile", "Practice setup"].map((label, index) => <li className={step === index ? "active" : step > index ? "done" : ""} key={label}><span>{step > index ? <FaCheck /> : index + 1}</span><div><b>{label}</b><small>{["Personal & contact details", "Credentials & expertise", "Practice preferences"][index]}</small></div></li>)}</ol>
          <div className="pro-onboard-trust">✓ Professional-first · Privacy-conscious</div>
        </aside>
        <div className="pro-onboard-main">
          <button className="pro-onboard-back" type="button" onClick={() => step ? setStep((current) => current - 1) : onBackToRole?.()}><FaArrowLeft /> Back</button>
          <div className="pro-onboard-heading"><strong>Step {step + 1} of 3 · {["Account", "Professional", "Practice"][step]}</strong><h2>{["Join as a Consultant", "Your practice", "How you consult"][step]}</h2><p>{["Create your professional account to get started.", "Tell us about your professional qualifications and areas of expertise.", "Set your practice address, consultation modes and patient age groups."][step]}</p></div>
          <div className="pro-onboard-progress"><i className="complete"/><i className={step > 0 ? "complete" : ""}/><i className={step > 1 ? "complete" : ""}/></div>
          {error && <div className="pro-onboard-error" role="alert">{error}</div>}
          {step === 0 && <div className="pro-onboard-fields">
            <label>Full name *<input value={data.fullName} onChange={(e) => update("fullName", e.target.value)} placeholder="Your full name" autoComplete="name" /></label>
            <div className="pro-onboard-two"><label>Date of birth *<input type="date" value={data.dateOfBirth} max={new Date().toISOString().slice(0, 10)} onChange={(e) => update("dateOfBirth", e.target.value)} autoComplete="bday" /></label><label>Age *<input type="number" value={age} readOnly placeholder="Calculated from date of birth" /></label></div>
            <label>Gender *<select value={data.gender} onChange={(e) => update("gender", e.target.value)}><option value="">Choose your gender</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select></label>
            <label>Email *<div className="pro-onboard-inline"><input type="email" value={data.email} onChange={(e) => { update("email", e.target.value); setEmailVerified(false); setEmailVerificationToken(""); }} placeholder="you@example.com" autoComplete="email" /><button type="button" onClick={sendCode} disabled={busy || emailVerified}>{emailVerified ? "Verified ✓" : "Email code"}</button></div></label>
            <label>Phone *<input type="tel" value={data.phoneNumber} onChange={(e) => update("phoneNumber", e.target.value)} placeholder="+91 98220 45117" autoComplete="tel" /></label>
            <label>Password *<div className="pro-onboard-password"><input type={showPassword ? "text" : "password"} value={data.password} onChange={(e) => update("password", e.target.value)} placeholder="Create a password" aria-label="Password" autoComplete="new-password" /><button type="button" onClick={() => setShowPassword((shown) => !shown)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <FaEyeSlash /> : <FaEye />}</button></div></label>
            <label>Confirm password *<div className="pro-onboard-password"><input type={showConfirmPassword ? "text" : "password"} value={data.confirmPassword} onChange={(e) => update("confirmPassword", e.target.value)} placeholder="Re-enter your password" aria-label="Confirm password" autoComplete="new-password" /><button type="button" onClick={() => setShowConfirmPassword((shown) => !shown)} aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}>{showConfirmPassword ? <FaEyeSlash /> : <FaEye />}</button></div></label>
          </div>}
          {step === 1 && <div className="pro-onboard-fields">
            <div className="pro-onboard-two"><label>Professional category *<select value={data.category} onChange={(e) => { update("category", e.target.value); update("designation", e.target.value === "Other" ? "Other" : categories[e.target.value][0]); update("qualification", ""); }}><option value="">Choose a category</option>{categoryOptions.map((item) => <option key={item}>{item}</option>)}<option value="Other">Other</option></select></label><label>Current designation *<select value={data.designation} onChange={(e) => { update("designation", e.target.value); update("qualification", ""); }}><option value="">Choose a designation</option>{designationOptions.map((item) => <option key={item}>{item}</option>)}<option value="Other">Other</option></select></label></div>
            {data.category === "Other" && <label>Add professional category *<div className="pro-onboard-inline"><input value={data.otherCategory} onChange={(e) => update("otherCategory", e.target.value)} placeholder="Enter your professional category" /><button type="button" disabled={!data.otherCategory.trim()} onClick={() => update("category", "Other")}>Add</button></div></label>}
            {data.designation === "Other" && <label>Add current designation *<div className="pro-onboard-inline"><input value={data.otherDesignation} onChange={(e) => update("otherDesignation", e.target.value)} placeholder="Enter your designation" /><button type="button" disabled={!data.otherDesignation.trim()} onClick={() => update("designation", "Other")}>Add</button></div></label>}
            <div className="pro-onboard-hint">{categoryDescriptions[data.category] || "Choose or add the professional category that best describes your work."}</div>
            <div className="pro-onboard-label">Specializations * <small>(choose any)</small></div><div className="pro-onboard-chips">{specializations.map((item) => <button type="button" className={data.selectedSpecializations.includes(item) ? "selected" : ""} onClick={() => toggle("selectedSpecializations", item)} key={item}>{data.selectedSpecializations.includes(item) ? "✓ " : ""}{item}</button>)}</div>
            <label>Add specialization<div className="pro-onboard-inline"><input value={data.otherSpecialization} onChange={(e) => update("otherSpecialization", e.target.value)} placeholder="Add another specialization" /><button type="button" onClick={() => { const value = data.otherSpecialization.trim(); if (value && !data.selectedSpecializations.includes(value)) update("selectedSpecializations", [...data.selectedSpecializations, value]); update("otherSpecialization", ""); }}>Add</button></div></label>
            <div className="pro-onboard-two"><label>Licence / registration no. *<input value={data.licenseNumber} onChange={(e) => update("licenseNumber", e.target.value)} /></label><label>Issued by *<input value={data.issuedBy} onChange={(e) => update("issuedBy", e.target.value)} placeholder="Board or institution" /></label></div>
            <div className="pro-onboard-two"><label>Qualification *<select value={data.qualification} onChange={(e) => update("qualification", e.target.value)}><option value="">Choose qualification</option>{qualificationOptions.map((item) => <option key={item}>{item}</option>)}</select></label>{data.qualification === "Other" && <label>Add qualification *<input value={data.otherQualification} onChange={(e) => update("otherQualification", e.target.value)} placeholder="Enter degree or certification" /></label>}<label>Experience *<input type="number" min="0" value={data.experience} onChange={(e) => update("experience", e.target.value)} placeholder="Years" /></label></div>
            <LicenceUpload file={data.licenseDocument} onChange={(file) => update("licenseDocument", file)} />
          </div>}
          {step === 2 && <div className="pro-onboard-fields">
            <div className="pro-onboard-two"><label>Country *<select value={data.country} onChange={(e) => update("country", e.target.value)}>{["India", "United States", "United Kingdom", "Canada", "Australia", "South Africa", "United Arab Emirates", "Latin America"].map((country) => <option key={country}>{country}</option>)}</select></label><label>Time zone *<input value={data.timezone} onChange={(e) => update("timezone", e.target.value)} /></label></div>
            <ChoiceGroup title="Languages spoken *" items={languages} selected={data.languages} onToggle={(item) => toggle("languages", item)} />
            <ChoiceGroup title="Target age group *" items={ageGroups} selected={data.ageGroups} onToggle={(item) => toggle("ageGroups", item)} />
            {!isDoctor && <ChoiceGroup title="Online modes *" items={onlineModes} selected={data.onlineModes} onToggle={(item) => toggle("onlineModes", item)} />}
            <div className="pro-onboard-label">Practice address *</div>
            <label>Address line 1 *<input value={data.addressLine1} onChange={(e) => update("addressLine1", e.target.value)} placeholder="Building, street, locality" autoComplete="address-line1" /></label>
            <label>Address line 2<input value={data.addressLine2} onChange={(e) => update("addressLine2", e.target.value)} placeholder="Apartment, suite, landmark (optional)" autoComplete="address-line2" /></label>
            <div className="pro-onboard-two"><label>City *<input value={data.city} onChange={(e) => update("city", e.target.value)} autoComplete="address-level2" /></label><label>State / province *<input value={data.state} onChange={(e) => update("state", e.target.value)} autoComplete="address-level1" /></label></div>
            <div className="pro-onboard-two"><label>Postal / PIN code *<input value={data.pincode} onChange={(e) => update("pincode", e.target.value)} autoComplete="postal-code" inputMode="numeric" /></label><label>Country<input value={data.country} readOnly /></label></div>
          </div>}
          <button type="button" className="pro-onboard-continue" onClick={next} disabled={busy}>{busy ? "Please wait..." : step === 2 ? "Create account" : "Continue"}</button>
          <p className="pro-onboard-login">Already registered? <Link to="/login">Log in</Link></p>
        </div>
      </section>
      <footer className="pro-onboard-footer">© Humaeli · Human Empowered Mental Wellness Support</footer>
      {otpOpen && <div className="pro-onboard-modal" onClick={() => setOtpOpen(false)}><section onClick={(event) => event.stopPropagation()}><button className="pro-onboard-modal-close" type="button" onClick={() => setOtpOpen(false)}><FaTimes /></button><h3>Verify your email</h3><p>Enter the six-digit code sent to {data.email}.</p><input aria-label="Email verification code" inputMode="numeric" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} /><button type="button" className="pro-onboard-continue" disabled={busy || otp.length !== 6} onClick={verifyCode}>{busy ? "Verifying..." : "Verify email"}</button></section></div>}
    </main>
  );
}

function ChoiceGroup({ title, items, selected, onToggle }) {
  return <div><div className="pro-onboard-label">{title}</div><div className="pro-onboard-chips">{items.map((item) => <button type="button" key={item} className={selected.includes(item) ? "selected" : ""} onClick={() => onToggle(item)}>{selected.includes(item) ? "✓ " : ""}{item}</button>)}</div></div>;
}
