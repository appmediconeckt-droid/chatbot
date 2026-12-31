import { SESSION_MINUTES, providerMinutes } from '../../../common/session/sessionState';
import { phoneCountryLabel } from '../../../../utils/phoneCountries.js';
import { phoneCountryForLocation } from '../../../../utils/locationApi.js';
import LocationSelect from '../../../common/LocationSelect.jsx';
import { currencyForCountry, feeCurrency, currencyDigits, validFee, formatFee } from '../../../../utils/consultationCurrency.js';
import useSocketRefresh from "../../../../hooks/useSocketRefresh";
import { formatPhoneWithCountryCode } from '../../../../utils/phoneDisplay.js';
import useProfileCompletion from "../../../../hooks/useProfileCompletion";
import { getProfileCompletion, getLocalPhoneLengths, getLocalPhoneMaxLength, limitPhoneDigits } from "../../../../utils/profileCompletion";
import ProfileCompletion from "../../../common/ProfileCompletion";
import { getDefaultAvatarUrl, isPreviewAvatarUrl } from "../../../../utils/defaultAvatar";


import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import AvatarBuilder from '../../../PatientProfile/AvatarBuilder';
import { avatarFile, avatarUrlOf } from '../../../../utils/profilePhotoFile';
import './CounselorProfile.css';
import { API_BASE_URL } from '../../../../axiosConfig';
import { captureAndSendLocation } from '../../../../authtication/locationHelper';
import { useCounselorTranslation } from '../../../../i18n/LanguageContext';
import { PHONE_COUNTRIES, splitPhoneNumber } from '../../../PatientProfile/PatientProfile';
import { EDUCATION_OPTIONS, CONSULTANT_SPECIALIZATIONS, qualificationOptionsFor } from '../../../../utils/professionalOptions.js';
import {
    FaBriefcase,
    FaCalendarAlt,
    FaCheckCircle,
    FaEnvelope,
    FaGraduationCap,
    FaHome,
    FaLanguage,
    FaMapMarkerAlt,
    FaPencilAlt,
    FaPhoneAlt,
    FaStar,
    FaUser,
    FaUserFriends,
    FaVideo,
    FaWifi,
} from 'react-icons/fa';

// Unique class name prefix to avoid conflicts
// A professional sells 45 and 60 minutes; this is the length that is not the standard one.
const otherMinutes = minutes => SESSION_MINUTES.find(value => value !== Number(minutes));

const COUNSELOR_PROFILE_CLASS = 'counselor-profile-container';

const ACTIVE_CHAT_STATUSES = new Set(['active', 'accepted', 'ongoing']);
const MAX_CERTIFICATION_DOCUMENTS = 5;

const toFormDate = (value) => (value ? String(value).split('T')[0] : '');

const compactTextArray = (items = []) =>
    items.map((item) => String(item || '').trim()).filter(Boolean);

const calculateAgeFromDateOfBirth = (dateOfBirth) => {
    if (!dateOfBirth) return null;
    const normalizedDate = String(dateOfBirth).split('T')[0];
    const birthDate = new Date(`${normalizedDate}T00:00:00`);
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
    return age >= 0 ? age : null;
};

const getLatestCounselorBirthDate = () => {
    const date = new Date();
    date.setFullYear(date.getFullYear() - 18);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};
const VERIFICATION_DOCUMENT_OPTIONS = [
    'Medical / Professional Registration Certificate',
    'Degree or Qualification Certificate',
    'Internship / Training Completion Certificate',
    'Government ID Proof',
    'Clinic / Hospital Affiliation Proof'
];

const CounselorProfile = ({ initialEditing = false, onRequestClose, onSaved, currentName = '', currentPhoto = '' }) => {
   const { t } = useCounselorTranslation();
   const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [profileLoaded, setProfileLoaded] = useState(false);
    const [isUpdatingLocation, setIsUpdatingLocation] = useState(false);
    const [showPhotoModal, setShowPhotoModal] = useState(false);
    const [showAvatarBuilder, setShowAvatarBuilder] = useState(false);
    const [cameraMode, setCameraMode] = useState(false);
    const [cameraError, setCameraError] = useState('');
    const [isCameraReady, setIsCameraReady] = useState(false);

    // Refs for file and camera
    const fileInputRef = useRef(null);
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const streamRef = useRef(null);
    const isMountedRef = useRef(true);

    // Profile-change OTP state
    const blankChange = {
      sending: false,
      sent: false,
      verifying: false,
      verified: false,
      verifiedValue: null,
      otp: "",
      error: "",
    };
    const [emailChange, setEmailChange] = useState(blankChange);
    const [phoneChange, setPhoneChange] = useState(blankChange);
    const [phoneCountry, setPhoneCountry] = useState('IN');
    const [phoneLocalNumber, setPhoneLocalNumber] = useState('');

    const handleUpdateLocation = async () => {
        setIsUpdatingLocation(true);
        setError('');
        setSuccessMessage('');
        try {
            await captureAndSendLocation('manual');
            setSuccessMessage('Location updated successfully');
            setTimeout(() => setSuccessMessage(''), 3000);
        } catch (err) {
            setError(err.message || 'Failed to update location');
            setTimeout(() => setError(''), 3000);
        } finally {
            setIsUpdatingLocation(false);
        }
    };

    // State for counselor data
    const [counselor, setCounselor] = useState({
        _id: '',
        uniqueCode: '',
        fullName: '',
        specialization: [],
        experience: 0,
        consultationFee: "",
        sessionMinutes: 60,
        freeSessionEnabled: false,
        otherDurationPrice: '',
        education: '',
        email: '',
        phoneNumber: '',
        location: '',
        languages: [],
        profilePhoto: null,
        profilePhotoUrl: '',
        certifications: [],
        aboutMe: '',
        rating: 0,
        totalSessions: 0,
        activeClients: 0,
        qualification: '',
        consultationMode: [],
        isActive: true,
        profileCompleted: false,
        age: null,
        gender: '',
        dateOfBirth: null,
        address: {
            line1: '',
            line2: '',
            city: '',
            state: '',
            pincode: '',
            country: 'India'
        },
        emergencyContact: {
            name: '',
            relation: '',
            phone: ''
        },
        medicalInfo: {
            height: '',
            weight: '',
            allergies: [],
            chronicConditions: [],
            currentMedications: []
        }
    });

    const [isEditing, setIsEditing] = useState(initialEditing);
    useSocketRefresh(() => fetchCounselorProfile(), ["profile:updated", "wallet:updated", "appointments:updated", "chats:updated"], !isEditing, { initial: false });
    const [editedData, setEditedData] = useState(counselor);
    const [newLanguage, setNewLanguage] = useState('');
    const [newSpecialization, setNewSpecialization] = useState('');
    const specializationOptions = CONSULTANT_SPECIALIZATIONS;
    const [customEducation, setCustomEducation] = useState(false);
    const [customSpecialization, setCustomSpecialization] = useState('');
    const [specializationError, setSpecializationError] = useState('');
    const [addingSpecialization, setAddingSpecialization] = useState(false);
    const [newConsultationMode, setNewConsultationMode] = useState('');
    const [newCertification, setNewCertification] = useState({
        name: '',
        issueDate: '',
        expiryDate: '',
        issuedBy: '',
        document: null,
        documentName: ''
    });

    // Fetch profile data on component mount
    useEffect(() => {
        // React Strict Mode runs an effect cleanup once during development and
        // mounts it again. Reset this ref on every real mount; otherwise the
        // camera stream is acquired but never attached to the video element.
        isMountedRef.current = true;
        fetchCounselorProfile();
        return () => {
            isMountedRef.current = false;
            stopCamera();
        };
    }, []);

    const countActiveClients = (chats = []) => {
        const activeClientIds = new Set();

        chats.forEach((chat) => {
            const status = String(chat.status || '').toLowerCase();
            if (!ACTIVE_CHAT_STATUSES.has(status) || chat.isExpired) return;

            const clientId =
                chat.userId ||
                chat.otherParty?._id ||
                chat.otherParty?.id ||
                chat.otherParty?.userId ||
                chat.patientId ||
                chat.clientId ||
                chat.chatId;

            if (clientId) activeClientIds.add(String(clientId));
        });

        return activeClientIds.size;
    };

    const fetchCounselorStats = async (token) => {
        const headers = { Authorization: `Bearer ${token}` };
        const stats = {};

        try {
            const appointmentsResponse = await axios.get(`${API_BASE_URL}/api/appointments`, {
                headers
            });
            const appointments = Array.isArray(appointmentsResponse.data)
                ? appointmentsResponse.data
                : appointmentsResponse.data?.appointments || [];
            stats.totalSessions = appointments.filter(
                (appointment) => String(appointment.status || '').toLowerCase() === 'confirmed'
            ).length;
        } catch (err) {
            console.log('Unable to refresh counselor session count:', err?.message);
        }

        try {
            const chatsResponse = await axios.get(`${API_BASE_URL}/api/chat/chats`, {
                headers
            });
            const chats = chatsResponse.data?.chats || [];
            stats.activeClients = countActiveClients(chats);
        } catch (err) {
            console.log('Unable to refresh active client count:', err?.message);
        }

        return stats;
    };

    // GET API - Fetch counselor profile
    const fetchCounselorProfile = async () => {
        try {
            setLoading(true);
            setError('');

            const token = localStorage.getItem('token') || localStorage.getItem('accessToken');

            if (!token) {
                setError('Your session was not found. Please login again.');
                setLoading(false);
                return;
            }

            const response = await axios.get(`${API_BASE_URL}/api/auth/me`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (response.data.success && response.data.user) {
                const userData = response.data.user;
                setCounselor((previous) => ({ ...previous, fullName: userData.fullName || userData.name || '' }));
                if (userData._id) {
                    const verifiedId = String(userData._id);
                    localStorage.setItem("counsellorId", verifiedId);
                    localStorage.setItem("counselorId", verifiedId);
                    localStorage.setItem("userId", verifiedId);
                    localStorage.setItem("userData", JSON.stringify(userData));
                }

                let profilePhotoUrl = getDefaultAvatarUrl({ gender: userData.gender, age: calculateAgeFromDateOfBirth(userData.dateOfBirth), seed: userData._id });
                if (userData.profilePhoto) {
                    if (typeof userData.profilePhoto === 'string') {
                        profilePhotoUrl = userData.profilePhoto;
                    } else if (userData.profilePhoto.url) {
                        profilePhotoUrl = userData.profilePhoto.url;
                    } else if (userData.profilePhoto.publicId) {
                        profilePhotoUrl = userData.profilePhoto.url || `https://res.cloudinary.com/dfll8lwos/image/upload/${userData.profilePhoto.publicId}`;
                    }
                }

                setEditedData((previous) => ({ ...previous, profilePhotoUrl }));
                const liveStats = await fetchCounselorStats(token);

                const formattedData = {
                    _id: userData._id,
                    uniqueCode: userData.uniqueCode || `CNS-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
                    fullName: userData.fullName || userData.name || '',
                    specialization: Array.isArray(userData.specialization) ? userData.specialization :
                        (userData.specialization ? [userData.specialization] : []),
                    experience: userData.experience || 0,
                    consultationFee: userData.consultationFee ?? "",
                    sessionMinutes: providerMinutes(userData),
                    freeSessionEnabled: Boolean(userData.freeSessionEnabled),
                    durationPrices: userData.durationPrices || {},
                    otherDurationPrice: userData.durationPrices?.[otherMinutes(providerMinutes(userData))] ?? '',
                    consultationCurrency: userData.consultationCurrency,
                    education: userData.education || userData.qualification || '',
                    professionalCategory: userData.professionalCategory || '',
                    professionalDesignation: userData.professionalDesignation || '',
                    email: userData.email || '',
                    phoneNumber: userData.phoneNumber || userData.phone || '',
                    phoneCountryCode: userData.phoneCountryCode || '+91',
                    location: userData.location || '',
                    languages: Array.isArray(userData.languages) ? userData.languages : [],
                    profilePhoto: null,
                    profilePhotoUrl: profilePhotoUrl,
                    certifications: Array.isArray(userData.certifications) ? userData.certifications : [],
                    aboutMe: userData.aboutMe || userData.bio || '',
                    rating: userData.rating || 0,
                    ratingCount: userData.ratingCount || 0,
                    totalSessions: liveStats.totalSessions ?? userData.totalSessions ?? 0,
                    activeClients: liveStats.activeClients ?? userData.activeClients ?? 0,
                    qualification: userData.qualification || '',
                    consultationMode: Array.isArray(userData.consultationMode) ? userData.consultationMode : [],
                    isActive: userData.isActive || true,
                    profileCompleted: userData.profileCompleted || false,
                    feeReview: userData.feeReview || { status: 'pending' },
                    profileCompletion: getProfileCompletion({ ...userData, role: 'counsellor' }),
                    age: userData.age || null,
                    gender: userData.gender || '',
                    dateOfBirth: userData.dateOfBirth || null,
                    address: userData.address || {
                        line1: '',
                        line2: '',
                        city: '',
                        state: '',
                        pincode: '',
                        country: 'India'
                    },
                    emergencyContact: userData.emergencyContact || {
                        name: '',
                        relation: '',
                        phone: ''
                    },
                    medicalInfo: userData.medicalInfo || {
                        height: '',
                        weight: '',
                        allergies: [],
                        chronicConditions: [],
                        currentMedications: []
                    }
                };

                setCounselor(formattedData);
                setEditedData(formattedData);
                const phoneParts = splitPhoneNumber(formatPhoneWithCountryCode(formattedData.phoneNumber, formattedData.phoneCountryCode));
                setPhoneCountry(phoneParts.countryCode);
                setPhoneLocalNumber(phoneParts.localNumber);
            } else {
                setError(response.data.message || 'Failed to load profile data');
            }
        } catch (err) {
            console.error('Error fetching profile:', err);
            if (err.response) {
                setError(err.response.data?.message || `Error: ${err.response.status} - ${err.response.statusText}`);
            } else if (err.request) {
                setError('Network error. Please check your connection.');
            } else {
                setError('Failed to load profile data. Please try again.');
            }
        } finally {
            setProfileLoaded(true);
            setLoading(false);
        }
    };

    // PATCH/PUT API - Update counselor profile
    const updateCounselorProfile = async (formData) => {
        try {
            const counsellorId = localStorage.getItem("counsellorId");
            const token = localStorage.getItem('token');
            const refreshToken = localStorage.getItem('refreshToken');
            const accessToken = localStorage.getItem('accessToken') || localStorage.getItem('token');

            const response = await axios.patch(`${API_BASE_URL}/api/auth/update/${counsellorId}`, formData, {
                refreshToken: refreshToken,
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                }
            });

            return response;
        } catch (error) {
            throw error;
        }
    };

    const handleInputChange = (field, value) => {
        setEditedData(prev => ({
            ...prev,
            [field]: value,
            ...(field === 'dateOfBirth'
                ? { age: calculateAgeFromDateOfBirth(value) }
                : {})
        }));
    };

    const handleNestedInputChange = (parentField, field, value) => {
        setEditedData(prev => ({
            ...prev,
            [parentField]: {
                ...prev[parentField],
                [field]: value
            }
        }));
    };

    // Profile Photo Handlers
    const handleProfilePhotoUpload = async (file) => {
        if (file) {
            const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
            if (!allowedTypes.includes(file.type)) {
                setError('Only JPG, PNG, GIF, and WEBP images are allowed for profile photo.');
                setTimeout(() => setError(''), 3000);
                return;
            }
            if (file.size > 10 * 1024 * 1024) {
                setError('Profile photo must be less than 10MB.');
                setTimeout(() => setError(''), 3000);
                return;
            }

            const localPreviewUrl = URL.createObjectURL(file);

            try {
                setLoading(true);
                setError('');

                // Save the actual File immediately. Previously this function
                // only updated a blob preview in React state, so the picture
                // disappeared after refresh unless the whole profile form was
                // saved separately.
                const photoFormData = new FormData();
                photoFormData.append('profilePhoto', file, file.name);
                const response = await updateCounselorProfile(photoFormData);

                if (!response.data?.success) {
                    throw new Error(response.data?.message || 'Failed to save profile photo');
                }

                const savedPhoto = response.data?.user?.profilePhoto;
                const savedPhotoUrl =
                    typeof savedPhoto === 'string'
                        ? savedPhoto
                        : savedPhoto?.url || localPreviewUrl;

                setCounselor(prev => ({
                    ...prev,
                    profilePhoto: savedPhoto || null,
                    profilePhotoUrl: savedPhotoUrl,
                }));
                setEditedData(prev => ({
                    ...prev,
                    // The file is already stored, so prevent a later profile
                    // save from uploading it a second time.
                    profilePhoto: null,
                    profilePhotoUrl: savedPhotoUrl,
                }));
                setSuccessMessage('Profile photo saved successfully!');
                window.dispatchEvent(
                    new CustomEvent('profile-updated', { detail: { role: 'counselor' } }),
                );
                setTimeout(() => setSuccessMessage(''), 3000);
                closePhotoModal();
            } catch (uploadError) {
                URL.revokeObjectURL(localPreviewUrl);
                console.error('Profile photo upload failed:', uploadError);
                setError(
                    uploadError.response?.data?.message ||
                    uploadError.message ||
                    'Failed to save profile photo. Please try again.',
                );
            } finally {
                setLoading(false);
            }
        }
    };

    const handleAvatarSelect = async (avatar) => {
        const avatarUrl = avatarUrlOf(avatar);
        if (!avatarUrl) return;
        try {
            const file = await avatarFile(avatarUrl);
            if (file) {
                await handleProfilePhotoUpload(file);
                return;
            }
            setLoading(true);
            setError('');
            const formData = new FormData();
            formData.append('avatarUrl', avatarUrl);
            const response = await updateCounselorProfile(formData);
            if (!response.data?.success) throw new Error(response.data?.message || 'Failed to save avatar');
            const savedPhoto = response.data.user?.profilePhoto;
            const profilePhotoUrl = (typeof savedPhoto === 'string' ? savedPhoto : savedPhoto?.url) || avatarUrl;
            setCounselor(prev => ({ ...prev, profilePhoto: savedPhoto || null, profilePhotoUrl }));
            setEditedData(prev => ({ ...prev, profilePhoto: null, profilePhotoUrl }));
            setSuccessMessage('Avatar saved successfully!');
            window.dispatchEvent(new CustomEvent('profile-updated', { detail: { role: 'counselor' } }));
            setTimeout(() => setSuccessMessage(''), 3000);
        } catch (avatarError) {
            setError(avatarError.response?.data?.message || avatarError.message || 'Failed to save avatar. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    // Handle file upload from computer
    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            handleProfilePhotoUpload(file);
        }
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    // Stop camera function
    const stopCamera = () => {
        try {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach(track => {
                    track.stop();
                });
                streamRef.current = null;
            }
            if (videoRef.current) {
                videoRef.current.srcObject = null;
                videoRef.current.onloadedmetadata = null;
            }
            setIsCameraReady(false);
        } catch (err) {
            console.log('Error stopping camera:', err);
        }
    };

    // Close photo modal
    const closePhotoModal = () => {
        stopCamera();
        setCameraMode(false);
        setCameraError('');
        setShowPhotoModal(false);
        setIsCameraReady(false);
    };

    // Start Camera - FIXED VERSION
    const startCamera = async () => {
        setCameraError('');
        setCameraMode(true);
        setIsCameraReady(false);
        
        // Small delay to ensure DOM is ready
        await new Promise(resolve => setTimeout(resolve, 200));
        
        try {
            // Stop any existing stream first
            stopCamera();

            const constraints = {
                video: {
                    facingMode: 'environment',
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                },
                audio: false
            };

            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            
            if (!isMountedRef.current) {
                stream.getTracks().forEach(track => track.stop());
                return;
            }
            
            streamRef.current = stream;
            
            // Get the video element
            const videoElement = videoRef.current;
            if (!videoElement) {
                setCameraError('Video element not found');
                setCameraMode(false);
                return;
            }

            // Set the stream
            videoElement.srcObject = stream;
            
            // Wait for video metadata. If it is already available, waiting for
            // a new event would leave the modal stuck on "Starting camera...".
            await new Promise((resolve, reject) => {
                if (videoElement.readyState >= HTMLMediaElement.HAVE_METADATA) {
                    resolve();
                    return;
                }

                videoElement.onloadedmetadata = () => {
                    resolve();
                };
                videoElement.onerror = () => {
                    reject(new Error('Video loading error'));
                };
                // Timeout after 5 seconds
                setTimeout(() => reject(new Error('Video loading timeout')), 5000);
            });

            // Play the video
            await videoElement.play();
            
            if (isMountedRef.current) {
                setIsCameraReady(true);
                console.log('Camera is ready!');
            }
        } catch (err) {
            console.error('Camera error:', err);
            if (isMountedRef.current) {
                setCameraError('Unable to access camera. Please check permissions.');
                setCameraMode(false);
                setIsCameraReady(false);
                // Fallback to file upload
                if (fileInputRef.current) {
                    fileInputRef.current.click();
                }
            }
        }
    };

    // Capture photo from camera
    const capturePhoto = () => {
        if (!isCameraReady) {
            setCameraError('Camera is not ready yet. Please wait.');
            return;
        }

        if (videoRef.current && canvasRef.current) {
            const video = videoRef.current;
            const canvas = canvasRef.current;
            
            canvas.width = video.videoWidth || 640;
            canvas.height = video.videoHeight || 480;
            
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            
            canvas.toBlob((blob) => {
                if (blob && isMountedRef.current) {
                    const file = new File([blob], `camera-photo-${Date.now()}.jpg`, { type: 'image/jpeg' });
                    handleProfilePhotoUpload(file);
                }
            }, 'image/jpeg', 0.95);
        }
    };

    const handleRemoveProfilePhoto = async () => {
        try {
            setLoading(true);
            setError('');
            setSuccessMessage('');
            const formData = new FormData();
            formData.append('removeProfilePhoto', 'true');
            const response = await updateCounselorProfile(formData);
            if (!response.data?.success) {
                throw new Error(response.data?.message || 'Failed to remove profile photo');
            }
            const profilePhotoUrl = getDefaultAvatarUrl({ gender: counselor?.gender, age: calculateAgeFromDateOfBirth(counselor?.dateOfBirth), seed: counselor?._id });
            setCounselor(prev => ({ ...prev, profilePhoto: null, profilePhotoUrl }));
            setEditedData(prev => ({ ...prev, profilePhoto: null, profilePhotoUrl }));
            setSuccessMessage('Profile photo removed');
            window.dispatchEvent(new CustomEvent('profile-updated', { detail: { role: 'counselor' } }));
            setTimeout(() => setSuccessMessage(''), 3000);
            closePhotoModal();
        } catch (removeError) {
            setError(removeError.response?.data?.message || removeError.message || 'Failed to remove profile photo. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    // Language handlers
    const handleAddLanguage = () => {
        if (newLanguage.trim() && !editedData.languages.includes(newLanguage.trim())) {
            setEditedData(prev => ({
                ...prev,
                languages: [...prev.languages, newLanguage.trim()]
            }));
            setNewLanguage('');
        }
    };

    const handleRemoveLanguage = (languageToRemove) => {
        setEditedData(prev => ({
            ...prev,
            languages: prev.languages.filter(lang => lang !== languageToRemove)
        }));
    };

    // Specialization handlers
    const handleAddSpecialization = async () => {
        setSpecializationError('');
        let selected = newSpecialization;
        if (selected === 'Other') {
            if (!customSpecialization.trim()) { setSpecializationError('Please enter your specialization'); return; }
            setAddingSpecialization(true);
            try { selected = customSpecialization.trim().replace(/\s+/g, ' '); }
            catch (error) { setSpecializationError(error.response?.data?.message || 'Could not add specialization. Please try again.'); return; }
            finally { setAddingSpecialization(false); }
        }
        if (selected.trim() && !editedData.specialization.some(value => value.toLowerCase() === selected.trim().toLowerCase())) {
            setEditedData(prev => ({
                ...prev,
                specialization: [...prev.specialization, selected.trim()]
            }));
        }
        setNewSpecialization('');
        setCustomSpecialization('');
    };

    const handleRemoveSpecialization = (specToRemove) => {
        setEditedData(prev => ({
            ...prev,
            specialization: prev.specialization.filter(spec => spec !== specToRemove)
        }));
    };

    // Consultation Mode handlers
    const handleAddConsultationMode = () => {
        const modes = ['online', 'offline', 'both'];
        if (newConsultationMode && modes.includes(newConsultationMode) && !editedData.consultationMode.includes(newConsultationMode)) {
            setEditedData(prev => ({
                ...prev,
                consultationMode: [...prev.consultationMode, newConsultationMode]
            }));
            setNewConsultationMode('');
        }
    };

    const handleRemoveConsultationMode = (modeToRemove) => {
        setEditedData(prev => ({
            ...prev,
            consultationMode: prev.consultationMode.filter(mode => mode !== modeToRemove)
        }));
    };

    // Certification handlers
    const handleSelectCertificationDocument = (documentName) => {
        setNewCertification(prev => ({
            ...prev,
            name: documentName
        }));
    };

    const handleAddCertification = () => {
        if ((editedData.certifications || []).length >= MAX_CERTIFICATION_DOCUMENTS) {
            setError(`You can upload a maximum of ${MAX_CERTIFICATION_DOCUMENTS} verification documents.`);
            setTimeout(() => setError(''), 3000);
            return;
        }

        if (!newCertification.name.trim()) {
            setError('Please select a document type.');
            setTimeout(() => setError(''), 3000);
            return;
        }

        if (!newCertification.document) {
            setError('Please upload the selected document file.');
            setTimeout(() => setError(''), 3000);
            return;
        }

            const newCert = {
                _id: `temp_${Date.now()}`,
                name: newCertification.name,
                document: newCertification.document,
                documentName: newCertification.documentName,
                documentUrl: newCertification.document ? URL.createObjectURL(newCertification.document) : '',
                issueDate: newCertification.issueDate,
                expiryDate: newCertification.expiryDate,
                issuedBy: newCertification.issuedBy
            };

            setEditedData(prev => ({
                ...prev,
                certifications: [...prev.certifications, newCert]
            }));

            setNewCertification({
                name: '',
                issueDate: '',
                expiryDate: '',
                issuedBy: '',
                document: null,
                documentName: ''
            });
    };

    const handleRemoveCertification = (certId) => {
        setEditedData(prev => ({
            ...prev,
            certifications: prev.certifications.filter(cert => cert._id !== certId)
        }));
    };

    const handleCertificationInputChange = (field, value) => {
        setNewCertification(prev => ({
            ...prev,
            [field]: value
        }));
    };

    const handleDocumentUpload = (certId, file) => {
        if (file) {
            const updatedCerts = editedData.certifications.map(cert => {
                if (cert._id === certId) {
                    return {
                        ...cert,
                        document: file,
                        documentName: file.name,
                        documentUrl: URL.createObjectURL(file)
                    };
                }
                return cert;
            });

            setEditedData(prev => ({
                ...prev,
                certifications: updatedCerts
            }));
        }
    };

    const handleNewDocumentUpload = (file) => {
        if (file) {
            setNewCertification(prev => ({
                ...prev,
                document: file,
                documentName: file.name
            }));
        }
    };

    const handleRemoveDocument = (certId) => {
        const updatedCerts = editedData.certifications.map(cert => {
            if (cert._id === certId) {
                return {
                    ...cert,
                    document: null,
                    documentName: '',
                    documentUrl: ''
                };
            }
            return cert;
        });

        setEditedData(prev => ({
            ...prev,
            certifications: updatedCerts
        }));
    };

    // Profile-change OTP helpers
    const authHeaders = () => {
      const token =
        localStorage.getItem("accessToken") || localStorage.getItem("token");
      return token ? { Authorization: `Bearer ${token}` } : {};
    };

    const isEmailDirty = () =>
      String(editedData?.email || "").trim().toLowerCase() !==
      String(counselor?.email || "").trim().toLowerCase();
    const getCompletePhoneNumber = () => {
      const localNumber = String(phoneLocalNumber || '').replace(/\D/g, '');
      if (!localNumber) return '';
      const country = PHONE_COUNTRIES.find(({ code }) => code === phoneCountry) || PHONE_COUNTRIES[0];
      return `${country.dial}${localNumber}`;
    };
    const emailReady =
      !isEmailDirty() ||
      (emailChange.verified &&
        emailChange.verifiedValue ===
          String(editedData?.email || "").trim().toLowerCase());
    const sendChangeOtp = async (field) => {
      const setState = field === "email" ? setEmailChange : setPhoneChange;
      const newValue =
        field === "email"
          ? String(editedData.email || "").trim().toLowerCase()
          : getCompletePhoneNumber().replace(/\D/g, "");
      setState((s) => ({ ...s, sending: true, error: "" }));
      try {
        const res = await axios.post(
          `${API_BASE_URL}/api/auth/profile-change/send-otp`,
          { field, newValue },
          { headers: authHeaders() },
        );
        if (res.data?.success) {
          setState({
            sending: false,
            sent: true,
            verifying: false,
            verified: false,
            verifiedValue: null,
            otp: "",
            error: "",
          });
          setSuccessMessage(res.data.message || "OTP sent");
          setTimeout(() => setSuccessMessage(""), 3000);
        } else {
          throw new Error(res.data?.message || "Failed to send OTP");
        }
      } catch (err) {
        const msg = err.response?.data?.message || err.message;
        setState((s) => ({ ...s, sending: false, error: msg }));
        setError(msg);
      }
    };

    const verifyChangeOtp = async (field) => {
      const setState = field === "email" ? setEmailChange : setPhoneChange;
      const state = field === "email" ? emailChange : phoneChange;
      const newValue =
        field === "email"
          ? String(editedData.email || "").trim().toLowerCase()
          : getCompletePhoneNumber().replace(/\D/g, "");
      if (!state.otp || state.otp.length < 4) {
        setState((s) => ({ ...s, error: "Enter the OTP first" }));
        return;
      }
      setState((s) => ({ ...s, verifying: true, error: "" }));
      try {
        const res = await axios.post(
          `${API_BASE_URL}/api/auth/profile-change/verify-otp`,
          { field, newValue, otp: state.otp },
          { headers: authHeaders() },
        );
        if (res.data?.success) {
          setState({
            sending: false,
            sent: false,
            verifying: false,
            verified: true,
            verifiedValue: newValue,
            otp: "",
            error: "",
          });
          setSuccessMessage(
            `${field === "email" ? "Email" : "Phone"} verified`,
          );
          setTimeout(() => setSuccessMessage(""), 3000);
        } else {
          throw new Error(res.data?.message || "Verification failed");
        }
      } catch (err) {
        const msg = err.response?.data?.message || err.message;
        setState((s) => ({ ...s, verifying: false, error: msg }));
        setError(msg);
      }
    };

    useEffect(() => {
      if (
        emailChange.verified &&
        emailChange.verifiedValue !==
          String(editedData?.email || "").trim().toLowerCase()
      ) {
        setEmailChange(blankChange);
      }
    }, [editedData?.email]);

    useEffect(() => {
      if (
        phoneChange.verified &&
        phoneChange.verifiedValue !==
          getCompletePhoneNumber().replace(/\D/g, "")
      ) {
        setPhoneChange(blankChange);
      }
    }, [phoneCountry, phoneLocalNumber]);

    useEffect(() => {
      if (!isEditing) {
        setEmailChange(blankChange);
        setPhoneChange(blankChange);
      }
    }, [isEditing]);

    const handleSave = async () => {
        const phoneDial = (PHONE_COUNTRIES.find(({ code }) => code === phoneCountry) || PHONE_COUNTRIES[0]).dial;
        if (!getLocalPhoneLengths(phoneDial).includes(String(phoneLocalNumber || '').replace(/\D/g, '').length)) {
            setError('Enter a valid phone number for the selected country.');
            return;
        }
        if (customEducation && !editedData.education.trim()) {
            setError('Enter your degree or certification.');
            return;
        }
        try {
            setLoading(true);
            setError('');
            setSuccessMessage('');

            const formData = new FormData();

            formData.append('fullName', editedData.fullName);
            formData.append('email', editedData.email);
            formData.append('phoneNumber', getCompletePhoneNumber());
            const selectedPhoneCountry =
                PHONE_COUNTRIES.find(({ code }) => code === phoneCountry) || PHONE_COUNTRIES[0];
            formData.append('phoneCountryCode', selectedPhoneCountry.dial);
            formData.append('qualification', editedData.education);
            const consultationCurrency = currencyForCountry(editedData.address?.country);
            if (!validFee(editedData.consultationFee, consultationCurrency)) throw new Error('Enter a valid session fee for your profile country.');
            formData.append('consultationFee', Number(editedData.consultationFee));
            formData.append('sessionMinutes', editedData.sessionMinutes);
            const otherPrice = String(editedData.otherDurationPrice ?? '').trim();
            if (otherPrice && (!validFee(otherPrice, consultationCurrency) || Number(otherPrice) <= 0)) throw new Error(`Enter a price above zero for ${otherMinutes(editedData.sessionMinutes)} minutes, or leave it empty.`);
            formData.append('freeSessionEnabled', Boolean(editedData.freeSessionEnabled));
            formData.append('otherDurationPrice', otherPrice);
            formData.append('consultationCurrency', consultationCurrency);
            formData.append('experience', editedData.experience.toString());
            formData.append('location', editedData.location);
            formData.append('aboutMe', editedData.aboutMe);
            formData.append('education', editedData.education);

            if (editedData.dateOfBirth) {
                const calculatedAge = calculateAgeFromDateOfBirth(editedData.dateOfBirth);
                formData.append('dateOfBirth', String(editedData.dateOfBirth).split('T')[0]);
                if (calculatedAge !== null) formData.append('age', calculatedAge.toString());
            }
            if (editedData.gender) formData.append('gender', editedData.gender);

            if (editedData.address) {
                formData.append('address', JSON.stringify({
                    line1: editedData.address.line1 || '',
                    line2: editedData.address.line2 || '',
                    city: editedData.address.city || '',
                    state: editedData.address.state || '',
                    pincode: editedData.address.pincode || '',
                    country: editedData.address.country || 'India',
                }));
            }

            if (editedData.emergencyContact) {
                formData.append('emergencyContact', JSON.stringify({
                    name: editedData.emergencyContact.name || '',
                    relation: editedData.emergencyContact.relation || '',
                    phone: editedData.emergencyContact.phone || '',
                }));
            }

            formData.append('languages', JSON.stringify(compactTextArray(editedData.languages)));
            formData.append('specialization', JSON.stringify(compactTextArray(editedData.specialization)));
            formData.append('consultationMode', JSON.stringify(compactTextArray(editedData.consultationMode)));

            if (editedData.profilePhoto instanceof File) {
                formData.append('profilePhoto', editedData.profilePhoto);
            }

            const certificationPayload = (editedData.certifications || []).map((cert) => ({
                name: cert.name || '',
                issuedBy: cert.issuedBy || '',
                issueDate: toFormDate(cert.issueDate) || null,
                expiryDate: toFormDate(cert.expiryDate) || null,
                ...(cert._id && !String(cert._id).startsWith('temp_') ? { _id: String(cert._id) } : {}),
                ...(cert.documentUrl && !cert.document ? {
                    documentUrl: cert.documentUrl,
                    documentName: cert.documentName || '',
                    documentPublicId: cert.documentPublicId || null,
                } : {}),
            }));
            formData.append('certifications', JSON.stringify(certificationPayload));

            (editedData.certifications || []).forEach((cert, index) => {
                if (cert.document instanceof File) {
                    formData.append(`certifications[${index}][document]`, cert.document);
                }
            });

            const response = await updateCounselorProfile(formData);

            if (response.data.success) {
                setSuccessMessage('Profile updated successfully!');
                await fetchCounselorProfile();
                window.dispatchEvent(
                    new CustomEvent('profile-updated', { detail: { role: 'counselor' } }),
                );
                setIsEditing(false);
                onSaved?.();

                setTimeout(() => {
                    setSuccessMessage('');
                }, 3000);
            } else {
                setError(response.data.message || 'Failed to update profile');
            }
        } catch (err) {
            console.error('Error updating profile:', err);
            setError(err.response?.data?.message || err.response?.data?.error || err.message || 'Failed to update profile');

            setTimeout(() => {
                setError('');
            }, 3000);
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = () => {
        setEditedData(counselor);
        const phoneParts = splitPhoneNumber(formatPhoneWithCountryCode(counselor.phoneNumber, counselor.phoneCountryCode));
        setPhoneCountry(phoneParts.countryCode);
        setPhoneLocalNumber(phoneParts.localNumber);
        setNewLanguage('');
        setNewSpecialization('');
        setNewConsultationMode('');
        setNewCertification({
            name: '',
            issueDate: '',
            expiryDate: '',
            issuedBy: '',
            document: null,
            documentName: ''
        });
        setIsEditing(false);
        setError('');
        setSuccessMessage('');
        closePhotoModal();
        onRequestClose?.();
    };

    const formatDate = (dateString) => {
        if (!dateString) return 'Not specified';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    };

    const counselorAge = calculateAgeFromDateOfBirth(counselor?.dateOfBirth);
    const editedCounselorAge = calculateAgeFromDateOfBirth(editedData?.dateOfBirth);

    const completionPreview = useProfileCompletion(counselor?.profileCompletion, {
        ...editedData,
        role: 'counsellor',
        phoneNumber: getCompletePhoneNumber(),
        phoneCountryCode: (PHONE_COUNTRIES.find(({ code }) => code === phoneCountry) || PHONE_COUNTRIES[0]).dial,
        profilePhoto: editedData.profilePhoto instanceof File ? 'pending-upload' :
            (isPreviewAvatarUrl(editedData.profilePhotoUrl) ? null : editedData.profilePhotoUrl),
        certifications: (editedData.certifications || []).map((cert) => ({
            ...cert, documentUrl: cert.document instanceof File ? 'pending-upload' : cert.documentUrl,
        })),
    }, isEditing);

    // Single Photo Modal with Camera Support
    const PhotoUploadModal = () => {
        if (showAvatarBuilder) return <AvatarBuilder userName="consultant" onSelect={handleAvatarSelect} onClose={() => setShowAvatarBuilder(false)} />;
        if (!showPhotoModal) return null;

        return (
            <div className={`${COUNSELOR_PROFILE_CLASS}__modal-overlay`} onClick={closePhotoModal}>
                <div className={`${COUNSELOR_PROFILE_CLASS}__modal-content ${cameraMode ? COUNSELOR_PROFILE_CLASS + '__modal-content--camera' : ''}`} onClick={(e) => e.stopPropagation()}>
                    <div className={`${COUNSELOR_PROFILE_CLASS}__modal-header`}>
                        <h3>{cameraMode ? 'Take Photo' : 'Update Profile Photo'}</h3>
                        <button 
                            type="button"
                            className={`${COUNSELOR_PROFILE_CLASS}__modal-close`}
                            onClick={closePhotoModal}
                            aria-label="Close photo dialog"
                        >
                            ✕
                        </button>
                    </div>
                    
                    <div className={`${COUNSELOR_PROFILE_CLASS}__modal-body`}>
                        {cameraMode ? (
                            // Camera View
                            <>
                                {cameraError ? (
                                    <div className={`${COUNSELOR_PROFILE_CLASS}__camera-error`}>
                                        <p>{cameraError}</p>
                                        <button
                                            onClick={() => {
                                                setCameraError('');
                                                startCamera();
                                            }}
                                            className={`${COUNSELOR_PROFILE_CLASS}__btn ${COUNSELOR_PROFILE_CLASS}__btn--retry`}
                                        >
                                            Retry
                                        </button>
                                    </div>
                                ) : (
                                    <>
                                        <div className={`${COUNSELOR_PROFILE_CLASS}__camera-container`}>
                                            <video
                                                ref={videoRef}
                                                className={`${COUNSELOR_PROFILE_CLASS}__camera-video`}
                                                autoPlay
                                                playsInline
                                                muted
                                            />
                                            <canvas ref={canvasRef} style={{ display: 'none' }} />
                                            {!isCameraReady && (
                                                <div className={`${COUNSELOR_PROFILE_CLASS}__camera-loading`}>
                                                    <span>Starting camera...</span>
                                                </div>
                                            )}
                                        </div>
                                        <div className={`${COUNSELOR_PROFILE_CLASS}__camera-actions`}>
                                            <button
                                                onClick={capturePhoto}
                                                className={`${COUNSELOR_PROFILE_CLASS}__capture-btn`}
                                                disabled={!isCameraReady}
                                            >
                                                <span className={`${COUNSELOR_PROFILE_CLASS}__capture-icon`}>📸</span>
                                                Capture
                                            </button>
                                            <button
                                                onClick={() => {
                                                    stopCamera();
                                                    setCameraMode(false);
                                                    setCameraError('');
                                                    setIsCameraReady(false);
                                                }}
                                                className={`${COUNSELOR_PROFILE_CLASS}__btn ${COUNSELOR_PROFILE_CLASS}__btn--cancel`}
                                            >
                                                Back
                                            </button>
                                        </div>
                                    </>
                                )}
                            </>
                        ) : (
                            // Photo Options View
                            <>
                                <div className={`${COUNSELOR_PROFILE_CLASS}__modal-preview`}>
                                    {editedData?.profilePhotoUrl && editedData.profilePhotoUrl !== 'https://via.placeholder.com/150x150?text=Profile' ? (
                                        <img 
                                            src={editedData.profilePhotoUrl} 
                                            alt="Profile Preview" 
                                            className={`${COUNSELOR_PROFILE_CLASS}__modal-preview-img`}
                                        />
                                    ) : (
                                        <div className={`${COUNSELOR_PROFILE_CLASS}__modal-preview-placeholder`}>
                                            <span>No Photo</span>
                                        </div>
                                    )}
                                </div>

                                <div className={`${COUNSELOR_PROFILE_CLASS}__modal-options`}>
                                    <button
                                        onClick={() => fileInputRef.current?.click()}
                                        className={`${COUNSELOR_PROFILE_CLASS}__modal-option-btn`}
                                    >
                                        <span className={`${COUNSELOR_PROFILE_CLASS}__modal-option-icon`}>📁</span>
                                        <div>
                                            <div className={`${COUNSELOR_PROFILE_CLASS}__modal-option-title`}>Upload from Computer</div>
                                            <div className={`${COUNSELOR_PROFILE_CLASS}__modal-option-desc`}>Select an image from your device</div>
                                        </div>
                                    </button>

                                    <button
                                        onClick={startCamera}
                                        className={`${COUNSELOR_PROFILE_CLASS}__modal-option-btn`}
                                    >
                                        <span className={`${COUNSELOR_PROFILE_CLASS}__modal-option-icon`}>📸</span>
                                        <div>
                                            <div className={`${COUNSELOR_PROFILE_CLASS}__modal-option-title`}>Take Photo with Camera</div>
                                            <div className={`${COUNSELOR_PROFILE_CLASS}__modal-option-desc`}>Capture a new photo using your camera</div>
                                        </div>
                                    </button>

                                    <button
                                        onClick={() => { closePhotoModal(); setShowAvatarBuilder(true); }}
                                        className={`${COUNSELOR_PROFILE_CLASS}__modal-option-btn`}
                                    >
                                        <span className={`${COUNSELOR_PROFILE_CLASS}__modal-option-icon`}>🙂</span>
                                        <div>
                                            <div className={`${COUNSELOR_PROFILE_CLASS}__modal-option-title`}>Create Avatar</div>
                                            <div className={`${COUNSELOR_PROFILE_CLASS}__modal-option-desc`}>Choose or generate an avatar</div>
                                        </div>
                                    </button>

                                    {editedData.profilePhotoUrl !== 'https://via.placeholder.com/150x150?text=Profile' && (
                                        <button
                                            onClick={handleRemoveProfilePhoto}
                                            className={`${COUNSELOR_PROFILE_CLASS}__modal-option-btn ${COUNSELOR_PROFILE_CLASS}__modal-option-btn--danger`}
                                        >
                                            <span className={`${COUNSELOR_PROFILE_CLASS}__modal-option-icon`}>🗑️</span>
                                            <div>
                                                <div className={`${COUNSELOR_PROFILE_CLASS}__modal-option-title`}>Remove Photo</div>
                                                <div className={`${COUNSELOR_PROFILE_CLASS}__modal-option-desc`}>Remove your current profile photo</div>
                                            </div>
                                        </button>
                                    )}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    if (!profileLoaded) {
        return <div className="counselor-profile-reference" aria-busy="true"><header className="counselor-profile-reference__title portal-page-header"><h1>{t('profile.title')}</h1></header><p role="status" style={{ padding: '24px' }}>{t('loading')}</p></div>;
    }

    if (error && !counselor._id) {
        return <div className="counselor-profile-reference"><header className="counselor-profile-reference__title portal-page-header"><h1>{t('profile.title')}</h1></header><p role="alert" style={{ padding: '24px' }}>{error}</p></div>;
    }

    if (!isEditing) {
        const specializations = counselor?.specialization || [];
        const languages = counselor?.languages || [];
        const modes = counselor?.consultationMode || [];
        const certifications = counselor?.certifications || [];
        const addressText = counselor?.address
            ? [counselor.address.street, counselor.address.city, counselor.address.state]
                .filter(Boolean)
                .join(', ')
            : '';
        const locationText = counselor?.location?.city ||
            [counselor?.city, counselor?.state].filter(Boolean).join(', ');

        return (
            <div className="counselor-profile-reference">
                <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    onChange={handleFileUpload}
                    style={{ display: 'none' }}
                />
                {PhotoUploadModal()}
                <header className="counselor-profile-reference__title portal-page-header"><h1>{t('profile.title')}</h1></header>

                {successMessage && <div className={`${COUNSELOR_PROFILE_CLASS}__alert ${COUNSELOR_PROFILE_CLASS}__alert--success`}>{successMessage}</div>}
                {error && <div className={`${COUNSELOR_PROFILE_CLASS}__alert ${COUNSELOR_PROFILE_CLASS}__alert--error`}>{error}</div>}

                <div className="counselor-profile-reference__grid">
                    <aside className="counselor-profile-reference__left">
                        <section className="counselor-profile-identity-card">
                            <div className="counselor-profile-reference__photo">
                                {(profileLoaded ? editedData?.profilePhotoUrl : currentPhoto) && (profileLoaded ? editedData?.profilePhotoUrl : currentPhoto) !== 'https://via.placeholder.com/150x150?text=Profile'
                                    ? <img src={profileLoaded ? editedData.profilePhotoUrl : currentPhoto} alt={counselor?.fullName || currentName || 'Profile'} />
                                    : profileLoaded && <span>{(counselor?.fullName || currentName)?.charAt(0) || ''}</span>}
                            </div>
                            <h2>{counselor?.fullName || currentName || (loading ? t('loading') : t('not_specified'))} <FaCheckCircle /></h2>
                           
                            <div className="counselor-profile-reference__tags">
                                {(specializations.length ? specializations : [t('not_specified')]).slice(0, 3).map((item) => <span key={item}>{item}</span>)}
                            </div>
                            <button type="button" onClick={() => setIsEditing(true)}><FaPencilAlt /> {t('profile.editProfile')}</button>
                        </section>

                        <section className="counselor-profile-stats-card">
                            <div><FaStar /><strong>{(Math.round((counselor?.rating || 0) * 10) / 10).toFixed(1)}</strong><span>{t('rating')}</span></div>
                            <div><FaVideo /><strong>{counselor?.totalSessions || 0}</strong><span>{t('sessions')}</span></div>
                            <div><FaUserFriends /><strong>{counselor?.activeClients || 0}</strong><span>{t('active_clients')}</span></div>
                            <div><FaBriefcase /><strong>{counselor?.experience || 0}y</strong><span>{t('experience')}</span></div>
                        </section>

                        <ProfileCompletion {...completionPreview} />
                    </aside>

                    <main className="counselor-profile-reference__right">
                        <section className="counselor-profile-details-card">
                            {[
                                [<FaBriefcase />, 'Session fee', counselor?.consultationFee != null ? `${formatFee(counselor.consultationFee, feeCurrency(counselor))} / ${providerMinutes(counselor)} min` : t('not_specified')],
                                [<FaCalendarAlt />, t('age'), counselorAge ?? t('not_specified')],
                                [<FaUser />, t('gender'), counselor?.gender || t('not_specified')],
                                [<FaEnvelope />, t('email'), counselor?.email || t('not_specified')],
                                [<FaPhoneAlt />, t('phone'), formatPhoneWithCountryCode(counselor?.phoneNumber || counselor?.phone, counselor?.phoneCountryCode) || t('not_specified')],
                                [<FaMapMarkerAlt />, t('location'), locationText || t('not_specified')],
                                [<FaHome />, t('address'), addressText || t('not_specified')],
                            ].map(([icon, label, value]) => (
                                <div key={label}><i>{icon}</i><span>{label}<strong>{value}</strong></span></div>
                            ))}
                        </section>

                        <section className="counselor-profile-about-card">
                            <h2>{t('about_me')}</h2>
                            <p>{counselor?.aboutMe || t('profile.noBioProvided')}</p>
                        </section>

                        <div className="counselor-profile-mini-grid">
                            <section><i><FaGraduationCap /></i><span>{t('education')}<strong>{counselor?.education || t('not_specified')}</strong></span></section>
                            <section><i><FaBriefcase /></i><span>{t('experience')}<strong>{counselor?.experience || 0} {t('years')}</strong></span></section>
                            <section className="modes"><span>{t('consultation_mode')}</span><div>{(modes.length ? modes : [t('not_specified')]).map((mode) => <b key={mode}><FaWifi /> {mode}</b>)}</div></section>
                            <section className="languages"><span>{t('profile.languagesSpoken')}</span><div>{(languages.length ? languages : [t('not_specified')]).map((language) => <b key={language}>{language}</b>)}</div></section>
                        </div>

                        <section className="counselor-profile-specializations-card">
                            <h2>{t('profile.specializations')}</h2>
                            <div>{(specializations.length ? specializations : [t('not_specified')]).map((item) => <span key={item}>{item}</span>)}</div>
                        </section>

                        <section className="counselor-profile-certificates-card">
                            <h2>{t('profile.licensesCertificates')}</h2>
                            {certifications.length ? certifications.map((cert) => (
                                <article key={cert._id || cert.name}>
                                    <i><FaCheckCircle /></i>
                                    <div>
                                        <strong>{cert.name}</strong>
                                        <span>{t('profile.issuedBy')}: {cert.issuedBy || t('not_specified')}</span>
                                        <small>{t('profile.issueDate')}: {formatDate(cert.issueDate)}<br />{t('profile.expiryDate')}: {formatDate(cert.expiryDate)}</small>
                                    </div>
                                </article>
                            )) : <p>{t('profile.noCertificatesAdded')}</p>}
                        </section>
                    </main>
                </div>
            </div>
        );
    }

    return (
        <div className={COUNSELOR_PROFILE_CLASS}>
            <ProfileCompletion {...completionPreview} />
            {/* Hidden file input */}
            <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
            />

            {/* Single Photo Modal */}
            {/* Call the local renderer directly. A nested component would be
                remounted after camera state updates, clearing its stream. */}
            {PhotoUploadModal()}

            {/* Success/Error Messages */}
            {successMessage && (
                <div className={`${COUNSELOR_PROFILE_CLASS}__alert ${COUNSELOR_PROFILE_CLASS}__alert--success`}>
                    {successMessage}
                </div>
            )}
            {error && (
                <div className={`${COUNSELOR_PROFILE_CLASS}__alert ${COUNSELOR_PROFILE_CLASS}__alert--error`}>
                    {error}
                </div>
            )}

            {/* Header Section */}
            <div className={`${COUNSELOR_PROFILE_CLASS}__header`}>
                <div className={`${COUNSELOR_PROFILE_CLASS}__avatar-wrapper`}>
                    <div className={`${COUNSELOR_PROFILE_CLASS}__profile-photo-container`}>
                        {editedData?.profilePhotoUrl && editedData.profilePhotoUrl !== 'https://via.placeholder.com/150x150?text=Profile' ? (
                            <img
                                src={editedData.profilePhotoUrl}
                                alt={editedData.fullName || 'Profile'}
                                className={`${COUNSELOR_PROFILE_CLASS}__profile-photo`}
                                onError={(e) => {
                                    e.target.onerror = null;
                                    e.target.src = 'https://via.placeholder.com/150x150?text=Profile';
                                }}
                            />
                        ) : (
                            <div className={`${COUNSELOR_PROFILE_CLASS}__avatar`}>
                                {counselor?.fullName?.charAt(0) || 'C'}
                            </div>
                        )}

                        {isEditing && (
                            <div 
                                className={`${COUNSELOR_PROFILE_CLASS}__photo-edit-overlay`}
                                onClick={() => setShowPhotoModal(true)}
                            >
                                <div className={`${COUNSELOR_PROFILE_CLASS}__edit-icon`}>
                                    ✏️
                                </div>
                                <span className={`${COUNSELOR_PROFILE_CLASS}__edit-text`}>Change Photo</span>
                            </div>
                        )}
                    </div>

                    <div className={`${COUNSELOR_PROFILE_CLASS}__unique-code`}>
                        <span className={`${COUNSELOR_PROFILE_CLASS}__unique-code-label`}>
                            {t('counselor_code')}:
                        </span>
                        <span className={`${COUNSELOR_PROFILE_CLASS}__unique-code-value`}>
                            {counselor?.uniqueCode || t('not_assigned')}
                        </span>
                    </div>
                </div>

                <div className={`${COUNSELOR_PROFILE_CLASS}__header-info`}>
                    <h1 className={`${COUNSELOR_PROFILE_CLASS}__name`}>
                        {isEditing ? (
                            <input
                                type="text"
                                value={editedData.fullName || ''}
                                onChange={(e) => handleInputChange('fullName', e.target.value)}
                                className={`${COUNSELOR_PROFILE_CLASS}__input`}
                            />
                        ) : (
                            counselor?.fullName
                        )}
                    </h1>
                    <p className={`${COUNSELOR_PROFILE_CLASS}__specialization`}>
                        {isEditing ? (
                            <div className={`${COUNSELOR_PROFILE_CLASS}__specialization-input`}>
                                <div className={`${COUNSELOR_PROFILE_CLASS}__specialization-list`}>
                                    {editedData.specialization.map((spec, index) => (
                                        <span key={index} className={`${COUNSELOR_PROFILE_CLASS}__specialization-tag`}>
                                            {spec}
                                            <button
                                                onClick={() => handleRemoveSpecialization(spec)}
                                                className={`${COUNSELOR_PROFILE_CLASS}__remove-spec-btn`}
                                            >
                                                ✕
                                            </button>
                                        </span>
                                    ))}
                                </div>
                                <div className={`${COUNSELOR_PROFILE_CLASS}__add-spec-section`}>
                                    <select
                                        value={newSpecialization}
                                        onChange={(e) => setNewSpecialization(e.target.value)}
                                        className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                    >
                                        <option value="">Select specialization</option>
                                        {specializationOptions
                                            .filter((option) => !editedData.specialization.includes(option))
                                            .map((option) => (
                                                <option key={option} value={option}>{option}</option>
                                            ))}
                                        <option value="Other">Other</option>
                                    </select>
                                    {newSpecialization === 'Other' && <input type="text" value={customSpecialization} onChange={(e) => setCustomSpecialization(e.target.value)} className={`${COUNSELOR_PROFILE_CLASS}__input`} placeholder="Enter your specialization" maxLength={100} aria-label="Your specialization" />}
                                    <button
                                        type="button"
                                        onClick={handleAddSpecialization}
                                        className={`${COUNSELOR_PROFILE_CLASS}__add-btn`}
                                        disabled={!newSpecialization || addingSpecialization || (newSpecialization === 'Other' && !customSpecialization.trim())}
                                    >
                                        + {t('add')}
                                    </button>
                                </div>
                                {specializationError && <span role="alert">{specializationError}</span>}
                            </div>
                        ) : (
                            counselor?.specialization?.join(', ') || 'Not specified'
                        )}
                    </p>
                    <div className={`${COUNSELOR_PROFILE_CLASS}__stats`}>
                        <div className={`${COUNSELOR_PROFILE_CLASS}__stat`}>
                            <span className={`${COUNSELOR_PROFILE_CLASS}__stat-value`}>
                                {(Math.round((counselor?.rating || 0) * 10) / 10).toFixed(1)} ★
                            </span>
                            <span className={`${COUNSELOR_PROFILE_CLASS}__stat-label`}>
                                {t('rating')}
                            </span>
                        </div>
                        <div className={`${COUNSELOR_PROFILE_CLASS}__stat`}>
                            <span className={`${COUNSELOR_PROFILE_CLASS}__stat-value`}>
                                {counselor?.totalSessions || 0}
                            </span>
                            <span className={`${COUNSELOR_PROFILE_CLASS}__stat-label`}>{t('sessions')}</span>
                        </div>
                        <div className={`${COUNSELOR_PROFILE_CLASS}__stat`}>
                            <span className={`${COUNSELOR_PROFILE_CLASS}__stat-value`}>
                                {counselor?.activeClients || 0}
                            </span>
                            <span className={`${COUNSELOR_PROFILE_CLASS}__stat-label`}>{t('active_clients')}</span>
                        </div>
                    </div>
                </div>
                <div className={`${COUNSELOR_PROFILE_CLASS}__actions`}>
                    {!isEditing ? (
                        <>
                            <button
                                onClick={handleUpdateLocation}
                                className={`${COUNSELOR_PROFILE_CLASS}__btn ${COUNSELOR_PROFILE_CLASS}__btn--location`}
                                disabled={loading || isUpdatingLocation}
                            >
                                {isUpdatingLocation ? (
                                    <>
                                        <span className={`${COUNSELOR_PROFILE_CLASS}__btn-spinner`} />
                                        {t('updating')}
                                    </>
                                ) : (
                                    <>📍 {t('update_location')}</>
                                )}
                            </button>
                            <button
                                onClick={() => setIsEditing(true)}
                                className={`${COUNSELOR_PROFILE_CLASS}__btn ${COUNSELOR_PROFILE_CLASS}__btn--edit`}
                                disabled={loading}
                            >
                                {t('edit_profile')}
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                onClick={handleSave}
                                className={`${COUNSELOR_PROFILE_CLASS}__btn ${COUNSELOR_PROFILE_CLASS}__btn--save`}
                                disabled={loading || !emailReady}
                            >
                                {loading ? t('saving') : t('save_changes')}
                            </button>
                            <button
                                onClick={handleCancel}
                                className={`${COUNSELOR_PROFILE_CLASS}__btn ${COUNSELOR_PROFILE_CLASS}__btn--cancel`}
                                disabled={loading}
                            >
                                {t('cancel')}
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Rest of the content remains same */}
            <div className={`${COUNSELOR_PROFILE_CLASS}__content`}>
                <div className={`${COUNSELOR_PROFILE_CLASS}__left-column`}>
                    {/* Contact Information */}
                    <div className={`${COUNSELOR_PROFILE_CLASS}__card`}>
                        <h3 className={`${COUNSELOR_PROFILE_CLASS}__card-title`}>{t('contact_info')}</h3>
                        <div className={`${COUNSELOR_PROFILE_CLASS}__contact-info`}>
                            <div className={`${COUNSELOR_PROFILE_CLASS}__contact-item`}>
                                <span className={`${COUNSELOR_PROFILE_CLASS}__contact-icon`}>📧</span>
                                <div style={{ flex: 1 }}>
                                    <label>{t('email')}</label>
                                    {isEditing ? (
                                        <>
                                            <div className="otp-field-row">
                                                <input
                                                    type="email"
                                                    value={editedData.email || ''}
                                                    onChange={(e) => handleInputChange('email', e.target.value)}
                                                    className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                                />
                                                {isEmailDirty() && !emailChange.verified && (
                                                    <button
                                                        type="button"
                                                        className="otp-verify-btn"
                                                        onClick={() => sendChangeOtp('email')}
                                                        disabled={emailChange.sending}
                                                    >
                                                        {emailChange.sending ? 'Sending…' : emailChange.sent ? 'Resend' : 'Verify'}
                                                    </button>
                                                )}
                                                {emailChange.verified && (
                                                    <span className="otp-verified-badge">✓ Verified</span>
                                                )}
                                            </div>
                                            {isEmailDirty() && emailChange.sent && !emailChange.verified && (
                                                <div className="otp-input-row">
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        maxLength={6}
                                                        placeholder="Enter 6-digit OTP"
                                                        value={emailChange.otp}
                                                        onChange={(e) =>
                                                            setEmailChange((s) => ({
                                                                ...s,
                                                                otp: e.target.value.replace(/\D/g, ''),
                                                            }))
                                                        }
                                                    />
                                                    <button
                                                        type="button"
                                                        className="otp-confirm-btn"
                                                        onClick={() => verifyChangeOtp('email')}
                                                        disabled={emailChange.verifying}
                                                    >
                                                        {emailChange.verifying ? 'Verifying…' : 'Confirm'}
                                                    </button>
                                                </div>
                                            )}
                                            {emailChange.error && (
                                                <div className="otp-error">{emailChange.error}</div>
                                            )}
                                            {isEmailDirty() && !emailChange.verified && !emailChange.sent && (
                                                <div className="otp-hint">
                                                    OTP will be sent to the new email before saving.
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <p>{counselor?.email || 'Not specified'}</p>
                                    )}
                                </div>
                            </div>
                            <div className={`${COUNSELOR_PROFILE_CLASS}__contact-item`}>
                                <span className={`${COUNSELOR_PROFILE_CLASS}__contact-icon`}>📱</span>
                                <div style={{ flex: 1 }}>
                                    <label>{t('phone')}</label>
                                    {isEditing ? (
                                        <div className={`${COUNSELOR_PROFILE_CLASS}__phone-country-field`}>
                                            <select
                                                value={phoneCountry}
                                                onChange={(e) => {
                                                    const dial = (PHONE_COUNTRIES.find(({ code }) => code === e.target.value) || PHONE_COUNTRIES[0]).dial;
                                                    setPhoneCountry(e.target.value);
                                                    setPhoneLocalNumber((previous) => limitPhoneDigits(previous, dial));
                                                }}
                                                className={`${COUNSELOR_PROFILE_CLASS}__input ${COUNSELOR_PROFILE_CLASS}__phone-country-select`}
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
                                                inputMode="numeric"
                                                maxLength={getLocalPhoneMaxLength((PHONE_COUNTRIES.find(({ code }) => code === phoneCountry) || PHONE_COUNTRIES[0]).dial)}
                                                value={phoneLocalNumber}
                                                onChange={(e) => setPhoneLocalNumber(limitPhoneDigits(e.target.value, (PHONE_COUNTRIES.find(({ code }) => code === phoneCountry) || PHONE_COUNTRIES[0]).dial))}
                                                className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                                placeholder="Phone number"
                                            />
                                        </div>
                                    ) : (
                                        <p>{formatPhoneWithCountryCode(counselor?.phoneNumber, counselor?.phoneCountryCode) || 'Not specified'}</p>
                                    )}
                                </div>
                            </div>
                            <div className={`${COUNSELOR_PROFILE_CLASS}__contact-item`}>
                                <span className={`${COUNSELOR_PROFILE_CLASS}__contact-icon`}>📍</span>
                                <div>
                                    <label>{t('location')}</label>
                                    {isEditing ? (
                                        <input
                                            type="text"
                                            value={editedData.location || ''}
                                            onChange={(e) => handleInputChange('location', e.target.value)}
                                            className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                        />
                                    ) : (
                                        <p>{counselor?.location || 'Not specified'}</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Personal Information */}
                    <div className={`${COUNSELOR_PROFILE_CLASS}__card`}>
                        <h3 className={`${COUNSELOR_PROFILE_CLASS}__card-title`}>{t('personal_info')}</h3>
                        <div className={`${COUNSELOR_PROFILE_CLASS}__personal-info`}>
                            <div className={`${COUNSELOR_PROFILE_CLASS}__info-row`}>
                                <label>{t('date_of_birth')}:</label>
                                {isEditing ? (
                                    <input
                                        type="date"
                                        value={String(editedData.dateOfBirth || '').split('T')[0]}
                                        min="1900-01-01"
                                        max={getLatestCounselorBirthDate()}
                                        onChange={(e) => handleInputChange('dateOfBirth', e.target.value)}
                                        className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                    />
                                ) : (
                                    <p>{counselor?.dateOfBirth ? formatDate(counselor.dateOfBirth) : 'Not specified'}</p>
                                )}
                            </div>
                            <div className={`${COUNSELOR_PROFILE_CLASS}__info-row`}>
                                <label>{t('age')}:</label>
                                {isEditing ? (
                                    <input
                                        type="number"
                                        value={editedCounselorAge ?? ''}
                                        className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                        readOnly
                                        aria-label="Age calculated from date of birth"
                                    />
                                ) : (
                                    <p>{counselorAge ?? 'Not specified'}</p>
                                )}
                            </div>
                            <div className={`${COUNSELOR_PROFILE_CLASS}__info-row`}>
                                <label>{t('gender')}:</label>
                                {isEditing ? (
                                    <select
                                        value={editedData.gender || ''}
                                        onChange={(e) => handleInputChange('gender', e.target.value)}
                                        className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                    >
                                        <option value="">{t('profile.selectGender')}</option>
                                        <option value="male">{t('profile.male')}</option>
                                        <option value="female">{t('profile.female')}</option>
                                        <option value="other">{t('profile.other')}</option>
                                    </select>
                                ) : (
                                    <p>{counselor?.gender ? counselor.gender.charAt(0).toUpperCase() + counselor.gender.slice(1) : 'Not specified'}</p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Address */}
                    <div className={`${COUNSELOR_PROFILE_CLASS}__card`}>
                        <h3 className={`${COUNSELOR_PROFILE_CLASS}__card-title`}>{t('address')}</h3>
                        {isEditing ? (
                            <div className={`${COUNSELOR_PROFILE_CLASS}__address-form`}>
                                <input
                                    type="text"
                                    value={editedData.address?.line1 || ''}
                                    onChange={(e) => handleNestedInputChange('address', 'line1', e.target.value)}
                                    placeholder="Address Line 1"
                                    className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                />
                                <input
                                    type="text"
                                    value={editedData.address?.line2 || ''}
                                    onChange={(e) => handleNestedInputChange('address', 'line2', e.target.value)}
                                    placeholder="Address Line 2"
                                    className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                />
                                <input type="text" value={editedData.address?.city || ''}
                                    onChange={(e) => handleNestedInputChange('address', 'city', e.target.value)}
                                    placeholder="City" aria-label="City"
                                    className={`${COUNSELOR_PROFILE_CLASS}__input`} />
                                <LocationSelect field="state" address={editedData.address}
                                    onChange={patch => setEditedData(previous => ({ ...previous, address: { ...previous.address, ...patch } }))}
                                    className={`${COUNSELOR_PROFILE_CLASS}__input`} />
                                <input
                                    type="text"
                                    value={editedData.address?.pincode || ''}
                                    onChange={(e) => handleNestedInputChange('address', 'pincode', e.target.value)}
                                    placeholder="Pincode"
                                    className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                />
                                <LocationSelect field="country" address={editedData.address}
                                    onChange={patch => {
                                      const phone = phoneCountryForLocation(patch.country);
                                      if (phone) {
                                        setPhoneCountry(phone.iso);
                                        setPhoneLocalNumber(previous => limitPhoneDigits(previous, phone.dial));
                                      }
                                      setEditedData(previous => ({ ...previous, address: { ...previous.address, ...patch } }));
                                    }}
                                    className={`${COUNSELOR_PROFILE_CLASS}__input`} />
                            </div>
                        ) : (
                            <div className={`${COUNSELOR_PROFILE_CLASS}__address-display`}>
                                {counselor.address?.line1 && <p>{counselor.address.line1}</p>}
                                {counselor.address?.line2 && <p>{counselor.address.line2}</p>}
                                <p>
                                    {counselor.address?.city && `${counselor.address.city}, `}
                                    {counselor.address?.state && `${counselor.address.state} `}
                                    {counselor.address?.pincode && `- ${counselor.address.pincode}`}
                                </p>
                                {counselor.address?.country && <p>{counselor.address.country}</p>}
                                {!counselor.address?.line1 && !counselor.address?.city && (
                                    <p>{t('no_address')}</p>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Education */}
                    <div className={`${COUNSELOR_PROFILE_CLASS}__card`}>
                        <h3 className={`${COUNSELOR_PROFILE_CLASS}__card-title`}>{t('education')}</h3>
                        {isEditing ? (
                            <><select
                                value={editedData.education || ''}
                                onChange={(e) => { setCustomEducation(e.target.value === 'Other'); handleInputChange('education', e.target.value === 'Other' ? '' : e.target.value); }}
                                className={`${COUNSELOR_PROFILE_CLASS}__input`}
                            >
                                <option value="">Select education</option>
                                {editedData.education && !(editedData.professionalCategory ? qualificationOptionsFor(editedData.professionalCategory, editedData.professionalDesignation) : EDUCATION_OPTIONS).includes(editedData.education) && (
                                    <option value={editedData.education}>{editedData.education}</option>
                                )}
                                {(editedData.professionalCategory ? qualificationOptionsFor(editedData.professionalCategory, editedData.professionalDesignation) : EDUCATION_OPTIONS).map((option) => (
                                    <option key={option} value={option}>{option}</option>
                                ))}
                            </select>
                            {customEducation && <input type="text" className={`${COUNSELOR_PROFILE_CLASS}__input`} value={editedData.education} onChange={(e) => handleInputChange('education', e.target.value)} placeholder="Enter degree or certification" aria-label="Other education" />}</>
                        ) : (
                            <p>{counselor?.education || counselor?.qualification || 'Not specified'}</p>
                        )}
                    </div>

                    <div className={`${COUNSELOR_PROFILE_CLASS}__card`}>
                        <h3 className={`${COUNSELOR_PROFILE_CLASS}__card-title`}>Session fee and time ({currencyForCountry(editedData.address?.country) || "select country"})</h3>
                        {isEditing ? <div className="consultation-session-fee">
                            <label>Session fee<input className={`${COUNSELOR_PROFILE_CLASS}__input`} type="number" min="0" max="9999999.99" step={currencyForCountry(editedData.address?.country) ? 10 ** -currencyDigits(currencyForCountry(editedData.address.country)) : "any"} value={editedData.consultationFee ?? ''} onChange={e => handleInputChange('consultationFee', e.target.value)} placeholder="Fee for one session" /></label>
                            <label>Session time<select className={`${COUNSELOR_PROFILE_CLASS}__input`} value={editedData.sessionMinutes} onChange={e => handleInputChange('sessionMinutes', Number(e.target.value))}>{SESSION_MINUTES.map(value => <option key={value} value={value}>{value} minutes</option>)}</select></label>
                        </div> : <p><strong>{formatFee(counselor?.consultationFee ?? 0, feeCurrency(counselor))}</strong> for {providerMinutes(counselor)} minutes</p>}
                        <p>One fee covers chat, voice and video. The user can use any of them until the session time is used up.</p>
                        {isEditing ? <div className="consultation-plans">
                            <label><input type="checkbox" checked={Boolean(editedData.freeSessionEnabled)} onChange={e => handleInputChange('freeSessionEnabled', e.target.checked)} /><span><strong>Free</strong> – a free {editedData.sessionMinutes} minute session for users who have not used their one free session yet</span></label>
                            <label><input type="checkbox" checked disabled readOnly /><span><strong>Standard</strong> – the fixed session fee above</span></label>
                            <label className="consultation-plans__rate">Price for {otherMinutes(editedData.sessionMinutes)} minutes (optional)<input className={`${COUNSELOR_PROFILE_CLASS}__input`} type="number" min="0" step="any" value={editedData.otherDurationPrice ?? ''} onChange={e => handleInputChange('otherDurationPrice', e.target.value)} placeholder={`Leave empty to offer only ${editedData.sessionMinutes} minutes`} /></label>
                        </div> : <p>Plans: {[counselor?.freeSessionEnabled && 'Free (1 session)', 'Standard'].filter(Boolean).join(', ')}.{Number(counselor?.durationPrices?.[otherMinutes(providerMinutes(counselor))]) > 0 && <> {otherMinutes(providerMinutes(counselor))} minutes: <strong>{formatFee(counselor.durationPrices[otherMinutes(providerMinutes(counselor))], feeCurrency(counselor))}</strong></>}</p>}
                        <p>The user pays once when booking. Minutes that are not used stay with the user for another appointment with you.</p>
                        <p role="status">Fee review: {counselor?.feeReview?.status || 'pending'}. Your prices, session time and location are reviewed by the admin before your profile is visible to users.{counselor?.feeReview?.note ? ` Admin note: ${counselor.feeReview.note}` : ''}</p>
                        {counselor?.feeReview?.marketMin != null && counselor?.feeReview?.marketMax != null && <p>Admin-reviewed market range: {formatFee(counselor.feeReview.marketMin, feeCurrency(counselor))} – {formatFee(counselor.feeReview.marketMax, feeCurrency(counselor))}</p>}
                    </div>
                    {/* Experience */}
                    <div className={`${COUNSELOR_PROFILE_CLASS}__card`}>
                        <h3 className={`${COUNSELOR_PROFILE_CLASS}__card-title`}>{t('experience')}</h3>
                        {isEditing ? (
                            <input
                                type="number"
                                value={editedData.experience || ''}
                                onChange={(e) => handleInputChange('experience', parseInt(e.target.value))}
                                className={`${COUNSELOR_PROFILE_CLASS}__input`}
                            />
                        ) : (
                            <p>{counselor?.experience} years</p>
                        )}
                    </div>

                    {/* Consultation Mode */}
                    <div className={`${COUNSELOR_PROFILE_CLASS}__card`}>
                        <h3 className={`${COUNSELOR_PROFILE_CLASS}__card-title`}>{t('consultation_mode')}</h3>
                        <div className={`${COUNSELOR_PROFILE_CLASS}__consultation-section`}>
                            <div className={`${COUNSELOR_PROFILE_CLASS}__consultation-list`}>
                                {editedData?.consultationMode?.map((mode, index) => (
                                    <div key={index} className={`${COUNSELOR_PROFILE_CLASS}__consultation-item`}>
                                        <span className={`${COUNSELOR_PROFILE_CLASS}__consultation-tag`}>
                                            {mode.charAt(0).toUpperCase() + mode.slice(1)}
                                        </span>
                                        {isEditing && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveConsultationMode(mode)}
                                                className={`${COUNSELOR_PROFILE_CLASS}__remove-btn`}
                                                aria-label={`Remove ${mode} consultation mode`}
                                            >
                                                ✕
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {isEditing && (
                                <div className={`${COUNSELOR_PROFILE_CLASS}__add-section`}>
                                    <select
                                        value={newConsultationMode}
                                        onChange={(e) => setNewConsultationMode(e.target.value)}
                                        className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                    >
                                        <option value="">Select consultation mode...</option>
                                        <option value="online">Online</option>
                                        <option value="offline">Offline</option>
                                        <option value="both">Both</option>
                                    </select>
                                    <button
                                        onClick={handleAddConsultationMode}
                                        className={`${COUNSELOR_PROFILE_CLASS}__add-btn`}
                                        disabled={!newConsultationMode}
                                    >
                                        + {t('add')}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Languages */}
                    <div className={`${COUNSELOR_PROFILE_CLASS}__card`}>
                        <h3 className={`${COUNSELOR_PROFILE_CLASS}__card-title`}>{t('language')}</h3>
                        <div className={`${COUNSELOR_PROFILE_CLASS}__languages-section`}>
                            <div className={`${COUNSELOR_PROFILE_CLASS}__languages-list`}>
                                {editedData?.languages?.map((lang, index) => (
                                    <div key={index} className={`${COUNSELOR_PROFILE_CLASS}__language-item`}>
                                        <span className={`${COUNSELOR_PROFILE_CLASS}__language-tag`}>
                                            {lang}
                                        </span>
                                        {isEditing && (
                                            <button
                                                type="button"
                                                onClick={() => handleRemoveLanguage(lang)}
                                                className={`${COUNSELOR_PROFILE_CLASS}__remove-btn`}
                                                aria-label={`Remove ${lang} language`}
                                            >
                                                ✕
                                            </button>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {isEditing && (
                                <div className={`${COUNSELOR_PROFILE_CLASS}__add-section`}>
                                    <input
                                        type="text"
                                        value={newLanguage}
                                        onChange={(e) => setNewLanguage(e.target.value)}
                                        placeholder="Add new language..."
                                        className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                        onKeyPress={(e) => e.key === 'Enter' && handleAddLanguage()}
                                    />
                                    <button
                                        onClick={handleAddLanguage}
                                        className={`${COUNSELOR_PROFILE_CLASS}__add-btn`}
                                    >
                                        + {t('add')}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Column */}
                <div className={`${COUNSELOR_PROFILE_CLASS}__right-column`}>
                    {/* Bio */}
                    <div className={`${COUNSELOR_PROFILE_CLASS}__card`}>
                        <h3 className={`${COUNSELOR_PROFILE_CLASS}__card-title`}>{t('about_me')}</h3>
                        {isEditing ? (
                            <>
                            <textarea
                                value={editedData.aboutMe || ''}
                                onChange={(e) => handleInputChange('aboutMe', e.target.value)}
                                className={`${COUNSELOR_PROFILE_CLASS}__textarea`}
                                rows="5"
                                maxLength={2000}
                                placeholder="Write about your professional background, expertise, and approach to counseling..."
                            />
                            <small className={`${COUNSELOR_PROFILE_CLASS}__character-count`}>
                                {(editedData.aboutMe || '').length}/2000
                            </small>
                            </>
                        ) : (
                            <p>{counselor?.aboutMe || 'No bio provided'}</p>
                        )}
                    </div>

                    {/* Licenses & Certifications */}
                    <div className={`${COUNSELOR_PROFILE_CLASS}__card`}>
                        <h3 className={`${COUNSELOR_PROFILE_CLASS}__card-title`}>{t('certifications')}</h3>
                        <div className={`${COUNSELOR_PROFILE_CLASS}__certifications-section`}>
                            {isEditing && (
                                <div className={`${COUNSELOR_PROFILE_CLASS}__add-certification-form`}>
                                    <h4>Add New License/Certification</h4>
                                    <div className={`${COUNSELOR_PROFILE_CLASS}__document-type-section`}>
                                        <div className={`${COUNSELOR_PROFILE_CLASS}__document-type-header`}>
                                            <span>Select verification document *</span>
                                            <small>{(editedData.certifications || []).length}/{MAX_CERTIFICATION_DOCUMENTS} uploaded</small>
                                        </div>
                                        <div className={`${COUNSELOR_PROFILE_CLASS}__document-type-list`}>
                                            {VERIFICATION_DOCUMENT_OPTIONS.map((documentName, index) => {
                                                const isSelected = newCertification.name === documentName;
                                                return (
                                                    <button
                                                        type="button"
                                                        key={documentName}
                                                        onClick={() => handleSelectCertificationDocument(documentName)}
                                                        className={`${COUNSELOR_PROFILE_CLASS}__document-type-option ${isSelected ? `${COUNSELOR_PROFILE_CLASS}__document-type-option--active` : ''}`}
                                                    >
                                                        <span className={`${COUNSELOR_PROFILE_CLASS}__document-type-number`}>{index + 1}</span>
                                                        <span className={`${COUNSELOR_PROFILE_CLASS}__document-type-name`}>{documentName}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    <div className={`${COUNSELOR_PROFILE_CLASS}__form-row`}>
                                        <div className={`${COUNSELOR_PROFILE_CLASS}__form-group`}>
                                            <input
                                                type="text"
                                                value={newCertification.issuedBy}
                                                onChange={(e) => handleCertificationInputChange('issuedBy', e.target.value)}
                                                placeholder="Issued By"
                                                className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                            />
                                        </div>
                                        <div className={`${COUNSELOR_PROFILE_CLASS}__form-group`}>
                                            <input
                                                type="date"
                                                value={newCertification.issueDate}
                                                onChange={(e) => handleCertificationInputChange('issueDate', e.target.value)}
                                                className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                            />
                                        </div>
                                        <div className={`${COUNSELOR_PROFILE_CLASS}__form-group`}>
                                            <input
                                                type="date"
                                                value={newCertification.expiryDate}
                                                onChange={(e) => handleCertificationInputChange('expiryDate', e.target.value)}
                                                className={`${COUNSELOR_PROFILE_CLASS}__input`}
                                            />
                                        </div>
                                    </div>
                                    <div className={`${COUNSELOR_PROFILE_CLASS}__form-group`}>
                                        <input
                                            type="file"
                                            id="new-document"
                                            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                                            onChange={(e) => handleNewDocumentUpload(e.target.files[0])}
                                            style={{ display: 'none' }}
                                        />
                                        <div className={`${COUNSELOR_PROFILE_CLASS}__document-upload-area`}>
                                            <label
                                                htmlFor="new-document"
                                                className={`${COUNSELOR_PROFILE_CLASS}__upload-area-label`}
                                            >
                                                {newCertification.documentName ? (
                                                    <>📄 {newCertification.documentName}</>
                                                ) : (
                                                    <>📁 Click to upload supporting document</>
                                                )}
                                            </label>
                                        </div>
                                    </div>
                                    <button
                                        onClick={handleAddCertification}
                                        className={`${COUNSELOR_PROFILE_CLASS}__add-cert-btn`}
                                        disabled={
                                            !newCertification.name.trim() ||
                                            !newCertification.document ||
                                            (editedData.certifications || []).length >= MAX_CERTIFICATION_DOCUMENTS
                                        }
                                    >
                                        + Add Certification
                                    </button>
                                </div>
                            )}

                            <div className={`${COUNSELOR_PROFILE_CLASS}__certifications-list`}>
                                {editedData?.certifications?.map((cert) => (
                                    <div key={cert._id} className={`${COUNSELOR_PROFILE_CLASS}__certification-card`}>
                                        <div className={`${COUNSELOR_PROFILE_CLASS}__certification-header`}>
                                            <div className={`${COUNSELOR_PROFILE_CLASS}__certification-title`}>
                                                <span className={`${COUNSELOR_PROFILE_CLASS}__certification-icon`}>📜</span>
                                                <strong>{cert.name}</strong>
                                            </div>
                                            {isEditing && (
                                                <button
                                                    onClick={() => handleRemoveCertification(cert._id)}
                                                    className={`${COUNSELOR_PROFILE_CLASS}__remove-cert-btn`}
                                                >
                                                    ✕
                                                </button>
                                            )}
                                        </div>

                                        <div className={`${COUNSELOR_PROFILE_CLASS}__certification-details`}>
                                            <div className={`${COUNSELOR_PROFILE_CLASS}__certification-info`}>
                                                <div>
                                                    <label>Issued By:</label>
                                                    <p>{cert.issuedBy || 'Not specified'}</p>
                                                </div>
                                                <div>
                                                    <label>Issue Date:</label>
                                                    <p>{cert.issueDate ? formatDate(cert.issueDate) : 'Not specified'}</p>
                                                </div>
                                                <div>
                                                    <label>Expiry Date:</label>
                                                    <p>{cert.expiryDate ? formatDate(cert.expiryDate) : 'Not specified'}</p>
                                                </div>
                                            </div>

                                            <div className={`${COUNSELOR_PROFILE_CLASS}__document-section`}>
                                                <label>Supporting Document:</label>
                                                {cert.documentUrl || cert.document ? (
                                                    <div className={`${COUNSELOR_PROFILE_CLASS}__document-preview`}>
                                                        <a
                                                            href={cert.documentUrl || (cert.document instanceof File ? URL.createObjectURL(cert.document) : '#')}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className={`${COUNSELOR_PROFILE_CLASS}__document-link`}
                                                        >
                                                            📄 {cert.documentName || 'View Document'}
                                                        </a>
                                                        {isEditing && (
                                                            <button
                                                                onClick={() => handleRemoveDocument(cert._id)}
                                                                className={`${COUNSELOR_PROFILE_CLASS}__remove-document-btn`}
                                                            >
                                                                Remove
                                                            </button>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <p className={`${COUNSELOR_PROFILE_CLASS}__no-document`}>
                                                        No document uploaded
                                                    </p>
                                                )}

                                                {isEditing && (
                                                    <div className={`${COUNSELOR_PROFILE_CLASS}__upload-section`}>
                                                        <input
                                                            type="file"
                                                            id={`document-${cert._id}`}
                                                            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                                                            onChange={(e) => handleDocumentUpload(cert._id, e.target.files[0])}
                                                            style={{ display: 'none' }}
                                                        />
                                                        <label
                                                            htmlFor={`document-${cert._id}`}
                                                            className={`${COUNSELOR_PROFILE_CLASS}__upload-btn`}
                                                        >
                                                            📁 Change Document
                                                        </label>
                                                        <span className={`${COUNSELOR_PROFILE_CLASS}__upload-hint`}>
                                                            PDF, DOC, JPG (Max 5MB)
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default CounselorProfile;
