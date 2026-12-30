import { phoneCountryLabel } from '../utils/phoneCountries.js';
import { getLocalPhoneLengths, getLocalPhoneMaxLength, limitPhoneDigits } from '../utils/profileCompletion.js';
import React, { useState, useEffect } from "react";
import {
  FaEnvelope,
  FaEye,
  FaEyeSlash,
  FaLock,
  FaUser,
  FaPhone,
  FaCalendarAlt,
  FaVenusMars,
  FaCheckCircle,
  FaSpinner,
  FaTimes,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useLocation } from "react-router-dom";
import axios from "axios";
import "./UserSignup.css";
import "./FestivalAuth.css";
import { logoHorizontal } from "../assets/brandAssets";
import { useFestivalTheme, useFestivalAuthStyle, FestivalAuthVideo, festivalAssetUrl } from '../Component/common/FestivalTheme';
import logoHorizontalDarkText from "../assets/humaeli-logo-horizontal-tagline.png";
import mindCrawllerLogo from '../assets/mindcrawller logo icon without background.png';
import { API_BASE_URL } from "../axiosConfig";
import GoogleAuthButton from "./GoogleAuthButton";
import { dashboardForRole, persistAuthSession } from "./authSession";
import LocationGate from "./LocationGate";
import { PHONE_COUNTRIES } from "../Component/PatientProfile/PatientProfile";
import StrongPasswordChecklist from "../Component/common/StrongPasswordChecklist";
import TermsDialog from "./TermsDialog";
import { isStrongPassword, STRONG_PASSWORD_ERROR } from "../utils/passwordStrength";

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

const formatDateInputValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getLatestBirthDate = (minimumAge) => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - minimumAge);
  return formatDateInputValue(date);
};

const UserSignup = ({ initialSignup = false, roleSelector, sharedFestival, onBackToRole }) => {
  const ownFestival = useFestivalTheme('public', true, !sharedFestival);
  const { theme: festivalTheme, loading: festivalLoading } = sharedFestival || ownFestival;
  const navigate = useNavigate();
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 968);
  const [showTerms, setShowTerms] = useState(false);
  const isLogin = !initialSignup;
  const festivalAuthStyle = useFestivalAuthStyle(festivalTheme, isLogin ? 'login' : 'registration');
  const isAnimating = false;
  const [phoneCountry, setPhoneCountry] = useState("IN");
  const selectedPhoneDial = (PHONE_COUNTRIES.find(({ code }) => code === phoneCountry) || PHONE_COUNTRIES[0]).dial;
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    fullName: "",
    anonymous: "",
    phoneNumber: "",
    age: "",
    dateOfBirth: "",
    gender: "",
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
  const [apiError, setApiError] = useState("");
  const [showVerifyButton, setShowVerifyButton] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verifySuccess, setVerifySuccess] = useState(false);
  const [loginOtp, setLoginOtp] = useState("");
  const [otpSentForLogin, setOtpSentForLogin] = useState(false);
  const [isOtpVerifyLoading, setIsOtpVerifyLoading] = useState(false);
  const [notification, setNotification] = useState({
    show: false,
    message: "",
    type: "",
  });
  // Mandatory-location gate state; when set, the gate mounts and navigates
  // to pendingNav.path on resolve.
  const [pendingNav, setPendingNav] = useState(null); // { path, event }

  const location = useLocation();


  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 968);
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  useEffect(() => {
    if (location.state?.email) setFormData((prev) => ({ ...prev, email: location.state.email }));
    if (location.state?.passwordChanged) {
      setNotification({ show: true, message: "Password changed successfully. Please sign in with your new password.", type: "success" });
    }
    if (location.state?.registered) {
      setNotification({ show: true, message: "Account created successfully. Please log in.", type: "success" });
      const timer = setTimeout(() => setNotification({ show: false, message: "", type: "" }), 5000);
      return () => clearTimeout(timer);
    }
  }, [location.state?.email, location.state?.registered, location.state?.passwordChanged]);

  useEffect(() => {
    let interval;
    if (emailResendTimer > 0) {
      interval = setInterval(() => {
        setEmailResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [emailResendTimer]);

  useEffect(() => {
    let interval;
    if (phoneResendTimer > 0) {
      interval = setInterval(() => {
        setPhoneResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [phoneResendTimer]);

  useEffect(() => {
    const token =
      localStorage.getItem("accessToken") || localStorage.getItem("token");
    if (token) {
      navigate(dashboardForRole(localStorage.getItem("userRole")), { replace: true });
    }
  }, [navigate]);

  const showNotification = (message, type = "success") => {
    setNotification({ show: true, message, type });
    setTimeout(() => {
      setNotification({ show: false, message: "", type: "" });
    }, 3000);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: name === "phoneNumber" ? limitPhoneDigits(value, selectedPhoneDial) : value,
      ...(name === "dateOfBirth"
        ? { age: calculateAgeFromDateOfBirth(value) ?? "" }
        : {}),
    });

    if (errors[name]) {
      setErrors({ ...errors, [name]: "" });
    }
    if (apiError) {
      setApiError("");
    }

    if (name === "email") {
      setEmailVerified(false);
      setEmailVerificationToken("");
    }
    if (name === "phoneNumber") setPhoneVerified(false);
  };

  const validateLogin = () => {
    const newErrors = {};
    if (!formData.email) {
      newErrors.email = "Email is required";
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = "Email is invalid";
    }
    if (!formData.password) {
      newErrors.password = "Password is required";
    }
    return newErrors;
  };




  const handleForgotPassword = () => {
    navigate("/forgot-password");
  };
  const validateSignup = () => {
    const newErrors = {};

    if (!formData.fullName) newErrors.fullName = "Full name is required";
    if (!formData.anonymous) newErrors.anonymous = "Anonymous name is required";

    if (!formData.email) {
      newErrors.email = "Email is required";
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = "Email is invalid";
    } else if (!emailVerified) {
      newErrors.email = "Please verify your email first";
    }

    if (!formData.phoneNumber) {
      newErrors.phoneNumber = "Phone number is required";
    } else if (!getLocalPhoneLengths(selectedPhoneDial).includes(formData.phoneNumber.length)) {
      newErrors.phoneNumber = "Enter a valid phone number";
    }

    const calculatedAge = calculateAgeFromDateOfBirth(formData.dateOfBirth);
    if (!formData.dateOfBirth) {
      newErrors.dateOfBirth = "Date of birth is required";
    } else if (calculatedAge === null || calculatedAge < 13 || calculatedAge > 120) {
      newErrors.dateOfBirth = "Age must be between 13 and 120";
    }

    if (!formData.gender) newErrors.gender = "Gender is required";

    if (!formData.password) {
      newErrors.password = "Password is required";
    } else if (!isStrongPassword(formData.password)) {
      newErrors.password = STRONG_PASSWORD_ERROR;
    }

    if (!formData.confirmPassword) {
      newErrors.confirmPassword = "Please confirm password";
    } else if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    return newErrors;
  };

  const handleSendEmailOtp = async () => {
    if (!formData.email) {
      setEmailOtpError("Please enter email first");
      return;
    }

    try {
      setIsSendingEmailOtp(true);
      setEmailOtpError("");
      setEmailOtpSent(false);

      const response = await axios.post(
        `${API_BASE_URL}/api/auth/send-email-otp`,
        {
          email: formData.email,
        },
      );

      if (response.data.success) {
        setEmailOtpSent(true);
        setEmailResendTimer(60);
        showNotification("OTP sent to email successfully!", "success");
      } else {
        setEmailOtpSent(false);
        setEmailOtpError(response.data.message || "Failed to send OTP");
      }
    } catch (error) {
      setEmailOtpSent(false);
      setEmailOtpError(error.response?.data?.message || "Something went wrong");
    } finally {
      setIsSendingEmailOtp(false);
    }
  };

  const handleVerifyEmailOtp = async () => {
    try {
      setIsVerifyingEmailOtp(true);
      setEmailOtpError("");

      const response = await axios.post(
        `${API_BASE_URL}/api/auth/verify-email-otp`,
        {
          email: formData.email,
          otp: emailOtp,
        },
      );

      if (response.data.success) {
        setEmailOtpSuccess(true);
        setEmailVerified(true);
        setEmailVerificationToken(response.data.emailVerificationToken || "");
        showNotification("Email verified successfully!", "success");
        setTimeout(() => {
          setShowEmailOtpModal(false);
          resetEmailOtpState();
        }, 1000);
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
    if (!formData.phoneNumber) {
      setPhoneOtpError("Enter phone number first");
      return;
    }

    try {
      setIsSendingPhoneOtp(true);
      setPhoneOtpError("");

      const response = await axios.post(
        `${API_BASE_URL}/api/auth/send-phone-otp`,
        {
          phoneNumber: completePhoneNumber(),
          email: formData.email,
        },
      );

      if (response.data.success) {
        showNotification("OTP sent successfully!", "success");
        setPhoneResendTimer(60);
      } else {
        setPhoneOtpError(response.data.message || "Failed to send OTP");
      }
    } catch (error) {
      setPhoneOtpError(error.response?.data?.message || "Error sending OTP");
    } finally {
      setIsSendingPhoneOtp(false);
    }
  };

  const handleVerifyPhoneOtp = async () => {
    if (phoneOtp.length !== 6) {
      setPhoneOtpError("Enter 6 digit OTP");
      return;
    }

    try {
      setIsVerifyingPhoneOtp(true);
      setPhoneOtpError("");

      const response = await axios.post(
        `${API_BASE_URL}/api/auth/verify-phone-otp`,
        {
          phoneNumber: completePhoneNumber(),
          otp: phoneOtp,
          email: formData.email,
        },
      );

      if (response.data.success) {
        setPhoneVerified(true);
        setPhoneOtpSuccess(true);
        showNotification("Phone verified successfully!", "success");
        setTimeout(() => {
          setShowPhoneOtpModal(false);
          resetPhoneOtpState();
        }, 1000);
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

  const persistUserSession = persistAuthSession;

  const handleLogin = async () => {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/auth/login`,
        {
          email: String(formData.email || "").trim().toLowerCase(),
          password: formData.password,
          // No role sent — backend uses the role stored in DB for this account
        },
        { withCredentials: true },
      );

      const session = persistUserSession(response.data);
      if (session) {
        showNotification("Login successful! One last step…", "success");
        setPendingNav({ ...session, event: "login" });
        return;
      }

      setApiError(response.data?.message || "Login failed");
      showNotification(response.data?.message || "Login failed", "error");
    } catch (error) {
      console.error("Login error:", error);

      if (error.response?.status === 409 && error.response?.data?.needLogout) {
        setShowVerifyButton(true);
        setVerifySuccess(false);
        setOtpSentForLogin(false);
        setLoginOtp("");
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
      } else if (error.message) {
        errorMessage = error.message;
      }
      setApiError(errorMessage);
      showNotification(errorMessage, "error");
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
      const signupData = {
        fullName: formData.fullName,
        email: formData.email,
        anonymous: formData.anonymous,
        phoneNumber: completePhoneNumber(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        age: calculateAgeFromDateOfBirth(formData.dateOfBirth),
        dateOfBirth: formData.dateOfBirth,
        gender: formData.gender,
        role: "user",
        isEmailVerified: true,
        emailVerificationToken,
      };

      const response = await axios.post(
        `${API_BASE_URL}/api/auth/complete-registration`,
        signupData,
      );

      if (
        response.data &&
        (response.data.message?.includes("success") || response.data.success)
      ) {
        const registeredEmail = formData.email.trim().toLowerCase();
        setEmailVerified(false);
        setEmailVerificationToken("");
        setErrors({});
        setApiError("");
        setFormData({
          email: registeredEmail,
          password: "",
          fullName: "",
          anonymous: "",
          phoneNumber: "",
          age: "",
          dateOfBirth: "",
          gender: "",
          confirmPassword: "",
        });
        navigate("/login", { replace: true, state: { email: registeredEmail, registered: true } });

        showNotification("Account created successfully. Please log in.", "success");
      } else {
        showNotification(response.data?.message || "Registration failed", "error");
      }
    } catch (error) {
      console.error("Signup error:", error);

      if (error.response) {
        if (error.response.status === 400) {
          if (error.response.data.errors) {
            const serverErrors = {};
            Object.keys(error.response.data.errors).forEach((key) => {
              serverErrors[key] = error.response.data.errors[key][0];
            });
            setErrors(serverErrors);
            showNotification("Please check the form for errors", "error");
          } else if (error.response.data.message) {
            setApiError(error.response.data.message);
            showNotification(error.response.data.message, "error");
          } else {
            setApiError("Registration failed. Please check your information.");
            showNotification(
              "Registration failed. Please check your information.",
              "error",
            );
          }
        } else if (error.response.status === 409) {
          setApiError("User with this email already exists");
          showNotification("User with this email already exists", "error");
        } else {
          setApiError("Registration failed. Please try again.");
          showNotification("Registration failed. Please try again.", "error");
        }
      } else if (error.request) {
        setApiError("Network error. Please check your connection.");
        showNotification(
          "Network error. Please check your connection.",
          "error",
        );
      } else {
        setApiError("An error occurred. Please try again.");
        showNotification("An error occurred. Please try again.", "error");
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

  // In UserSignup.js, update the handleVerify function:

  const handleVerify = async () => {
    try {
      setIsVerifying(true);
      setVerifySuccess(false);
      const loginEmail = String(formData.email || "").trim().toLowerCase();

      // First, send the OTP and logout other devices
      const verifyResponse = await axios.post(
        `${API_BASE_URL}/api/auth/logout-other-devices`,
        { email: loginEmail },
        { withCredentials: true },
      );

      if (verifyResponse.data?.success) {
        // Store email in localStorage for the OTP page to use
        localStorage.setItem("userEmail", loginEmail);

        // Navigate to OTP verification page
        navigate("/verify-login-otp", {
          state: {
            email: loginEmail
          }
        });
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

  const handleVerifyLoginOtp = async () => {
    if (!loginOtp || loginOtp.length !== 6) {
      showNotification("Please enter a valid 6-digit OTP", "error");
      return;
    }
    try {
      setIsOtpVerifyLoading(true);
      const loginEmail = String(formData.email || "").trim().toLowerCase();
      const response = await axios.post(
        `${API_BASE_URL}/api/auth/verify-login-otp`,
        { email: loginEmail, otp: loginOtp },
        { withCredentials: true },
      );

      const session = persistUserSession(response.data);
      if (session) {
        setShowVerifyButton(false);
        setOtpSentForLogin(false);
        setLoginOtp("");
        showNotification("OTP verified! One last step…", "success");
        setPendingNav({ ...session, event: "login" });
      } else {
        showNotification(
          response.data?.message || "OTP verification failed",
          "error",
        );
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "OTP verification failed";
      setApiError(errorMessage);
      showNotification(errorMessage, "error");
    } finally {
      setIsOtpVerifyLoading(false);
    }
  };

  const toggleMode = () => {
    if (isLoading) return;
    navigate(isLogin ? "/signup" : "/login");
  };

  const EmailOtpModal = () => (
    <div
      className="us-otp-overlay"
      onClick={() => {
        if (!emailOtpSuccess) {
          setShowEmailOtpModal(false);
          resetEmailOtpState();
        }
      }}
    >
      <div className="us-otp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="us-otp-header">
          <div className="us-otp-icon">
            <FaEnvelope />
          </div>
          <h3>Verify Email Address</h3>
          <button
            className="us-otp-close"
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
          <div className="us-otp-body">
            {emailOtpError ? (
              <div className="us-otp-error">{emailOtpError}</div>
            ) : (
              <div className="us-otp-success">
                <FaSpinner className="us-spin" /> Sending OTP…
              </div>
            )}
          </div>
        ) : (
          <div className="us-otp-body">
            <p>Enter the 6-digit code sent to</p>
            <div className="us-otp-recipient">{formData.email}</div>

            <div className="us-otp-input-wrapper">
              <input
                type="text"
                placeholder="000000"
                value={emailOtp}
                onChange={(e) =>
                  setEmailOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                className={`us-otp-input ${emailOtpSuccess ? "us-otp-input-success" : ""}`}
                maxLength="6"
                disabled={isVerifyingEmailOtp || emailOtpSuccess}
                autoFocus
              />
              {emailOtpSuccess && (
                <FaCheckCircle className="us-otp-success-icon" />
              )}
            </div>

            {emailOtpError && <div className="us-otp-error">{emailOtpError}</div>}

            <div className="us-otp-actions">
              <button
                onClick={handleVerifyEmailOtp}
                className="us-otp-verify"
                disabled={isVerifyingEmailOtp || emailOtpSuccess || !emailOtp}
              >
                {isVerifyingEmailOtp ? (
                  <FaSpinner className="us-spin" />
                ) : (
                  "Verify"
                )}
              </button>
              <button
                onClick={handleSendEmailOtp}
                className="us-otp-resend"
                disabled={
                  isSendingEmailOtp || emailResendTimer > 0 || emailOtpSuccess
                }
              >
                {isSendingEmailOtp ? (
                  <>
                    <FaSpinner className="us-spin" /> Sending
                  </>
                ) : emailResendTimer > 0 ? (
                  `Resend in ${emailResendTimer}s`
                ) : (
                  "Resend Code"
                )}
              </button>
            </div>

            {emailOtpSuccess && (
              <div className="us-otp-success">
                <FaCheckCircle /> Email verified successfully!
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const PhoneOtpModal = () => (
    <div
      className="us-otp-overlay"
      onClick={() => {
        if (!phoneOtpSuccess) {
          setShowPhoneOtpModal(false);
          resetPhoneOtpState();
        }
      }}
    >
      <div
        className="us-otp-modal us-otp-modal-phone"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="us-otp-header">
          <div className="us-otp-icon">
            <FaPhone />
          </div>
          <h3>Verify Phone Number</h3>
          <button
            className="us-otp-close"
            onClick={() => {
              setShowPhoneOtpModal(false);
              resetPhoneOtpState();
            }}
            disabled={isVerifyingPhoneOtp}
          >
            <FaTimes />
          </button>
        </div>
        <div className="us-otp-body">
          <p>Enter the 6-digit code sent to</p>
          <div className="us-otp-recipient">{formData.phoneNumber}</div>

          <div className="us-otp-input-wrapper">
            <input
              type="text"
              placeholder="000000"
              value={phoneOtp}
              onChange={(e) =>
                setPhoneOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              className={`us-otp-input ${phoneOtpSuccess ? "us-otp-input-success" : ""}`}
              maxLength="6"
              disabled={isVerifyingPhoneOtp || phoneOtpSuccess}
              autoFocus
            />
            {phoneOtpSuccess && (
              <FaCheckCircle className="us-otp-success-icon" />
            )}
          </div>

          {phoneOtpError && <div className="us-otp-error">{phoneOtpError}</div>}

          <div className="us-otp-actions">
            <button
              onClick={handleVerifyPhoneOtp}
              className="us-otp-verify"
              disabled={isVerifyingPhoneOtp || phoneOtpSuccess || !phoneOtp}
            >
              {isVerifyingPhoneOtp ? (
                <FaSpinner className="us-spin" />
              ) : (
                "Verify"
              )}
            </button>
            <button
              onClick={handleSendPhoneOtp}
              className="us-otp-resend"
              disabled={
                isSendingPhoneOtp || phoneResendTimer > 0 || phoneOtpSuccess
              }
            >
              {isSendingPhoneOtp ? (
                <>
                  <FaSpinner className="us-spin" /> Sending
                </>
              ) : phoneResendTimer > 0 ? (
                `Resend in ${phoneResendTimer}s`
              ) : (
                "Resend Code"
              )}
            </button>
          </div>

          {phoneOtpSuccess && (
            <div className="us-otp-success">
              <FaCheckCircle /> Phone verified successfully!
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (festivalLoading) return <div className="festival-auth-loading" role="status">Loading…</div>;

  return (
    <div className={`us-wrapper ${festivalAuthStyle ? 'festival-auth' : isLogin ? 'us-default-login' : 'us-default-signup'}`} style={festivalAuthStyle}>
      <FestivalAuthVideo theme={festivalTheme} enabled={Boolean(festivalAuthStyle)} />
      {notification.show && (
        <div className={`us-notification us-notification-${notification.type}`}>
          <div className="us-notification-content">
            <span className="us-notification-icon">
              {notification.type === "success" && "✓"}
              {notification.type === "error" && "⚠️"}
              {notification.type === "info" && "ℹ️"}
            </span>
            <span className="us-notification-message">
              {notification.message}
            </span>
          </div>
        </div>
      )}

      {showEmailOtpModal && EmailOtpModal()}

      <div
        className={`us-container ${isLogin ? "us-login-layout" : "us-signup-layout"}`}
      >
        <div className="us-brand">
          <div className="us-brand-content">
            <div className="us-logo">
              <img
                key={festivalTheme?.assets?.icon || 'default'}
                src={festivalTheme?.assets?.icon ? festivalAssetUrl(festivalTheme?.assets?.icon) : logoHorizontal}
                alt="Humaeli Logo"
                className={`us-logo-img ${festivalTheme?.assets?.icon ? 'festival-auth-brand-logo' : ''}`}
                onError={e => { e.currentTarget.onerror = null; e.currentTarget.src = logoHorizontal; }}
              />
            </div>
            {!isLogin && (
              <h1 className="us-brand-title">Begin Your Journey</h1>
            )}
            <p className="us-brand-subtitle">
              {isLogin
                ? "Connect with professional consultants and start your healing journey."
                : "Join thousands of people who have found peace and clarity."}
            </p>
            <div className="us-features">
              <div className="us-feature">✓ 24/7 Confidential Support</div>
              <div className="us-feature">
                ✓ Expert Mental Health Professionals
              </div>
              <div className="us-feature">✓ Safe & Anonymous Sessions</div>
            </div>
          </div>
        </div>

        <div className="us-form-section">
          {(isMobile || onBackToRole) && (
            <button
              type="button"
              className="us-mobile-text-back"
              onClick={() => {
                if (onBackToRole) return onBackToRole();
                if (window.history.state?.idx > 0) {
                  navigate(-1);
                } else {
                  navigate(isLogin ? "/" : "/login", { replace: true });
                }
              }}
            >
              ← Back
            </button>
          )}
          <div className="us-form-header">
            <img
              key={festivalTheme?.assets?.icon || 'default'}
              src={festivalTheme?.assets?.icon ? festivalAssetUrl(festivalTheme?.assets?.icon) : logoHorizontalDarkText}
              alt="Humaeli"
              className={`us-form-logo ${festivalTheme?.assets?.icon ? "" : "auth-default-logo"}`}
              onError={e => { e.currentTarget.onerror = null; e.currentTarget.classList.add("auth-default-logo"); e.currentTarget.src = logoHorizontalDarkText; }}
            />
            <h2>{isLogin ? "Login to Account" : "Create Account"}</h2>
            <p>
              {isLogin
                ? "Don't have an account? "
                : "Already have an account? "}
              <button
                onClick={toggleMode}
                className="us-toggle"
                disabled={isLoading || isAnimating}
              >
                {isLogin ? "Sign Up" : "Login"}
              </button>
            </p>
          </div>

          {apiError && (
            <div className="us-api-error">
              <span className="us-error-icon">⚠️</span>
              {apiError}
            </div>
          )}

          {showVerifyButton && (
            <div className="us-verify-section">
              {verifySuccess ? (
                <div className="us-verify-success">
                  <span className="us-verify-icon">✓</span>
                  <p>OTP sent successfully! Check your email inbox.</p>
                </div>
              ) : (
                <>
                  <p className="us-verify-message">
                    Your account is already logged in on another device.
                  </p>
                  <button
                    onClick={handleVerify}
                    className="us-verify-btn"
                    disabled={isVerifying || isLoading}
                  >
                    {isVerifying ? (
                      <>
                        <span className="us-spinner-small"></span>
                        Sending OTP...
                      </>
                    ) : (
                      "📧 Logout Other Devices & Send OTP"
                    )}
                  </button>
                </>
              )}

              {otpSentForLogin && (
                <div className="us-login-otp-row">
                  <input
                    type="text"
                    value={loginOtp}
                    onChange={(e) =>
                      setLoginOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    className="us-input"
                    placeholder="Enter 6-digit OTP"
                    maxLength="6"
                  />
                  <button
                    type="button"
                    onClick={handleVerifyLoginOtp}
                    className="us-verify-btn"
                    disabled={isOtpVerifyLoading}
                  >
                    {isOtpVerifyLoading ? (
                      <>
                        <span className="us-spinner-small"></span>
                        Verifying...
                      </>
                    ) : (
                      "Verify OTP"
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="us-form">
            {!isLogin && roleSelector?.(isLoading)}
            {isLogin ? (
              <>
                <div className="us-field">
                  <label className="us-label">
                    <FaEnvelope className="us-field-icon" />
                    Email Address <span className="us-required">*</span>
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    className={`us-input ${errors.email ? "us-input-error" : ""}`}
                    placeholder="Enter your email"
                    disabled={isLoading}
                  />
                  {errors.email && (
                    <span className="us-error">{errors.email}</span>
                  )}
                </div>

                <div className="us-field">
                  <label className="us-label">
                    <FaLock className="us-field-icon" />
                    Password <span className="us-required">*</span>
                  </label>
                  <div className="us-password-wrapper">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      className={`us-input ${errors.password ? "us-input-error" : ""}`}
                      placeholder="Enter your password"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="us-password-toggle" aria-label={showPassword ? "Hide password" : "Show password"}
                      disabled={isLoading}
                    >
                      {showPassword ? <FaEyeSlash /> : <FaEye />}
                    </button>
                  </div>
                  {errors.password && (
                    <span className="us-error">{errors.password}</span>
                  )}
                </div>

                <div className="us-options">
                  <label className="us-checkbox">
                    <input type="checkbox" disabled={isLoading} /> Remember me
                  </label>
                  <button
                    type="button"
                    className="us-forgot"
                    disabled={isLoading}
                    onClick={() => {
                      void handleForgotPassword();
                    }}
                  >
                    Forgot Password?
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="us-grid">
                  <div className="us-field">
                    <label className="us-label">
                      <FaUser className="us-field-icon" />
                      Full Name <span className="us-required">*</span>
                    </label>
                    <input
                      type="text"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      className={`us-input ${errors.fullName ? "us-input-error" : ""}`}
                      placeholder="Enter your full name"
                      disabled={isLoading}
                    />
                    {errors.fullName && (
                      <span className="us-error">{errors.fullName}</span>
                    )}
                  </div>

                  <div className="us-field">
                    <label className="us-label">
                      <FaUser className="us-field-icon" />
                      Anonymous Name <span className="us-required">*</span>
                    </label>
                    <input
                      type="text"
                      name="anonymous"
                      value={formData.anonymous}
                      onChange={handleChange}
                      className={`us-input ${errors.anonymous ? "us-input-error" : ""}`}
                      placeholder="Choose an anonymous name"
                      disabled={isLoading}
                    />
                    {errors.anonymous && (
                      <span className="us-error">{errors.anonymous}</span>
                    )}
                  </div>

                  <div className="us-field">
                    <label className="us-label">
                      <FaEnvelope className="us-field-icon" />
                      Email <span className="us-required">*</span>
                    </label>
                    <div className="us-verify-group">
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        className={`us-input ${errors.email ? "us-input-error" : ""} ${emailVerified ? "us-verified-input" : ""}`}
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
                            className="us-verify-btn-sm"
                            disabled={isLoading}
                          >
                            Verify
                          </button>
                        )}
                      {emailVerified && (
                        <span className="us-verified-badge">
                          <FaCheckCircle /> Verified
                        </span>
                      )}
                    </div>
                    {errors.email && (
                      <span className="us-error">{errors.email}</span>
                    )}
                  </div>

                  <div className="us-field">
                    <label className="us-label">
                      <FaPhone className="us-field-icon" />
                      Phone Number <span className="us-required">*</span>
                    </label>
                    <div className={`us-phone-country-field ${errors.phoneNumber ? "us-phone-country-field-error" : ""}`}>
                      <select
                        value={phoneCountry}
                        onChange={(e) => {
                          setPhoneCountry(e.target.value);
                          setFormData((previous) => ({ ...previous, phoneNumber: limitPhoneDigits(previous.phoneNumber, (PHONE_COUNTRIES.find(({ code }) => code === e.target.value) || PHONE_COUNTRIES[0]).dial) }));
                          setPhoneVerified(false);
                        }}
                        className="us-phone-country-select"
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
                        className="us-input us-phone-number-input"
                        placeholder="Phone number"
                        inputMode="numeric"
                        maxLength={getLocalPhoneMaxLength(selectedPhoneDial)}
                        disabled={isLoading}
                      />
                    </div>
                    {errors.phoneNumber && (
                      <span className="us-error">{errors.phoneNumber}</span>
                    )}
                  </div>

                  <div className="us-field">
                    <label className="us-label">
                      <FaCalendarAlt className="us-field-icon" />
                      Date of Birth <span className="us-required">*</span>
                    </label>
                    <input
                      type="date"
                      name="dateOfBirth"
                      value={formData.dateOfBirth}
                      onChange={handleChange}
                      className={`us-input ${errors.dateOfBirth ? "us-input-error" : ""}`}
                      min="1900-01-01"
                      max={getLatestBirthDate(13)}
                      disabled={isLoading}
                    />
                    {errors.dateOfBirth && (
                      <span className="us-error">{errors.dateOfBirth}</span>
                    )}
                  </div>

                  <div className="us-field">
                    <label className="us-label">
                      <FaVenusMars className="us-field-icon" />
                      Gender <span className="us-required">*</span>
                    </label>
                    <select
                      name="gender"
                      value={formData.gender}
                      onChange={handleChange}
                      className={`us-select ${errors.gender ? "us-input-error" : ""}`}
                      disabled={isLoading}
                    >
                      <option value="">Select Gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                    {errors.gender && (
                      <span className="us-error">{errors.gender}</span>
                    )}
                  </div>
                </div>

                <div className="us-field">
                  <label className="us-label">
                    <FaLock className="us-field-icon" />
                    Password <span className="us-required">*</span>
                  </label>
                  <div className="us-password-wrapper">
                    <input minLength={6} maxLength={20}
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      className={`us-input ${errors.password ? "us-input-error" : ""}`}
                      placeholder="Create a password"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="us-password-toggle" aria-label={showPassword ? "Hide password" : "Show password"}
                      disabled={isLoading}
                    >
                      {showPassword ? <FaEyeSlash /> : <FaEye />}
                    </button>
                  </div>
                  {errors.password && (
                    <span className="us-error">{errors.password}</span>
                  )}
                  <StrongPasswordChecklist password={formData.password} />
                </div>

                <div className="us-field">
                  <label className="us-label">
                    <FaLock className="us-field-icon" />
                    Confirm Password <span className="us-required">*</span>
                  </label>
                  <div className="us-password-wrapper">
                    <input minLength={6} maxLength={20}
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      className={`us-input ${errors.confirmPassword ? "us-input-error" : ""}`}
                      placeholder="Confirm your password"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      className="us-password-toggle" aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                      disabled={isLoading}
                    >
                      {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <span className="us-error">{errors.confirmPassword}</span>
                  )}
                </div>
              </>
            )}

            <button
              type="submit"
              className={`us-submit ${isLoading ? "us-submit-loading" : ""}`}
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <span className="us-spinner"></span>
                  {isLogin ? "Logging in..." : "Creating Account..."}
                </>
              ) : isLogin ? (
                "Login"
              ) : (
                "Create Account"
              )}
            </button>

            {!isLogin && (
              <>
                <div className="us-divider">
                  <span>or sign up with</span>
                </div>

                <GoogleAuthButton
                  role="user"
                  text="signup_with"
                  disabled={isLoading}
                  gateDriven
                  onSuccess={() => {
                    showNotification(
                      isLogin
                        ? "Logged in with Google! One last step…"
                        : "Account created with Google! One last step…",
                      "success",
                    );
                    setPendingNav({
                      path: dashboardForRole(localStorage.getItem("userRole")),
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
              </>
            )}

            {!isLogin && (
              <p className="us-terms">
                By signing up, you agree to our{" "}
                <a href="/terms-of-service" onClick={(event) => { event.preventDefault(); if (!isLoading) setShowTerms(true); }} className={isLoading ? "us-disabled" : ""}>
                  Terms &amp; Conditions
                </a>{" "}
                and{" "}
                <a href="/privacy-policy" className={isLoading ? "us-disabled" : ""}>
                  Privacy Policy
                </a>
              </p>
            )}
          </form>

          {isLogin && (
            <footer className="us-login-footer">
              <img className="footer-venture-logo" src={mindCrawllerLogo} alt="" />
              <span>A venture of mindcrawller global private limited</span>
            </footer>
          )}
        </div>
      </div>

      {showTerms && <TermsDialog onClose={() => setShowTerms(false)} />}
      {pendingNav && (
        <LocationGate
          event={pendingNav.event}
          role={localStorage.getItem("userRole") || "user"}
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

export default UserSignup;
