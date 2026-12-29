import useSocketRefresh from "../../../../hooks/useSocketRefresh";
// import { useState, useEffect } from "react";
// import axios from "axios";
// import { API_BASE_URL } from "../../../../axiosConfig";
// import { getAuthToken } from "./counsellorAuth";

// export default function useAppointments(activeTab) {
//   const [appointments, setAppointments] = useState([]);
//   const [selectedDate, setSelectedDate] = useState(
//     new Date().toLocaleDateString("en-CA"),
//   );

//   const handleUpdateAppointmentStatus = async (id, status) => {
//     try {
//       const token = getAuthToken();
//       await axios.patch(
//         `${API_BASE_URL}/api/appointments/${id}/status`,
//         { status },
//         { headers: { Authorization: `Bearer ${token}` } },
//       );
//       const response = await axios.get(`${API_BASE_URL}/api/appointments`, {
//         params: { date: selectedDate },
//         headers: { Authorization: `Bearer ${token}` },
//       });
//       setAppointments(response.data);
//     } catch (err) {
//       console.error("Error updating appointment status:", err);
//       alert("Failed to update appointment status.");
//     }
//   };

//   useEffect(() => {
//     const fetchAppointments = async () => {
//       try {
//         const token = getAuthToken();
//         const res = await axios.get(`${API_BASE_URL}/api/appointments`, {
//           params: { date: selectedDate },
//           headers: { Authorization: `Bearer ${token}` },
//         });
//         setAppointments(res.data || []);
//       } catch (err) {
//         console.error("Error fetching appointments:", err);
//       }
//     };
//     fetchAppointments();
//   }, [activeTab, selectedDate]);

//   return {
//     appointments,
//     setAppointments,
//     selectedDate,
//     setSelectedDate,
//     handleUpdateAppointmentStatus,
//   };
// }


// hooks/useAppointments.js
import { useState, useCallback, useRef } from "react";
import axios from "axios";
import { API_BASE_URL } from "../../../../axiosConfig";
import { getAuthToken } from "./counsellorAuth";
import {
  getAnonymousParticipantId,
  getAnonymousUserAvatarUrl,
} from "../../../../utils/anonymousUser";

import { getAppointmentPatient, getAppointmentPatientId } from "../appointmentPatient";

const getAppointmentChatId = (appointment = {}) =>
  appointment.chatId ||
  appointment.chat_id ||
  appointment.conversationId ||
  appointment.conversation_id ||
  appointment.chat?.chatId ||
  appointment.chat?._id ||
  appointment.chat?.id;

const getChatPatientId = (chat = {}) => {
  const otherParty = chat.otherParty || chat.user || chat.patient || {};
  return getAnonymousParticipantId({
    ...otherParty,
    userId: chat.userId || otherParty.userId,
    receiverId: chat.receiverId || otherParty.receiverId,
  });
};

const findMatchingChat = (appointment, chats = []) => {
  const appointmentChatId = getAppointmentChatId(appointment);
  if (appointmentChatId) {
    const directMatch = chats.find((chat) =>
      [chat.chatId, chat.id, chat._id].some(
        (id) => id && String(id) === String(appointmentChatId),
      ),
    );
    if (directMatch) return directMatch;
  }

  const patientId = getAppointmentPatientId(appointment);
  if (!patientId) return null;

  return chats.find((chat) => String(getChatPatientId(chat)) === String(patientId)) || null;
};

const normalizeAppointmentList = (payload) => {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.appointments)) return payload.appointments;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.appointments)) return payload.data.appointments;
  return [];
};

export const mergeAppointmentPatientAvatar = (
  appointment,
  chat,
  profile = null,
) => {
  const chatPeer = chat?.otherParty || chat?.user || chat?.patient || {};
  const existingPatient = getAppointmentPatient(appointment);
  const avatarUrl =
    getAnonymousUserAvatarUrl(profile || {}) ||
    getAnonymousUserAvatarUrl(existingPatient) ||
    getAnonymousUserAvatarUrl(chatPeer) ||
    getAnonymousUserAvatarUrl(appointment);

  if (!avatarUrl) return appointment;

  const patientPatch = {
    ...(profile || {}),
    ...chatPeer,
    ...existingPatient,
    avatarUrl,
    anonymousAvatarUrl: avatarUrl,
    profilePhoto: avatarUrl,
  };

  return {
    ...appointment,
    avatarUrl,
    anonymousAvatarUrl: avatarUrl,
    profilePhoto: avatarUrl,
    user: appointment.user ? { ...appointment.user, ...patientPatch } : patientPatch,
    patient: appointment.patient ? { ...appointment.patient, ...patientPatch } : appointment.patient,
    client: appointment.client ? { ...appointment.client, ...patientPatch } : appointment.client,
  };
};

export default function useAppointments(activeTab) {
  const [appointments, setAppointments] = useState([]);
  const [sessionAppointments, setSessionAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [appointmentsError, setAppointmentsError] = useState(false);
  const appointmentRequestVersion = useRef(0);
  
  // ✅ Appointments ke liye - empty by default (saare appointments)
  const [selectedDate, setSelectedDate] = useState("");
  
  // ✅ Sessions ke liye - today's date by default
  const [sessionSelectedDate, setSessionSelectedDate] = useState(
    new Date().toISOString().split('T')[0] // Today's date in YYYY-MM-DD
  );

  const getCounselorChats = useCallback(async (token) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/chat/chats`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return Array.isArray(response.data?.chats) ? response.data.chats : [];
    } catch (error) {
      console.error("Error fetching chats for appointment avatars:", error);
      return [];
    }
  }, []);

  const getUserProfile = useCallback(async (token, userId) => {
    if (!userId) return null;
    try {
      const response = await axios.get(
        `${API_BASE_URL}/api/auth/getUser/${encodeURIComponent(userId)}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return response.data?.user || response.data?.data || response.data || null;
    } catch (error) {
      console.error("Error fetching appointment user avatar:", error);
      return null;
    }
  }, []);

  const hydrateAppointmentAvatars = useCallback(async (items, token, chats = []) => {
    const appointments = Array.isArray(items) ? items : [];
    if (!appointments.length) return [];

    return Promise.all(
      appointments.map(async (appointment) => {
        const matchingChat = findMatchingChat(appointment, chats);
        const fromChat = mergeAppointmentPatientAvatar(appointment, matchingChat);
        if (getAnonymousUserAvatarUrl(getAppointmentPatient(appointment))) return fromChat;

        const patientId = getAppointmentPatientId(fromChat);
        const profile = await getUserProfile(token, patientId);
        return mergeAppointmentPatientAvatar(fromChat, matchingChat, profile);
      }),
    );
  }, [getUserProfile]);

  // ✅ Fetch appointments function
  const fetchAppointments = useCallback(async (date) => {
    const requestVersion = ++appointmentRequestVersion.current;
    try {
      setLoading(true);
      const token = getAuthToken();
      if (!token) {
        console.error("No auth token found");
        setAppointmentsError(true);
        setLoading(false);
        return;
      }

      const params = date ? { date } : {};
      
      const res = await axios.get(`${API_BASE_URL}/api/appointments`, {
        params: params,
        headers: { Authorization: `Bearer ${token}` },
      });
      if (requestVersion !== appointmentRequestVersion.current) return;
      
      const allAppointments = normalizeAppointmentList(res.data);
      setAppointments(allAppointments);
      setAppointmentsError(false);
      
      // ✅ Filter confirmed appointments for sessions
      const confirmedAppointments = allAppointments.filter(
        apt => apt.status === "confirmed"
      );
      setSessionAppointments(confirmedAppointments);
      setLoading(false);

      // Appointment data should not wait for optional chat/profile images.
      try {
        const chats = await getCounselorChats(token);
        const enriched = await hydrateAppointmentAvatars(allAppointments, token, chats);
        if (requestVersion !== appointmentRequestVersion.current) return;
        setAppointments(enriched);
        setSessionAppointments(enriched.filter(apt => apt.status === "confirmed"));
      } catch (error) {
        console.warn("Unable to load appointment avatars:", error);
      }
      
    } catch (err) {
      if (requestVersion !== appointmentRequestVersion.current) return;
      console.error("Error fetching appointments:", err);
      setAppointmentsError(true);
      setAppointments([]);
      setSessionAppointments([]);
    } finally {
      if (requestVersion === appointmentRequestVersion.current) setLoading(false);
    }
  }, [getCounselorChats, hydrateAppointmentAvatars]);

  // ✅ Fetch session appointments with date filter
  const fetchSessionAppointments = useCallback(async (date) => {
    try {
      setLoading(true);
      const token = getAuthToken();
      if (!token) {
        console.error("No auth token found");
        setLoading(false);
        return;
      }

      // ✅ Always send date for sessions
      const params = { date: date || new Date().toISOString().split('T')[0] };
      
      const res = await axios.get(`${API_BASE_URL}/api/appointments`, {
        params: params,
        headers: { Authorization: `Bearer ${token}` },
      });
      
      const chats = await getCounselorChats(token);
      const allAppointments = await hydrateAppointmentAvatars(
        normalizeAppointmentList(res.data),
        token,
        chats,
      );
      
      // ✅ Only confirmed appointments for sessions
      const confirmedAppointments = allAppointments.filter(
        apt => apt.status === "confirmed"
      );
      setSessionAppointments(confirmedAppointments);
      
    } catch (err) {
      console.error("Error fetching session appointments:", err);
      setSessionAppointments([]);
    } finally {
      setLoading(false);
    }
  }, [getCounselorChats, hydrateAppointmentAvatars]);

  // ✅ Handle update appointment status
  const handleUpdateAppointmentStatus = useCallback(async (id, status, reason = "", nextAvailability = null) => {
    try {
      const token = getAuthToken();
      if (!token) {
        console.error("No auth token found");
        return "Please log in again.";
      }

      await axios.patch(
        `${API_BASE_URL}/api/appointments/${id}/status`,
        { status, ...(reason ? { reason, cancellation_reason: reason } : {}), ...(nextAvailability ? { next_availability: nextAvailability } : {}) },
        { headers: { Authorization: `Bearer ${token}` } },
      );
      
      // ✅ Refresh based on active tab
      if (activeTab === 'appointments') {
        await fetchAppointments(selectedDate);
      } else if (activeTab === 'sessions') {
        await fetchSessionAppointments(sessionSelectedDate);
      }
      return "";
    } catch (err) {
      console.error("Error updating appointment status:", err);
      const message = err.response?.data?.message || "Failed to update appointment status.";
      // The cancel dialog shows the returned message itself.
      if (status !== "canceled") alert(message);
      return message;
    }
  }, [selectedDate, sessionSelectedDate, activeTab, fetchAppointments, fetchSessionAppointments]);

  // ✅ Handle appointment date change
  const handleDateChange = useCallback((date) => {
    setSelectedDate(date);
  }, []);

  // ✅ Handle session date change
  const handleSessionDateChange = useCallback((date) => {
    setSessionSelectedDate(date);
    // ✅ Fetch with new date
  }, []);

  // ✅ Clear appointment date filter
  const clearDateFilter = useCallback(() => {
    setSelectedDate("");
  }, []);

  // ✅ Clear session date filter (reset to today)
  const clearSessionDateFilter = useCallback(() => {
    const today = new Date().toISOString().split('T')[0];
    setSessionSelectedDate(today);
  }, []);

  // ✅ Fetch appointments when tab changes

  useSocketRefresh(() => {
    if (activeTab === "sessions") return fetchSessionAppointments(sessionSelectedDate);
    return fetchAppointments(activeTab === 'dashboard' ? '' : selectedDate);
  }, ["appointments:updated", "appointmentBooked", "queueUpdated"],
  activeTab === "dashboard" || activeTab === "appointments" || activeTab === "sessions", {
    refreshKey: JSON.stringify([activeTab, selectedDate, sessionSelectedDate]),
  });

  return {
    appointments,
    appointmentsError,
    sessionAppointments,
    setAppointments,
    selectedDate,
    setSelectedDate: handleDateChange,
    sessionSelectedDate,
    setSessionSelectedDate: handleSessionDateChange,
    clearDateFilter,
    clearSessionDateFilter,
    loading,
    handleUpdateAppointmentStatus,
    fetchAppointments,
    fetchSessionAppointments,
  };
}
