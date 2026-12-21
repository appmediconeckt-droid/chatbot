import useSocketRefresh from "../../../../hooks/useSocketRefresh";
import { isProfessionalRole } from "../../../../authtication/authSession.js";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import axios from "axios";
import { FaCalendarAlt, FaPhoneAlt, FaSearch, FaVideo } from "react-icons/fa";

import "./CallHistory.css";
import VideoCallModal from "../CallModal/VideoCallModal";
import { API_BASE_URL } from "../../../../axiosConfig";
import { useCounselorTranslation, useUserTranslation } from "../../../../i18n/LanguageContext";
import { PortalText } from "../../../common/PortalTranslation";
import {
  getAnonymousUserAvatar,
  getAnonymousUserAvatarUrl,
  getAnonymousUserDisplay,
} from "../../../../utils/anonymousUser";

const FALLBACK_AVATAR = "👤";

const normalizeRole = (role) => {
  const normalized = String(role || "")
    .trim()
    .toLowerCase();

  if (normalized === "doctor") return "doctor";
  if (isProfessionalRole(normalized)) {
    return "counsellor";
  }

  return normalized || "user";
};

const normalizeCallType = (value) => {
  const normalized = String(value || "video")
    .trim()
    .toLowerCase();
  if (normalized === "audio" || normalized === "voice") {
    return "voice";
  }
  return "video";
};

const isImageUrl = (value) =>
  typeof value === "string" && /^https?:\/\//i.test(value);

const getFirstText = (...values) => {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return "";
};

const getApiParticipantDisplay = (call, currentUserType) => {
  const role = String(call?.role || "")
    .trim()
    .toLowerCase();
  const currentUserIsReceiver = role === "receiver";
  const currentUserIsCounsellor = normalizeRole(currentUserType) === "counsellor";

  const selfName = currentUserIsReceiver ? call?.receiverName : call?.callerName;
  const otherAnonymousName = currentUserIsReceiver
    ? call?.callerAnonymousName
    : call?.receiverAnonymousName;
  const otherName = currentUserIsReceiver ? call?.callerName : call?.receiverName;

  const otherActualName = getFirstText(otherName, call?.with, selfName);
  const otherAnonymousDisplay = getFirstText(
    otherAnonymousName,
    call?.anonymousName,
    call?.withAnonymousName,
    otherActualName,
  );

  return {
    anonymousName: currentUserIsCounsellor ? otherAnonymousDisplay : "",
    displayName: currentUserIsCounsellor ? otherAnonymousDisplay : otherActualName,
    profilePhoto: getFirstText(
      call?.withProfilePhoto,
      call?.callerProfilePhoto,
      call?.receiverProfilePhoto,
      call?.profilePhoto,
    ),
  };
};

const formatDateLabel = (value, t, lang) => {
  const date = value ? new Date(value) : null;

  if (!date || Number.isNaN(date.getTime())) {
    return t("unknown");
  }

  const today = new Date();
  const startOfToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const startOfInput = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  );
  const diffDays = Math.floor((startOfToday - startOfInput) / 86400000);

  if (diffDays === 0) {
    return t("today");
  }

  if (diffDays === 1) {
    return t("yesterday");
  }

  return date.toLocaleDateString(lang, {
    day: "2-digit",
    month: "short",
  });
};

const getDateInputValue = (value) => {
  const date = value ? new Date(value) : null;

  if (!date || Number.isNaN(date.getTime())) {
    return "";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const formatCallDuration = (seconds) => {
  const total = Math.max(0, Number(seconds) || 0);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

const getCallDirection = (call) => {
  const role = String(call?.role || "")
    .trim()
    .toLowerCase();
  return role === "receiver" ? "incoming" : "outgoing";
};

const isMissedCall = (call) => {
  const status = String(call?.status || "")
    .trim()
    .toLowerCase();
  return status === "missed" || status === "rejected" || status === "cancelled";
};

const CallHistory = ({ currentUser, showHeader = true, translationRole = "user" }) => {
  const userTranslation = useUserTranslation();
  const counselorTranslation = useCounselorTranslation();
  const { t, lang } =
    translationRole === "counselor" || isProfessionalRole(translationRole)
      ? counselorTranslation
      : userTranslation;
  const [activeFilter, setActiveFilter] = useState("all");
  const [selectedDate, setSelectedDate] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(10);
  useEffect(() => { setHistoryPage(1); }, [searchTerm, activeFilter, fromDate, toDate, selectedDate, historyPageSize]);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [activeCallMode, setActiveCallMode] = useState("video");
  const [selectedCall, setSelectedCall] = useState(null);
  const [callsData, setCallsData] = useState([]);
  const [isLoadingCalls, setIsLoadingCalls] = useState(false);
  const [callError, setCallError] = useState("");
  const historyRequestRef = useRef(0);

  const currentUserId = String(
    currentUser?.id || localStorage.getItem("userId") || "",
  ).trim();
  const currentUserType = normalizeRole(
    currentUser?.role || localStorage.getItem("userRole") || "user",
  );
  const isCounselorView = isProfessionalRole(currentUserType);

  const fetchCallHistory = useCallback(async () => {
    const requestId = ++historyRequestRef.current;
    if (!currentUserId) {
      setCallsData([]);
      setCallError("Unable to load call history. User not found.");
      return;
    }

    setIsLoadingCalls(true);
    setCallError("");

    try {
      const token =
        localStorage.getItem("token") || localStorage.getItem("accessToken");

      const start = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
      const end = toDate ? new Date(`${toDate}T00:00:00`) : null;
      if (end) end.setDate(end.getDate() + 1);
      const params = { limit: 100, ...(start && { from: start.toISOString() }), ...(end && { before: end.toISOString() }) };
      const historyItems = [];
      let page = 1;
      let totalPages;
      do {
        const response = await axios.get(`${API_BASE_URL}/api/video/calls/history/${currentUserId}`, {
          params: { ...params, page },
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        historyItems.push(...(Array.isArray(response.data?.history) ? response.data.history : []));
        totalPages = Number(response.data?.totalPages) || 0;
        page += 1;
      } while (page <= totalPages);

      if (requestId !== historyRequestRef.current) return;

      const normalizedCalls = historyItems.map((call, index) => {
          const timestamp = call.timestamp || call.createdAt;
          const dateValue = timestamp ? new Date(timestamp) : null;
          const normalizedType = normalizeCallType(call.type);
          const direction = getCallDirection(call);
          const missed = isMissedCall(call);
          const counterPartyType = normalizeRole(call.withType);
          const apiParticipant = getApiParticipantDisplay(call, currentUserType);

          const counterPartySource = {
            ...call,
            ...(typeof call.with === "object" && call.with ? call.with : {}),
            ...(call.otherParty || {}),
            ...(call.counterParty || {}),
            anonymousName: apiParticipant.anonymousName,
            anonymous: apiParticipant.anonymousName,
            displayName: apiParticipant.displayName,
            name: apiParticipant.displayName,
            profilePhoto: apiParticipant.profilePhoto,
            avatarUrl: apiParticipant.profilePhoto,
            user: {
              ...(call.user || {}),
              ...(call.withUser || {}),
            },
            patient: {
              ...(call.patient || {}),
              ...(call.withPatient || {}),
            },
            otherParty: {
              ...(call.otherParty || {}),
              ...(typeof call.with === "object" && call.with ? call.with : {}),
              ...(call.counterParty || {}),
              anonymousName: apiParticipant.anonymousName,
              anonymous: apiParticipant.anonymousName,
              displayName: apiParticipant.displayName,
              name: apiParticipant.displayName,
              profilePhoto: apiParticipant.profilePhoto,
              avatarUrl: apiParticipant.profilePhoto,
            },
          };

          const anonymousUser = getAnonymousUserDisplay(counterPartySource);
          const displayName =
            apiParticipant.displayName ||
            (isProfessionalRole(currentUserType) ? anonymousUser.name : "") ||
            "Anonymous User";
          const anonymousAvatar =
            anonymousUser.avatar || getAnonymousUserAvatar(counterPartySource);
          const anonymousAvatarUrl =
            apiParticipant.profilePhoto ||
            anonymousUser.avatarUrl ||
            getAnonymousUserAvatarUrl(counterPartySource);

          return {
            id: call.id || `${timestamp || "call"}_${index}`,
            callId: call.id,
            roomId: call.roomId,
            name: displayName,
            avatar: anonymousAvatar,
            avatarUrl: anonymousAvatarUrl,
            gender: anonymousUser.gender,
            type: normalizedType,
            status: missed ? "missed" : direction,
            rawStatus: String(call.status || "").toLowerCase(),
            date: formatDateLabel(timestamp, t, lang),
            dateKey: getDateInputValue(timestamp),
            time:
              dateValue && !Number.isNaN(dateValue.getTime())
                ? dateValue.toLocaleTimeString(lang, {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "--:--",
            duration:
              Number(call.duration) > 0
                ? formatCallDuration(call.duration)
                : null,
            profilePic: anonymousAvatarUrl || anonymousAvatar,
            missed,
            counterPartyId: call.withId,
            counterPartyType,
            isOnline: call.withIsOnline === true,
            role: call.role,
            timestamp,
            apiCallData: call,
          };
      });

      setCallsData(normalizedCalls);
    } catch (error) {
      if (requestId !== historyRequestRef.current) return;
      console.error("Error loading call history:", error);
      setCallError(
        error.response?.data?.error ||
          "Failed to load call history. Please try again.",
      );
      setCallsData([]);
    } finally {
      if (requestId === historyRequestRef.current) setIsLoadingCalls(false);
    }
  }, [currentUserId, currentUserType, lang, fromDate, toDate]);

  useSocketRefresh(fetchCallHistory, ["call_accepted", "call_ended", "call_cancelled", "call_rejected", "call_expired", "call_missed"], true, { refreshKey: JSON.stringify([currentUserId, currentUserType, lang, fromDate, toDate]) });

  const startCallFromHistory = useCallback(
    async (callMode, callEntry = null) => {
      const resolvedCallMode = normalizeCallType(callMode);
      const receiverId = String(callEntry?.counterPartyId || "").trim();
      const receiverType = normalizeRole(callEntry?.counterPartyType || "");
      if (receiverType === "doctor") return;

      if (!receiverId) {
        setCallError("Select a previous call entry to start a new call.");
        return;
      }

      try {
        setCallError("");
        const token =
          localStorage.getItem("token") || localStorage.getItem("accessToken");

        const response = await axios.post(
          `${API_BASE_URL}/api/video/calls/initiate`,
          {
            initiatorId: currentUserId,
            initiatorType: currentUserType,
            receiverId,
            receiverType: receiverType || "counsellor",
            callType: resolvedCallMode === "voice" ? "audio" : "video",
          },
          {
            headers: token
              ? { Authorization: `Bearer ${token}` }
              : { "Content-Type": "application/json" },
          },
        );

        if (!response.data?.success) {
          throw new Error(response.data?.error || "Failed to start call.");
        }

        const callData = response.data.callData || {};

        // Anonymous display - reuse the anonymous name/avatar from the list entry.
        const anonymousName = callEntry?.name || "Anonymous User";

        const safeAnonymousAvatar = callEntry?.avatar || FALLBACK_AVATAR;

        setSelectedCall({
          id: callData.id || response.data.callId,
          callId: response.data.callId,
          roomId: response.data.roomId,
          name: anonymousName,
          type: resolvedCallMode,
          callType: resolvedCallMode,
          profilePic: callEntry?.avatarUrl || safeAnonymousAvatar,
          status: response.data.status || "ringing",
          apiCallData: callData,
          initiator: callData.initiator,
          receiver: callData.receiver,
        });

        setActiveCallMode(resolvedCallMode);
        setIsVideoModalOpen(true);
      } catch (error) {
        console.error("Error initiating call from history:", error);
        setCallError(
          error.response?.data?.error ||
            error.message ||
            "Unable to start call. Please try again.",
        );
      }
    },
    [currentUserId, currentUserType],
  );

  // Filter calls
  const filteredCalls = useMemo(
    () =>
      callsData
        .filter((call) => currentUserType !== "user" || call.counterPartyType !== "doctor")
        .filter((call) => {
          if (activeFilter === "all") return true;
          if (activeFilter === "missed") return call.missed;
          if (activeFilter === "incoming") return call.status === "incoming";
          if (activeFilter === "outgoing") return call.status === "outgoing";
          if (activeFilter === "video") return call.type === "video";
          if (activeFilter === "voice") return call.type === "voice";
          return true;
        })
        .filter((call) => {
          if (!selectedDate) return true;
          return call.dateKey === selectedDate;
        })
        .filter((call) =>
          call.name.toLowerCase().includes(searchTerm.toLowerCase()),
        ),
    [activeFilter, callsData, searchTerm, selectedDate, currentUserType],
  );

  const historyPages = Math.max(1, Math.ceil(filteredCalls.length / historyPageSize));
  const safeHistoryPage = Math.min(historyPage, historyPages);
  const historyStart = (safeHistoryPage - 1) * historyPageSize;
  const displayedCalls = filteredCalls.slice(historyStart, historyStart + historyPageSize);

  // Group calls by date
  const groupedCalls = useMemo(
    () =>
      filteredCalls.reduce((groups, call) => {
        const date = call.date;
        if (!groups[date]) {
          groups[date] = [];
        }
        groups[date].push(call);
        return groups;
      }, {}),
    [filteredCalls],
  );

  // Open appropriate modal based on call type
  const openCallModal = (call) => {
    void startCallFromHistory(call.type, call);
  };

  // Get icon for call type
  const getCallIcon = (type) => {
    return type === "video" ? <FaVideo aria-hidden="true" /> : <FaPhoneAlt aria-hidden="true" />;
  };

  // Get status icon
  const getStatusIcon = (status) => {
    switch (status) {
      case "incoming":
        return "⬇️";
      case "outgoing":
        return "⬆️";
      case "missed":
        return "❌";
      default:
        return "⬆️";
    }
  };

  return (
    <div
      className={`portal-call-history ${
        isCounselorView ? "pch-theme-counselor pch-single-list" : "pch-theme-user pch-single-list"
      }`}
    >
      {showHeader && (
        <header className="pch-header portal-page-header">
          <h1>{t("call_history")}</h1>
          <p>{t("track_call_records")}</p>
        </header>
      )}

      <div className="pch-layout">
        <aside className="pch-sidebar">
          <div className="pch-controls">
            <div data-search-field className="pch-search">
              <FaSearch aria-hidden="true" />
              <input type="search" placeholder={t("search_calls")} value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} aria-label="Search calls" />
              {searchTerm && <button type="button" onClick={() => setSearchTerm("")} aria-label="Clear search">×</button>}
            </div>
            <div className="pch-filter-row">
        {[["all", t("all")], ["missed", t("missed")], ["incoming", t("incoming")], ["outgoing", t("outgoing")]].map(([value, label]) => (
                <button type="button" key={value} className={activeFilter === value ? "active" : ""} onClick={() => setActiveFilter(value)}>{label}</button>
              ))}
            </div>
            <div className="pch-date-range">
              <label><span>{t("from_date")}</span><input type="date" value={fromDate} max={toDate || undefined} onChange={(event) => setFromDate(event.target.value)} /></label>
              <label><span>{t("to_date")}</span><input type="date" value={toDate} min={fromDate || undefined} onChange={(event) => setToDate(event.target.value)} /></label>
              {(fromDate || toDate) && <button type="button" onClick={() => { setFromDate(""); setToDate(""); }}>{t("clear")}</button>}
            </div>
          </div>

          <div className="pch-compact-list">
            {callError && <div className="call-error-banner" role="alert">{callError}</div>}
            {isLoadingCalls && <p className="pch-empty">{t("loading_calls")}</p>}
            {!isLoadingCalls && displayedCalls.map((call, index) => (
              <button type="button" key={`${call.id}-compact-${index}`} className="pch-compact-call" onClick={() => openCallModal(call)}>
                <span className="pch-avatar">
                  {isImageUrl(call.avatarUrl || call.profilePic) ? <img src={call.avatarUrl || call.profilePic} alt="" /> : <span>{call.avatar || call.profilePic || FALLBACK_AVATAR}</span>}
                  <i className={call.isOnline ? "online" : "offline"} aria-label={call.isOnline ? "Online" : "Offline"} />
                </span>
                <span className="pch-compact-info">
                  <strong>{call.name}</strong>
                  <small className={call.missed ? "missed" : ""}>{getCallIcon(call.type)} {call.missed ? `${t("missed")} ${t("calls")}` : (call.type === "video" ? t("video_call") : t("voice_call"))}{call.duration ? ` · ${call.duration}` : ""}</small>
                </span>
                <time><span>{call.date}</span><span>{call.time}</span></time>
                {!isCounselorView && <span className="pch-compact-action" aria-hidden="true">{getCallIcon(call.type)}</span>}
              </button>
            ))}
            {!isLoadingCalls && !callError && !filteredCalls.length && (
              <div className="pch-empty-state" role="status">
                <span className="pch-empty-state-icon"><FaPhoneAlt aria-hidden="true" /></span>
                <h2><PortalText text={searchTerm || activeFilter !== "all" || fromDate || toDate ? "No matching calls" : "No calls yet"} /></h2>
                <p><PortalText text={searchTerm || activeFilter !== "all" || fromDate || toDate ? "Try changing your search or filters to find a call." : "Your incoming and outgoing calls will appear here."} /></p>
                {(searchTerm || activeFilter !== "all" || fromDate || toDate) && <button type="button" onClick={() => { setSearchTerm(""); setActiveFilter("all"); setFromDate(""); setToDate(""); }}><PortalText text="Clear filters" /></button>}
              </div>
            )}
          {!isLoadingCalls && filteredCalls.length > 0 && <nav className="pch-pagination" aria-label="Call history pagination">
            <span><PortalText text="Showing" /> {filteredCalls.length ? historyStart + 1 : 0} <PortalText text="to" /> {Math.min(historyStart + historyPageSize, filteredCalls.length)} <PortalText text="of" /> {filteredCalls.length}</span>
            <div><label><PortalText text="Show" /><select aria-label="Items per page" value={historyPageSize} onChange={event => setHistoryPageSize(Number(event.target.value))}>{[10, 25, 50, 100].map(size => <option key={size} value={size}>{size}</option>)}</select><PortalText text="entries" /></label>
              <button aria-label="Previous page" type="button" disabled={safeHistoryPage <= 1} onClick={() => setHistoryPage(safeHistoryPage - 1)}><span aria-hidden="true">&#8249;</span></button>
              <span><PortalText text="Page" /> {safeHistoryPage} <PortalText text="of" /> {historyPages}</span>
              <button aria-label="Next page" type="button" disabled={safeHistoryPage >= historyPages} onClick={() => setHistoryPage(safeHistoryPage + 1)}><span aria-hidden="true">&#8250;</span></button>
            </div>
          </nav>}
          </div>
        </aside>


      </div>

      <VideoCallModal
        isOpen={isVideoModalOpen}
        onClose={() => {
          setIsVideoModalOpen(false);
          setSelectedCall(null);
          void fetchCallHistory();
        }}
        callData={selectedCall}
        callMode={activeCallMode}
        currentUser={{ id: currentUserId, role: currentUserType }}
      />
    </div>
  );

  return (
    <div className="call-history-container">
      {/* Fixed Header Section */}
      <div className="call-history-header-fixed">
        <div className="call-history-hero">
          <div>
          <span className="call-history-eyebrow">{t("communication")}</span>
          <h1>{t("call_history")}</h1>
          <p>{t("call_history_subtitle")}</p>
          </div>
          <div className="call-history-count">
            <FaPhoneAlt aria-hidden="true" />
            <span>{filteredCalls.length} {t("calls")}</span>
          </div>
        </div>

        {/* Search Bar */}
        <div className="call-search-row">
        <div data-search-field className="call-search">
          <FaSearch className="call-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="call-search-input"
            placeholder={t('search_calls')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search calls"
          />
          {searchTerm && (
            <button
              className="call-clear-btn"
              onClick={() => setSearchTerm("")}
            >
              ✕
            </button>
          )}
        </div>

        <div className="call-date-filter">
          <FaCalendarAlt className="call-date-filter-icon" aria-hidden="true" />
          <input
            type="date"
            className="call-date-input"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Filter calls by date"
          />
          {selectedDate && (
            <button
              type="button"
              className="call-date-clear-btn"
              onClick={() => setSelectedDate("")}
              aria-label="Clear date filter"
            >
              ×
            </button>
          )}
        </div>
        </div>

        {/* Filter Tabs */}
        <div className="call-filters">
          <button
            className={`call-filter-btn ${activeFilter === "all" ? "active" : ""}`}
            onClick={() => setActiveFilter("all")}
          >
            {t('all')}
          </button>
          <button
            className={`call-filter-btn ${activeFilter === "missed" ? "active" : ""}`}
            onClick={() => setActiveFilter("missed")}
          >
            {t('missed')}
          </button>
          <button
            className={`call-filter-btn ${activeFilter === "video" ? "active" : ""}`}
            onClick={() => setActiveFilter("video")}
          >
            {t('video_call')}
          </button>
          <button
            className={`call-filter-btn ${activeFilter === "voice" ? "active" : ""}`}
            onClick={() => setActiveFilter("voice")}
          >
            {t('voice_call')}
          </button>
        </div>

        {callError && <div className="call-error-banner">{callError}</div>}
      </div>

      {/* Scrollable Calls List */}
      <div className="calls-list">
        {isLoadingCalls && (
          <div className="call-no-results">
            <span className="call-no-results-icon">⏳</span>
            <p>{t('loading_calls')}</p>
          </div>
        )}

        {!isLoadingCalls &&
          Object.keys(groupedCalls).map((date) => (
            <div key={date} className="call-date-group">
              <div className="call-date-header">
                <span className="call-date">{date}</span>
              </div>

              {groupedCalls[date].map((call) => (
                <div
                  key={call.id}
                  className={`call-item ${call.missed ? "missed-call" : ""}`}
                  onClick={call.counterPartyType === "doctor" ? undefined : () => openCallModal(call)}
                  role={call.counterPartyType === "doctor" ? undefined : "button"}
                  tabIndex={call.counterPartyType === "doctor" ? undefined : 0}
                  onKeyPress={(e) => e.key === "Enter" && openCallModal(call)}
                >
                  {/* Profile Picture - Anonymous Avatar Only */}
                  <div className="call-avatar">
                    {isImageUrl(call.avatarUrl || call.profilePic) ? (
                      <img
                        className="call-avatar-img"
                        src={call.avatarUrl || call.profilePic}
                        alt={call.name}
                      />
                    ) : (
                      <span className="call-avatar-emoji">
                        {call.avatar || call.profilePic || FALLBACK_AVATAR}
                      </span>
                    )}
                  </div>

                  {/* Call Info */}
                  <div className="call-info">
                    <div className="call-name-row">
                      <span className="call-name">{call.name}</span>
                      <span className="call-time">{call.time}</span>
                    </div>

                    <div className="call-details">
                      <span className="call-status-icon">
                        {getStatusIcon(call.status)}
                      </span>
                      <span className="call-type-icon">
                        {getCallIcon(call.type)}
                      </span>
                      <span className="call-type">
                        {call.type === "video" ? t('video_call') : t('voice_call')}
                      </span>
                      {call.duration && (
                        <>
                          <span className="call-dot">•</span>
                          <span className="call-duration">{call.duration}</span>
                        </>
                      )}
                      {call.missed && (
                        <span className="call-missed-tag">{t('missed')}</span>
                      )}
                    </div>
                  </div>

                  {/* Call Action Button */}
                  {call.counterPartyType !== "doctor" && <button
                    className="call-action-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      openCallModal(call);
                    }}
                    aria-label={`Call ${call.name}`}
                  >
                    {call.type === "video" ? (
                      <FaVideo className="call-action-icon" aria-hidden="true" />
                    ) : (
                      <FaPhoneAlt className="call-action-icon" aria-hidden="true" />
                    )}
                  </button>}
                </div>
              ))}
            </div>
          ))}

        {/* No Results */}
        {!isLoadingCalls && filteredCalls.length === 0 && (
          <div className="call-no-results">
            <FaPhoneAlt className="call-no-results-icon" aria-hidden="true" />
            <p>{t('no_calls')}</p>
                <small>{t("adjust_call_filters")}</small>
          </div>
        )}
      </div>

      {/* Modals */}
      <VideoCallModal
        isOpen={isVideoModalOpen}
        onClose={() => {
          setIsVideoModalOpen(false);
          setSelectedCall(null);
          void fetchCallHistory();
        }}
        callData={selectedCall}
        callMode={activeCallMode}
        currentUser={{ id: currentUserId, role: currentUserType }}
      />
    </div>
  );
};

export default CallHistory;
