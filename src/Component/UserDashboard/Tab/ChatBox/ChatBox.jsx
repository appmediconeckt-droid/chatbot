import useConsultationSession from '../../../common/session/useConsultationSession';
import SessionBar from '../../../common/session/SessionBar';
import SessionTimePrompt from '../../../common/session/SessionTimePrompt';
import { askSessionDetails } from '../../../common/session/SessionRequestDialog';
import { subscribeSocketRefresh } from "../../../../hooks/useSocketRefresh";
import useSocketRefresh from "../../../../hooks/useSocketRefresh";
import ParticipantPhoto from "../../../common/ParticipantPhoto";
import { resolveProfileImage } from "../../../../utils/profileImage";
import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import axios from "axios";
import { Link, useParams, useLocation, useNavigate } from "react-router-dom";
import { FaArrowLeft, FaPhoneAlt, FaSpinner, FaVideo, FaCamera, FaSearch, FaRedoAlt, FaEllipsisV, FaTrash, FaBan, FaPaperclip, FaSmile, FaTimes } from "react-icons/fa";
import "./ChatBox.css";
import VideoCallModal from "../CallModal/VideoCallModal";
import PhotoPreviewModal from "../../../common/PhotoPreviewModal/PhotoPreviewModal";
import { API_BASE_URL } from "../../../../axiosConfig";
import socketService from "../../../../services/socketService";
import useRingtone from "../../../../hooks/useRingtone";
import IncomingCallModal from "../../../common/IncomingCallModal/IncomingCallModal";
import { useUserTranslation, useUserApiTranslation } from "../../../../i18n/LanguageContext";
import RatingModal from "../../../../components/RatingModal";
import ratingService from "../../../../services/ratingService";
import {
  formatPresenceText,
  getPresence,
  getPresenceUserId,
  resolveOfflineLastSeen,
} from "../../../../utils/presence";
import TranslatedMessage from "../../../common/TranslatedMessage";
import { getCallHistoryTone } from "../../../common/callHistoryStyle";

const normalizeCounselor = (counselor) => {
  if (!counselor) return counselor;

  const name = [
    counselor.name,
    counselor.fullName,
    counselor.displayName,
    counselor.counselorName,
  ].find((value) => typeof value === "string" && value.trim());

  const profilePhoto =
    counselor.profilePhoto ||
    counselor.profileImage ||
    counselor.photo ||
    counselor.avatar;

  return {
    ...counselor,
    ...(name ? { name: name.trim() } : {}),
    ...(profilePhoto ? { profilePhoto } : {}),
  };
};

const mergeCounselorProfiles = (storedCounselor, freshCounselor) => {
  const stored = normalizeCounselor(storedCounselor) || {};
  const fresh = normalizeCounselor(freshCounselor) || {};
  const freshValues = Object.fromEntries(
    Object.entries(fresh).filter(([, value]) => value !== undefined && value !== null && value !== ""),
  );
  return normalizeCounselor({ ...stored, ...freshValues });
};

const ChatBox = ({ manageIncomingCalls = true, embedded = false, conversation = null, onClose, onConsultantMentionClick }) => {
  const { t, lang } = useUserTranslation();
  const { translate } = useUserApiTranslation();
  const { id: counselorId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const handleConsultantMentionClick = useCallback((consultantName) => {
    const name = String(consultantName || "").trim();
    if (!name) return;

    if (onConsultantMentionClick) {
      onConsultantMentionClick(name);
      return;
    }

    navigate("/user-dashboard", {
      state: { activePortalTab: "Live Chat", consultantName: name },
    });
  }, [navigate, onConsultantMentionClick]);
  const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 768);
  const { chatId, counselor: initialCounselor, user: initialUser } =
    conversation || location.state || {};

  const [currentChat, setCurrentChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [callHistory, setCallHistory] = useState([]);
  const [currentCounselor, setCurrentCounselor] = useState(() => {
    if (initialCounselor) return normalizeCounselor(initialCounselor);
    return {
      id: counselorId || null,
      name: "Dr. Suresh Reddy",
      specialization: "Clinical Psychologist",
      online: false,
      avatar: null,
      avatarType: "text",
      profilePhoto: null,
      phoneNumber: "+91 98765 43215",
    };
  });

  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [selectedCall, setSelectedCall] = useState(null);
  const [isInitiatingCall, setIsInitiatingCall] = useState(false);
  const [initiatingCallType, setInitiatingCallType] = useState(null);
  const [callError, setCallError] = useState(null);
  const [showIncomingModal, setShowIncomingModal] = useState(false);
  const [incomingCallData, setIncomingCallData] = useState({
    name: "",
    image: null,
    callId: "",
    roomId: "",
    callType: "video",
  });
  const { startRinging, stopRinging } = useRingtone();

  const [newMessage, setNewMessage] = useState("");
  const [conversationSearch, setConversationSearch] = useState("");
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [blockedByUser, setBlockedByUser] = useState(false);
  const [blockedByCounselor, setBlockedByCounselor] = useState(false);
  const chatBlocked = blockedByUser || blockedByCounselor;
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshNotice, setRefreshNotice] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [remoteIsTyping, setRemoteIsTyping] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState(null);
  const [deletingCallId, setDeletingCallId] = useState(null);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [chatStatus, setChatStatus] = useState(null);
  const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);
  const [blockedPopup, setBlockedPopup] = useState({ show: false, reason: "" });
  const [originalMessages, setOriginalMessages] = useState([]);
  const [isTranslating, setIsTranslating] = useState(false);

  const [showCameraPreview, setShowCameraPreview] = useState(false);
  const [cameraStream, setCameraStream] = useState(null);
  const videoRef = useRef(null);

  // ─── Counselor rating ──────────────────────────────────────────────────────
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [ratingSubmitting, setRatingSubmitting] = useState(false);
  const [ratingTarget, setRatingTarget] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [photoSending, setPhotoSending] = useState(false);
  const ratingPromptedRef = useRef(false);
  const [ratingError, setRatingError] = useState("");
  const [ratingSuccess, setRatingSuccess] = useState(false);
  const sessionChatIdRef = useRef(chatId || null);
  const messageGenerationRef = useRef(0);

  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const optionsRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const timeoutRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const messageInputRef = useRef(null);
  const chatSocketRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const prevScrollHeightRef = useRef(0);
  const isUserScrollingRef = useRef(false);
  const isInitialLoadRef = useRef(true);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const getCurrentUser = () => {
    const storedUserData = localStorage.getItem("userData") || localStorage.getItem("user");
    if (!storedUserData) return null;
    try {
      return JSON.parse(storedUserData);
    } catch (e) {
      return null;
    }
  };

  const currentUser = getCurrentUser();
  const resolveCurrentUserId = () => currentUser?.id || currentUser?._id || localStorage.getItem("userId") || null;
  const resolveCounselorId = () => currentCounselor?.id?.toString() || currentCounselor?._id?.toString() || counselorId || currentChat?.counselorId?.toString() || null;

  const peerCounselorId = resolveCounselorId();
  const { session, reload: reloadSession, complete: completeSession, continuePerMinute } = useConsultationSession(peerCounselorId);
  // Only a known closed session blocks the conversation.
  const sessionClosed = Boolean(session) && !session.open && session.status !== "pending";
  const callsClosed = Boolean(session) && !session.open;
  const composerLocked = chatBlocked || sessionClosed;

  const handleCompleteSession = async () => {
    const { askRating } = await completeSession();
    if (askRating) triggerRatingPrompt();
  };
  const handleRequestSession = async () => {
    try {
      const details = await askSessionDetails(peerCounselorId, currentCounselor || {}, { allowRenew: true });
      if (!details) return;
      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      const renew = Boolean(session?.canRenew);
      await axios.post(`${API_BASE_URL}/api/chat/${renew ? `session/${peerCounselorId}/renew` : "start"}`, { counselorId: peerCounselorId, ...details },
        { headers: { Authorization: `Bearer ${token}` } });
      await fetchMessagesFromAPI({ forceRefresh: true });
    } catch (error) {
      setCallError(error.response?.data?.error || "Could not request a session. Please try again.");
    } finally { await reloadSession(); }
  };
  useEffect(() => {
    if (!peerCounselorId) return;
    let active = true;
    axios.get(`${API_BASE_URL}/api/chat/counselor/${encodeURIComponent(peerCounselorId)}`, {
      headers: { Authorization: `Bearer ${localStorage.getItem("accessToken") || localStorage.getItem("token") || ""}` },
    }).then(({ data }) => {
      if (!active || !data.counselor) return;
      const photo = resolveProfileImage(data.counselor, API_BASE_URL);
      setCurrentCounselor(previous => ({ ...previous, profilePhoto: photo, avatar: photo }));
    }).catch(() => { /* Retain the conversation's photo if profile refresh fails. */ });
    return () => { active = false; };
  }, [peerCounselorId]);

  const getProfilePhotoUrl = counselor => resolveProfileImage(counselor, API_BASE_URL);

  const getInitials = (name) => {
    if (!name) return "?";
    return name.split(" ").map((word) => word[0]).join("").toUpperCase().slice(0, 2);
  };

  const scrollToBottom = useCallback((behavior = "smooth", force = false) => {
    if (messagesContainerRef.current && (shouldScrollToBottom || force)) {
      const container = messagesContainerRef.current;
      requestAnimationFrame(() => {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: behavior,
        });
      });
    }
  }, [shouldScrollToBottom]);

  const focusMessageInput = useCallback(() => {
    const input = messageInputRef.current;
    if (!input) return;
    requestAnimationFrame(() => input.focus({ preventScroll: true }));
    setTimeout(() => input.focus({ preventScroll: true }), 50);
  }, []);

  // Keep this conversation timeline chat-only. Call records remain
  // available from the portal's dedicated Call History page.
  const getMergedTimeline = useCallback(() => {
    const allItems = [...messages];
    
    return allItems.sort((a, b) => {
      const timeA = a.fullTime || a.createdAt || a.timestamp || a.time;
      const timeB = b.fullTime || b.createdAt || b.timestamp || b.time;
      return new Date(timeA) - new Date(timeB);
    });
  }, [messages]);

  const getMessageDayKey = (item) => {
    const timestamp = item?.fullTime || item?.createdAt || item?.timestamp;
    const date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? null : date.toDateString();
  };

  const formatMessageDay = (item) => {
    const timestamp = item?.fullTime || item?.createdAt || item?.timestamp;
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return null;
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
    return date.toLocaleDateString([], {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };

  // ─── Rating flow ──────────────────────────────────────────────────────────
  const triggerRatingPrompt = useCallback(async () => {
    if (ratingPromptedRef.current) return;
    const counselorIdResolved = resolveCounselorId();
    if (!counselorIdResolved) return;
    ratingPromptedRef.current = true;
    const target = {
      counselorId: counselorIdResolved,
      counselorName: currentCounselor?.name || "Consultant",
      counselorPhoto: getProfilePhotoUrl(currentCounselor),
      chatId: getChatIdForAPI(),
    };
    setRatingTarget(target);
    setShowRatingModal(true);
    await ratingService.savePendingRating(target);
  }, [currentCounselor]);

  const handleBackClick = async () => {
    if (embedded) {
      onClose?.();
      return;
    }
    const counselorIdResolved = resolveCounselorId();
    const apiChatId = getChatIdForAPI();

    const alreadyRatedCounselor = await ratingService.isAlreadyRated(counselorIdResolved);
    if (alreadyRatedCounselor || ratingPromptedRef.current) {
      navigate(-1);
      return;
    }

    const allPending = await ratingService.getAllPendingRatings();
    const hasPendingRating = allPending.some(r => r.chatId === apiChatId);

    if (hasPendingRating && !ratingPromptedRef.current) {
      ratingPromptedRef.current = true;
      const target = {
        counselorId: counselorIdResolved,
        counselorName: currentCounselor?.name || "Consultant",
        counselorPhoto: getProfilePhotoUrl(currentCounselor),
        chatId: apiChatId,
      };
      setRatingTarget(target);
      setShowRatingModal(true);
      return;
    }

    navigate(-1);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const due = await ratingService.getDuePendingRating();
      if (!cancelled && due && !ratingPromptedRef.current) {
        ratingPromptedRef.current = true;
        setRatingTarget(due);
        setShowRatingModal(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const counselorIdResolved = resolveCounselorId();
    const apiChatId = getChatIdForAPI();
    if (counselorIdResolved && apiChatId) {
      ratingService.savePendingRating({
        counselorId: counselorIdResolved,
        counselorName: currentCounselor?.name || "Consultant",
        counselorPhoto: getProfilePhotoUrl(currentCounselor),
        chatId: apiChatId,
      });
    }
  }, []);

  const handleSubmitRating = async ({ rating, review }) => {
    if (!ratingTarget) return;
    setRatingSubmitting(true);
    setRatingError("");
    try {
      await ratingService.submitRating({
        counselorId: ratingTarget.counselorId,
        rating,
        review,
      });
      setRatingSuccess(true);
      setTimeout(() => setShowRatingModal(false), 1500);
    } catch (e) {
      setRatingError(e.response?.data?.error || "Couldn't submit. Please try again in a moment.");
    } finally {
      setRatingSubmitting(false);
    }
  };

  const handleDismissRating = () => {
    setShowRatingModal(false);
    setRatingError("");
    ratingPromptedRef.current = false;
  };

  const getChatIdForAPI = () => {
    if (chatId) return chatId;
    if (currentChat?.chatId) return currentChat.chatId;
    if (!sessionChatIdRef.current) {
      const stableUserId = getCurrentUser()?.id || "user";
      const stableCounselorId = counselorId || "counselor";
      sessionChatIdRef.current = `chat_${stableUserId}_${stableCounselorId}`.replace(/\s+/g, "_");
    }
    return sessionChatIdRef.current;
  };

  const normalizeCallType = (callType = "video") => {
    const normalized = String(callType || "").toLowerCase();
    return normalized === "audio" || normalized === "voice" ? "voice" : "video";
  };

  // ─── Fetch Call History ──────────────────────────────────────────────────
  const fetchCallHistory = useCallback(async () => {
    try {
      const userId = resolveCurrentUserId();
      const peerId = resolveCounselorId();

      if (!userId || !peerId) {
        setCallHistory([]);
        return;
      }

      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      const response = await axios.get(
        `${API_BASE_URL}/api/video/calls/history/${userId}`,
        {
          params: { page: 1, limit: 100 },
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );

      const matchingCalls = (response.data?.history || [])
        .filter((call) => String(call.withId) === String(peerId))
        .slice(0, 10);

      if (matchingCalls.length > 0) {
        const formattedCalls = matchingCalls.map((call) => {
          const timestamp = new Date(call.timestamp);
          const normalizedCallType = normalizeCallType(call.callType || call.type);
          const isOutgoing = call.role === "initiator";
          
          return {
            id: call.id || `${call.timestamp}-${call.type}`,
            callId: call.id || call.callId,
            type: normalizedCallType,
            direction: isOutgoing ? "outgoing" : "incoming",
            status: call.status || "completed",
            time: !isNaN(timestamp.getTime()) 
              ? timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
              : "",
            fullTime: call.timestamp || new Date().toISOString(),
            timestamp: call.timestamp || new Date().toISOString(),
            duration: call.duration || 0,
            isCall: true,
            role: call.role,
            withId: call.withId,
            _original: call,
          };
        });
        setCallHistory(formattedCalls);
      } else {
        setCallHistory([]);
      }
    } catch (error) {
      console.warn("Unable to load chat call history:", error.message);
      setCallHistory([]);
    }
  }, []);

  const handleAcceptCall = async (callId) => {
    try {
      const resolvedCallId = callId || incomingCallData?.callId || incomingCallData?.id || incomingCallData?._id;

      if (!resolvedCallId) {
        throw new Error("Missing callId for incoming call");
      }

      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      const userId = resolveCurrentUserId();

      if (!userId) {
        throw new Error("User ID missing. Please login again.");
      }

      const response = await axios.put(
        `${API_BASE_URL}/api/video/calls/${resolvedCallId}/accept`,
        {
          acceptorId: userId,
          acceptorType: "user",
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      if (!response.data?.success) {
        throw new Error(response.data?.error || "Failed to accept call");
      }

      let detailedCall = null;
      try {
        const detailsResponse = await axios.get(
          `${API_BASE_URL}/api/video/calls/${resolvedCallId}/details`,
          {
            params: {
              userId,
              userType: "user",
            },
            headers: { Authorization: `Bearer ${token}` },
          },
        );

        detailedCall = detailsResponse.data?.call || null;
      } catch (detailsError) {
        console.warn("Could not fetch accepted call details:", detailsError);
      }
      const incomingType = String(incomingCallData.callType || "video").toLowerCase();
      const modalType = incomingType === "audio" ? "voice" : incomingType;
      const remoteParticipant = detailedCall ? String(detailedCall.initiator?.id) === String(userId) ? detailedCall.receiver : detailedCall.initiator : incomingCallData.from || null;
      const acceptedCallData = {
        id: detailedCall?.id || resolvedCallId,
        callId: resolvedCallId,
        roomId: response.data.roomId || detailedCall?.roomId || incomingCallData.roomId,
        name: remoteParticipant?.displayName || remoteParticipant?.fullName || incomingCallData.name || "Consultant",
        type: modalType,
        callType: modalType,
        profilePic: remoteParticipant?.profilePhoto || incomingCallData.image || null,
        phoneNumber: remoteParticipant?.phoneNumber || remoteParticipant?.phone || "",
        status: response.data.status || detailedCall?.status || "active",
        apiCallData: detailedCall,
        initiator: detailedCall?.initiator,
        receiver: detailedCall?.receiver,
        currentUserId: userId,
        currentUserType: "user",
        isIncoming: true,
      };
      setSelectedCall(acceptedCallData);
      setIsVideoModalOpen(true);
      setShowIncomingModal(false);
      
      await fetchCallHistory();
      
      return response.data;
    } catch (error) {
      console.error("Error accepting call:", error);
      throw error;
    }
  };

  const handleRejectCall = async (callId) => {
    const resolvedCallId = callId || incomingCallData?.callId || incomingCallData?.id || incomingCallData?._id;

    try {
      if (!resolvedCallId) {
        return false;
      }

      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      const userId = resolveCurrentUserId();

      if (!userId) {
        throw new Error("User ID missing. Please login again.");
      }

      await axios.put(
        `${API_BASE_URL}/api/video/calls/${resolvedCallId}/reject`,
        {
          userId,
          reason: "declined",
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      
      await fetchCallHistory();
      
      return true;
    } catch (error) {
      if (error?.response?.status === 404) {
        try {
          const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
          await axios.post(
            `${API_BASE_URL}/api/call/${resolvedCallId}/reject`,
            { reason: "declined" },
            {
              headers: { Authorization: `Bearer ${token}` },
            },
          );
          await fetchCallHistory();
          return true;
        } catch (fallbackError) {
          console.error("Reject fallback failed:", fallbackError);
        }
      }
      console.error("Error rejecting call:", error);
      return false;
    }
  };

  // ─── Translation Functions ──────────────────────────────────────────────
  const translateMessage = useCallback(async (text, targetLang) => {
    return text;
  }, []);

  useEffect(() => {
    if (!lang || lang === 'en') {
      setIsTranslating(false);
      setMessages(originalMessages);
      return;
    }

    if (!originalMessages || originalMessages.length === 0) {
      setIsTranslating(false);
      return;
    }

    let active = true;
    const translateMessages = async () => {
      setIsTranslating(true);
      try {
        const translatedMsgs = await Promise.all(
          originalMessages.map(async (msg) => {
            if (!msg.text || msg.sender === 'user' || msg.isCall) {
              return msg;
            }

            try {
              const translatedText = await translateMessage(msg.text, lang);
              if (translatedText && translatedText !== msg.text) {
                return { ...msg, text: translatedText };
              }
              return msg;
            } catch (error) {
              console.error('Error translating individual message:', error);
              return msg;
            }
          })
        );

        if (active) setMessages(translatedMsgs);
      } catch (error) {
        console.error('❌ Error translating messages:', error);
        if (active) setMessages(originalMessages);
      } finally {
        if (active) setIsTranslating(false);
      }
    };

    translateMessages();
    return () => { active = false; };
  }, [lang, originalMessages]);

  const handleEndCall = async (callId) => {
    try {
      const resolvedCallId = callId || selectedCall?.callId || incomingCallData?.callId || selectedCall?.id || incomingCallData?.id || incomingCallData?._id;

      if (!resolvedCallId) {
        return false;
      }

      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      const userId = resolveCurrentUserId();

      if (!userId) {
        throw new Error("User ID missing. Please login again.");
      }

      await axios.put(
        `${API_BASE_URL}/api/video/calls/${resolvedCallId}/end`,
        {
          userId: userId,
          endedBy: "user",
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      
      await fetchCallHistory();
      
      return true;
    } catch (error) {
      console.error("Error ending call:", error);
      return false;
    }
  };

  const handleScroll = useCallback(() => {
    if (!messagesContainerRef.current) return;
    
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
    
    if (isNearBottom) {
      setShouldScrollToBottom(true);
      isUserScrollingRef.current = false;
    } else {
      setShouldScrollToBottom(false);
      isUserScrollingRef.current = true;
    }
  }, []);

  useEffect(() => {
    const mergedItems = getMergedTimeline();
    if (mergedItems.length === 0) return;
    
    if (isInitialLoadRef.current) {
      scrollToBottom("auto", true);
      
      const timer = setTimeout(() => {
        scrollToBottom("auto", true);
        isInitialLoadRef.current = false;
      }, 50);
      return () => clearTimeout(timer);
    } else if (shouldScrollToBottom) {
      scrollToBottom("smooth");
    } else {
      if (messagesContainerRef.current) {
        prevScrollHeightRef.current = messagesContainerRef.current.scrollHeight;
      }
    }
  }, [messages, callHistory, scrollToBottom, shouldScrollToBottom, getMergedTimeline]);

  useEffect(() => {
    if (!shouldScrollToBottom && messagesContainerRef.current && prevScrollHeightRef.current > 0) {
      const newScrollHeight = messagesContainerRef.current.scrollHeight;
      const scrollDifference = newScrollHeight - prevScrollHeightRef.current;
      if (scrollDifference > 0) {
        messagesContainerRef.current.scrollTop += scrollDifference;
      }
      prevScrollHeightRef.current = newScrollHeight;
    }
  }, [messages, callHistory, shouldScrollToBottom]);

  // ─── Incoming Calls Polling ────────────────────────────────────────────
  useSocketRefresh(async () => {
      try {
        const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
        const userId = resolveCurrentUserId();

        if (!userId || !token || isVideoModalOpen) {
          return;
        }

        const response = await axios.get(
          `${API_BASE_URL}/api/video/calls/pending/${userId}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        );

        const callsList = response.data.pendingRequests || response.data.waitingCalls || response.data.calls || [];

        const currentIncomingId = incomingCallData?.callId || incomingCallData?.id || incomingCallData?._id;
        const stillWaiting = currentIncomingId
          ? callsList.some((c) => (c.callId || c.id || c._id) === currentIncomingId)
          : false;

        if (showIncomingModal && currentIncomingId && !stillWaiting) {
          setShowIncomingModal(false);
          setIncomingCallData({
            name: "",
            image: null,
            callId: "",
            roomId: "",
            callType: "video",
          });
          return;
        }

        if (response.data.success && callsList.length > 0) {
          const waitingCall = callsList.find((call) => {
            const normalizedStatus = String(call.status || "").toLowerCase();
            return (
              !normalizedStatus ||
              normalizedStatus === "waiting" ||
              normalizedStatus === "ringing" ||
              normalizedStatus === "pending" ||
              normalizedStatus === "requested"
            );
          }) || callsList[0];

          if (!waitingCall || showIncomingModal) {
            return;
          }

          const fromData = waitingCall.from || {};

          const callerFullName = fromData.fullName || fromData.displayName || "Consultant";

          const resolvedIncomingCallId = waitingCall.callId || waitingCall.id || waitingCall._id;

          setIncomingCallData({
            callId: resolvedIncomingCallId,
            id: waitingCall.id || resolvedIncomingCallId,
            _id: waitingCall._id || resolvedIncomingCallId,
            roomId: waitingCall.roomId,
            name: callerFullName,
            image: fromData.profilePhoto || null,
            callType: waitingCall.callType || "video",
            from: fromData,
            requestMessage: waitingCall.requestMessage,
            requestedAt: waitingCall.requestedAt,
            expiresAt: waitingCall.expiresAt,
            remainingSeconds: waitingCall.remainingSeconds,
          });
          setShowIncomingModal(true);
        } else if (showIncomingModal) {
          setShowIncomingModal(false);
          setIncomingCallData({
            name: "",
            image: null,
            callId: "",
            roomId: "",
            callType: "video",
          });
        }
      } catch (error) {
        console.error("Error polling for calls:", error);
      }
  }, ["incoming_call_request", "call_accepted", "call_rejected", "call_cancelled", "call_ended", "call_expired", "call_missed"],
  manageIncomingCalls && !isVideoModalOpen, { allowHidden: true, fallbackIntervalMs: 15000 });

  useEffect(() => {
    if (showIncomingModal && !isVideoModalOpen) {
      void startRinging();
      return;
    }

    stopRinging();
  }, [showIncomingModal, isVideoModalOpen, startRinging, stopRinging]);

  useEffect(() => {
    return () => {
      stopRinging();
    };
  }, [stopRinging]);

  // ─── GET messages from API ──────────────────────────────────────────────
  const fetchMessagesFromAPI = async ({ forceRefresh = false } = {}) => {
    const generation = messageGenerationRef.current;
    try {
      const apiChatId = getChatIdForAPI();
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
      if (!apiChatId) throw new Error("Chat ID is missing");
      setIsLoadingMessages(true);
      
      const response = await axios.get(`${API_BASE_URL}/api/chat/chat/${apiChatId}/messages`, {
        params: forceRefresh ? { _refresh: Date.now() } : undefined,
        headers: {
          "Content-Type": "application/json",
          ...(forceRefresh ? { "Cache-Control": "no-cache" } : {}),
          Authorization: `Bearer ${token}`,
        },
      });
      
      if (generation !== messageGenerationRef.current) return false;
      if (!Array.isArray(response.data?.messages)) throw new Error("Invalid chat response");
      if (response.data && response.data.messages) {
        if (response.data.chatStatus) setChatStatus(response.data.chatStatus);
        setBlockedByUser(Boolean(response.data.blockedByUser));
        setBlockedByCounselor(Boolean(response.data.blockedByCounselor));
        const transformedMessages = response.data.messages.map((msg, index) => ({
          id: msg.messageId || msg._id || msg.id || index,
          _id: msg._id || msg.id || null,
          messageId: msg.messageId,
          text: msg.content,
          sender: msg.senderRole === "user" ? "user" : "counselor",
          senderRole: msg.senderRole,
          time: new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          fullTime: msg.createdAt,
          contentType: msg.contentType,
          attachmentUrl: msg.attachmentUrl || null,
          attachmentName: msg.attachmentName || null,
          attachmentMimeType: msg.attachmentMimeType || null,
          attachmentSize: msg.attachmentSize || null,
          isRead: msg.isRead,
          status: "sent",
          isCall: false,
        }));
        setOriginalMessages(transformedMessages);
        setMessages(transformedMessages);
        try {
          const savedChats = JSON.parse(localStorage.getItem("activeChats") || "[]");
          localStorage.setItem("activeChats", JSON.stringify(savedChats.map(chat =>
            chat.chatId === apiChatId ? { ...chat, messages: transformedMessages } : chat
          )));
        } catch (cacheError) {
          console.warn("Could not save offline messages:", cacheError);
        }
        if (currentChat) {
          setCurrentChat((prev) => ({ ...prev, messages: transformedMessages, chatStatus: response.data.chatStatus }));
        }
      }
      
      // Call history is supplementary; its failure must never make a
      // successful message refresh look like it failed.
      Promise.resolve(fetchCallHistory()).catch((callHistoryError) => {
        console.warn("Call history refresh failed:", callHistoryError);
      });
      return true;
      
    } catch (error) {
      console.error("Error fetching messages from API:", error);
      if (generation === messageGenerationRef.current && !error.response) loadMessagesFromLocalStorage();
      Promise.resolve(fetchCallHistory()).catch((callHistoryError) => {
        console.warn("Call history refresh failed:", callHistoryError);
      });
      return false;
    } finally {
      setIsLoadingMessages(false);
    }
  };

  const loadMessagesFromLocalStorage = () => {
    try {
      const savedChats = JSON.parse(localStorage.getItem("activeChats") || "[]");
      const chat = savedChats.find((c) => c.id === currentChat?.id || c.chatId === getChatIdForAPI());
      if (Array.isArray(chat?.messages)) {
        setOriginalMessages(chat.messages);
        setMessages(chat.messages);
      }
    } catch (error) {
      console.error("Error loading messages from localStorage:", error);
    }
  };

  const sendMessageToAPI = async ({ messageContent = "", file = null }) => {
    try {
      const apiChatId = getChatIdForAPI();
      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      let response;
      if (file) {
        const formData = new FormData();
        if (messageContent.trim()) formData.append("content", messageContent.trim());
        formData.append("attachment", file);
        response = await axios.post(`${API_BASE_URL}/api/chat/chat/${apiChatId}/message`, formData, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } else {
        response = await axios.post(`${API_BASE_URL}/api/chat/chat/${apiChatId}/message`, { content: messageContent }, {
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        });
      }
      if (response.data && response.data.success) return response.data.message;
      else throw new Error("Invalid API response");
    } catch (error) {
      console.error("Error sending message to API:", error);
      throw error;
    }
  };

  const handleSendMessage = async () => {
    if (composerLocked || newMessage.trim() === "" || isSending) return;
    const originalMessageText = newMessage.trim();
    // Always persist and transmit exactly what the user typed. Translation is
    // a recipient-side display concern and must never mutate stored chat data.
    const messageText = originalMessageText;
    const tempUserMessage = {
      id: `temp_${Date.now()}`,
      text: messageText,
      sender: "user",
      senderRole: "user",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      fullTime: new Date().toISOString(),
      status: "sending",
      isTemporary: true,
      isCall: false,
    };
    setOriginalMessages((prev) => [...prev, tempUserMessage]);
    setMessages((prev) => [...prev, tempUserMessage]);
    setNewMessage("");
    focusMessageInput();
    setShowEmojiPicker(false);
    setIsSending(true);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    try {
      const sentMsg = await sendMessageToAPI({ messageContent: messageText });
      setOriginalMessages((prev) => {
        const withoutTemp = prev.filter((m) => !m.isTemporary);
        if (!sentMsg) return withoutTemp;
        const alreadyHas = withoutTemp.some((m) => m.messageId && sentMsg.messageId && m.messageId === sentMsg.messageId);
        if (alreadyHas) return withoutTemp;
        return [...withoutTemp, {
          id: sentMsg.messageId || sentMsg._id || sentMsg.id,
          _id: sentMsg._id || sentMsg.id || null,
          messageId: sentMsg.messageId,
          text: sentMsg.content,
          sender: "user",
          senderRole: "user",
          time: new Date(sentMsg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          fullTime: sentMsg.createdAt,
          contentType: sentMsg.contentType,
          isRead: sentMsg.isRead,
          status: "sent",
          isCall: false,
        }];
      });

      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => !m.isTemporary);
        if (!sentMsg) return withoutTemp;
        const alreadyHas = withoutTemp.some((m) => m.messageId && sentMsg.messageId && m.messageId === sentMsg.messageId);
        if (alreadyHas) return withoutTemp;
        return [...withoutTemp, {
          id: sentMsg.messageId || sentMsg._id || sentMsg.id,
          _id: sentMsg._id || sentMsg.id || null,
          messageId: sentMsg.messageId,
          text: sentMsg.content,
          sender: "user",
          senderRole: "user",
          time: new Date(sentMsg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          fullTime: sentMsg.createdAt,
          contentType: sentMsg.contentType,
          isRead: sentMsg.isRead,
          status: "sent",
          isCall: false,
        }];
      });
    } catch (err) {
      console.error("Error in message sending flow:", err);
      const status = err?.response?.status;
      const serverError = err?.response?.data?.error || err?.response?.data?.message || "";
      const isBlocked = status === 403 && /restricted|blocked|unavailable/i.test(serverError);

      setMessages((prev) => prev.filter((msg) => msg.id !== tempUserMessage.id));

      if (status === 402) {
        // The time or the wallet is used up: keep the text and show the question.
        setOriginalMessages((prev) => prev.filter((msg) => msg.id !== tempUserMessage.id));
        setNewMessage(messageText);
        await reloadSession();
      } else if (isBlocked) {
        setBlockedPopup({ show: true, reason: serverError });
      } else {
        const errorMessage = {
          id: `error_${Date.now()}`,
          text: "⚠️ Failed to send message. Please check your internet connection and try again.",
          sender: "counselor",
          senderRole: "counsellor",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          fullTime: new Date().toISOString(),
          isError: true,
          status: "error",
          isCall: false,
        };
        setOriginalMessages((prev) => [...prev, errorMessage]);
        setMessages((prev) => [...prev, errorMessage]);
      }
    } finally {
      setIsSending(false);
      focusMessageInput();
    }
  };

  const initiateStreamCall = async (requestedCallType = "video") => {
    if (callsClosed) return;
    const normalizedMode = requestedCallType === "audio" || requestedCallType === "voice" ? "voice" : "video";
    if (!currentCounselor) {
      setCallError("Consultant information not available");
      return;
    }
    setInitiatingCallType(normalizedMode);
    setIsInitiatingCall(true);
    setCallError(null);
    try {
      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      const initiatorId = resolveCurrentUserId();
      const initiatorType = "user";
      const receiverId = resolveCounselorId();
      const receiverName = currentCounselor.name || "Consultant";
      const receiverType = "counsellor";
      if (!initiatorId || !receiverId) throw new Error("Unable to start call. Missing user/counselor ID.");
      const requestBody = { initiatorId, initiatorType, receiverId, receiverType, callType: normalizedMode === "voice" ? "audio" : "video" };
      const response = await axios.post(`${API_BASE_URL}/api/video/calls/initiate`, requestBody, {
        headers: { "Content-Type": "application/json", Authorization: token ? `Bearer ${token}` : "" },
      });
      if (response.data && response.data.success) {
        const receiverProfilePhoto = response.data.callData?.receiver?.profilePhoto || getProfilePhotoUrl(currentCounselor) || currentCounselor?.avatar || currentCounselor?.name?.charAt(0) || "👤";
        const callData = {
          id: response.data.callData?.id,
          callId: response.data.callId,
          roomId: response.data.roomId,
          name: response.data.callData?.receiver?.name || receiverName,
          type: normalizedMode,
          callType: normalizedMode,
          profilePic: receiverProfilePhoto,
          phoneNumber: currentCounselor?.phoneNumber,
          status: response.data.status || "ringing",
          date: "Today",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          apiCallData: response.data.callData,
          initiator: response.data.callData?.initiator,
          receiver: response.data.callData?.receiver,
        };
        setSelectedCall(callData);
        setIsVideoModalOpen(true);
        
        setTimeout(() => fetchCallHistory(), 2000);
      } else {
        throw new Error(response.data?.message || `Failed to initiate ${normalizedMode} call`);
      }
    } catch (error) {
      console.error(`Error initiating ${normalizedMode} call:`, error);
      let errorMessage = `Failed to initiate ${normalizedMode} call. `;
      const backendMessage = error.response?.data?.message || error.response?.data?.error;
      errorMessage += backendMessage || error.message || "Please check your connection and try again.";
      setCallError(errorMessage);
      setSelectedCall(null);
      setIsVideoModalOpen(false);
    } finally {
      setIsInitiatingCall(false);
      setInitiatingCallType(null);
    }
  };

  const handleVideoCall = () => initiateStreamCall("video");
  const handleVoiceCall = () => initiateStreamCall("audio");
  const handleCloseModal = () => { setIsVideoModalOpen(false); setSelectedCall(null); setCallError(null); };

  useEffect(() => {
    if (!refreshNotice) return;
    const timer = window.setTimeout(() => setRefreshNotice(""), 3000);
    return () => window.clearTimeout(timer);
  }, [refreshNotice]);

  const handleMenuItemClick = async (item) => {
    if (item.id === "search-chat") {
      setShowChatSearch(true);
    } else if (item.id === 1) {
      setIsRefreshing(true);
      setRefreshNotice("");
      try {
        const refreshed = await fetchMessagesFromAPI({ forceRefresh: true });
        if (refreshed) {
          setShouldScrollToBottom(true);
          setRefreshNotice('Chat refreshed');
          requestAnimationFrame(() => scrollToBottom('smooth', true));
        } else setRefreshNotice('Unable to refresh chat. Please try again.');
      } finally { setIsRefreshing(false); }
    } else if (item.id === 2) {
      handleClearChat();
    } else if (item.id === 3) {
      try {
        const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
        const response = await axios.patch(`${API_BASE_URL}/api/chat/chat/${getChatIdForAPI()}/block`,
          { blocked: !blockedByUser }, { headers: { Authorization: `Bearer ${token}` } });
        setBlockedByUser(response.data.blockedByUser);
        setBlockedByCounselor(Boolean(response.data.blockedByCounselor));
        await fetchMessagesFromAPI({ forceRefresh: true });
      } catch (error) {
        alert(error.response?.status === 404 ? 'The connected server does not support blocking yet. Please update the backend and try again.' : error.response?.data?.error || 'Unable to update block. Check your connection and try again.');
      }
    }
  };

  const handleClearChat = async () => {
    const confirmed = window.confirm(
      t('confirm_clear_chat') || 'Are you sure? This will delete all messages in this chat. You can start a new conversation after.'
    );
    if (!confirmed) return;

    try {
      setIsSending(true);
      const chatIdToUse = getChatIdForAPI();

      if (!chatIdToUse) {
        alert(t('error_chat_id_not_found') || 'Error: Chat ID not found');
        return;
      }

      const token = localStorage.getItem('accessToken') || localStorage.getItem('token');

      const response = await axios.delete(
        `${API_BASE_URL}/api/chat/clear/${chatIdToUse}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      console.log('✅ Chat cleared successfully:', response.data);

      messageGenerationRef.current += 1;
      setOriginalMessages([]);
      setMessages([]);
      setNewMessage('');

      const savedChats = JSON.parse(localStorage.getItem('activeChats') || '[]');
      const updatedChats = savedChats.map((c) => {
        if (c.id === currentChat?.id || c.id === chatId) {
          return {
            ...c,
            messages: [],
            unread: 0,
            lastMessage: null,
            lastMessageAt: null
          };
        }
        return c;
      });
      localStorage.setItem('activeChats', JSON.stringify(updatedChats));

      setCurrentChat(prev => prev ? {
        ...prev,
        messages: [],
        lastMessage: null,
        lastMessageAt: null
      } : null);

      alert(t('chat_cleared_restart') || 'Chat cleared! You can now start a new conversation.');
    } catch (error) {
      console.error('❌ Error clearing chat:', error);
      const errorMsg = error.response?.data?.error || error.message || 'Failed to clear chat';
      alert(t('error_clear_chat') || `Error: ${errorMsg}`);
    } finally {
      setIsSending(false);
      setShowOptions(false);
    }
  };

  const getMessageIdentifier = (message) => message?.messageId || message?._id || message?.id;

  const handleDeleteMessage = async (message) => {
    const messageId = getMessageIdentifier(message);
    if (!messageId || String(messageId).startsWith("temp_")) return;
    if (!window.confirm("Delete this message and its attachment?")) return;

    try {
      setDeletingMessageId(String(messageId));
      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      await axios.delete(`${API_BASE_URL}/api/chat/message/${encodeURIComponent(messageId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const matchesDeletedMessage = (item) =>
        [item.id, item._id, item.messageId]
          .filter(Boolean)
          .map(String)
          .includes(String(messageId));
      setMessages((current) => current.filter((item) => !matchesDeletedMessage(item)));
      setOriginalMessages((current) => current.filter((item) => !matchesDeletedMessage(item)));
    } catch (error) {
      console.error("Error deleting chat message:", error);
      alert(error.response?.data?.error || error.response?.data?.message || "Failed to delete message");
    } finally {
      setDeletingMessageId(null);
    }
  };

  const handleDeleteCall = async (call) => {
    const callIdToDelete = call?.callId || call?.id || call?._id;
    if (!callIdToDelete) {
      alert("This call cannot be deleted yet.");
      return;
    }

    if (!window.confirm("Delete this call history item?")) return;

    try {
      setDeletingCallId(String(callIdToDelete));
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token");

      await axios.delete(`${API_BASE_URL}/api/video/calls/${encodeURIComponent(callIdToDelete)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const matchesDeletedCall = (item) =>
        String(item.callId || item.id || item._id) === String(callIdToDelete);

      setCallHistory((current) => current.filter((item) => !matchesDeletedCall(item)));
    } catch (error) {
      alert(error.response?.data?.error || error.response?.data?.message || "Failed to delete call");
    } finally {
      setDeletingCallId(null);
    }
  };

  // ─── Initialize Chat ──────────────────────────────────────────────────
  useEffect(() => {
    const initializeChat = async () => {
      try {
        const savedChats = JSON.parse(localStorage.getItem("activeChats") || "[]");
        const stateCounselorId = initialCounselor?.id || initialCounselor?._id;
        let chat =
          savedChats.find((c) => c.chatId === chatId || c.id === chatId) ||
          savedChats.find((c) => c.counselorId === (counselorId || stateCounselorId));
        if (chat) {
          const mergedCounselor = mergeCounselorProfiles(chat.counselor, initialCounselor);
          chat = { ...chat, counselor: mergedCounselor };
          setCurrentChat(chat);
          const cachedMessages = Array.isArray(chat.messages) ? chat.messages : [];
          setOriginalMessages(cachedMessages);
          setMessages(cachedMessages);
          if (mergedCounselor) setCurrentCounselor(mergedCounselor);
          if (chat.unread) {
            const updatedChats = savedChats.map((c) => { if (c.id === chat.id) return { ...chat, unread: false }; return c; });
            localStorage.setItem("activeChats", JSON.stringify(updatedChats));
          } else {
            const updatedChats = savedChats.map((c) => c.id === chat.id ? chat : c);
            localStorage.setItem("activeChats", JSON.stringify(updatedChats));
          }
        } else if (initialCounselor) {
          const newChat = {
            id: Date.now(),
            chatId: chatId || `chat_${Date.now()}`,
            counselorId: counselorId || stateCounselorId,
            counselor: normalizeCounselor(initialCounselor),
            user: initialUser || { name: "User", email: "user@example.com" },
            messages: [],
            unread: false,
            startedAt: new Date().toISOString(),
          };
          setCurrentChat(newChat);
          const updatedChats = [...savedChats, newChat];
          localStorage.setItem("activeChats", JSON.stringify(updatedChats));
        }
        await fetchMessagesFromAPI();
      } catch (error) {
        console.error("Error loading chat:", error);
      }
    };
    initializeChat();
  }, [counselorId, chatId, initialCounselor, initialUser]);

  useEffect(() => {
    if (currentChat && messages.length > 0) {
      try {
        const savedChats = JSON.parse(localStorage.getItem("activeChats") || "[]");
        const updatedChats = savedChats.map((chat) => {
          if (chat.id === currentChat.id) {
            return { ...chat, messages: messages.filter(message => !message.isTemporary && message.status !== 'sending' && message.status !== 'failed'), unread: false, chatStatus: chatStatus };
          }
          return chat;
        });
        localStorage.setItem("activeChats", JSON.stringify(updatedChats));
      } catch (error) {
        console.error("Error saving messages:", error);
      }
    }
  }, [messages, currentChat, chatStatus]);

  useEffect(() => {
    const refreshOnReconnect = () => { void fetchMessagesFromAPI(); };
    window.addEventListener("online", refreshOnReconnect);
    return () => window.removeEventListener("online", refreshOnReconnect);
  }, [chatId, currentChat]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (optionsRef.current && !optionsRef.current.contains(event.target)) setShowOptions(false);
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(event.target)) setShowEmojiPicker(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => { return () => { if (timeoutRef.current) clearTimeout(timeoutRef.current); }; }, []);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.addEventListener("scroll", handleScroll);
      return () => container.removeEventListener("scroll", handleScroll);
    }
  }, [handleScroll]);

  // ─── Socket Connection ──────────────────────────────────────────────────
  useEffect(() => {
    const apiChatId = getChatIdForAPI();
    if (!apiChatId) return;

    let mounted = true;

    const isCurrentChatMessage = (messageData = {}) => {
      const incomingIds = [
        messageData.chatId,
        messageData.publicChatId,
        messageData.chat?._id,
        messageData.chat?.id,
        messageData.chat?.chatId,
      ].filter(Boolean).map(String);
      const currentIds = [
        apiChatId,
        currentChat?.id,
        currentChat?._id,
        currentChat?.chatId,
      ].filter(Boolean).map(String);
      return incomingIds.length === 0 || incomingIds.some((id) => currentIds.includes(id));
    };

    const onNewMessage = (rawMessageData) => {
      if (!mounted) return;
      const messageData = rawMessageData?.message
        ? {
            ...rawMessageData.message,
            chatId: rawMessageData.message.chatId || rawMessageData.chatId,
            publicChatId: rawMessageData.message.publicChatId || rawMessageData.publicChatId,
          }
        : rawMessageData;
      if (!isCurrentChatMessage(messageData)) return;
      const userId = resolveCurrentUserId();
      if (messageData.senderRole === "user" && String(messageData.senderId) === String(userId)) {
        setMessages((prev) => prev.filter((msg) => !msg.isTemporary));
        return;
      }
      const transformedMessage = {
        id: messageData.messageId || messageData._id || messageData.id || `rt_${Date.now()}`,
        _id: messageData._id || messageData.id || null,
        messageId: messageData.messageId,
        text: messageData.content,
        sender: messageData.senderRole === "user" ? "user" : "counselor",
        senderRole: messageData.senderRole,
        time: new Date(messageData.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        fullTime: messageData.createdAt,
        contentType: messageData.contentType,
        isRead: messageData.isRead,
        status: "sent",
        isCall: false,
      };
      setOriginalMessages((prev) => {
        const isDuplicate = prev.some((msg) => msg.messageId && messageData.messageId && msg.messageId === messageData.messageId);
        if (isDuplicate) return prev;
        return [...prev, transformedMessage];
      });

      setMessages((prev) => {
        const isDuplicate = prev.some((msg) => msg.messageId && messageData.messageId && msg.messageId === messageData.messageId);
        if (isDuplicate) return prev;
        return [...prev, transformedMessage];
      });
    };

    const onTyping = ({ userRole, isTyping: typing }) => {
      if (!mounted) return;
      if (userRole !== "user") setRemoteIsTyping(typing);
    };

    const onMessagesRead = () => {
      if (!mounted) return;
      setMessages((prev) => prev.map((msg) => msg.sender === "user" ? { ...msg, isRead: true } : msg));
    };

    const closeCallUi = () => {
      setIsVideoModalOpen(false);
      setSelectedCall(null);
      setShowIncomingModal(false);
      setIncomingCallData({
        name: "",
        image: null,
        callId: "",
        roomId: "",
        callType: "video",
      });
      stopRinging();
    };

    const onCallRejected = (payload) => {
      if (!mounted) return;
      const declinedBy = payload?.by ? ` by ${payload.by}` : "";
      setCallError(`Call was declined${declinedBy}.`);
      closeCallUi();
      fetchCallHistory();
    };

    const onCallStatusUpdate = ({ status }) => {
      if (!mounted) return;
      const normalizedStatus = String(status || "").toLowerCase();
      if (normalizedStatus === "active" || normalizedStatus === "accepted" || normalizedStatus === "connected") {
        setSelectedCall((previous) =>
          previous ? { ...previous, status: "active" } : previous,
        );
        setIsVideoModalOpen(true);
        return;
      }
      if (normalizedStatus === "rejected" || normalizedStatus === "ended" || normalizedStatus === "cancelled" || normalizedStatus === "canceled" || normalizedStatus === "expired") {
        closeCallUi();
        fetchCallHistory();
      }
    };

    const onCallAccepted = (payload = {}) => {
      if (!mounted) return;
      setSelectedCall((previous) => {
        if (!previous) return previous;
        const previousId = previous.callId || previous.id || previous._id;
        if (payload.callId && previousId && String(payload.callId) !== String(previousId)) {
          return previous;
        }
        setCallError(null);
        setIsVideoModalOpen(true);
        return {
          ...previous,
          roomId: payload.roomId || previous.roomId,
          status: "active",
        };
      });
    };

    const onCallTerminated = (payload = {}) => {
      if (!mounted) return;
      closeCallUi();
      fetchCallHistory();
    };

    const onChatStatusUpdate = ({ status }) => {
      if (!mounted) return;
      setChatStatus(status);
      setCurrentChat((prev) => (prev ? { ...prev, status } : prev));
    };

    const onPresenceUpdate = (payload = {}) => {
      const counselorId = resolveCounselorId();
      const presenceUserId = getPresenceUserId(payload);
      const presence = getPresence(payload);
      if (String(presenceUserId) === String(counselorId)) {
        console.log(`[Chat Presence] Counselor ${presenceUserId} is now ${presence.isOnline ? 'ONLINE' : 'OFFLINE'}`);
        setCurrentCounselor((prev) =>
          prev
            ? {
                ...prev,
                online: presence.isOnline,
                isOnline: presence.isOnline,
                lastSeen: resolveOfflineLastSeen(presence, prev.lastSeen),
              }
            : prev,
        );
      }
    };

    const onConnectError = (err) => {
      console.error("Chat socket connection error:", err.message);
    };

    socketService.connect().then((socket) => {
      if (!mounted) return;
      chatSocketRef.current = socket;
      socket.emit("join-chat", { chatId: apiChatId });
      socket.on("new-message", onNewMessage);
      socket.on("message-notification", onNewMessage);
      socket.on("user-typing", onTyping);
      socket.on("messages-read", onMessagesRead);
      socket.on("call_rejected", onCallRejected);
      socket.on("call_accepted", onCallAccepted);
      socket.on("call-status-update", onCallStatusUpdate);
      socket.on("call_ended", onCallTerminated);
      socket.on("call-ended", onCallTerminated);
      socket.on("call_cancelled", onCallTerminated);
      socket.on("call_expired", onCallTerminated);
      socket.on("chat-status-update", onChatStatusUpdate);
      socket.on("presence-update", onPresenceUpdate);
      socket.on("connect_error", onConnectError);
    }).catch((err) => {
      console.error("[ChatBox] Socket connect failed:", err.message);
    });

    return () => {
      mounted = false;
      const socket = chatSocketRef.current;
      if (socket) {
        socket.off("new-message", onNewMessage);
        socket.off("message-notification", onNewMessage);
        socket.off("user-typing", onTyping);
        socket.off("messages-read", onMessagesRead);
        socket.off("call_rejected", onCallRejected);
        socket.off("call_accepted", onCallAccepted);
        socket.off("call-status-update", onCallStatusUpdate);
        socket.off("call_ended", onCallTerminated);
        socket.off("call-ended", onCallTerminated);
        socket.off("call_cancelled", onCallTerminated);
        socket.off("call_expired", onCallTerminated);
        socket.off("chat-status-update", onChatStatusUpdate);
        socket.off("presence-update", onPresenceUpdate);
        socket.off("connect_error", onConnectError);
      }
      chatSocketRef.current = null;
    };
  }, [chatId, currentChat?.chatId]);

  const handleTypingIndicator = useCallback(() => {
    const apiChatId = chatId || currentChat?.chatId;
    if (!chatSocketRef.current || !apiChatId) return;
    chatSocketRef.current.emit("typing", { chatId: apiChatId, isTyping: true });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      if (chatSocketRef.current) chatSocketRef.current.emit("typing", { chatId: apiChatId, isTyping: false });
    }, 2000);
  }, [chatId, currentChat?.chatId]);

  useEffect(() => {
    if (!currentChat) return;
    return subscribeSocketRefresh(() => fetchMessagesFromAPI(), ["chats:updated"], { initial: false });
  }, [currentChat]);

  useEffect(() => {
    const apiChatId = getChatIdForAPI();
    if (!apiChatId) return;
    let cancelled = false;
    const syncBlockStatus = async () => {
      try {
        const token = localStorage.getItem("accessToken") || localStorage.getItem("token");
        const response = await axios.get(`${API_BASE_URL}/api/chat/chat/${apiChatId}/block`, { headers: { Authorization: `Bearer ${token}` } });
        if (!cancelled) {
          setBlockedByUser(Boolean(response.data.blockedByUser));
          setBlockedByCounselor(Boolean(response.data.blockedByCounselor));
        }
      } catch (error) {
        console.error("Unable to refresh chat block status:", error);
      }
    };
    const unsubscribe = subscribeSocketRefresh(syncBlockStatus, ["chats:updated"], { pollWhileConnected: true });
    return () => { cancelled = true; unsubscribe(); };
  }, [chatId, currentChat?.chatId]);

  // ─── Render Call Item ──────────────────────────────────────────────────
  const renderCallItem = (call) => {
    const isOutgoing = call.direction === "outgoing";
    const callType = normalizeCallType(call.callType || call.type);
    const callLabel = callType === "video" ? "Video" : "Voice";
    const callIcon = callType === "video" ? <FaVideo aria-hidden="true" /> : <FaPhoneAlt aria-hidden="true" />;
    
    let statusText = "";
    let statusIcon = "";
    let statusColor = "#667781";
    
    if (call.status === "completed" || call.status === "active") {
      if (isOutgoing) {
        statusText = "Call ended";
        statusIcon = <FaPhoneAlt aria-hidden="true" />;
        statusColor = "#667781";
      } else {
        statusText = "Call ended";
        statusIcon = <FaPhoneAlt aria-hidden="true" />;
        statusColor = "#667781";
      }
    } else if (call.status === "missed") {
      statusText = "Missed call";
      statusIcon = "❌";
      statusColor = "#d32f2f";
    } else if (call.status === "rejected") {
      if (isOutgoing) {
        statusText = "Cancelled";
        statusIcon = <FaPhoneAlt aria-hidden="true" />;
        statusColor = "#667781";
      } else {
        statusText = "Declined";
        statusIcon = <FaPhoneAlt aria-hidden="true" />;
        statusColor = "#667781";
      }
    } else if (call.status === "cancelled" || call.status === "canceled") {
      statusText = "Cancelled";
      statusIcon = <FaPhoneAlt aria-hidden="true" />;
      statusColor = "#667781";
    } else if (call.status === "ringing" || call.status === "waiting" || call.status === "pending" || call.status === "requested") {
      statusText = "Calling...";
      statusIcon = "⏳";
      statusColor = "#f57c00";
    } else {
      statusText = call.status || "Call";
      statusIcon = <FaPhoneAlt aria-hidden="true" />;
      statusColor = "#667781";
    }

    let durationText = "";
    if (call.duration && call.duration > 0) {
      const mins = Math.floor(call.duration / 60);
      const secs = call.duration % 60;
      if (mins > 0) {
        durationText = ` (${mins}m ${secs}s)`;
      } else {
        durationText = ` (${secs}s)`;
      }
    }
    const callTone = getCallHistoryTone(call);
    const primaryCallColor = "#334155";
    const callStatusColor = callTone.variant === "missed" ? callTone.color : statusColor;

    return (
      <article className={`chatMsgBubble ${isOutgoing ? "chatMsgRight" : "chatMsgLeft"}`}>
        <div className="chatMsgContent call-item" style={{
          background: "#ffffff",
          border: "1px solid #e9edef",
          borderLeft: `4px solid ${callTone.borderColor}`,
          borderRadius: "8px",
          padding: "8px 12px",
          maxWidth: "300px",
        }}>
          <div className="call-item-content" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span style={{ fontSize: "16px", color: primaryCallColor }}>{callIcon}</span>
            <div className="call-info" style={{ flex: 1 }}>
              <div style={{ fontWeight: "500", fontSize: "14px", color: primaryCallColor }}>
                {isOutgoing ? "Outgoing" : "Incoming"} {callLabel} call
              </div>
              <div style={{ 
                display: "flex", 
                alignItems: "center", 
                gap: "4px",
                fontSize: "12px",
                color: primaryCallColor
              }}>
                <span style={{ color: callStatusColor }}>{statusIcon}</span>
                <span style={{ color: callStatusColor }}>{statusText}</span>
                {durationText && <span>{durationText}</span>}
              </div>
            </div>
            <span className="chatMsgTimestamp" style={{ 
              fontSize: "11px", 
              color: "#64748b",
              alignSelf: "flex-end"
            }}>
              {call.time}
            </span>
            <button
              type="button"
              className="message-delete-btn"
              onClick={() => handleDeleteCall(call)}
              disabled={String(deletingCallId) === String(call.callId || call.id || call._id)}
              aria-label="Delete call"
              title="Delete call"
            >
              {String(deletingCallId) === String(call.callId || call.id || call._id) ? (
                <span className="delete-loading">⌛</span>
              ) : (
                <span className="delete-icon">🗑️</span>
              )}
            </button>
          </div>
        </div>
      </article>
    );
  };

  // ─── FIXED: Render Message Content ────────────────────────────────────
  const isImageMessage = (item) => {
    const contentType = String(item.contentType || "").toLowerCase();
    const mimeType = String(item.attachmentMimeType || "").toLowerCase();
    const url = String(item.attachmentUrl || "");
    const name = String(item.attachmentName || item.text || "");

    return (
      contentType === "image" ||
      contentType.startsWith("image/") ||
      mimeType.startsWith("image/") ||
      url.startsWith("data:image") ||
      url.startsWith("blob:") ||
      /\.(jpg|jpeg|png|gif|webp|bmp|svg|heic|heif)(\?|$)/i.test(url) ||
      /\.(jpg|jpeg|png|gif|webp|bmp|svg|heic|heif)$/i.test(name)
    );
  };

  const getDisplayMessageText = (item, isImage) => {
    const text = String(item.text || "");
    if (!isImage || !text) return text;

    const attachmentName = String(item.attachmentName || "");
    const normalizedText = text.replace(/^📎\s*/, "").trim();
    const isFilenameOnly =
      normalizedText === attachmentName ||
      (attachmentName && normalizedText.endsWith(attachmentName) && normalizedText.length <= attachmentName.length + 4) ||
      /^photo_\d+\.(jpg|jpeg|png|webp|heic|heif)$/i.test(normalizedText) ||
      /^image_\d+\.(jpg|jpeg|png|webp|heic|heif)$/i.test(normalizedText);

    return isFilenameOnly ? "" : text;
  };

  const renderMessageContent = (item) => {
    const isImage = isImageMessage(item);
    const displayText = getDisplayMessageText(item, isImage);

    // Check if it's a file (non-image)
    const isFile = item.contentType === "FILE" || 
                   (item.attachmentUrl && !isImage && !item.contentType?.startsWith("IMAGE"));

    // Check if it's an image with an attachment URL
    if (isImage && item.attachmentUrl) {
      return (
        <div className="message-image-wrapper">
          <img 
            src={item.attachmentUrl} 
            alt={item.attachmentName || "Shared image"} 
            className="chatMsgImage"
            loading="lazy"
            style={{ maxWidth: '100%', maxHeight: '300px', borderRadius: '8px' }}
            onError={(e) => {
              e.target.style.display = 'none';
              const parent = e.target.parentElement;
              if (parent) {
                const fallback = document.createElement('div');
                fallback.className = 'message-text';
                fallback.textContent = `📷 ${item.attachmentName || 'Image'}`;
                parent.appendChild(fallback);
              }
            }}
          />
          {displayText && (
            <div className="message-text" style={{ marginTop: '4px' }}>
              <TranslatedMessage text={displayText} translate={translate} lang={lang} onConsultantMentionClick={handleConsultantMentionClick} />
            </div>
          )}
        </div>
      );
    }

    // File attachment (non-image)
    if (isFile && item.attachmentUrl) {
      return (
        <div className="message-file-wrapper">
          <div className="message-text file-attachment">
            📎 <a 
              href={item.attachmentUrl} 
              target="_blank" 
              rel="noreferrer" 
              className="chatMsgAttachmentLink"
              style={{ color: '#075e54', textDecoration: 'underline' }}
            >
              {item.attachmentName || item.text || 'Attachment'}
            </a>
          </div>
          {displayText && displayText !== item.attachmentName && (
            <div className="message-text" style={{ marginTop: '4px' }}>
              <TranslatedMessage text={displayText} translate={translate} lang={lang} onConsultantMentionClick={handleConsultantMentionClick} />
            </div>
          )}
        </div>
      );
    }

    // Regular text message
    return (
      <div className="message-text">
        <TranslatedMessage
          text={item.text}
          translate={translate}
          lang={lang}
          onConsultantMentionClick={handleConsultantMentionClick}
        />
      </div>
    );
  };

  // ─── FIXED: File Selection Handler ────────────────────────────────────
  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file || isSending) return;

    // Handle camera capture separately
    if (e.target === cameraInputRef.current) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setPhotoPreview(event.target?.result);
      };
      reader.readAsDataURL(file);
      e.target.value = "";
      return;
    }

    // Handle regular file upload
    const isImage = file.type.startsWith("image/");
    
    // Create temporary message with local preview
    const tempFileMessage = {
      id: `temp_file_${Date.now()}`,
      text: isImage ? "📷 Image" : `📎 ${file.name}`,
      sender: "user",
      senderRole: "user",
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      fullTime: new Date().toISOString(),
      contentType: isImage ? "IMAGE" : "FILE",
      attachmentUrl: isImage ? URL.createObjectURL(file) : null,
      attachmentName: file.name,
      attachmentMimeType: file.type,
      status: "sending",
      isTemporary: true,
      isCall: false,
    };
    
    setMessages((prev) => [...prev, tempFileMessage]);
    setIsSending(true);
    
    try {
      const sentMsg = await sendMessageToAPI({ file });
      
      // Replace temporary with actual message from server
      setMessages((prev) => {
        const withoutTemp = prev.filter((msg) => !msg.isTemporary);
        if (!sentMsg) return withoutTemp;
        
        const alreadyHas = withoutTemp.some(
          (m) => m.messageId && sentMsg.messageId && m.messageId === sentMsg.messageId
        );
        if (alreadyHas) return withoutTemp;
        
        // IMPORTANT: Keep the image preview URL
        const newMessage = {
          id: sentMsg.messageId || sentMsg._id || sentMsg.id,
          _id: sentMsg._id || sentMsg.id || null,
          messageId: sentMsg.messageId,
          text: sentMsg.content || (isImage ? "📷 Image" : `📎 ${file.name}`),
          sender: "user",
          senderRole: "user",
          time: new Date(sentMsg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          fullTime: sentMsg.createdAt,
          contentType: sentMsg.contentType || (isImage ? "IMAGE" : "FILE"),
          // Use server URL if available, otherwise keep local preview
          attachmentUrl: sentMsg.attachmentUrl || (isImage ? URL.createObjectURL(file) : null),
          attachmentName: sentMsg.attachmentName || file.name,
          attachmentMimeType: sentMsg.attachmentMimeType || file.type,
          isRead: sentMsg.isRead,
          status: "sent",
          isCall: false,
        };
        
        return [...withoutTemp, newMessage];
      });
      
      // Update originalMessages for localStorage
      setOriginalMessages((prev) => {
        const withoutTemp = prev.filter((msg) => !msg.isTemporary);
        if (!sentMsg) return withoutTemp;
        const alreadyHas = withoutTemp.some(
          (m) => m.messageId && sentMsg.messageId && m.messageId === sentMsg.messageId
        );
        if (alreadyHas) return withoutTemp;
        const newMessage = {
          id: sentMsg.messageId || sentMsg._id || sentMsg.id,
          _id: sentMsg._id || sentMsg.id || null,
          messageId: sentMsg.messageId,
          text: sentMsg.content || (isImage ? "📷 Image" : `📎 ${file.name}`),
          sender: "user",
          senderRole: "user",
          time: new Date(sentMsg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          fullTime: sentMsg.createdAt,
          contentType: sentMsg.contentType || (isImage ? "IMAGE" : "FILE"),
          attachmentUrl: sentMsg.attachmentUrl || (isImage ? URL.createObjectURL(file) : null),
          attachmentName: sentMsg.attachmentName || file.name,
          attachmentMimeType: sentMsg.attachmentMimeType || file.type,
          isRead: sentMsg.isRead,
          status: "sent",
          isCall: false,
        };
        const updated = [...withoutTemp, newMessage];
        return updated;
      });
      
    } catch (error) {
      console.error("Error sending file:", error);
      if (error.response?.status === 402) await reloadSession();
      setMessages((prev) => prev.map((msg) => 
        msg.id === tempFileMessage.id 
          ? { ...msg, status: "error", error: "Failed to send file" } 
          : msg
      ));
    } finally {
      setIsSending(false);
      e.target.value = "";
      // Revoke object URL after a delay to free memory
      setTimeout(() => {
        if (tempFileMessage.attachmentUrl && tempFileMessage.attachmentUrl.startsWith('blob:')) {
          URL.revokeObjectURL(tempFileMessage.attachmentUrl);
        }
      }, 5000);
    }
  };

  const handleSendPhoto = async () => {
    if (!photoPreview) return;
    setPhotoSending(true);
    try {
      const base64Data = photoPreview.split(",")[1];
      const binaryString = atob(base64Data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: "image/jpeg" });
      const file = new File([blob], `photo_${Date.now()}.jpg`, { type: "image/jpeg" });
      
      // Show temporary message with local preview
      const tempFileMessage = {
        id: `temp_photo_${Date.now()}`,
        text: "",
        sender: "user",
        senderRole: "user",
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        fullTime: new Date().toISOString(),
        contentType: "IMAGE",
        attachmentUrl: photoPreview,
        attachmentName: file.name,
        attachmentMimeType: file.type,
        status: "sending",
        isTemporary: true,
        isCall: false,
      };
      setMessages((prev) => [...prev, tempFileMessage]);
      setOriginalMessages((prev) => [...prev, tempFileMessage]);
      
      const sentMsg = await sendMessageToAPI({ file });
      
      // Replace temporary with actual message
      setMessages((prev) => {
        const withoutTemp = prev.filter((msg) => !msg.isTemporary);
        if (!sentMsg) return withoutTemp;
        const alreadyHas = withoutTemp.some(
          (m) => m.messageId && sentMsg.messageId && m.messageId === sentMsg.messageId
        );
        if (alreadyHas) return withoutTemp;
        return [
          ...withoutTemp,
          {
            id: sentMsg.messageId || sentMsg._id || sentMsg.id,
            _id: sentMsg._id || sentMsg.id || null,
            messageId: sentMsg.messageId,
            text: sentMsg.content || "",
            sender: "user",
            senderRole: "user",
            time: new Date(sentMsg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            fullTime: sentMsg.createdAt,
            contentType: sentMsg.contentType || "IMAGE",
            attachmentUrl: sentMsg.attachmentUrl || photoPreview,
            attachmentName: sentMsg.attachmentName || file.name,
            attachmentMimeType: sentMsg.attachmentMimeType || file.type,
            isRead: sentMsg.isRead,
            status: "sent",
            isCall: false,
          },
        ];
      });
      
      setOriginalMessages((prev) => {
        const withoutTemp = prev.filter((msg) => !msg.isTemporary);
        if (!sentMsg) return withoutTemp;
        const alreadyHas = withoutTemp.some(
          (m) => m.messageId && sentMsg.messageId && m.messageId === sentMsg.messageId
        );
        if (alreadyHas) return withoutTemp;
        return [
          ...withoutTemp,
          {
            id: sentMsg.messageId || sentMsg._id || sentMsg.id,
            _id: sentMsg._id || sentMsg.id || null,
            messageId: sentMsg.messageId,
            text: sentMsg.content || "",
            sender: "user",
            senderRole: "user",
            time: new Date(sentMsg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            fullTime: sentMsg.createdAt,
            contentType: sentMsg.contentType || "IMAGE",
            attachmentUrl: sentMsg.attachmentUrl || photoPreview,
            attachmentName: sentMsg.attachmentName || file.name,
            attachmentMimeType: sentMsg.attachmentMimeType || file.type,
            isRead: sentMsg.isRead,
            status: "sent",
            isCall: false,
          },
        ];
      });

      setPhotoPreview(null);
    } catch (error) {
      console.error('Error sending photo:', error);
      setMessages((prev) => prev.filter((msg) => !String(msg.id).startsWith("temp_photo_")));
      if (error.response?.status === 402) await reloadSession();
      else alert('Failed to send photo. Please try again.');
    } finally {
      setPhotoSending(false);
    }
  };

  const handleKeyDown = (e) => { if (e.key === "Enter" && !e.shiftKey && !isSending) { e.preventDefault(); handleSendMessage(); focusMessageInput(); } };
  const handleSendButtonClick = (e) => { e.preventDefault(); handleSendMessage(); focusMessageInput(); };
  const addEmoji = (emoji) => { setNewMessage((prev) => prev + emoji); focusMessageInput(); };
  const emojis = ["😊", "😂", "🥰", "😎", "😢", "😡", "👍", "👋", "❤️", "🎉", "🙏", "💪"];
  const optionsMenuItems = [
    { id: "search-chat", label: "Search in chat", icon: <FaSearch /> },
    { id: 2, label: t('clear_chat'), icon: <FaTrash /> },
    { id: 3, label: blockedByUser ? "Unblock chat" : "Block chat", icon: <FaBan /> },
  ];
  const handleFileAttach = () => { if (isSending) return; fileInputRef.current?.click(); };

  // ─── Camera Functions ──────────────────────────────────────────────────────
  const handleCameraClick = () => {
    if (isSending) return;
    
    const hasCamera = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    
    if (!hasCamera) {
      alert('Camera is not supported on this device. Please use the attachment option to share images.');
      return;
    }
    
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    
    if (isMobile) {
      cameraInputRef.current?.click();
    } else {
      openDesktopCamera();
    }
  };

  const openDesktopCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      });
      
      setCameraStream(stream);
      setShowCameraPreview(true);
      
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(err => console.error('Video play error:', err));
        }
      }, 100);
      
    } catch (error) {
      console.error('Error accessing camera:', error);
      if (error.name === 'NotAllowedError') {
        alert('Camera access was denied. Please allow camera access in your browser settings.');
      } else if (error.name === 'NotFoundError') {
        alert('No camera found on this device. Please use the attachment option.');
      } else {
        alert('Failed to access camera. Please use the attachment option instead.');
      }
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) {
      alert('Camera not ready. Please try again.');
      return;
    }
    
    if (video.videoWidth === 0 || video.videoHeight === 0) {
      alert('Camera not ready. Please wait a moment and try again.');
      return;
    }
    
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    
    const context = canvas.getContext('2d');
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    const imageDataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setPhotoPreview(imageDataUrl);
    
    closeCamera();
  };

  const closeCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setShowCameraPreview(false);
  };

  const renderCameraPreview = () => {
    if (!showCameraPreview) return null;
    
    return (
      <div className="camera-preview-overlay" onClick={closeCamera}>
        <div className="camera-preview-content" onClick={(e) => e.stopPropagation()}>
          <div className="camera-video-wrapper">
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline
              muted
              className="camera-preview-video"
            />
            <div className="camera-guide-frame">
              <div className="camera-guide-corners">
                <span className="corner tl"></span>
                <span className="corner tr"></span>
                <span className="corner bl"></span>
                <span className="corner br"></span>
              </div>
            </div>
          </div>
          <div className="camera-preview-actions">
            <button 
              className="camera-capture-btn"
              onClick={capturePhoto}
              disabled={photoSending}
            >
              {photoSending ? '⏳ Sending...' : '📸 Capture'}
            </button>
            <button 
              className="camera-close-btn"
              onClick={closeCamera}
            >
              ✕ Close
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderProfileAvatar = (counselor, size = "md") => (
    <ParticipantPhoto src={getProfilePhotoUrl(counselor)} name={counselor?.name || "Consultant"}
      className={`chat-profile-image-${size}`}
      fallback={<div className={`chat-profile-initials-${size}`}>{getInitials(counselor?.name || "Consultant")}</div>} />
  );

  const renderMessageStatus = (message) => {
    const statusForOwnMessage = message.sender === "user";
    
    let statusBadge = null;
    switch (statusForOwnMessage ? message.status : undefined) {
      case "sending": 
        statusBadge = <span className="message-status sending">⌛ Sending...</span>;
        break;
      case "sent": 
        statusBadge = <span className="message-status sent">✓ Sent</span>;
        break;
      case "error": 
        statusBadge = <span className="message-status error">⚠️ Failed</span>;
        break;
      default: 
        statusBadge = null;
    }

    const showDeleteIcon = !message.isTemporary && 
                          message.status !== "error" &&
                          message.status !== "sending";

    return (
      <div className="message-status-container">
        {statusBadge}
        {showDeleteIcon && (
          <button
            type="button"
            className="message-delete-btn"
            onClick={() => handleDeleteMessage(message)}
            disabled={String(deletingMessageId) === String(getMessageIdentifier(message))}
            aria-label="Delete message"
            title="Delete message"
          >
            {String(deletingMessageId) === String(getMessageIdentifier(message)) ? (
              <span className="delete-loading">⌛</span>
            ) : (
              <span className="delete-icon">🗑️</span>
            )}
          </button>
        )}
      </div>
    );
  };

  const renderChatStatusBanner = () => {
    if (!chatStatus) return null;
    let statusClass = "", statusText = "";
    switch (chatStatus) {
      case "pending": statusClass = "status-pending"; statusText = "⏳ Waiting for counselor to accept..."; break;
      case "ended": statusClass = "status-ended"; statusText = "🔒 Chat session ended"; break;
      default: return null;
    }
    return <div className={`chat-status-banner ${statusClass}`}>{statusText}</div>;
  };

  const counselorName = normalizeCounselor(currentCounselor)?.name || "Consultant";
  const counselorSpecialization =
    normalizeCounselor(currentCounselor)?.specialization || t('counselor') || "Consultant";
  const counselorPresence = getPresence(currentCounselor);
  const counselorOnline = counselorPresence.isOnline;
  const counselorPresenceText = formatPresenceText(counselorPresence, {
    onlineText: t('online') || "Online",
    offlineText: t('offline') || "Offline",
  });

  const handleInputChange = (e) => { setNewMessage(e.target.value); setIsTyping(e.target.value.trim() !== ""); if (e.target.value.trim() !== "") handleTypingIndicator(); };

  // ─── Render ──────────────────────────────────────────────────────────
  const mergedTimeline = getMergedTimeline();
  const normalizedConversationSearch = conversationSearch.trim().toLowerCase();
  const visibleTimeline = normalizedConversationSearch
    ? mergedTimeline.filter((item) =>
        [
          item.content,
          item.message,
          item.text,
          item.attachmentName,
          item.callType,
          item.type,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(normalizedConversationSearch),
      )
    : mergedTimeline;
  return (
    <div className={`chatContainerFull ${embedded ? "chatEmbedded" : ""}`}>
      <div className="chatBoxMain">
        <header className="chatBoxHeader">
          <div className="chatBoxHeaderLeft">
            <button onClick={handleBackClick} className={isMobile ? "chatMobileHeaderBack" : "chatDesktopHeaderBack"} aria-label="Go back" title="Go back">
              <FaArrowLeft />
            </button>
            <div className="chatUserDetails">
              <div className="chatProfilePic" aria-label="Consultant profile picture">
                {renderProfileAvatar(currentCounselor, "md")}
                <span className={`chatActiveDot ${counselorOnline ? "chatActiveOnline" : "chatActiveOffline"}`} />
              </div>
              <div className="chatProfileInfo">
                <h2 className="chatProfileName">{counselorName}</h2>
                <p className="chatProfileStatus">
                  <span className="chatStatusText">{counselorSpecialization}</span>
                  <span className={`chatHeaderPresence ${counselorOnline ? "online" : ""}`}>
                    {counselorPresenceText}
                  </span>
                </p>
              </div>
            </div>
          </div>
          <div className="chatBoxHeaderRight">
            <>
            <button className={`chatActionBtn chatVideoBtn ${isInitiatingCall || callsClosed ? "disabled" : ""}`} onClick={handleVideoCall} disabled={isInitiatingCall || callsClosed} aria-label="Video call">
              <span className="chatBtnIcon" aria-hidden="true">{initiatingCallType === "video" ? <FaSpinner className="spinning" /> : <FaVideo />}</span>
              <span className="chatBtnTooltip">{t('video_call_tooltip')}</span>
            </button>
            <button className={`chatActionBtn chatAudioBtn ${isInitiatingCall || callsClosed ? "disabled" : ""}`} onClick={handleVoiceCall} disabled={isInitiatingCall || callsClosed} aria-label="Voice call">
              <span className="chatBtnIcon" aria-hidden="true">{initiatingCallType === "voice" ? <FaSpinner className="spinning" /> : <FaPhoneAlt />}</span>
              <span className="chatBtnTooltip">{t('voice_call_tooltip')}</span>
            </button>
            </>
            <button type="button" className="chatActionBtn" onClick={() => handleMenuItemClick({ id: 1 })} disabled={isRefreshing} aria-label={isRefreshing ? "Refreshing chat" : "Refresh chat"} title="Refresh chat"><FaRedoAlt className={isRefreshing ? "spinning" : ""} aria-hidden="true" /></button>
            <div className="chatMoreOptions" ref={optionsRef}>
              <button className="chatActionBtn" onClick={() => setShowOptions(!showOptions)} aria-label="More options" aria-expanded={showOptions}>
                <FaEllipsisV aria-hidden="true" />
              </button>
              {showOptions && (
                <div className="chatDropdownMenu" role="menu">
                  {optionsMenuItems.map((item) => (
                    <button key={item.id} className="chatDropdownItem" onClick={() => { setShowOptions(false); handleMenuItemClick(item); }} role="menuitem">
                      <span className="chatDropdownIcon" aria-hidden="true">{item.icon}</span>
                      <span className="chatDropdownText">{item.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {showChatSearch && (
          <div data-search-field className="chatMenuSearch" role="search">
            <div className="chatMenuSearchInput">
              <FaSearch aria-hidden="true" />
              <input
                type="search"
                value={conversationSearch}
                onChange={(event) => setConversationSearch(event.target.value)}
                onKeyDown={(event) => { if (event.key === "Escape") { setShowChatSearch(false); setConversationSearch(""); } }}
                placeholder="Search messages in this chat"
                aria-label="Search messages in this chat"
                autoFocus
              />
            </div>
            {normalizedConversationSearch && <span role="status">{visibleTimeline.length} found</span>}
            <button type="button" onClick={() => { setShowChatSearch(false); setConversationSearch(""); }} aria-label="Close search"><FaTimes /></button>
          </div>
        )}

        {(isRefreshing || refreshNotice) && <div role="status" className="chat-refresh-notice">{isRefreshing ? "Refreshing chat..." : refreshNotice}</div>}
        {chatBlocked && <div role="status" className="call-error-banner">{blockedByUser ? "You blocked this chat. Use the menu to unblock it." : "This chat is blocked by the consultant."}</div>}
        {session ? <SessionBar session={session} onComplete={handleCompleteSession} onRequest={handleRequestSession} /> : renderChatStatusBanner()}
        {/* During a call the same question is shown inside the call window. */}
        {session && !session.counting && <SessionTimePrompt session={session} onContinue={continuePerMinute} onEnd={handleCompleteSession} reload={reloadSession} />}

        {callError && (
          <div className="call-error-banner">
            <span className="error-icon">⚠️</span>
            <span className="error-text">{callError}</span>
            <button className="error-close" onClick={() => setCallError(null)}>✕</button>
          </div>
        )}

        <main className="chatMessagesArea" ref={messagesContainerRef} onScroll={handleScroll}>
          {isLoadingMessages && mergedTimeline.length === 0 ? (
            <div className="chatLoadingMessages">
              <p>{t('loading_messages')}</p>
            </div>
          ) : visibleTimeline.length === 0 ? (
            <div className="chatEmptyState">
              <p>{normalizedConversationSearch ? "No matching messages found." : "No messages yet. Start a conversation!"}</p>
            </div>
          ) : (
            <>
              {visibleTimeline.map((item, index) => (
                <React.Fragment key={item.id || `item_${index}`}>
                  {getMessageDayKey(item) !== getMessageDayKey(visibleTimeline[index - 1]) && formatMessageDay(item) && (
                    <div className="chatDateSeparator">{formatMessageDay(item)}</div>
                  )}
                  
                  {item.contentType === "SYSTEM" ? (
                    <div className="chat-system-message" role="note">{item.text}</div>
                  ) : item.isCall ? (
                    renderCallItem(item)
                  ) : (
                    <article className={`chatMsgBubble ${item.sender === "user" ? "chatMsgRight" : "chatMsgLeft"} ${item.status === "error" ? "message-error" : ""}`}>
                      <div className="chatMsgContent">
                        {/* Use renderMessageContent for proper display */}
                        {renderMessageContent(item)}
                        <div className="chatMsgFooter">
                          <time className="chatMsgTimestamp">{item.time}</time>
                          {renderMessageStatus(item)}
                        </div>
                      </div>
                    </article>
                  )}
                </React.Fragment>
              ))}
              {remoteIsTyping && (
                <div className="chatConversationTyping" role="status">
                  <span></span><span></span><span></span>
                  <small>{counselorName} is typing...</small>
                </div>
              )}
              <div ref={messagesEndRef} />
            </>
          )}
        </main>

        {showEmojiPicker && (
          <div className="chatEmojiBox" ref={emojiPickerRef} role="dialog" aria-label="Emoji picker">
            <div className="emojiBoxHeader">
              <span className="emojiBoxTitle">{t("emoji")}</span>
              <button className="emojiBoxClose" onClick={() => setShowEmojiPicker(false)} aria-label="Close emoji picker">×</button>
            </div>
            <div className="emojiBoxGrid">
              {emojis.map((emoji, index) => (
                <button key={index} className="emojiBoxItem" onClick={() => addEmoji(emoji)} aria-label={`Emoji ${emoji}`}>{emoji}</button>
              ))}
            </div>
          </div>
        )}

        <footer className="chatInputArea">
          <div className="chatInputGroup">
            <input 
              ref={fileInputRef} 
              type="file" 
              className="chatHiddenFileInput" 
              onChange={handleFileSelected} 
              style={{ display: "none" }} 
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="user"
              className="chatHiddenFileInput"
              onChange={handleFileSelected}
              style={{ display: "none" }}
            />
            
            <button 
              className="chatAttachBtn" 
              onClick={handleFileAttach} 
              disabled={isSending || composerLocked} 
              aria-label="Attach file"
            >
              <FaPaperclip className="chatCorrectAttachIcon" aria-hidden="true" />
              <span className="attachIcon" aria-hidden="true">📎</span>
            </button>
            
            <button 
              className="chatCameraBtn" 
              onClick={handleCameraClick} 
              disabled={isSending || composerLocked} 
              aria-label="Take photo"
            >
              <FaCamera className="camera-icon" />
            </button>
            
            <div className="chatInputWrapper">
              <input 
                ref={messageInputRef} 
                id="messageInput" 
                type="text" 
                value={newMessage} 
                onChange={handleInputChange} 
                onKeyDown={handleKeyDown} 
                placeholder={chatBlocked ? "Messaging is blocked" : sessionClosed ? "Session is not open" : "Type your message..."}
                disabled={composerLocked}
                className="chatTextInput" 
                autoComplete="off" 
                enterKeyHint="send" 
                aria-label="Message input" 
              />
              <button 
                className="chatEmojiBtn" 
                onClick={() => setShowEmojiPicker(!showEmojiPicker)} 
                disabled={composerLocked}
                aria-label="Open emoji picker"
              >
                <FaSmile className="chatCorrectEmojiIcon" aria-hidden="true" />
                <span className="emojiIcon" aria-hidden="true">😊</span>
              </button>
            </div>
            
            <button 
              onMouseDown={(e) => e.preventDefault()} 
              onClick={handleSendButtonClick} 
              disabled={composerLocked || !newMessage.trim() || isSending} 
              className="chatSendBtn" 
              aria-label="Send message"
            >
              {isSending ? (
                <FaSpinner className="chatCorrectSendIcon spinning" aria-hidden="true" />
              ) : (
                <svg
                  className="chatCorrectSendIcon"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path d="M3.4 20.4 21.85 12 3.4 3.6l-.02 6.53L16.55 12 3.38 13.87z" />
                </svg>
              )}
              <span className="sendIcon" aria-hidden="true">
                {isSending ? "⏳" : "➤"}
              </span>
            </button>
          </div>
        </footer>
      </div>

      {renderCameraPreview()}

      <PhotoPreviewModal
        isOpen={!!photoPreview}
        photoSrc={photoPreview}
        onSend={handleSendPhoto}
        onCancel={() => setPhotoPreview(null)}
        loading={photoSending}
      />

      <VideoCallModal
        isOpen={isVideoModalOpen}
        onClose={handleCloseModal}
        callData={selectedCall}
        callMode={selectedCall?.callType || selectedCall?.type || "video"}
        currentUser={currentUser}
        onEndCall={handleEndCall}
      />

      <RatingModal
        visible={showRatingModal}
        counselorName={ratingTarget?.counselorName || currentCounselor?.name}
        counselorPhoto={ratingTarget?.counselorPhoto || getProfilePhotoUrl(currentCounselor)}
        submitting={ratingSubmitting}
        onSubmit={handleSubmitRating}
        success={ratingSuccess}
        error={ratingError}
        onClose={handleDismissRating}
      />

      <IncomingCallModal
        isOpen={showIncomingModal}
        onClose={() => setShowIncomingModal(false)}
        callType={incomingCallData.callType}
        callerName={incomingCallData.name}
        callerImage={incomingCallData.image}
        callData={incomingCallData}
        onAccept={handleAcceptCall}
        onReject={handleRejectCall}
        fallbackName="Consultant"
      />

      {blockedPopup.show && (
        <div
          onClick={() => setBlockedPopup({ show: false, reason: "" })}
          style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)",
            display: "flex", alignItems: "center", justifyContent: "center",
            zIndex: 9999, padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#fff", borderRadius: 12, maxWidth: 380, width: "100%",
              padding: "24px 22px", boxShadow: "0 10px 40px rgba(0,0,0,0.25)",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 42, marginBottom: 8 }}>🚫</div>
            <h3 style={{ margin: "0 0 8px", color: "#c0392b", fontSize: 18 }}>
              Chat Unavailable
            </h3>
            <p style={{ margin: "0 0 16px", color: "#444", fontSize: 14, lineHeight: 1.5 }}>
              This counselor has been blocked by admin. You cannot send messages right now.
            </p>
            {blockedPopup.reason && (
              <p style={{ margin: "0 0 16px", color: "#888", fontSize: 12, fontStyle: "italic" }}>
                {blockedPopup.reason}
              </p>
            )}
            <button
              onClick={() => setBlockedPopup({ show: false, reason: "" })}
              style={{
                background: "#c0392b", color: "#fff", border: "none",
                padding: "10px 24px", borderRadius: 8, cursor: "pointer",
                fontSize: 14, fontWeight: 600,
              }}
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChatBox;
