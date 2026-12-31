import { withFreeSession } from '../../../../utils/providerPaymentOptions.js';
import { useProviderPaymentOptions, payForAppointment, isOnlinePayment } from '../../../../utils/providerPayments.js';
import ProviderPaymentChoices from '../../../common/ProviderPaymentChoices.jsx';
import TimeChoices, { useBookingChoices } from '../../../common/session/TimeChoices';
import { feeCurrency, formatFee } from '../../../../utils/consultationCurrency.js';
import { subscribeSocketRefresh } from "../../../../hooks/useSocketRefresh";
import { PortalTemplate, PortalElement, PortalText } from "../../../common/PortalTranslation";
import { getClinicSchedule } from "./clinicSchedule.js";
import { canSendEmergency, emergencyBookingPayload } from "./emergencyBooking.js";
import { appointmentRecordToSlot, buildSlotsFromAvailabilityRanges, getScheduleTokenForTime, isActiveAppointmentRecord } from "./appointmentSlotTokens.js";
import { isSlotUnavailable, unavailableSlotsForDate } from '../../../../utils/unavailableSlots.js';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import '@fortawesome/fontawesome-free/css/all.min.css';
import { API_BASE_URL } from '../../../../axiosConfig';
import './AppointmentBookingModal.css';

const getCurrentUserId = () => {
  return localStorage.getItem('userId') || localStorage.getItem('user_id') || '';
};

const getTodayIndiaDateKey = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);

const getAuthHeaders = () => {
  const token = localStorage.getItem('token') || localStorage.getItem('accessToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const AppointmentBookingModal = ({ doctorData, onClose, onFollowUpBooked }) => {
  const location = useLocation();
  // Doctor passed in via prop (modal) or router state
  const incoming = doctorData || location.state?.doctor || location.state?.selectedCounselor || null;

  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const appointmentPriority = 'normal';
  const emergencyReason = '';
  const isEmergency = appointmentPriority === 'emergency';
  const todayIndia = getTodayIndiaDateKey();
  const [clinicOpen, setClinicOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [selectedClinicId, setSelectedClinicId] = useState(incoming?.followUpClinicId || null);
  const [selectedModeId, setSelectedModeId] = useState(incoming?.initialMode === 'video' ? 'video' : 'in-clinic');
  const [appointmentLocation, setAppointmentLocation] = useState(incoming?.location || '');
  const [availabilityRanges, setAvailabilityRanges] = useState([]);
  const [unavailableDates, setUnavailableDates] = useState([]);
  const [unavailableSlots, setUnavailableSlots] = useState([]);
  const [bookedSlots, setBookedSlots] = useState([]);
  const [patientBookedSlots, setPatientBookedSlots] = useState([]);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [step, setStep] = useState('select'); // 'select' | 'payment' | 'success'
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [token, setToken] = useState(null);
  const [requestId, setRequestId] = useState('');
  const [apiClinics, setApiClinics] = useState([]);
  const [clinicsLoading, setClinicsLoading] = useState(false);
  const [patientFollowUps, setPatientFollowUps] = useState([]);
  const [selectedFollowUp, setSelectedFollowUp] = useState(incoming?.followUpId || '');
  const [followUpNotice, setFollowUpNotice] = useState('');

  const doctorId = incoming?.id || incoming?._id || doctorData?.id || doctorData?._id;
  useEffect(() => {
    let active = true;
    axios.get(`${API_BASE_URL}/api/followups/mine`, { headers: getAuthHeaders() })
      .then(({ data }) => { if (active) setPatientFollowUps(Array.isArray(data) ? data : []); })
      .catch(() => { if (active) setFollowUpNotice('Follow-ups could not be loaded. You can book a normal appointment.'); });
    return () => { active = false; };
  }, []);
  const matchingFollowUps = patientFollowUps.filter(row => {
    const provider = row.doctor_id?._id || row.doctor_id?.id || row.doctor_id;
    const clinic = row.clinic_id?._id || row.clinic_id?.id || row.clinic_id;
    return String(provider || '') === String(doctorId || '') && String(clinic || '') === String(selectedClinicId || '') && ['pending', 'upcoming', 'due_today'].includes(String(row.status || '').toLowerCase().replace(/[\s-]+/g, '_'));
  });
  const providerPaymentOptions = useProviderPaymentOptions(doctorId);

  const [refreshRevision, setRefreshRevision] = useState(0);
  useEffect(() => {
    if (!doctorId) return;
    return subscribeSocketRefresh(() => setRefreshRevision((value) => value + 1), ["availability:updated"], {
      initial: false,
      filterEvent: (_event, payload) => String(payload?.doctorId || "") === String(doctorId),
    });
  }, [doctorId]);

  const doctor = {
    id: doctorId,
    name: incoming?.name || incoming?.fullName || 'Doctor',
    specialty: incoming?.specialization || incoming?.specialty || 'Not specified',
    experience: incoming?.experience ? (String(incoming.experience).includes('Year') || String(incoming.experience).includes('year') ? incoming.experience : `${incoming.experience} Years Exp`) : 'Experience not specified',
    rating: Number(incoming?.rating) || 0,
    reviews: `${Number(incoming?.ratingCount) || 0} ratings`,
    languages: Array.isArray(incoming?.languages) ? incoming.languages.join(', ') : (incoming?.languages || 'Not specified'),
    nextAvailable: incoming?.nextAvailable || 'Not specified',
    consultationFee: incoming?.consultationFee ?? incoming?.fee ?? incoming?.consultation_fee ?? 0,
    profilePhoto: incoming?.profilePhoto?.url || (typeof incoming?.profilePhoto === 'string' ? incoming?.profilePhoto : null) || incoming?.avatar || null,
  };

  const checkupCurrency = feeCurrency(incoming || {});
  const displayFee = amount => formatFee(amount, checkupCurrency);

  const getDoctorInitials = (name = '') => {
    const cleaned = String(name).replace(/^Dr\.?\s+/i, '').trim();
    if (!cleaned) return 'DR';
    return cleaned.slice(0, 2).toUpperCase();
  };

  // Real patient info from localStorage or /api/auth/getUser/:id
  const [patientInfo, setPatientInfo] = useState(() => {
    try {
      const saved = localStorage.getItem('userData') || localStorage.getItem('user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const id = getCurrentUserId();
    if (!id) return;
    axios.get(`${API_BASE_URL}/api/auth/getUser/${id}`, { headers: getAuthHeaders() })
      .then((res) => {
        const u = res.data?.user || res.data?.data || res.data;
        if (u) setPatientInfo(u);
      })
      .catch(() => { /* keep fallback */ });
  }, []);

  const pt = patientInfo || {};
  const patient = {
    name: `${pt.full_name || pt.fullName || pt.name || 'You'} (You)`,
    email: pt.email || '—',
    phone: pt.contact_number || pt.phoneNumber || pt.phone || pt.phone_number || pt.mobile || '—',
  };

  // Fetch clinics for this doctor from /api/clinics?doctor_id=
  useEffect(() => {
    if (!doctorId) return;
    let cancelled = false;
    setClinicsLoading(true);

    axios.get(`${API_BASE_URL}/api/clinics`, {
      params: { doctor_id: doctorId },
      headers: getAuthHeaders(),
    })
      .then((res) => {
        if (cancelled) return;
        const list = res.data?.clinics || res.data?.data || (Array.isArray(res.data) ? res.data : []);
        setApiClinics(list);
        if (list.length > 0) {
          setSelectedClinicId(current => list.some(clinic => String(clinic._id || clinic.id) === String(current)) ? current : list[0]._id || list[0].id);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          console.warn('Error fetching clinics for doctor:', err);
          setApiClinics([]);
        }
      })
      .finally(() => {
        if (!cancelled) setClinicsLoading(false);
      });

    return () => { cancelled = true; };
  }, [doctorId, refreshRevision]);

  useEffect(() => {
    if (!doctorId) {
      setPatientBookedSlots([]);
      return;
    }

    let cancelled = false;
    axios.get(`${API_BASE_URL}/api/appointments`, {
      headers: getAuthHeaders(),
    })
      .then((response) => {
        if (cancelled) return;
        const rawAppointments = Array.isArray(response.data) ? response.data : (response.data?.data || response.data?.appointments || []);
        const appointments = Array.isArray(rawAppointments) ? rawAppointments : [];
        const slots = appointments
          .filter((appointment) => {
            if (!isActiveAppointmentRecord(appointment)) return false;
            const appointmentDoctorId = appointment.doctor_id || appointment.counselor?._id || appointment.counselor || appointment.doctorId || appointment.doctor;
            return String(appointmentDoctorId || '') === String(doctorId);
          })
          .map((appointment) => appointmentRecordToSlot(appointment))
          .filter(Boolean);
        setPatientBookedSlots(slots);
      })
      .catch(() => {
        if (!cancelled) setPatientBookedSlots([]);
      });

    return () => { cancelled = true; };
  }, [doctorId, refreshRevision]);

  const mapClinic = (c, i) => ({
    id: c._id || c.id || `clinic-${i + 1}`,
    name: c.clinic_name || c.name || 'Clinic',
    address: c.location || c.address || c.city || 'Clinic Address',
    mapUrl: c.map_url || '',
    phone: c.phone_number || c.phone || '',
    ...(availabilityLoading ? { days: 'Loading availability...', timings: 'Loading availability...' }
      : getClinicSchedule(availabilityRanges, c._id || c.id, unavailableDates, undefined, selectedDate?.iso)),
    fee: c.fee ?? c.consultation_fee ?? c.consultationFee ?? doctor.consultationFee ?? 100,
    videoConsultationAdditionalFee: c.videoConsultationAdditionalFee ?? 0,
  });

  const clinics = apiClinics.length
    ? apiClinics.map(mapClinic)
    : [{ id: null, name: 'No clinic available', address: incoming?.location || '', days: '—', timings: '—', fee: doctor.consultationFee || 0 }];

  const hasClinics = apiClinics.length > 0;

  // Default the selected clinic to the first real one once loaded
  useEffect(() => {
    if (apiClinics.length && !selectedClinicId) {
      setSelectedClinicId(apiClinics[0]._id || apiClinics[0].id);
    }
  }, [apiClinics, selectedClinicId]);

  // Consultation modes (selectable)
  const selectedClinic = clinics.find((c) => c.id === selectedClinicId) || clinics[0];
  const modes = [
    { id: 'in-clinic', name: 'General Checkup', desc: 'Visit the clinic in person for consultation', icon: 'fa-hospital', fee: 0 },
    { id: 'video', name: 'Video Consultation', desc: 'Connect with doctor via video call', icon: 'fa-video', fee: Number(selectedClinic?.videoConsultationAdditionalFee || 0) },
  ];

  const selectedMode = modes.find((m) => m.id === selectedModeId) || modes[0];
  const paymentOptions = useMemo(() => withFreeSession(providerPaymentOptions, selectedMode?.id), [providerPaymentOptions, selectedMode?.id]);
  const totalFee = (Number(selectedClinic?.fee) || 0) + (Number(selectedMode?.fee) || 0);
  // Session time for a video consultation: remaining minutes or a new payment.
  const isVideo = selectedMode.id === 'video';
  const time = useBookingChoices(doctorId, { clinicId: selectedClinicId, mode: 'video', enabled: isVideo && Boolean(selectedClinicId), free: false });
  const timeChoice = isVideo ? time.choice : null;
  const usesRemaining = timeChoice?.kind === 'remaining' && paymentMethod !== 'free';
  const sessionFee = timeChoice?.kind === 'paid' ? timeChoice.price : totalFee;
  const payableFee = paymentMethod === 'free' || usesRemaining ? 0 : sessionFee;
  const requestKey = useRef('');
  useEffect(() => { requestKey.current = ''; }, [timeChoice?.key, paymentMethod, selectedDate?.iso, selectedTime, selectedClinicId, selectedModeId]);

  // Auto-populate location field if clinic changes
  useEffect(() => {
    if (selectedClinic?.address && !appointmentLocation) {
      setAppointmentLocation(selectedClinic.address);
    }
  }, [selectedClinic]);

  // Fetch Availability ranges
  useEffect(() => {
    if (!doctorId) {
      setAvailabilityRanges([]);
      setUnavailableDates([]);
      return;
    }
    let cancelled = false;
    setAvailabilityLoading(true);
    setSelectedTime(null);

    const params = { doctor_id: doctorId };

    // Try /api/availability/available first (public/patient endpoint)
    axios.get(`${API_BASE_URL}/api/availability/available`, {
      headers: getAuthHeaders(),
      params,
    })
      .then((response) => {
        if (cancelled) return;
        const ranges = response.data?.availableRanges || response.data?.existingRanges || response.data?.data || [];
        setAvailabilityRanges(ranges);
        setUnavailableDates(response.data?.unavailableDates || []);
        setUnavailableSlots(response.data?.unavailableSlots || []);
        setBookedSlots(response.data?.bookedSlots || []);
      })
      .catch(() => {
        // Fallback to /api/availability/ranges
        if (cancelled) return;
        return axios.get(`${API_BASE_URL}/api/availability/ranges`, {
          headers: getAuthHeaders(),
          params,
        })
          .then((res2) => {
            if (cancelled) return;
            setAvailabilityRanges(res2.data?.existingRanges || res2.data?.availableRanges || res2.data?.data || []);
            setUnavailableDates(res2.data?.unavailableDates || []);
            setUnavailableSlots(res2.data?.unavailableSlots || []);
            setBookedSlots(res2.data?.bookedSlots || []);
          })
          .catch(() => {
            if (!cancelled) {
              setAvailabilityRanges([]);
              setUnavailableDates([]);
              setUnavailableSlots([]);
              setBookedSlots([]);
            }
          });
      })
      .finally(() => {
        if (!cancelled) setAvailabilityLoading(false);
      });

    return () => { cancelled = true; };
  }, [doctorId, refreshRevision]);

  useEffect(() => {
    setSelectedTime(null);
  }, [selectedClinicId]);

  const rangesForDate = (iso, weekday) => {
    const isUnavailable = unavailableDates.some((item) => (!item?.clinic_id || String(item.clinic_id) === String(selectedClinicId)) && String(item?.date || item?.unavailable_date || item).slice(0, 10) === iso);
    if (isUnavailable) return [];
    return availabilityRanges.filter((range) => {
      if (range.clinic_id && String(range.clinic_id) !== String(selectedClinicId)) return false;
      const rangeDate = String(range.date || range.availability_date || '').slice(0, 10);
      const recurrence = String(range.recurrence || '').toLowerCase();
      if (range.is_unavailable === true || Number(range.is_unavailable) === 1) return false;
      return rangeDate ? rangeDate === iso : (recurrence !== 'date' && range.weekday != null && range.weekday !== '' && Number(range.weekday) === weekday);
    });
  };

  const formatMinutes = (minutes) => {
    const hour24 = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${String(hour24 % 12 || 12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${hour24 >= 12 ? 'PM' : 'AM'}`;
  };

  const getNowIndiaMinutes = () => {
    const d = new Date(Date.now() + 330 * 60000);
    return d.getUTCHours() * 60 + d.getUTCMinutes();
  };

  const isBookedSlot = (iso, minutes) =>
    bookedSlots.some((slot) => {
      const booked = appointmentRecordToSlot(slot);
      return booked?.date === iso && booked.minutes === minutes;
    }) || patientBookedSlots.some((slot) => slot.date === iso && slot.minutes === minutes);

  const slotsForDate = (date) => {
    if (!date) return [];
    const applicableRanges = rangesForDate(date.iso, date.weekday);
    const nowMins = getNowIndiaMinutes();
    const isToday = date.iso === todayIndia;
    const isPastDate = date.iso < todayIndia;

    if (isPastDate) return [];
    const blocks = unavailableSlotsForDate(unavailableSlots, date.iso, selectedClinicId);

    return buildSlotsFromAvailabilityRanges({
      ranges: applicableRanges,
      isToday,
      nowMinutes: nowMins,
      formatMinutes,
    }).filter((slot) => !isBookedSlot(date.iso, slot.minutes)).map((slot) =>
      // Keep the time visible, but it cannot be booked.
      isSlotUnavailable(slot.minutes, slot.duration, blocks) ? { ...slot, unavailable: true, disabled: true } : slot
    );
  };

  // Calendar dates — next 7 days starting today
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const calendarDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${todayIndia}T12:00:00`);
    d.setDate(d.getDate() + i);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const ranges = rangesForDate(iso, d.getDay());
    // If ranges exist, status is available if ranges > 0; if no custom ranges configured, allow weekdays (Mon-Sat)
    const daySlots = slotsForDate({ iso, weekday: d.getDay() });
    const hasAvailableSlot = daySlots.some((s) => !s.disabled && !s.isPast);
    const isAvailable = ranges.length > 0 && hasAvailableSlot;
    return {
      date: d.getDate(),
      day: dayNames[d.getDay()],
      label: `${monthNames[d.getMonth()]} ${d.getDate()}`,
      iso,
      weekday: d.getDay(),
      // Dates whose remaining slots are all closed can still be opened to see them.
      status: isAvailable ? 'available' : daySlots.some((s) => s.unavailable && !s.isPast) ? 'limited' : 'unavailable',
    };
  });
  const calendarMonthLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  // Default the selected date to the first available day
  useEffect(() => {
    if (availabilityLoading) return;
    const stillAvailable = selectedDate && calendarDates.some((date) => date.iso === selectedDate.iso && date.status === 'available');
    if (!stillAvailable) {
      setSelectedDate(calendarDates.find((date) => date.status === 'available') || calendarDates[0] || null);
    }
  }, [availabilityLoading, availabilityRanges, unavailableDates, unavailableSlots, selectedClinicId]);

  const legend = [
    { label: 'Available', className: 'available' },
    { label: 'Limited', className: 'limited' },
    { label: 'Unavailable', className: 'unavailable' },
    { label: 'Selected', className: 'selected' },
  ];

  const selectedDateSlots = slotsForDate(selectedDate);
  const selectedSlot = selectedDateSlots.find((slot) => slot.time === selectedTime);
  const selectedSlotToken = getScheduleTokenForTime(selectedDateSlots, selectedTime);
  const selectedDateAvailableSlots = selectedDateSlots.filter((slot) => !slot.disabled && !slot.isPast);
  const selectedDateAvailableCount = selectedDateAvailableSlots.length;

  useEffect(() => {
    if (selectedTime && (!selectedSlot || selectedSlot.unavailable)) {
      setSelectedTime(null);
    }
  }, [selectedTime, selectedSlot]);
  const slotGroups = Array.from(
    selectedDateSlots.filter((slot) => !slot.isPast && (slot.unavailable || !slot.disabled)).reduce((groups, slot) => {
      const key = slot.rangeIndex ?? `${slot.rangeStart || ''}-${slot.rangeEnd || ''}`;
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          label: slot.rangeLabel || 'Available Slot',
          icon: groups.size === 0,
          slots: [],
        });
      }
      groups.get(key).slots.push(slot);
      return groups;
    }, new Map()).values()
  );

  const handleDateSelect = (d) => {
    if (d.status !== 'unavailable' && d.iso >= getTodayIndiaDateKey()) {
      setSelectedDate(d);
      setSelectedTime(null);
    }
  };

  const handleTimeSelect = (slot) => {
    if (!slot.disabled && !slot.isPast) setSelectedTime(slot.time);
  };

  const paymentMethods = paymentOptions.methods;
  useEffect(() => {
    if (!requestId && !paymentMethods.some(method => method.id === paymentMethod)) setPaymentMethod(paymentMethods[0]?.id || '');
  }, [paymentMethod, paymentMethods, requestId]);

  const dateStr = selectedDate ? `${selectedDate.day}, ${selectedDate.label}` : '';
  const patientName = patient.name.replace(' (You)', '') || 'Not Provided';

  const goToPayment = () => {
    if (isEmergency) return;
    if (selectedDate && selectedTime && hasClinics && appointmentLocation.trim()) {
      if (!selectedSlot || isBookedSlot(selectedDate.iso, selectedSlot.minutes)) {
        setBookError('This slot is already booked. Please select another time.');
        setSelectedTime(null);
        return;
      }
      if (selectedSlot.unavailable) {
        setBookError('The doctor is unavailable for this time. Please select another time.');
        setSelectedTime(null);
        return;
      }
      if (selectedDate.iso < getTodayIndiaDateKey()) {
        setBookError('Cannot book an appointment for a past date.');
        return;
      }
      if (selectedDate.iso === getTodayIndiaDateKey()) {
        const slot = selectedDateSlots.find((s) => s.time === selectedTime);
        if (slot && (slot.disabled || slot.isPast || slot.minutes <= getNowIndiaMinutes())) {
          setBookError('This slot has already passed. Please select an upcoming time slot.');
          setSelectedTime(null);
          return;
        }
      }
      setBookError('');
      setStep('payment');
    }
  };

  const [booking, setBooking] = useState(false);
  const [bookError, setBookError] = useState('');
  const emergencyReady = canSendEmergency({ doctorId, clinicId: selectedClinicId, reason: emergencyReason, booking });

  // Convert "09:30 AM" / "01:30 PM" -> "09:30:00" / "13:30:00" for MySQL TIME
  const to24Hour = (t) => {
    if (!t) return '09:00:00';
    const m = t.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!m) return t.length === 5 ? `${t}:00` : t;
    let hour = parseInt(m[1], 10);
    const min = m[2];
    const ampm = m[3].toUpperCase();
    if (ampm === 'PM' && hour !== 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${min}:00`;
  };

  const confirmBooking = async () => {
    if (booking) return;
    if (!isEmergency && !usesRemaining && !paymentMethods.some(method => method.id === paymentMethod)) { setBookError('Select an available payment method.'); return; }
    if (requestId && !usesRemaining && isOnlinePayment(paymentMethod)) {
      setBooking(true); setBookError('');
      try { await payForAppointment(requestId, paymentMethod); setStep('success'); }
      catch (error) { if (error.slotReleased) setRequestId(''); if (error.code !== 'PAYMENT_CANCELLED') setBookError(error.response?.data?.message || error.message); }
      finally { setBooking(false); }
      return;
    }
    if (isEmergency) {
      if (!selectedClinic?.id && !selectedClinicId) {
        setBookError('Please select a clinic for your emergency request.');
        return;
      }
      if (!emergencyReason || !emergencyReason.trim()) {
        setBookError('Please enter a brief description of the emergency.');
        return;
      }
    }
    if (!hasClinics) {
      setBookError('This doctor has no clinic available, so the appointment cannot be booked.');
      return;
    }
    if (!isEmergency && (!selectedSlot || isBookedSlot(selectedDate?.iso, selectedSlot.minutes))) {
      setBookError('This slot is already booked. Please select another time.');
      setStep('select');
      setSelectedTime(null);
      return;
    }
    if (!isEmergency && selectedDate?.iso < getTodayIndiaDateKey()) {
      setBookError('Cannot book an appointment for a past date.');
      setStep('select');
      setSelectedTime(null);
      return;
    }
    setBooking(true);
    setBookError('');

    requestKey.current ||= globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    const formattedTime = to24Hour(selectedTime);
    const isoDate = `${selectedDate?.iso}T${formattedTime}+05:30`;

    const payload = isEmergency ? emergencyBookingPayload({ doctorId, clinicId: selectedClinic.id, reason: emergencyReason, location: appointmentLocation || selectedClinic.address }) : {
      doctor_id: doctorId,
      counselorId: doctorId,
      patient_id: getCurrentUserId(),
      appointment_date: selectedDate?.iso || null,
      appointment_time: formattedTime,
      date: isoDate,
      clinic_id: selectedClinic.id,
      clinic: selectedClinic.name,
      schedule_slot_position: selectedSlotToken,
      slot_index: selectedSlot?.slotIndex,
      slot_duration: selectedSlot?.duration,
      slot_start_time: formattedTime,
      location: appointmentLocation.trim(),
      patient_location: appointmentLocation.trim(),
      appointment_location: appointmentLocation.trim(),
      consultation_mode: selectedMode.id,
      fee: payableFee,
      payment_method: usesRemaining ? undefined : paymentMethod,
      ...(timeChoice && paymentMethod !== 'free' ? timeChoice.body : {}),
      idempotency_key: requestKey.current,
      follow_up_id: selectedFollowUp || undefined,
      notes: `Consultation: ${selectedMode.name} at ${selectedClinic.name}. Location: ${appointmentLocation.trim()}`,
      booking_source: 'online',
      priority: appointmentPriority,
      emergency_reason: isEmergency ? emergencyReason.trim() : undefined,
    };

    try {
      const res = await axios.post(`${API_BASE_URL}/api/appointments`, payload, {
        headers: getAuthHeaders(),
      });
      const data = res.data?.data || res.data || {};
      const respToken =
        data.token_number ??
        data.tokenNumber ??
        data.appointment_token ??
        data.queue_token ??
        data.token;
      setToken(respToken ?? selectedSlotToken ?? null);
      const appointmentId = String(data._id || data.id || '');
      setRequestId(appointmentId);
      if (selectedFollowUp) onFollowUpBooked?.(selectedFollowUp);
      if (!usesRemaining && isOnlinePayment(paymentMethod)) await payForAppointment(appointmentId, paymentMethod);
      setStep('success');
    } catch (err) {
      if (err.slotReleased) setRequestId('');
      if (err.response || err.slotReleased) requestKey.current = '';
      if (['REMAINING_TIME_AVAILABLE', 'PRICE_CHANGED', 'NOT_ENOUGH_REMAINING_TIME', 'NO_REMAINING_TIME'].includes(err.response?.data?.code)) time.reload();
      // Reload the choices so a used free session is no longer offered.
      if (err.response?.data?.code === 'FREE_SESSION_NOT_AVAILABLE') window.dispatchEvent(new CustomEvent('provider-payment-settings-updated'));
      if (err.code !== 'PAYMENT_CANCELLED') setBookError(err.response?.data?.message || err.message || 'Failed to book appointment. Please try again.');
    } finally {
      setBooking(false);
    }
  };

  const bookAnother = () => onClose?.();

  // After success, auto-return after 6 seconds
  useEffect(() => {
    if (step === 'success') {
      const t = setTimeout(() => onClose?.(), 6000);
      return () => clearTimeout(t);
    }
  }, [step, onClose]);

  const summarySteps = [
    {
      key: 'datetime',
      icon: 'fa-calendar',
      label: isEmergency ? 'Emergency Request' : 'Date & Time',
      value: isEmergency ? 'Send now — no time slot required' : selectedDate && selectedTime ? `${selectedDate.day}, ${selectedDate.label} • ${selectedTime}` : null,
      active: false,
    },
    {
      key: 'clinic',
      icon: 'fa-hospital',
      label: 'Selected Clinic',
      value: selectedClinic.name,
      active: false,
    },
    {
      key: 'location',
      icon: 'fa-location-dot',
      label: 'Location',
      value: appointmentLocation.trim() || null,
      active: false,
    },
    {
      key: 'mode',
      icon: selectedMode.icon,
      label: 'Consultation Mode',
      value: isEmergency ? 'In-Clinic Visit' : `${selectedMode.name}${selectedMode.fee > 0 ? ` +${displayFee(selectedMode.fee)}` : ''}`,
      active: false,
    },
    {
      key: 'patient',
      icon: 'fa-user',
      label: 'Patient Info',
      value: patient.name.replace(' (You)', ''),
      active: false,
    },
    { key: 'review', icon: 'fa-clipboard-check', label: 'Review', value: null, active: false },
    { key: 'payment', icon: 'fa-credit-card', label: 'Payment', value: null, active: false },
  ];

  /* ===== Success screen ===== */
  if (step === 'success') {
    return (
      <div className="abm-modal-overlay" onClick={onClose}>
        <div className="abm-modal-container" onClick={(e) => e.stopPropagation()}>
          <PortalElement as="button" className="abm-modal-close-btn" onClick={onClose} type="button" aria-label="Close">
            <i className="fa-solid fa-xmark"></i>
          </PortalElement>

          <div className="abm-page abm-success-page">
            <div className="abm-success">
              <div className="abm-success-hero">
                <div className="abm-success-icon"><i className="fa-solid fa-check"></i></div>
                <h2 className="abm-success-title">{isEmergency ? <PortalText text={"Emergency Appointment Requested"} /> : <PortalText text={"Appointment Booked Successfully!"} />}</h2>
                <p className="abm-success-sub">{isEmergency ? <PortalText text={"Your emergency request has been sent to the clinic for the doctor and care team to review. The clinic will confirm consultation timing."} /> : <PortalText text={"A confirmation notification with all the details has been generated for you."} />}</p>
                {followUpNotice && <p role="status">{followUpNotice}</p>}
              </div>

              <div className="abm-success-card">
                <div className="abm-success-token">
                  <div className="abm-success-token-left">
                    <span className="abm-success-token-label"><i className="fa-solid fa-ticket"></i> {isEmergency ? <PortalText text={"Request Status"} /> : <PortalText text={"Token Number"} />}</span>
                    <span className="abm-success-token-note">{isEmergency ? <PortalTemplate text={"Request ID: {0}"} values={[requestId]} /> : <PortalText text={"Arrive 15 minutes early"} />}</span>
                  </div>
                  <span className="abm-success-token-num">{isEmergency ? <PortalText text={"Sent"} /> : token != null ? `#${token}` : <PortalText text={"Pending"} />}</span>
                </div>

                <div className="abm-success-grid">
                  <div className="abm-pay-row"><span><i className="fa-solid fa-user"></i><PortalText text={" Patient"} /></span><strong>{patientName}</strong></div>
                  <div className="abm-pay-row"><span><i className="fa-solid fa-user-doctor"></i><PortalText text={" Doctor"} /></span><strong>{doctor.name}</strong></div>
                  <div className="abm-pay-row"><span><i className="fa-solid fa-hospital"></i><PortalText text={" Clinic"} /></span><strong>{selectedClinic.name}</strong></div>
                  <div className="abm-pay-row"><span><i className="fa-solid fa-location-dot"></i><PortalText text={" Location"} /></span><strong>{appointmentLocation}</strong></div>
                  <div className="abm-pay-row"><span><i className={`fa-solid ${selectedMode.icon}`}></i><PortalText text={" Consultation Mode"} /></span><strong>{selectedMode.name}</strong></div>
                  <div className="abm-pay-row"><span><i className="fa-regular fa-calendar"></i><PortalText text={" Date"} /></span><strong>{isEmergency ? <PortalText text={"Requested today"} /> : dateStr}</strong></div>
                  <div className="abm-pay-row"><span><i className="fa-regular fa-clock"></i><PortalText text={" Time"} /></span><strong>{isEmergency ? <PortalText text={"Clinic will confirm"} /> : selectedTime}</strong></div>
                </div>

                {!isEmergency && <div className="abm-pay-row abm-pay-total abm-success-total"><span><PortalText text={"Total Fee"} /></span><strong>{displayFee(payableFee)}</strong></div>}
              </div>

              <button className="abm-confirm abm-success-btn" onClick={bookAnother}>
                <i className="fa-solid fa-plus"></i><PortalText text={" Book Another Appointment"} /></button>
              <div className="abm-success-redirect">
                <i className="fa-solid fa-rotate-right"></i><PortalText text={" Closing dialog shortly…"} /></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ===== Review & Payment screen ===== */
  if (step === 'payment') {
    return (
      <div className="abm-modal-overlay" onClick={onClose}>
        <div className="abm-modal-container" onClick={(e) => e.stopPropagation()}>
          <PortalElement as="button" className="abm-modal-close-btn" onClick={onClose} type="button" aria-label="Close">
            <i className="fa-solid fa-xmark"></i>
          </PortalElement>

          <div className="abm-page abm-pay-page">
            <div className="abm-pay">
              <div className="abm-pay-header">
                <h2 className="abm-pay-heading"><PortalText text={"Review & Payment"} /></h2>
                <p className="abm-pay-subheading"><PortalText text={"Please review your appointment details before confirming"} /></p>
              </div>

              <div className="abm-pay-grid">
                {/* Left: details + payment */}
                <div className="abm-pay-main">
                  {/* Appointment summary */}
                  <div className="abm-pay-card">
                    <h3 className="abm-pay-card-title"><i className="fa-regular fa-calendar-check"></i><PortalText text={" Appointment Summary"} /></h3>
                    {isEmergency && <div className="abm-emergency-summary"><strong><PortalText text={"Emergency appointment"} /></strong><p>{emergencyReason}</p><small><PortalText text={"Subject to clinic confirmation."} /></small></div>}
                    <div className="abm-pay-rows2">
                      <div className="abm-pay-row"><span><i className="fa-solid fa-user"></i><PortalText text={" Patient"} /></span><strong>{patientName}</strong></div>
                      <div className="abm-pay-row"><span><i className="fa-solid fa-user-doctor"></i><PortalText text={" Doctor"} /></span><strong>{doctor.name}</strong></div>
                      <div className="abm-pay-row"><span><i className="fa-solid fa-hospital"></i><PortalText text={" Clinic"} /></span><strong>{selectedClinic.name}</strong></div>
                      <div className="abm-pay-row"><span><i className="fa-solid fa-location-dot"></i><PortalText text={" Location"} /></span><strong>{appointmentLocation}</strong></div>
                      <div className="abm-pay-row"><span><i className={`fa-solid ${selectedMode.icon}`}></i><PortalText text={" Mode"} /></span><strong>{selectedMode.name}</strong></div>
                      <div className="abm-pay-row"><span><i className="fa-regular fa-calendar"></i><PortalText text={" Date"} /></span><strong>{dateStr}</strong></div>
                      <div className="abm-pay-row"><span><i className="fa-regular fa-clock"></i><PortalText text={" Time"} /></span><strong>{selectedTime}</strong></div>
                    </div>
                  </div>

                  {isVideo && (time.options || time.loading) && <div className="abm-pay-card"><TimeChoices booking={{ ...time, choice: paymentMethod === 'free' ? null : time.choice, pick: key => { time.pick(key); if (paymentMethod === 'free') setPaymentMethod(paymentMethods.find(method => method.id !== 'free')?.id || ''); } }} disabled={booking || Boolean(requestId)} /></div>}
                  {(!usesRemaining || paymentOptions.freeSession?.available) && <ProviderPaymentChoices options={usesRemaining ? { ...paymentOptions, methods: paymentOptions.methods.filter(method => method.id === 'free'), displayMethods: paymentOptions.displayMethods?.filter(method => method.id === 'free') } : paymentOptions} value={usesRemaining ? '' : paymentMethod} onChange={setPaymentMethod} disabled={booking || Boolean(requestId)} />}
                  {matchingFollowUps.length > 0 && <div className="abm-pay-card"><label htmlFor="appointment-followup"><strong>Is this a follow-up visit?</strong></label><select id="appointment-followup" value={selectedFollowUp} onChange={event => setSelectedFollowUp(event.target.value)} disabled={booking || Boolean(requestId) || Boolean(incoming?.followUpId)} style={{ display: 'block', width: '100%', marginTop: 8, padding: 10 }}><option value="">Normal appointment</option>{matchingFollowUps.map(row => <option key={row.id || row._id} value={row.id || row._id}>{new Date(row.follow_up_date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })} — {row.reason || 'Follow-up'} ({String(row.status).replace(/_/g, ' ')})</option>)}</select>{incoming?.followUpId && <p role="status">This appointment is linked to the selected follow-up.</p>}</div>}
                  {followUpNotice && <p role="status">{followUpNotice}</p>}

                  <div className="abm-pay-info">
                    <i className="fa-solid fa-circle-info"></i>
                    <span><PortalText text={"Your appointment will be reserved immediately upon confirmation. All details will be stored in your dashboard."} /></span>
                  </div>
                </div>

                {/* Right: token + fee + confirm (sticky) */}
                <aside className="abm-pay-side">
                  <div className="abm-token-banner">
                    <div className="abm-token-ic"><i className="fa-solid fa-ticket"></i></div>
                    <div className="abm-token-label"><PortalText text={"Final Token"} /></div>
                    <div className="abm-token-num">{selectedTime ? <PortalText text={"1 Token"} /> : <PortalText text={"Select a time"} />}</div>
                    <div className="abm-token-note">{selectedTime ? <PortalTemplate text={"{0} appointment slot"} values={[selectedTime]} /> : <PortalText text={"Select a time slot"} />}</div>
                    <div className="abm-token-note"><PortalText text={"One confirmed booking creates one backend token. Your final token appears after booking."} /></div>
                    <div className="abm-token-note"><i className="fa-regular fa-clock"></i><PortalText text={" Arrive 15 minutes early"} /></div>
                  </div>

                  <div className="abm-pay-card">
                    <h3 className="abm-pay-card-title"><i className="fa-solid fa-receipt"></i><PortalText text={" Fee Breakdown"} /></h3>
                    <div className="abm-pay-row"><span><PortalText text={"Consultation Fee"} /></span><strong>{displayFee(selectedClinic.fee)}</strong></div>
                    {selectedMode.fee > 0 && (
                      <div className="abm-pay-row"><span>{selectedMode.name}</span><strong>+{displayFee(selectedMode.fee)}</strong></div>
                    )}
                    {usesRemaining && totalFee > 0 && <div className="abm-pay-row"><span><PortalText text={"Paid with remaining time"} /></span><strong>-{displayFee(totalFee)}</strong></div>}
                    {timeChoice?.kind === 'paid' && paymentMethod !== 'free' && <div className="abm-pay-row"><span><PortalText text={"Session time"} /> ({timeChoice.name})</span><strong>{sessionFee === totalFee ? <PortalText text={"Included"} /> : `${sessionFee > totalFee ? '+' : '-'}${displayFee(Math.abs(sessionFee - totalFee))}`}</strong></div>}
                    {paymentMethod === 'free' && totalFee > 0 && <div className="abm-pay-row"><span><PortalText text={"Free session"} /></span><strong>-{displayFee(totalFee)}</strong></div>}
                    <div className="abm-pay-row abm-pay-total"><span><PortalText text={"Total"} /></span><strong>{displayFee(payableFee)}</strong></div>
                  </div>

                  <button className="abm-btn-confirm2 abm-pay-confirm-full" onClick={confirmBooking} disabled={booking || (isVideo && time.loading) || (!usesRemaining && (!paymentMethod || paymentOptions.loading || Boolean(paymentOptions.error)))} type="button">
                    {booking ? (
                      <><i className="fa-solid fa-spinner fa-spin"></i><PortalText text={" Booking…"} /></>
                    ) : (
                      <><i className="fa-solid fa-lock"></i><PortalText text={requestId ? ' Retry Payment · ' : !usesRemaining && isOnlinePayment(paymentMethod) ? ' Pay & Book · ' : ' Confirm & Book · '} />{displayFee(payableFee)}</>
                    )}
                  </button>
                  {bookError && <p className="abm-pay-error">{bookError}</p>}
                  <button className="abm-btn-back2 abm-pay-back-full" onClick={() => setStep('select')} disabled={booking || Boolean(requestId)} type="button">
                    <i className="fa-solid fa-arrow-left"></i><PortalText text={" Back"} /></button>
                </aside>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ===== Step 1: Selection ===== */
  return (
    <div className="abm-modal-overlay" onClick={onClose}>
      <div className="abm-modal-container" onClick={(e) => e.stopPropagation()}>
        <PortalElement as="button" className="abm-modal-close-btn" onClick={onClose} type="button" aria-label="Close">
          <i className="fa-solid fa-xmark"></i>
        </PortalElement>

        <div className="abm-page">
          <div className="abm-grid">

            {/* Left column (header + date picker) */}
            <div className="abm-left">

              {/* Header row: doctor | clinic+patient stack */}
              <div className="abm-header">
                {/* Doctor Card */}
                <div className="abm-card abm-doctor">
                  <div className="abm-doctor-top">
                    {doctor.profilePhoto ? (
                      <img src={doctor.profilePhoto} alt={doctor.name} className="abm-avatar-img" />
                    ) : (
                      <div className="abm-avatar" style={{ background: '#0d9488' }}>
                        {getDoctorInitials(doctor.name)}
                      </div>
                    )}
                    <div className="abm-doctor-info">
                      <div className="abm-doctor-name">{doctor.name}</div>
                      <div className="abm-doctor-specialty">{doctor.specialty} • {doctor.experience}</div>
                      <div className="abm-doctor-rating">
                        <i className="fa-solid fa-star"></i> {doctor.rating}/5 <span>({doctor.reviews})</span>
                      </div>
                    </div>
                  </div>
                  <div className="abm-doctor-divider"></div>
                  <div className="abm-doctor-badges">
                    <span className="abm-badge"><i className="fa-solid fa-globe"></i> {doctor.languages}</span>
                    <span className="abm-badge"><i className="fa-regular fa-clock"></i><PortalText text={" Next available: "} />{doctor.nextAvailable}</span>
                  </div>
                </div>

                {/* Clinic details */}
                <div className="abm-side-stack">
                  <div className="abm-card abm-clinic-details">
                    <div className="abm-cd-title"><i className="fa-solid fa-hospital"></i><PortalText text={" Clinic Details"} /></div>
                    <div className="abm-cd-row"><span className="abm-cd-key"><PortalText text={"Location:"} /></span> {selectedClinic.address || <PortalText text={"Not specified"} />}{selectedClinic.mapUrl && <> <a href={selectedClinic.mapUrl} target="_blank" rel="noopener noreferrer"><PortalText text={"View on map"} /></a></>}</div>
                    <div className="abm-cd-row"><span className="abm-cd-key"><PortalText text={"Available Days:"} /></span> {selectedClinic.days}</div>
                    <div className="abm-cd-row"><span className="abm-cd-key"><PortalText text={"Timings:"} /></span> {selectedClinic.timings}</div>
                    <div className="abm-cd-row"><span className="abm-cd-key"><PortalText text={"Consultation Fee:"} /></span> {displayFee(selectedClinic.fee)}</div>
                  </div>
                </div>
              </div>

              {/* Clinic + Consultation Mode selectors */}
              <div className="abm-selectors">
                {/* Clinic dropdown */}
                <div className="abm-select">
                  <button className="abm-select-head" type="button" onClick={() => { setClinicOpen(!clinicOpen); setModeOpen(false); }}>
                    <span className="abm-select-icon"><i className="fa-solid fa-hospital"></i></span>
                    <span className="abm-select-headtext">
                      <span className="abm-select-eyebrow"><PortalText text={"CLINIC"} /></span>
                      <span className="abm-select-current">{selectedClinic.name}</span>
                    </span>
                    <i className={`fa-solid fa-chevron-${clinicOpen ? 'up' : 'down'} abm-select-caret`}></i>
                  </button>

                  {clinicOpen && (
                    <div className="abm-select-body">
                      <div className="abm-select-subtitle"><i className="fa-solid fa-hospital"></i><PortalText text={" Select Clinic for "} />{doctor.name}</div>
                      {clinicsLoading && <div className="abm-opt-loading"><i className="fa-solid fa-spinner fa-spin"></i><PortalText text={" Loading clinics..."} /></div>}
                      {clinics.map((c) => (
                        <div
                          key={c.id || c.name}
                          className={`abm-opt-card ${selectedClinicId === c.id ? 'selected' : ''}`}
                          onClick={() => {
                            if (booking) return;
                            if (c.id) { setSelectedClinicId(c.id); setSelectedFollowUp(''); }
                            if (c.address) setAppointmentLocation(c.address);
                            setClinicOpen(false);
                          }}
                        >
                          <div className="abm-opt-main">
                            <div className="abm-opt-name"><span className="abm-opt-dot"></span> {c.name}</div>
                            <div className="abm-opt-addr">{c.address}</div>
                            <div className="abm-opt-tags">
                              <span className="abm-opt-tag blue"><i className="fa-regular fa-calendar"></i> {c.days}</span>
                              <span className="abm-opt-tag gray"><i className="fa-regular fa-clock"></i> {c.timings}</span>
                              <span className="abm-opt-tag green"><i className="fa-solid fa-money-bill"></i> {displayFee(c.fee)}</span>
                            </div>
                          </div>
                          {selectedClinicId === c.id && <span className="abm-opt-check"><i className="fa-solid fa-check"></i></span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Consultation Mode dropdown */}
                {!isEmergency && <div className="abm-select">
                  <button className="abm-select-head" type="button" onClick={() => { setModeOpen(!modeOpen); setClinicOpen(false); }}>
                    <span className="abm-select-icon"><i className={`fa-solid ${selectedMode.icon}`}></i></span>
                    <span className="abm-select-headtext">
                      <span className="abm-select-eyebrow"><PortalText text={"CONSULTATION MODE"} /></span>
                      <span className="abm-select-current">{selectedMode.name}</span>
                    </span>
                    <i className={`fa-solid fa-chevron-${modeOpen ? 'up' : 'down'} abm-select-caret`}></i>
                  </button>

                  {modeOpen && (
                    <div className="abm-select-body">
                      <div className="abm-select-subtitle"><i className="fa-solid fa-comment-medical"></i><PortalText text={" Select Consultation Mode"} /></div>
                      {modes.map((m) => (
                        <div
                          key={m.id}
                          className={`abm-opt-card ${selectedModeId === m.id ? 'selected' : ''}`}
                          onClick={() => { setSelectedModeId(m.id); setModeOpen(false); }}
                        >
                          <div className="abm-opt-mode-ic"><i className={`fa-solid ${m.icon}`}></i></div>
                          <div className="abm-opt-main">
                            <div className="abm-opt-name">{m.name}</div>
                            <div className="abm-opt-addr">{m.desc}</div>
                            {m.id === 'video' && <span className="abm-opt-fee"><PortalText text={"Additional Fee: "} />{displayFee(m.fee)}</span>}
                          </div>
                          {selectedModeId === m.id && <span className="abm-opt-check"><i className="fa-solid fa-check"></i></span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>}
              </div>

              <div className="abm-location-field">
                <label htmlFor="appointment-location"><i className="fa-solid fa-location-dot"></i> {isEmergency ? <PortalText text={"Your Location (optional)"} /> : <PortalText text={"Appointment Location"} />}</label>
                <PortalElement as="input"
                  id="appointment-location"
                  type="text"
                  value={appointmentLocation}
                  onChange={(event) => setAppointmentLocation(event.target.value)}
                  placeholder="Enter area, address or clinic location"
                  required={!isEmergency}
                />
              </div>

              {!isEmergency && <div className="abm-main">
                <div className="abm-section-head">
                  <h3 className="abm-section-title"><PortalText text={"Choose Appointment Date"} /></h3>
                  <div className="abm-month-nav">
                    <span>{calendarMonthLabel}</span>
                  </div>
                </div>

                {/* Legend */}
                <div className="abm-legend">
                  {legend.map((l) => (
                    <span key={l.label} className="abm-legend-item">
                      <span className={`abm-legend-dot ${l.className}`}></span> {l.label}
                    </span>
                  ))}
                </div>

                {/* Date cards */}
                <div className="abm-dates">
                  {calendarDates.map((d) => {
                    const isSelected = selectedDate?.iso === d.iso;
                    return (
                      <button
                        key={d.iso}
                        type="button"
                        className={`abm-date ${d.status} ${isSelected ? 'selected' : ''}`}
                        onClick={() => handleDateSelect(d)}
                        disabled={d.status === 'unavailable'}
                      >
                        <span className="abm-date-day">{d.day}</span>
                        <span className="abm-date-num">{d.date}</span>
                        <span className="abm-date-slots">
                          {d.status === 'available'
                            ? <PortalTemplate text={"{0} slots"} values={[slotsForDate(d).filter((slot) => !slot.disabled && !slot.isPast).length]} />
                            : <PortalText text={"No slots"} />}
                        </span>
                        {d.note && <span className="abm-date-note">{d.note}</span>}
                      </button>
                    );
                  })}
                </div>

                <div className="abm-hr"></div>

                {/* Time slots */}
                {availabilityLoading && (
                  <div className="abm-availability-state">
                    <i className="fa-solid fa-spinner fa-spin"></i><PortalText text={" Loading doctor availability..."} /></div>
                )}
                {selectedDate && !availabilityLoading && (
                  <div className="abm-times">
                    <h4 className="abm-times-title"><PortalText text={"Available Times for "} />{selectedDate.day}, {selectedDate.label}
                      <span>{selectedDateAvailableCount}<PortalText text={" separate appointment slot"} />{selectedDateAvailableCount === 1 ? '' : 's'}</span>
                    </h4>
                    {slotGroups.length > 0 ? (
                      slotGroups.map((group) => (
                        <div className="abm-times-group" key={group.label}>
                          <span className="abm-times-label">
                            {group.icon && <i className="fa-regular fa-clock"></i>} {group.label}
                          </span>
                          <div className="abm-time-slots">
                            {group.slots.map((slot) => (
                              <button
                                key={slot.time}
                                type="button"
                                className={`abm-time ${selectedTime === slot.time ? 'selected' : ''} ${slot.disabled ? 'disabled' : ''} ${slot.unavailable ? 'unavailable' : ''}`} disabled={slot.disabled}
                                onClick={() => handleTimeSelect(slot)}
                              >
                                <span>{slot.time}</span>
                                <small>{slot.unavailable ? <PortalText text={"Unavailable for this time"} /> : <><PortalText text={"Token "} />{slot.tokenNumber}</>}</small>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="abm-availability-state">
                        <i className="fa-regular fa-clock"></i><PortalText text={" No specific time slots for this date."} /></div>
                    )}
                  </div>
                )}
                {!availabilityLoading && !selectedDate && (
                  <div className="abm-availability-state">
                    <i className="fa-regular fa-calendar-xmark"></i><PortalText text={" No slots available in the next 7 days for this clinic."} /></div>
                )}
              </div>}
            </div>

            {/* Right: Booking Summary (timeline, sticky) */}
            <aside className="abm-summary">
              <h3 className="abm-summary-title"><PortalText text={"Booking Summary"} /></h3>
              <div className="abm-summary-doctor">{doctor.name}</div>

              <div className="abm-timeline">
                {summarySteps.filter((s) => !isEmergency || !['payment', 'review'].includes(s.key)).map((s) => (
                  <div key={s.key} className={`abm-step ${s.active ? 'active' : ''}`}>
                    <div className="abm-step-icon"><i className={`fa-solid ${s.icon}`}></i></div>
                    <div className="abm-step-body">
                      <div className="abm-step-label">{s.label}</div>
                      {s.value && <div className="abm-step-value">{s.value}</div>}
                    </div>
                  </div>
                ))}
              </div>

              {!isEmergency && <div className="abm-total">
                <span className="abm-total-label"><PortalText text={"Total Fee"} /></span>
                <span className="abm-total-amount">{displayFee(totalFee)}</span>
              </div>}

              {!hasClinics && (
                <p className="abm-no-clinic">
                  <i className="fa-solid fa-circle-exclamation"></i><PortalText text={" This doctor has no clinic available yet, so booking isn't possible."} /></p>
              )}

              <button
                className="abm-confirm"
                onClick={isEmergency ? confirmBooking : goToPayment}
                type="button"
                disabled={isEmergency ? booking || clinicsLoading : !selectedDate || !selectedTime || !hasClinics || !appointmentLocation.trim()}
              >
                {isEmergency ? booking ? <PortalText text={"Sending..."} /> : <PortalText text={"Send Emergency Request"} /> : <PortalText text={"Confirm Selection"} />} <i className="fa-solid fa-arrow-right"></i>
              </button>
            </aside>

          </div>
        </div>
      </div>
    </div>
  );
};

export default AppointmentBookingModal;
