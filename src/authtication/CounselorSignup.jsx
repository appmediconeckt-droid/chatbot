import { phoneCountryLabel } from '../utils/phoneCountries.js';
import { getLocalPhoneLengths, getLocalPhoneMaxLength, limitPhoneDigits } from '../utils/profileCompletion.js';
import { isProfessionalRole } from "./authSession.js";
import React, { useState, useEffect } from "react";
import {
  FaEnvelope,
  FaLock,
  FaUser,
  FaPhone,
  FaIdCard,
  FaGraduationCap,
  FaBriefcase,
  FaMapMarkerAlt,
  FaCalendarAlt,
  FaVenusMars,
  FaUsers,
  FaCheckCircle,
  FaSpinner,
  FaTimes,
  FaCamera,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useLocation } from "react-router-dom";
import "./CounselorSignup.css";
import "./FestivalAuth.css";
import { logoHorizontal } from "../assets/brandAssets";
import { useFestivalTheme, useFestivalAuthStyle, FestivalAuthVideo, festivalAssetUrl } from '../Component/common/FestivalTheme';
import logoHorizontalDarkText from "../assets/humaeli-logo-horizontal-tagline.png";
import axios from "axios";
import { API_BASE_URL } from "../axiosConfig";
import GoogleAuthButton from "./GoogleAuthButton";
import { dashboardForRole, persistAuthSession } from "./authSession";
import LocationGate from "./LocationGate";
import { PHONE_COUNTRIES } from "../Component/PatientProfile/PatientProfile";
import StrongPasswordChecklist from "../Component/common/StrongPasswordChecklist";
import TermsDialog from "./TermsDialog";
import { isStrongPassword, STRONG_PASSWORD_ERROR } from "../utils/passwordStrength";
import { EDUCATION_OPTIONS } from "../utils/professionalOptions.js";
import useSpecializationOptions from "../utils/useSpecializationOptions.js";

const calculateAgeFromDateOfBirth = (dateOfBirth) => {
  if (!dateOfBirth) return null;
  const birthDate = new Date(`${dateOfBirth}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();
  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }
  return age;
};

const getLatestCounselorBirthDate = () => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - 18);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const normalizeSignupRole = (role) => {
  const normalized = String(role || "").trim().toLowerCase();
  if (["counselor", "counsellor", "counsellour"].includes(normalized)) {
    return "consultant";
  }
  return normalized || "consultant";
};

const displayRoleName = (role) =>
  role === "doctor" ? "Doctor" : role === "user" ? "User" : "Consultant";

const CounselorSignup = ({ roleSelector, accountRole = "consultant", sharedFestival, onBackToRole }) => {
  const ownFestival = useFestivalTheme('public', true, !sharedFestival);
  const { theme: festivalTheme, loading: festivalLoading } = sharedFestival || ownFestival;
  const festivalAuthStyle = useFestivalAuthStyle(festivalTheme, 'registration');
  const navigate = useNavigate();
  const signupAccountRole = normalizeSignupRole(accountRole);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 968);
  const [showTerms, setShowTerms] = useState(false);
  const isLogin = false;
  const [slideAnim, setSlideAnim] = useState("");
  const [phoneCountry, setPhoneCountry] = useState("IN");
  const { options: specializationOptions, addOption: addSpecializationOption } = useSpecializationOptions();
  const [addingSpecialization, setAddingSpecialization] = useState(false);
  const selectedPhoneDial = (PHONE_COUNTRIES.find(({ code }) => code === phoneCountry) || PHONE_COUNTRIES[0]).dial;
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    fullName: "",
    phoneNumber: "",
    age: "",
    dateOfBirth: "",
    gender: "",
    qualification: "",
    specialization: "",
    otherSpecialization: "",
    experience: "",
    location: "",
    consultationMode: [],
    languages: [],
    aboutMe: "",
    profilePhoto: null,
    confirmPassword: "",
  });
  const completePhoneNumber = () => {
    const country = PHONE_COUNTRIES.find(({ code }) => code === phoneCountry) || PHONE_COUNTRIES[0];
    return `${country.dial}${String(formData.phoneNumber || "").replace(/\D/g, "")}`;
  };

  // Verification states
  const [emailVerified, setEmailVerified] = useState(false);
  const [emailVerificationToken, setEmailVerificationToken] = useState("");
  const [phoneVerified, setPhoneVerified] = useState(false);
  // Mandatory-location gate state.
  const [pendingNav, setPendingNav] = useState(null); // { path, event }
  const [showEmailOtpModal, setShowEmailOtpModal] = useState(false);
  const [showPhoneOtpModal, setShowPhoneOtpModal] = useState(false);
  const [emailOtp, setEmailOtp] = useState("");
  const [phoneOtp, setPhoneOtp] = useState("");
  const [isSendingEmailOtp, setIsSendingEmailOtp] = useState(false);
  const [isSendingPhoneOtp, setIsSendingPhoneOtp] = useState(false);
  const [isVerifyingEmailOtp, setIsVerifyingEmailOtp] = useState(false);
  const [isVerifyingPhoneOtp, setIsVerifyingPhoneOtp] = useState(false);
  const [emailOtpError, setEmailOtpError] = useState("");
  const [phoneOtpError, setPhoneOtpError] = useState("");
  const [emailOtpSuccess, setEmailOtpSuccess] = useState(false);
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [phoneOtpSuccess, setPhoneOtpSuccess] = useState(false);
  const [emailResendTimer, setEmailResendTimer] = useState(0);
  const [phoneResendTimer, setPhoneResendTimer] = useState(0);

  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [notification, setNotification] = useState({
    show: false,
    message: "",
    type: "",
  });
  const [showDeviceConflict, setShowDeviceConflict] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifySuccess, setVerifySuccess] = useState(false);
  const [apiError, setApiError] = useState("");

  const consultationModes = ["Online", "Offline", "Both"];
  const languageOptions = [
    "Hindi",
    "English",
    "Gujarati",
    "Marathi",
    "Tamil",
    "Telugu",
    "Bengali",
    "Punjabi",
  ];

  useEffect(() => {
    let interval;
    if (emailResendTimer > 0) {
      interval = setInterval(
        () => setEmailResendTimer((prev) => prev - 1),
        1000,
      );
    }
    return () => clearInterval(interval);
  }, [emailResendTimer]);

  useEffect(() => {
    let interval;
    if (phoneResendTimer > 0) {
      interval = setInterval(
        () => setPhoneResendTimer((prev) => prev - 1),
        1000,
      );
    }
    return () => clearInterval(interval);
  }, [phoneResendTimer]);

  useEffect(() => {
    const token =
      localStorage.getItem("accessToken") || localStorage.getItem("token");
    const userRole = (localStorage.getItem("userRole") || "").toLowerCase();
    if (token && (userRole === "counselor" || isProfessionalRole(userRole))) {
      navigate("/counselor-dashboard");
    } else if (token && userRole === "user") {
      navigate("/user-dashboard");
    }
  }, [navigate]);

  const showNotification = (message, type = "success") => {
    setNotification({ show: true, message, type });
    setTimeout(
      () => setNotification({ show: false, message: "", type: "" }),
      3000,
    );
  };
  const location = useLocation();
  const roleFromState = location.state?.role;

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 968);
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    if (roleFromState) {
      localStorage.setItem("role", roleFromState);
    }
  }, [roleFromState]);

  const handleChange = (e) => {
    const { name, value, type, checked, files } = e.target;

    if (type === "file") {
      setFormData({ ...formData, [name]: files[0] });
    } else if (type === "checkbox") {
      if (name === "consultationMode") {
        let updatedModes = [...formData.consultationMode];
        if (checked) updatedModes.push(value);
        else updatedModes = updatedModes.filter((mode) => mode !== value);
        setFormData({ ...formData, consultationMode: updatedModes });
      } else if (name === "languages") {
        let updatedLanguages = [...formData.languages];
        if (checked) updatedLanguages.push(value);
        else
          updatedLanguages = updatedLanguages.filter((lang) => lang !== value);
        setFormData({ ...formData, languages: updatedLanguages });
      }
    } else {
      setFormData({
        ...formData,
        [name]: name === "phoneNumber" ? limitPhoneDigits(value, selectedPhoneDial) : value,
        ...(name === "dateOfBirth"
          ? { age: calculateAgeFromDateOfBirth(value) ?? "" }
          : {}),
      });
    }

    if (errors[name]) setErrors({ ...errors, [name]: "" });
    if (name === "email") {
      setEmailVerified(false);
      setEmailVerificationToken("");
    }
    if (name === "phoneNumber") setPhoneVerified(false);
  };

  const validateLogin = () => {
    const newErrors = {};
    if (!formData.email) newErrors.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(formData.email))
      newErrors.email = "Email is invalid";
    if (!formData.password) newErrors.password = "Password is required";
    return newErrors;
  };

  const handleForgotPassword = () => {
    navigate("/forgot-password", { state: { role: "consultant" } });
  };

  const validateSignup = () => {
    const newErrors = {};
    if (!formData.fullName) newErrors.fullName = "Full name is required";
    if (!formData.email) newErrors.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(formData.email))
      newErrors.email = "Email is invalid";
    else if (!emailVerified) newErrors.email = "Please verify your email first";

    if (!formData.phoneNumber)
      newErrors.phoneNumber = "Phone number is required";
    else if (!getLocalPhoneLengths(selectedPhoneDial).includes(formData.phoneNumber.length))
      newErrors.phoneNumber = "Enter a valid phone number";

    const calculatedAge = calculateAgeFromDateOfBirth(formData.dateOfBirth);
    if (!formData.dateOfBirth)
      newErrors.dateOfBirth = "Date of birth is required";
    else if (calculatedAge === null || calculatedAge < 18 || calculatedAge > 100)
      newErrors.dateOfBirth = "Age must be between 18 and 100";
    if (!formData.gender) newErrors.gender = "Gender is required";
    if (!formData.qualification)
      newErrors.qualification = "Qualification is required";
    if (!formData.specialization)
      newErrors.specialization = "Specialization is required";
    else if (formData.specialization === "Other")
      newErrors.otherSpecialization = "Please enter and add your specialization";
    if (!formData.experience) newErrors.experience = "Experience is required";
    else if (formData.experience < 0)
      newErrors.experience = "Experience cannot be negative";
    if (!formData.location) newErrors.location = "Location is required";
    if (formData.consultationMode.length === 0)
      newErrors.consultationMode = "Select at least one consultation mode";
    if (formData.languages.length === 0)
      newErrors.languages = "Select at least one language";
    if (!formData.aboutMe) newErrors.aboutMe = "About me is required";
    if (!formData.password) newErrors.password = "Password is required";
    else if (!isStrongPassword(formData.password))
      newErrors.password = STRONG_PASSWORD_ERROR;
    if (!formData.confirmPassword)
      newErrors.confirmPassword = "Please confirm password";
    else if (formData.password !== formData.confirmPassword)
      newErrors.confirmPassword = "Passwords do not match";
    return newErrors;
  };

  const handleSendEmailOtp = async () => {
    if (!formData.email || !/\S+@\S+\.\S+/.test(formData.email)) {
      setEmailOtpError("Please enter a valid email address");
      return;
    }
    setIsSendingEmailOtp(true);
    setEmailOtpError("");
    setEmailOtpSent(false);
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/auth/send-email-otp`,
        { email: formData.email },
      );
      if (response.data.success) {
        setEmailOtpSent(true);
        showNotification("OTP sent to your email!", "success");
        setEmailResendTimer(60);
        setEmailOtpSuccess(false);
        setEmailOtp("");
      } else {
        setEmailOtpSent(false);
        setEmailOtpError(response.data.message || "Failed to send OTP");
      }
    } catch (error) {
      setEmailOtpSent(false);
      setEmailOtpError(error.response?.data?.message || "Failed to send OTP");
    } finally {
      setIsSendingEmailOtp(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    if (!emailOtp || emailOtp.length !== 6) {
      setEmailOtpError("Please enter 6-digit OTP");
      return;
    }
    setIsVerifyingEmailOtp(true);
    setEmailOtpError("");
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/auth/verify-email-otp`,
        { email: formData.email, otp: emailOtp },
      );
      if (response.data.success) {
        setEmailVerified(true);
        setEmailVerificationToken(response.data.emailVerificationToken || "");
        setEmailOtpSuccess(true);
        showNotification("Email verified successfully!", "success");
        setTimeout(() => {
          setShowEmailOtpModal(false);
          resetEmailOtpState();
        }, 1500);
      } else {
        setEmailOtpError(response.data.message || "Invalid OTP");
      }
    } catch (error) {
      setEmailOtpError(error.response?.data?.message || "Verification failed");
    } finally {
      setIsVerifyingEmailOtp(false);
    }
  };

  const resetEmailOtpState = () => {
    setEmailOtp("");
    setEmailOtpError("");
    setEmailOtpSuccess(false);
    setEmailOtpSent(false);
    setEmailResendTimer(0);
  };

  const handleSendPhoneOtp = async () => {
    if (!formData.phoneNumber || !getLocalPhoneLengths(selectedPhoneDial).includes(formData.phoneNumber.length)) {
      setPhoneOtpError("Please enter a valid phone number");
      return;
    }
    setIsSendingPhoneOtp(true);
    setPhoneOtpError("");
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/auth/send-phone-otp`,
        { phoneNumber: completePhoneNumber(), email: formData.email },
      );
      if (response.data.success) {
        showNotification("OTP sent to your phone!", "success");
        setPhoneResendTimer(60);
        setPhoneOtpSuccess(false);
        setPhoneOtp("");
      } else {
        setPhoneOtpError(response.data.message || "Failed to send OTP");
      }
    } catch (error) {
      setPhoneOtpError(error.response?.data?.message || "Failed to send OTP");
    } finally {
      setIsSendingPhoneOtp(false);
    }
  };

  const handleVerifyPhoneOtp = async () => {
    if (!phoneOtp || phoneOtp.length !== 6) {
      setPhoneOtpError("Please enter 6-digit OTP");
      return;
    }
    setIsVerifyingPhoneOtp(true);
    setPhoneOtpError("");
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/auth/verify-phone-otp`,
        { phoneNumber: completePhoneNumber(), otp: phoneOtp },
      );
      if (response.data.success) {
        setPhoneVerified(true);
        setPhoneOtpSuccess(true);
        showNotification("Phone number verified successfully!", "success");
        setTimeout(() => {
          setShowPhoneOtpModal(false);
          resetPhoneOtpState();
        }, 1500);
      } else {
        setPhoneOtpError(response.data.message || "Invalid OTP");
      }
    } catch (error) {
      setPhoneOtpError(error.response?.data?.message || "Verification failed");
    } finally {
      setIsVerifyingPhoneOtp(false);
    }
  };

  const resetPhoneOtpState = () => {
    setPhoneOtp("");
    setPhoneOtpError("");
    setPhoneOtpSuccess(false);
    setPhoneResendTimer(0);
  };

  const handleLogin = async () => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/auth/login`,
        {
          email: String(formData.email || "").trim().toLowerCase(),
          password: formData.password,
          // No role sent — backend uses the role stored in DB for this account
        },
        { withCredentials: true },
      );

      // Enforce role: only counsellor accounts can login here
      const returnedRole = (
        response.data?.role ||
        response.data?.user?.role ||
        "consultant"
      ).toLowerCase();
      const isCounselor =
        returnedRole === "counselor" || isProfessionalRole(returnedRole);

      if (!isCounselor) {
        showNotification(
          "Access denied: Your account is registered as a User. Please use the User login page.",
          "error",
        );
        return;
      }

      const session = persistAuthSession({
        ...response.data,
        role: returnedRole,
      });
      if (session) {
        showNotification("Login successful! One last step…", "success");
        setPendingNav({ path: session.path, event: "login" });
      } else {
        showNotification(response.data?.message || "Login failed", "error");
      }
    } catch (error) {
      console.error("Login error:", error);

      if (error.response?.status === 409 && error.response?.data?.needLogout) {
        setShowDeviceConflict(true);
        setVerifySuccess(false);
        setApiError("");
        showNotification(
          "Already login detected. Continue with email OTP.",
          "info",
        );
        return;
      }

      let errorMessage = "Something went wrong";
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.status === 401) {
        errorMessage = "Invalid email or password";
      } else if (error.request) {
        errorMessage = "Network error. Please check your connection.";
      }
      setApiError(errorMessage);
      showNotification(errorMessage, "error");
    }
  };

  const handleVerify = async () => {
    try {
      setIsVerifying(true);
      setVerifySuccess(false);
      const loginEmail = String(formData.email || "").trim().toLowerCase();

      const verifyResponse = await axios.post(
        `${API_BASE_URL}/api/auth/logout-other-devices`,
        { email: loginEmail },
        { withCredentials: true },
      );

      if (verifyResponse.data?.success) {
        localStorage.setItem("userEmail", loginEmail);
        navigate("/verify-login-otp", {
          state: {
            email: loginEmail,
            role: "consultant"
          }
        });
      } else {
        setApiError(verifyResponse.data?.message || "Failed to send OTP");
        showNotification(verifyResponse.data?.message || "Failed to send OTP", "error");
      }
    } catch (error) {
      console.error("Verification error:", error);
      const errorMessage =
        error.response?.data?.message ||
        "Failed to send OTP. Please try again.";
      setApiError(errorMessage);
      showNotification(errorMessage, "error");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSignup = async () => {
    if (!emailVerified) {
      setErrors((prev) => ({
        ...prev,
        email: "Please verify your email first",
      }));
      showNotification("Please verify your email first", "error");
      return;
    }
    try {
      const fd = new FormData();
      fd.append("fullName", formData.fullName.trim());
      fd.append("email", formData.email.trim());
      fd.append("phoneNumber", completePhoneNumber());
      fd.append("age", String(calculateAgeFromDateOfBirth(formData.dateOfBirth)));
      fd.append("dateOfBirth", formData.dateOfBirth);
      fd.append("gender", formData.gender.toLowerCase());
      fd.append("qualification", formData.qualification.trim());
      fd.append("specialization", formData.specialization.trim());
      fd.append("experience", String(Number(formData.experience)));
      fd.append("location", formData.location.trim());
      fd.append(
        "consultationMode",
        formData.consultationMode.map((m) => m.toLowerCase()).join(","),
      );
      fd.append(
        "languages",
        Array.isArray(formData.languages)
          ? formData.languages.join(",")
          : formData.languages || "",
      );
      fd.append("aboutMe", formData.aboutMe.trim());
      fd.append("password", formData.password);
      fd.append("confirmPassword", formData.confirmPassword);
      fd.append("role", signupAccountRole);
      fd.append("accountRole", signupAccountRole);
      fd.append("emailVerificationToken", emailVerificationToken);
      if (formData.profilePhoto instanceof File) {
        fd.append("profilePhoto", formData.profilePhoto);
      }

      const response = await axios.post(
        `${API_BASE_URL}/api/auth/complete-registration`,
        fd,
        { headers: { "Content-Type": "multipart/form-data" } },
      );

      if (response.data.success) {
        const registeredEmail = formData.email.trim().toLowerCase();
        setEmailVerified(false);
        setEmailVerificationToken("");
        setErrors({});
        setApiError("");
        setFormData({
          email: registeredEmail,
          password: "",
          fullName: "",
          phoneNumber: "",
          age: "",
          dateOfBirth: "",
          gender: "",
          qualification: "",
          specialization: "",
          otherSpecialization: "",
          experience: "",
          location: "",
          consultationMode: [],
          languages: [],
          aboutMe: "",
          profilePhoto: null,
          confirmPassword: "",
        });
        navigate("/login", { replace: true, state: { email: registeredEmail, registered: true } });
        showNotification(
          `${displayRoleName(signupAccountRole)} account created successfully. Please log in.`,
          "success",
        );
      } else {
        showNotification(
          response.data.message || "Registration failed",
          "error",
        );
      }
    } catch (error) {
      if (error.response?.status === 409) {
        showNotification(
          "An account with this email or phone already exists",
          "error",
        );
      } else {
        showNotification("Registration failed. Please try again.", "error");
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setApiError("");

    if (isLogin) {
      const loginErrors = validateLogin();
      if (Object.keys(loginErrors).length === 0) {
        await handleLogin();
      } else {
        setErrors(loginErrors);
        showNotification("Please fill in all required fields", "error");
      }
    } else {
      const signupErrors = validateSignup();
      if (Object.keys(signupErrors).length === 0) {
        await handleSignup();
      } else {
        setErrors(signupErrors);
        showNotification(
          "Please fill in all required fields correctly",
          "error",
        );
      }
    }
    setIsLoading(false);
  };

  const toggleMode = () => {
    if (isLoading) return;
    navigate("/login");
  };

  const EmailOtpModal = () => (
    <div
      className="cs-otp-overlay"
      onClick={() => {
        if (!emailOtpSuccess) {
          setShowEmailOtpModal(false);
          resetEmailOtpState();
        }
      }}
    >
      <div className="cs-otp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="cs-otp-header">
          <div className="cs-otp-icon-wrapper">
            <FaEnvelope />
          </div>
          <h3>Verify Email Address</h3>
          <button
            className="cs-otp-close"
            onClick={() => {
              setShowEmailOtpModal(false);
              resetEmailOtpState();
            }}
            disabled={isVerifyingEmailOtp}
          >
            <FaTimes />
          </button>
        </div>
        {!emailOtpSent ? (
          <div className="cs-otp-body">
            {emailOtpError ? (
              <div className="cs-otp-error">{emailOtpError}</div>
            ) : (
              <div className="cs-otp-success">
                <FaSpinner className="cs-spin" /> Sending OTP…
              </div>
            )}
          </div>
        ) : (
          <div className="cs-otp-body">
            <p>Enter the verification code sent to</p>
            <div className="cs-otp-recipient">{formData.email}</div>
            <div className="cs-otp-input-group">
              <input
                type="text"
                placeholder="000000"
                value={emailOtp}
                onChange={(e) =>
                  setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                className={`cs-otp-input ${emailOtpSuccess ? "cs-otp-input-success" : ""}`}
                maxLength="6"
                disabled={isVerifyingEmailOtp || emailOtpSuccess}
                autoFocus
              />
              {emailOtpSuccess && (
                <FaCheckCircle className="cs-otp-success-icon" />
              )}
            </div>
            {emailOtpError && <div className="cs-otp-error">{emailOtpError}</div>}
            <div className="cs-otp-actions">
              <button
                onClick={handleVerifyEmailOtp}
                className="cs-otp-verify"
                disabled={isVerifyingEmailOtp || emailOtpSuccess || !emailOtp}
              >
                {isVerifyingEmailOtp ? (
                  <FaSpinner className="cs-spin" />
                ) : (
                  "Verify"
                )}
              </button>
              <button
                onClick={handleSendEmailOtp}
                className="cs-otp-resend"
                disabled={
                  isSendingEmailOtp || emailResendTimer > 0 || emailOtpSuccess
                }
              >
                {isSendingEmailOtp ? (
                  <>
                    <FaSpinner className="cs-spin" /> Sending
                  </>
                ) : emailResendTimer > 0 ? (
                  `Resend in ${emailResendTimer}s`
                ) : (
                  "Resend Code"
                )}
              </button>
            </div>
            {emailOtpSuccess && (
              <div className="cs-otp-success">
                <FaCheckCircle /> Email verified successfully!
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // Phone OTP Modal
  const PhoneOtpModal = () => (
    <div
      className="cs-otp-overlay"
      onClick={() => {
        if (!phoneOtpSuccess) {
          setShowPhoneOtpModal(false);
          resetPhoneOtpState();
        }
      }}
    >
      <div
        className="cs-otp-modal cs-otp-modal-phone"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="cs-otp-header">
          <div className="cs-otp-icon-wrapper">
            <FaPhone />
          </div>
          <h3>Verify Phone Number</h3>
          <button
            className="cs-otp-close"
            onClick={() => {
              setShowPhoneOtpModal(false);
              resetPhoneOtpState();
            }}
            disabled={isVerifyingPhoneOtp}
          >
            <FaTimes />
          </button>
        </div>
        <div className="cs-otp-body">
          <p>Enter the verification code sent to</p>
          <div className="cs-otp-recipient">{formData.phoneNumber}</div>
          <div className="cs-otp-input-group">
            <input
              type="text"
              placeholder="000000"
              value={phoneOtp}
              onChange={(e) =>
                setPhoneOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className={`cs-otp-input ${phoneOtpSuccess ? "cs-otp-input-success" : ""}`}
              maxLength="6"
              disabled={isVerifyingPhoneOtp || phoneOtpSuccess}
              autoFocus
            />
            {phoneOtpSuccess && (
              <FaCheckCircle className="cs-otp-success-icon" />
            )}
          </div>
          {phoneOtpError && <div className="cs-otp-error">{phoneOtpError}</div>}
          <div className="cs-otp-actions">
            <button
              onClick={handleVerifyPhoneOtp}
              className="cs-otp-verify"
              disabled={isVerifyingPhoneOtp || phoneOtpSuccess || !phoneOtp}
            >
              {isVerifyingPhoneOtp ? (
                <FaSpinner className="cs-spin" />
              ) : (
                "Verify"
              )}
            </button>
            <button
              onClick={handleSendPhoneOtp}
              className="cs-otp-resend"
              disabled={
                isSendingPhoneOtp || phoneResendTimer > 0 || phoneOtpSuccess
              }
            >
              {isSendingPhoneOtp ? (
                <>
                  <FaSpinner className="cs-spin" /> Sending
                </>
              ) : phoneResendTimer > 0 ? (
                `Resend in ${phoneResendTimer}s`
              ) : (
                "Resend Code"
              )}
            </button>
          </div>
          {phoneOtpSuccess && (
            <div className="cs-otp-success">
              <FaCheckCircle /> Phone verified successfully!
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (festivalLoading) return <div className="festival-auth-loading" role="status">Loading…</div>;

  return (
    <div className={`cs-wrapper ${roleSelector ? 'cs-signup' : ''} ${festivalAuthStyle ? 'festival-auth' : 'cs-default-signup'}`} style={festivalAuthStyle}>
      <FestivalAuthVideo theme={festivalTheme} enabled={Boolean(festivalAuthStyle)} />
      {notification.show && (
        <div className={`cs-notification cs-notification-${notification.type}`}>
          <div className="cs-notification-content">
            <span className="cs-notification-icon">
              {notification.type === "success" && "✓"}
              {notification.type === "error" && "⚠️"}
              {notification.type === "info" && "ℹ️"}
            </span>
            <span className="cs-notification-message">
              {notification.message}
            </span>
          </div>
        </div>
      )}

      {showEmailOtpModal && <EmailOtpModal />}

      <div className="cs-container">
        <div className="cs-brand">
          <div className="cs-brand-content">
            <div className="cs-logo">
              <img key={festivalTheme?.assets?.icon || 'default'} src={festivalTheme?.assets?.icon ? festivalAssetUrl(festivalTheme?.assets?.icon) : logoHorizontal} alt="Humaeli" className={`cs-logo-img ${festivalTheme?.assets?.icon ? 'festival-auth-brand-logo' : ''}`} onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = logoHorizontal; }} />
            </div>
            {!isLogin && (
              <h1 className="cs-brand-title">Join Our Community</h1>
            )}
            <p className="cs-brand-subtitle">
              {isLogin
                ? "Connect with expert consultants and find the support you need."
                : `Start your journey as a ${signupAccountRole === "doctor" ? "doctor" : "consultant"}.`}
            </p>
            <div className="cs-features">
              <div className="cs-feature">✓ Expert Consultants</div>
              <div className="cs-feature">✓ 24/7 Support</div>
              <div className="cs-feature">✓ Confidential Sessions</div>
            </div>
          </div>
        </div>

        <div className="cs-form-section">
          {(isMobile || onBackToRole) && (
            <button
              type="button"
              className="cs-mobile-text-back"
              onClick={() => onBackToRole ? onBackToRole() : navigate(-1)}
            >
              ← Back
            </button>
          )}
          <div className="cs-form-header">
            <img
              key={festivalTheme?.assets?.icon || 'default'}
              src={festivalTheme?.assets?.icon ? festivalAssetUrl(festivalTheme?.assets?.icon) : logoHorizontalDarkText}
              alt="Humaeli"
              className={`cs-form-logo ${festivalTheme?.assets?.icon ? "" : "auth-default-logo"}`}
              onError={e => { e.currentTarget.onerror = null; e.currentTarget.classList.add("auth-default-logo"); e.currentTarget.src = logoHorizontalDarkText; }}
            />
            <h2>{isLogin ? "Login to Account" : "Create Account"}</h2>
            <p>
              {isLogin
                ? "Don't have an account? "
                : "Already have an account? "}
              <button
                onClick={toggleMode}
                className="cs-toggle"
                disabled={isLoading}
              >
                {isLogin ? "Sign Up" : "Login"}
              </button>
            </p>
          </div>

          {apiError && (
            <div className="cs-api-error">
              <span className="cs-error-icon">⚠️</span>
              {apiError}
            </div>
          )}

          {showDeviceConflict && (
            <div className="cs-device-conflict-box">
              <p className="cs-device-conflict-text">
                Your account is already logged in on another device.
              </p>
              <button
                type="button"
                onClick={handleVerify}
                className="cs-device-action-btn"
                disabled={isVerifying}
              >
                {isVerifying ? (
                  <>
                    <FaSpinner className="cs-spin" /> Sending OTP...
                  </>
                ) : (
                  "Logout Other Devices & Send OTP"
                )}
              </button>
            </div>
          )}

          <form onSubmit={handleSubmit} className="cs-form">
            {!isLogin && roleSelector?.(isLoading)}
            {isLogin ? (
              <>
                <div className="cs-field">
                  <label className="cs-label">
                    <FaEnvelope className="cs-field-icon" />
                    Email Address <span className="cs-required">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className={`cs-input ${errors.email ? "cs-input-error" : ""}`}
                    placeholder="Enter your email"
                    disabled={isLoading}
                  />
                  {errors.email && (
                    <span className="cs-error">{errors.email}</span>
                  )}
                </div>

                <div className="cs-field">
                  <label className="cs-label">
                    <FaLock className="cs-field-icon" />
                    Password <span className="cs-required">*</span>
                  </label>
                  <div className="cs-password-wrapper">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      className={`cs-input ${errors.password ? "cs-input-error" : ""}`}
                      placeholder="Enter your password"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="cs-password-toggle"
                      disabled={isLoading}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  {errors.password && (
                    <span className="cs-error">{errors.password}</span>
                  )}
                </div>

                <div className="cs-options">
                  <label className="cs-checkbox">
                    <input type="checkbox" disabled={isLoading} /> Remember me
                  </label>
                  <button
                    type="button"
                    className={`cs-forgot ${isLoading ? "cs-disabled" : ""}`}
                    onClick={handleForgotPassword}
                    disabled={isLoading}
                  >
                    Forgot password?
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="cs-grid">
                  <div className="cs-field">
                    <label className="cs-label">
                      <FaUser className="cs-field-icon" />
                      Full Name <span className="cs-required">*</span>
                    </label>
                    <input
                      type="text"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      className={`cs-input ${errors.fullName ? "cs-input-error" : ""}`}
                      placeholder="Enter your full name"
                      disabled={isLoading}
                    />
                    {errors.fullName && (
                      <span className="cs-error">{errors.fullName}</span>
                    )}
                  </div>

                  <div className="cs-field">
                    <label className="cs-label">
                      <FaEnvelope className="cs-field-icon" />
                      Email <span className="cs-required">*</span>
                    </label>
                    <div className="cs-verify-group">
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        className={`cs-input ${errors.email ? "cs-input-error" : ""} ${emailVerified ? "cs-verified-input" : ""}`}
                        placeholder="Enter your email"
                        disabled={isLoading || emailVerified}
                      />
                      {!emailVerified &&
                        formData.email &&
                        /\S+@\S+\.\S+/.test(formData.email) && (
                          <button
                            type="button"
                            onClick={() => {
                              resetEmailOtpState();
                              setShowEmailOtpModal(true);
                              handleSendEmailOtp();
                            }}
                            className="cs-verify-btn"
                            disabled={isLoading}
                          >
                            Verify
                          </button>
                        )}
                      {emailVerified && (
                        <span className="cs-verified-badge">
                          <FaCheckCircle /> Verified
                        </span>
                      )}
                    </div>
                    {errors.email && (
                      <span className="cs-error">{errors.email}</span>
                    )}
                  </div>

                  <div className="cs-field">
                    <label className="cs-label">
                      <FaPhone className="cs-field-icon" />
                      Phone Number <span className="cs-required">*</span>
                    </label>
                    <div className={`cs-phone-country-field ${errors.phoneNumber ? "cs-phone-country-field-error" : ""}`}>
                      <select
                        value={phoneCountry}
                        onChange={(e) => {
                          setPhoneCountry(e.target.value);
                          setFormData((previous) => ({ ...previous, phoneNumber: limitPhoneDigits(previous.phoneNumber, (PHONE_COUNTRIES.find(({ code }) => code === e.target.value) || PHONE_COUNTRIES[0]).dial) }));
                          setPhoneVerified(false);
                        }}
                        className="cs-phone-country-select"
                        disabled={isLoading}
                        aria-label="Phone country code"
                      >
                        {PHONE_COUNTRIES.map((country) => (
                          <option key={country.code} value={country.code}>
                            {phoneCountryLabel(country, phoneCountry)}
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        name="phoneNumber"
                        value={formData.phoneNumber}
                        onChange={handleChange}
                        className="cs-input cs-phone-number-input"
                        placeholder="Phone number"
                        inputMode="numeric"
                        maxLength={getLocalPhoneMaxLength(selectedPhoneDial)}
                        disabled={isLoading}
                      />
                    </div>
                    {errors.phoneNumber && (
                      <span className="cs-error">{errors.phoneNumber}</span>
                    )}
                  </div>

                  <div className="cs-field">
                    <label className="cs-label">
                      <FaCalendarAlt className="cs-field-icon" />
                      Date of Birth <span className="cs-required">*</span>
                    </label>
                    <input
                      type="date"
                      name="dateOfBirth"
                      value={formData.dateOfBirth}
                      onChange={handleChange}
                      className={`cs-input ${errors.dateOfBirth ? "cs-input-error" : ""}`}
                      min="1900-01-01"
                      max={getLatestCounselorBirthDate()}
                      disabled={isLoading}
                    />
                    {errors.dateOfBirth && (
                      <span className="cs-error">{errors.dateOfBirth}</span>
                    )}
                  </div>

                  <div className="cs-field">
                    <label className="cs-label">
                      <FaVenusMars className="cs-field-icon" />
                      Gender <span className="cs-required">*</span>
                    </label>
                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                      className={`cs-select ${errors.gender ? "cs-input-error" : ""}`}
                      disabled={isLoading}
                    >
                      <option value="">Select Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </select>
                    {errors.gender && (
                      <span className="cs-error">{errors.gender}</span>
                    )}
                  </div>

                  <div className="cs-field">
                    <label className="cs-label">
                      <FaGraduationCap className="cs-field-icon" />
                      Qualification <span className="cs-required">*</span>
                    </label>
                    <select
                      name="qualification"
                      value={formData.qualification}
                      onChange={handleChange}
                      className={`cs-select ${errors.qualification ? "cs-input-error" : ""}`}
                      disabled={isLoading}
                    >
                      <option value="">Select qualification</option>
                      {EDUCATION_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}
                    </select>
                    {errors.qualification && (
                      <span className="cs-error">{errors.qualification}</span>
                    )}
                  </div>

                  <div className="cs-field">
                    <label className="cs-label">
                      <FaIdCard className="cs-field-icon" />
                      Specialization <span className="cs-required">*</span>
                    </label>
                    <select
                      name="specialization"
                      value={formData.specialization}
                      onChange={handleChange}
                      className={`cs-select ${errors.specialization ? "cs-input-error" : ""}`}
                      disabled={isLoading}
                    >
                      <option value="">Select specialization</option>
                      {specializationOptions.map(option => <option key={option} value={option}>{option}</option>)}
                      <option value="Other">Other</option>
                    </select>
                    {errors.specialization && (
                      <span className="cs-error">{errors.specialization}</span>
                    )}
                    {formData.specialization === "Other" && (
                      <>
                        <label className="cs-label" htmlFor="cs-other-specialization">Your specialization <span className="cs-required">*</span></label>
                        <input
                          id="cs-other-specialization"
                          type="text"
                          name="otherSpecialization"
                          value={formData.otherSpecialization}
                          onChange={handleChange}
                          className={`cs-input ${errors.otherSpecialization ? "cs-input-error" : ""}`}
                          placeholder="Enter your specialization"
                          maxLength={100}
                          disabled={isLoading}
                          aria-invalid={Boolean(errors.otherSpecialization)}
                          aria-describedby={errors.otherSpecialization ? "cs-other-specialization-error" : undefined}
                        />
                        <button
                          type="button"
                          className="cs-add-specialization"
                          disabled={isLoading || addingSpecialization || !formData.otherSpecialization.trim()}
                          onClick={async () => {
                            setAddingSpecialization(true);
                            try {
                              const name = await addSpecializationOption(formData.otherSpecialization);
                              setFormData(previous => ({ ...previous, specialization: name, otherSpecialization: "" }));
                              setErrors(previous => ({ ...previous, otherSpecialization: "", specialization: "" }));
                            } catch (error) {
                              setErrors(previous => ({ ...previous, otherSpecialization: error.response?.data?.message || "Could not add specialization. Please try again." }));
                            } finally { setAddingSpecialization(false); }
                          }}
                        >{addingSpecialization ? "Adding..." : "Add specialization"}</button>
                        {errors.otherSpecialization && <span id="cs-other-specialization-error" className="cs-error">{errors.otherSpecialization}</span>}
                      </>
                    )}
                  </div>

                  <div className="cs-field">
                    <label className="cs-label">
                      <FaBriefcase className="cs-field-icon" />
                      Experience (Years) <span className="cs-required">*</span>
                    </label>
                    <input
                      type="number"
                      name="experience"
                      value={formData.experience}
                      onChange={handleChange}
                      className={`cs-input ${errors.experience ? "cs-input-error" : ""}`}
                      placeholder="Years of experience"
                      min="0"
                      step="0.5"
                      disabled={isLoading}
                    />
                    {errors.experience && (
                      <span className="cs-error">{errors.experience}</span>
                    )}
                  </div>

                  <div className="cs-field">
                    <label className="cs-label">
                      <FaMapMarkerAlt className="cs-field-icon" />
                      Location <span className="cs-required">*</span>
                    </label>
                    <input
                      type="text"
                      name="location"
                      value={formData.location}
                      onChange={handleChange}
                      className={`cs-input ${errors.location ? "cs-input-error" : ""}`}
                      placeholder="Enter city, state or full address"
                      autoComplete="address-level2"
                      disabled={isLoading}
                    />
                    {errors.location && (
                      <span className="cs-error">{errors.location}</span>
                    )}
                  </div>
                </div>

                <div className="cs-field">
                  <label className="cs-label">
                    <FaUsers className="cs-field-icon" />
                    Consultation Mode <span className="cs-required">*</span>
                  </label>
                  <div className="cs-checkbox-group">
                    {consultationModes.map((mode) => (
                      <label key={mode} className="cs-checkbox-label">
                        <input
                          type="checkbox"
                          name="consultationMode"
                          value={mode}
                          checked={formData.consultationMode.includes(mode)}
                          onChange={handleChange}
                          disabled={isLoading}
                        />
                        {mode}
                      </label>
                    ))}
                  </div>
                  {errors.consultationMode && (
                    <span className="cs-error">{errors.consultationMode}</span>
                  )}
                </div>

                <div className="cs-field">
                  <label className="cs-label">
                    Languages <span className="cs-required">*</span>
                  </label>
                  <div className="cs-checkbox-group">
                    {languageOptions.map((lang) => (
                      <label key={lang} className="cs-checkbox-label">
                        <input
                          type="checkbox"
                          name="languages"
                          value={lang}
                          checked={formData.languages.includes(lang)}
                          onChange={handleChange}
                          disabled={isLoading}
                        />
                        {lang}
                      </label>
                    ))}
                  </div>
                  {errors.languages && (
                    <span className="cs-error">{errors.languages}</span>
                  )}
                </div>

                <div className="cs-field">
                  <label className="cs-label">
                    About Me <span className="cs-required">*</span>
                  </label>
                  <textarea
                    name="aboutMe"
                    value={formData.aboutMe}
                    onChange={handleChange}
                    className={`cs-textarea ${errors.aboutMe ? "cs-input-error" : ""}`}
                    placeholder="Tell us about yourself, your approach, and expertise..."
                    rows="4"
                    disabled={isLoading}
                  />
                  {errors.aboutMe && (
                    <span className="cs-error">{errors.aboutMe}</span>
                  )}
                </div>

                <div className="cs-field">
                  <label className="cs-label">Profile Photo</label>
                  <label className={`cs-photo-upload ${formData.profilePhoto ? "cs-photo-upload--selected" : ""}`}>
                    <input
                      type="file"
                      name="profilePhoto"
                      onChange={handleChange}
                      accept="image/png,image/jpeg,image/webp"
                      className="cs-file"
                      disabled={isLoading}
                    />
                    <span className="cs-photo-icon" aria-hidden="true">
                      <FaCamera />
                    </span>
                    <span className="cs-photo-copy">
                      <strong>
                        {formData.profilePhoto ? "Photo selected" : "Upload profile photo"}
                      </strong>
                      <small>
                        {formData.profilePhoto?.name || "PNG, JPG or WEBP image"}
                      </small>
                    </span>
                    <span className="cs-photo-action">
                      {formData.profilePhoto ? "Change" : "Browse"}
                    </span>
                  </label>
                </div>

                <div className="cs-field">
                  <label className="cs-label">
                    <FaLock className="cs-field-icon" />
                    Password <span className="cs-required">*</span>
                  </label>
                  <div className="cs-password-wrapper">
                    <input minLength={6} maxLength={20}
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      className={`cs-input ${errors.password ? "cs-input-error" : ""}`}
                      placeholder="Create a password"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="cs-password-toggle"
                      disabled={isLoading}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  {errors.password && (
                    <span className="cs-error">{errors.password}</span>
                  )}
                  <StrongPasswordChecklist password={formData.password} />
                </div>

                <div className="cs-field">
                  <label className="cs-label">
                    <FaLock className="cs-field-icon" />
                    Confirm Password <span className="cs-required">*</span>
                  </label>
                  <div className="cs-password-wrapper">
                    <input minLength={6} maxLength={20}
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      className={`cs-input ${errors.confirmPassword ? "cs-input-error" : ""}`}
                      placeholder="Confirm your password"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="cs-password-toggle"
                      disabled={isLoading}
                    >
                      {showConfirmPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <span className="cs-error">{errors.confirmPassword}</span>
                  )}
                </div>
              </>
            )}

            <button
              type="submit"
              className={`cs-submit ${isLoading ? "cs-submit-loading" : ""}`}
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <span className="cs-spinner"></span>
                  {isLogin ? "Logging in..." : "Creating Account..."}
                </>
              ) : isLogin ? (
                "Login"
              ) : (
                "Create Account"
              )}
            </button>

            <div className="cs-divider">
              <span>or {isLogin ? "sign in" : "sign up"} with</span>
            </div>

            <GoogleAuthButton
              role={signupAccountRole}
              mode={isLogin ? "signin" : "signup"}
              disabled={isLoading}
              gateDriven
              onSuccess={() => {
                showNotification(
                  isLogin
                    ? "Logged in with Google! One last step…"
                    : "Signed up with Google! One last step…",
                  "success",
                );
                setPendingNav({
                  path: dashboardForRole(localStorage.getItem("userRole") || signupAccountRole),
                  event: isLogin ? "login" : "signup",
                });
              }}
              onConflict={() => {
                setApiError(
                  "You're already signed in on another device. Use the standard login screen to resolve the conflict.",
                );
                showNotification(
                  "Active session on another device. Please use the login page.",
                  "error",
                );
              }}
              onError={(msg) => {
                setApiError(msg);
                showNotification(msg, "error");
              }}
            />

            {!isLogin && (
              <p className="cs-terms">
                By signing up, you agree to our{" "}
                <a href="/terms-of-service" onClick={(event) => { event.preventDefault(); if (!isLoading) setShowTerms(true); }} className={isLoading ? "cs-disabled" : ""}>
                  Terms &amp; Conditions
                </a>{" "}
                and{" "}
                <a href="/privacy-policy" className={isLoading ? "cs-disabled" : ""}>
                  Privacy Policy
                </a>
              </p>
            )}
          </form>
        </div>
      </div>

      {showTerms && <TermsDialog onClose={() => setShowTerms(false)} />}
      {pendingNav && (
        <LocationGate
          event={pendingNav.event}
          role={localStorage.getItem("userRole") || signupAccountRole}
          onDone={() => {
            const target = pendingNav.path;
            setPendingNav(null);
            navigate(target);
          }}
        />
      )}
    </div>
  );
};

export default CounselorSignup;
