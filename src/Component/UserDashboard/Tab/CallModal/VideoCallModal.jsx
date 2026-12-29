import SessionTimeLeft from "../../../common/session/SessionTimeLeft";
import { normalizeProfileImage as normalizeImage, profileImageValue, resolveProfileImage, remoteCallImage } from "../../../../utils/profileImage";
import { isProfessionalRole } from "../../../../authtication/authSession.js";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import axios from "axios";
import {
  CallingState,
  DefaultParticipantViewUI,
  DefaultVideoPlaceholder,
  hasAudio,
  OwnCapability,
  ParticipantView,
  StreamCall,
  StreamTheme,
  StreamVideo,
  StreamVideoClient,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import "@stream-io/video-react-sdk/dist/css/styles.css";
import "./VideoCallModal.css";

// Shared by doctor, patient and counsellor calls. Keep participant indicators
// while omitting the SDK's three-dot button and its actions dropdown.
const ConsultationParticipantUI = () => <DefaultParticipantViewUI showMenuButton={false} />;
import {
  FaDesktop,
  FaCompress,
  FaExpand,
  FaMicrophone,
  FaMicrophoneSlash,
  FaPhoneSlash,
  FaRegSmile,
  FaSyncAlt,
  FaVideo,
  FaVideoSlash,
  FaVolumeMute,
  FaVolumeUp,
} from "react-icons/fa";
import { API_BASE_URL } from "../../../../axiosConfig";
import socketService from "../../../../services/socketService";
import {
  cleanCallId,
  getStreamToken,
  resolveStreamApiKey,
  resolveStreamUser,
  resolveStreamUserFromToken,
  validateStreamTokenPayload,
  verifyCallExists,
} from "./streamCallClient";

const PENDING_STATUSES = new Set([
  "pending",
  "ringing",
  "waiting",
  "requested",
]);
const JOINABLE_STATUSES = new Set([
  "active",
  "accepted",
  "connected",
  "joined",
  "ongoing",
]);
const TERMINAL_STATUSES = new Set([
  "rejected",
  "cancelled",
  "canceled",
  "missed",
  "ended",
  "completed",
  "expired",
  "failed",
]);

const normalizeCallStatus = (status) =>
  String(status || "")
    .trim()
    .toLowerCase();

const normalizeUiStatus = (status) => {
  const normalized = String(status || "")
    .trim()
    .toLowerCase();

  if (
    normalized === "connecting" ||
    normalized === "ringing" ||
    normalized === "connected"
  ) {
    return normalized;
  }

  return "";
};

const getAuthToken = () =>
  localStorage.getItem("token") || localStorage.getItem("accessToken") || "";

const resolveCalleeName = (callData) =>
  String(
    callData?.name ||
      callData?.receiver?.displayName ||
      callData?.receiver?.fullName ||
      callData?.receiver?.name ||
      callData?.initiator?.displayName ||
      callData?.initiator?.fullName ||
      callData?.initiator?.name ||
      "Participant",
  ).trim();

const buildInitials = (name) => {
  const normalizedName = String(name || "").trim();
  return normalizedName ? normalizedName.charAt(0).toUpperCase() : "?";
};

const normalizeProfileImage = value => normalizeImage(value, API_BASE_URL);
const resolveParticipantImage = (participant, fallback = "") =>
  resolveProfileImage(participant, API_BASE_URL) || resolveProfileImage(participant?.user, API_BASE_URL) || normalizeProfileImage(fallback);

const CallAvatar = ({ image, name }) => {
  const [failedImage, setFailedImage] = useState(null);
  if (!image || failedImage === image) return <span>{buildInitials(name)}</span>;
  if (!/^(https?:|data:|blob:|\/)/i.test(image)) return <span>{image}</span>;
  return <img src={image} alt={name} onError={() => setFailedImage(image)} />;
};

const CallVideoPlaceholder = React.forwardRef(function CallVideoPlaceholder(props, ref) {
  const participant = { ...props.participant, image: resolveParticipantImage(props.participant) };
  return <DefaultVideoPlaceholder key={participant.image} {...props} participant={participant} ref={ref} />;
});

const formatDuration = (seconds) => {
  const safeSeconds = Math.max(0, Number(seconds) || 0);
  const hrs = Math.floor(safeSeconds / 3600);
  const mins = Math.floor((safeSeconds % 3600) / 60);
  const secs = safeSeconds % 60;

  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");

  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${mm}:${ss}`;
  }

  return `${mm}:${ss}`;
};

const QUICK_REACTIONS = [
  { type: "reaction", emojiCode: ":like:", symbol: "👍", label: "Like" },
  {
    type: "raised-hand",
    emojiCode: ":raise-hand:",
    symbol: "✋",
    label: "Raise Hand",
  },
  {
    type: "reaction",
    emojiCode: ":fireworks:",
    symbol: "🎉",
    label: "Celebrate",
  },
  {
    type: "reaction",
    emojiCode: ":heart:",
    symbol: "❤️",
    label: "Heart",
  },
  {
    type: "reaction",
    emojiCode: ":smile:",
    symbol: "😄",
    label: "Smile",
  },
];

const resolveCurrentUserType = (currentUser, callData) => {
  const explicitType =
    currentUser?.role ||
    callData?.currentUserType ||
    localStorage.getItem("userRole") ||
    "";
  const normalizedType = String(explicitType).trim().toLowerCase();

  if (
    normalizedType === "counselor" ||
    isProfessionalRole(normalizedType) ||
    normalizedType === "counsellour" ||
    normalizedType === "doctor" || normalizedType === "consultant"
  ) {
    return "counsellor";
  }

  if (normalizedType === "user") {
    return "user";
  }

  if (
    localStorage.getItem("counsellorId") ||
    localStorage.getItem("counselorId")
  ) {
    return "counsellor";
  }

  return "user";
};

const cleanupStreamSession = (session) => {
  if (!session) return Promise.resolve();

  if (!session.cleanupPromise) {
    session.cleanupPromise = (async () => {
      try {
        await Promise.resolve(session.call?.leave?.());
      } catch {
        // Best effort: continue disconnecting client.
      }

      try {
        await Promise.resolve(session.client?.disconnectUser?.());
      } catch {
        // Ignore disconnect errors during teardown.
      }
    })();
  }

  return session.cleanupPromise;
};

const resolveDisplayName = (participant, viewerRole) => {
  if (!participant) return "Participant";

  const participantRole = (
    participant?.user?.role ||
    participant?.role ||
    ""
  ).toLowerCase();

  if (participantRole === "user") {
    if (viewerRole === "user") {
      return (
        participant?.user?.anonymous ||
        participant?.anonymous ||
        localStorage.getItem("userAnonymousName") ||
        participant?.user?.name ||
        "Anonymous"
      );
    }

    return (
      participant?.user?.anonymous ||
      participant?.anonymous ||
      participant?.user?.name ||
      participant?.name ||
      localStorage.getItem("userAnonymousName") ||
      "Anonymous"
    );
  }

  if (participantRole === "counselor" || isProfessionalRole(participantRole)) {
    return participant?.user?.name || participant?.name || "Counselor";
  }

  if (isProfessionalRole(viewerRole) || viewerRole === "counselor") {
    return (
      participant?.user?.anonymous ||
      participant?.anonymous ||
      participant?.user?.name ||
      participant?.name ||
      localStorage.getItem("userAnonymousName") ||
      "Anonymous"
    );
  }

  return (
    participant?.user?.name ||
    participant?.name ||
    participant?.userId ||
    "Participant"
  );
};

const StreamVideoBody = ({
  onLeave,
  localUserId,
  isVoiceMode,
  calleeName,
  elapsedSeconds,
  remoteProfilePhoto,
  muteRemoteAudio,
  isMicMuted,
}) => {
  const {
    useCallCallingState,
    useParticipants,
    useLocalParticipant,
    useRemoteParticipants,
  } = useCallStateHooks();
  const callingState = useCallCallingState();
  const participants = useParticipants();
  const localParticipantFromHook = useLocalParticipant();
  const remoteParticipantsFromHook = useRemoteParticipants();
  const normalizedLocalUserId = String(localUserId || "").trim();

  const localParticipant = useMemo(() => {
    if (localParticipantFromHook) {
      return localParticipantFromHook;
    }

    return (
      participants.find((participant) => {
        if (participant?.isLocalParticipant) {
          return true;
        }

        if (!normalizedLocalUserId) {
          return false;
        }

        return (
          String(participant?.userId || "").trim() === normalizedLocalUserId
        );
      }) || null
    );
  }, [localParticipantFromHook, normalizedLocalUserId, participants]);

  const remoteParticipants = useMemo(() => {
    const isActuallyRemote = (participant) => {
      if (!participant) return false;
      if (participant?.isLocalParticipant || participant?.isLocal) return false;
      if (
        localParticipant?.sessionId &&
        participant?.sessionId === localParticipant.sessionId
      ) {
        return false;
      }
      if (
        localParticipant?.userId &&
        participant?.userId === localParticipant.userId
      ) {
        return false;
      }
      if (
        localParticipant?.videoStream &&
        participant?.videoStream === localParticipant.videoStream
      ) {
        return false;
      }
      if (
        localParticipant?.videoTrack &&
        participant?.videoTrack === localParticipant.videoTrack
      ) {
        return false;
      }
      return true;
    };

    if (Array.isArray(remoteParticipantsFromHook)) {
      return remoteParticipantsFromHook.filter(isActuallyRemote);
    }

    return participants.filter((participant) => {
        if (!isActuallyRemote(participant)) return false;

        if (
          normalizedLocalUserId &&
          String(participant?.userId || "").trim() === normalizedLocalUserId
        ) {
          return false;
        }

        return true;
      });
  }, [
    localParticipant?.sessionId,
    localParticipant?.userId,
    normalizedLocalUserId,
    participants,
    remoteParticipantsFromHook,
  ]);

  const presenter = useMemo(
    () =>
      remoteParticipants.find(
        (p) =>
          p.publishedTracks?.includes("screenShareTrack") ||
          p.screenShareStream,
      ),
    [remoteParticipants],
  );
  const mainParticipant = presenter || remoteParticipants[0] || null;
  const isPresentingMain =
    presenter && mainParticipant?.sessionId === presenter.sessionId;
  const currentUserRole = (localStorage.getItem("userRole") || "").toLowerCase();
  const mainParticipantName = mainParticipant
    ? resolveDisplayName(mainParticipant, currentUserRole)
    : "";
  const voiceParticipantName =
    mainParticipantName || String(calleeName || "Participant").trim();
  const voiceParticipantInitial = buildInitials(voiceParticipantName);
  const voiceParticipantImage = resolveParticipantImage(
    mainParticipant,
    remoteProfilePhoto,
  );
  const localParticipantName = localParticipant
    ? resolveDisplayName(localParticipant, currentUserRole)
    : "You";
  const remoteMicMuted = mainParticipant && Array.isArray(mainParticipant.publishedTracks) && !hasAudio(mainParticipant);

  useEffect(() => {
    if (callingState === CallingState.LEFT) {
      onLeave();
    }
  }, [callingState, onLeave]);

  if (isVoiceMode) {
    return (
      <StreamTheme className="stream-theme-root">
        <div className="stream-layout-root stream-layout-root-voice">
          {mainParticipant ? (
            <div className="stream-voice-stage">
              <div className="stream-voice-avatar-wrap">
                <div className="stream-voice-avatar">
                  <span className="stream-voice-avatar-initial" aria-hidden="true">
                    {voiceParticipantInitial}
                  </span>
                  {voiceParticipantImage ? (
                    <img
                      key={voiceParticipantImage} src={voiceParticipantImage}
                      alt=""
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  ) : null}
                </div>
              </div>
              <div className="stream-voice-name">{voiceParticipantName}</div>
              <div className="stream-mute-indicators" aria-live="polite">
                {remoteMicMuted && <span><FaMicrophoneSlash aria-hidden="true" /> {voiceParticipantName} muted</span>}
                {isMicMuted && <span><FaMicrophoneSlash aria-hidden="true" /> You muted</span>}
              </div>
              <div className="stream-voice-activity-card">
                <div className="stream-voice-status">
                  <span aria-hidden="true" />
                  Connected
                  <b>•</b>
                  {formatDuration(elapsedSeconds)}
                </div>
                <div className="stream-voice-wave" aria-label="Audio is active">
                  {[16, 28, 20, 34, 24, 30, 16].map((height, index) => (
                    <i
                      key={`${height}-${index}`}
                      style={{ "--wave-height": `${height}px` }}
                    />
                  ))}
                </div>
              </div>
              <div className="stream-voice-private-note">
                ♙ Secure consultation. Your conversation is private.
              </div>
            </div>
          ) : (
            <div className="stream-empty-state">
              <div className="stream-avatar-glow"><CallAvatar image={remoteProfilePhoto} name={calleeName} /></div>
              <span>Waiting for others to join...</span>
            </div>
          )}

         
          {mainParticipant && (
            <ParticipantView
              className="stream-hidden-media-probe"
              ParticipantViewUI={ConsultationParticipantUI}
              participant={mainParticipant}
              muteAudio={muteRemoteAudio}
            />
          )}

          {localParticipant && (
            <ParticipantView
              className="stream-hidden-media-probe"
              ParticipantViewUI={ConsultationParticipantUI}
              participant={localParticipant}
              muteAudio={true}
            />
          )}
        </div>
      </StreamTheme>
    );
  }

  return (
    <StreamTheme className="stream-theme-root">
      <div className="stream-layout-root">
        <div className="stream-main-stage">
          {mainParticipant ? (
            <>
              <ParticipantView
                className="stream-main-participant"
                ParticipantViewUI={ConsultationParticipantUI}
                VideoPlaceholder={CallVideoPlaceholder}
                participant={{ ...mainParticipant, image: resolveParticipantImage(mainParticipant, remoteProfilePhoto) }}
                trackType={isPresentingMain ? "screenShareTrack" : "videoTrack"}
                muteAudio={muteRemoteAudio}
              />
              {remoteMicMuted && <span className="stream-participant-muted stream-remote-muted" role="status"><FaMicrophoneSlash aria-hidden="true" /> Muted</span>}
             
            </>
          ) : (
            <div className="stream-empty-state">
              <div className="stream-avatar-glow"><CallAvatar image={remoteProfilePhoto} name={calleeName} /></div>
              <span>Waiting for others to join...</span>
            </div>
          )}
        </div>

        {localParticipant && (
          <div className="stream-self-pip">
            <ParticipantView
              className="stream-self-participant"
              ParticipantViewUI={ConsultationParticipantUI}
              VideoPlaceholder={CallVideoPlaceholder}
              participant={localParticipant}
              muteAudio={true}
            />
            {isMicMuted && <span className="stream-participant-muted stream-local-muted" role="status"><FaMicrophoneSlash aria-hidden="true" /> Muted</span>}
          </div>
        )}
      </div>
    </StreamTheme>
  );
};

const resolveCallId = (callData) =>
  cleanCallId(
    callData?.callId ||
      callData?.id ||
      callData?.roomId ||
      callData?.apiCallData?.id ||
      callData?.apiCallData?.callId ||
      "",
  );

// Web is the RECEIVER when the call was started elsewhere (e.g. mobile user
// tapped Call in ChatBox). The initiator's client must call.create() first;
// the receiver must verify the call exists and join with create:false.
const resolveIsReceiver = (callData) => {
  if (callData?.isIncoming === true) return true;
  if (callData?.isIncoming === false) return false;

  const initiatorType = String(
    callData?.initiator?.type || callData?.initiator?.role || "",
  )
    .trim()
    .toLowerCase();
  const currentUserType = String(callData?.currentUserType || "")
    .trim()
    .toLowerCase();

  if (initiatorType && currentUserType) {
    // If the logged-in side is not the initiator, we're the receiver.
    return initiatorType !== currentUserType;
  }

  // Fallback: if an initiator is set and it's not us, assume receiver.
  const initiatorId = String(callData?.initiator?.id || "").trim();
  const myId = String(callData?.currentUserId || "").trim();
  if (initiatorId && myId) return initiatorId !== myId;

  return false;
};

const resolveCallMode = (callMode, callData) => {
  const mode = String(
    callMode || callData?.callType || callData?.type || "video",
  )
    .trim()
    .toLowerCase();

  return mode === "audio" || mode === "voice" ? "voice" : "video";
};

const VideoCallModal = ({
  isOpen,
  onClose,
  callData,
  currentUser,
  onEndCall,
  onCallAccepted,
  onHangup,
  callMode,
  status,
}) => {
  const [client, setClient] = useState(null);
  const [call, setCall] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [callStatus, setCallStatus] = useState(() => normalizeCallStatus(callData?.status) || 'active');
  const callRef = useRef(null);
  const clientRef = useRef(null);
  const closeRequestedRef = useRef(false);
  const joinRunRef = useRef(0);
  const modalContainerRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const onEndCallRef = useRef(onEndCall);
  const onHangupRef = useRef(onHangup);
  onHangupRef.current = onHangup;
  const onCallAcceptedRef = useRef(onCallAccepted);
  onCallAcceptedRef.current = onCallAccepted;
  const localUserRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectInFlightRef = useRef(false);
  const callUnsubsRef = useRef([]);
  const clientUnsubsRef = useRef([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isSpeakerMuted, setIsSpeakerMuted] = useState(false);
  const [connectedAt, setConnectedAt] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [isReactionMenuOpen, setIsReactionMenuOpen] = useState(false);
  const micMutedRef = useRef(false);
  const cameraOffRef = useRef(false);
  const speakerMutedRef = useRef(false);
  const reactionsMenuRef = useRef(null);

  const callId = useMemo(() => resolveCallId(callData), [callData]);
  const resolvedCallMode = useMemo(
    () => resolveCallMode(callMode, callData),
    [callMode, callData],
  );
  const isVoiceMode = resolvedCallMode === "voice";
  const currentUserId = currentUser?.id;
  const currentUserDbId = currentUser?._id;
  const currentUserFullName = currentUser?.fullName;
  const currentUserName = currentUser?.name;
  const currentUserProfilePic = currentUser?.profilePic;
  const currentUserProfilePhoto = profileImageValue(currentUser);
  const currentUserRole = currentUser?.role;
  const currentUserTypeFromCall = callData?.currentUserType;
  const initialCallStatus = useMemo(
    () => normalizeCallStatus(callData?.status) || "active",
    [callData?.status],
  );
  const resolvedUserType = useMemo(
    () =>
      resolveCurrentUserType(
        { role: currentUserRole },
        { currentUserType: currentUserTypeFromCall },
      ),
    [currentUserRole, currentUserTypeFromCall],
  );
  const storedCurrentUser = useMemo(() => {
    try {
      const rawUser =
        localStorage.getItem("userData") || localStorage.getItem("user");
      return rawUser ? JSON.parse(rawUser) : {};
    } catch {
      return {};
    }
  }, []);
  const participantId = (participant) =>
    String(
      participant?._id ||
        participant?.id ||
        participant?.userId ||
        participant?.user?._id ||
        participant?.user?.id ||
        "",
    ).trim();
  const localIdentityId = String(
    currentUserId ||
      currentUserDbId ||
      callData?.currentUserId ||
      storedCurrentUser?._id ||
      storedCurrentUser?.id ||
      "",
  ).trim();
  const remoteParticipant = useMemo(() => {
    const receiver = callData?.receiver || null;
    const initiator = callData?.initiator || callData?.from || null;
    const receiverId = participantId(receiver);
    const initiatorId = participantId(initiator);

    if (localIdentityId && receiverId === localIdentityId) return initiator;
    if (localIdentityId && initiatorId === localIdentityId) return receiver;
    return callData?.isIncoming === true ? initiator : receiver;
  }, [callData, localIdentityId]);
  const localParticipantData = useMemo(() => {
    const receiver = callData?.receiver || null;
    const initiator = callData?.initiator || callData?.from || null;

    if (localIdentityId && participantId(receiver) === localIdentityId) {
      return receiver;
    }
    if (localIdentityId && participantId(initiator) === localIdentityId) {
      return initiator;
    }
    return null;
  }, [callData, localIdentityId]);
  const resolvedAnonymousName = useMemo(
    () =>
      currentUser?.anonymous ||
      localParticipantData?.anonymous ||
      storedCurrentUser?.anonymous ||
      localStorage.getItem("userAnonymousName") ||
      "Anonymous",
    [
      currentUser?.anonymous,
      localParticipantData?.anonymous,
      storedCurrentUser?.anonymous,
    ],
  );
  const localUser = useMemo(() => {
    const userObj = resolveStreamUser({
      id: currentUserId,
      _id: currentUserDbId,
      fullName: currentUserFullName || storedCurrentUser?.fullName,
      name: currentUserName || storedCurrentUser?.name,
      profilePic: currentUserProfilePic || storedCurrentUser?.profilePic,
      profilePhoto:
        currentUserProfilePhoto || profileImageValue(storedCurrentUser),
    });

    userObj.role = resolvedUserType;
    userObj.anonymous = resolvedAnonymousName;

    if (resolvedUserType === "user") {
      userObj.name = resolvedAnonymousName;
    } else {
      userObj.name =
        currentUserFullName ||
        currentUserName ||
        storedCurrentUser?.fullName ||
        storedCurrentUser?.name ||
        userObj.name ||
        "Counselor";
    }

    return userObj;
  }, [
    currentUserId,
    currentUserDbId,
    currentUserFullName,
    currentUserName,
    currentUserProfilePic,
    currentUserProfilePhoto,
    storedCurrentUser?.fullName,
    storedCurrentUser?.name,
    storedCurrentUser?.profilePic,
    storedCurrentUser?.profilePhoto,
    resolvedUserType,
    resolvedAnonymousName,
  ]);
  const calleeName = useMemo(() => resolveCalleeName(callData), [callData]);
  const remoteProfilePhoto = useMemo(
    () => remoteCallImage(callData, localIdentityId, API_BASE_URL),
    [callData, localIdentityId],
  );
  const calleeInitials = useMemo(() => buildInitials(calleeName), [calleeName]);
  const maskedCalleeName = useMemo(() => {
    if (isProfessionalRole(resolvedUserType) || resolvedUserType === "counselor") {
      return (
        remoteParticipant?.anonymous ||
        remoteParticipant?.user?.anonymous ||
        calleeName ||
        "Anonymous User"
      );
    }

    const counselorName =
      remoteParticipant?.displayName ||
      remoteParticipant?.fullName ||
      remoteParticipant?.name ||
      remoteParticipant?.user?.displayName ||
      remoteParticipant?.user?.fullName ||
      remoteParticipant?.user?.name;

    // A user's anonymous identity belongs only to the patient. Never flash it
    // as the remote counselor's name while an accepted call is reconnecting.
    if (calleeName && calleeName !== resolvedAnonymousName) return calleeName;
    return counselorName || "Counselor";
  }, [
    calleeName,
    remoteParticipant,
    resolvedAnonymousName,
    resolvedUserType,
  ]);
  const maskedCalleeInitials = useMemo(
    () => buildInitials(maskedCalleeName),
    [maskedCalleeName],
  );
  const isPendingCall = PENDING_STATUSES.has(callStatus);
  const isTerminalCall = TERMINAL_STATUSES.has(callStatus);
  const canJoinCall = !isPendingCall && !isTerminalCall;
  const explicitUiStatus = useMemo(() => normalizeUiStatus(status), [status]);
  const uiStatus = useMemo(() => {
    if (explicitUiStatus) {
      return explicitUiStatus;
    }

    if (canJoinCall && client && call && !loading) {
      return "connected";
    }

    if (isPendingCall) {
      return "ringing";
    }

    return "connecting";
  }, [explicitUiStatus, canJoinCall, client, call, loading, isPendingCall]);
  const showConnectingAnimation =
    (uiStatus === "connecting" || uiStatus === "ringing") && !error;
  const showTopActions = uiStatus === "connected";
  const showConnectedTimer = uiStatus === "connected" && !error;
  const ownCapabilities = call?.state?.ownCapabilities || [];
  const hasOwnCapabilities =
    Array.isArray(ownCapabilities) && ownCapabilities.length > 0;
  const canCreateReactions =
    !hasOwnCapabilities ||
    ownCapabilities.includes(OwnCapability.CREATE_REACTION);
  const canShareScreenCapability =
    !hasOwnCapabilities || ownCapabilities.includes(OwnCapability.SCREENSHARE);
  const isScreenSharingAllowedBySettings =
    call?.state?.settings?.screensharing?.enabled !== false;
  const canShareScreen =
    !isVoiceMode &&
    canShareScreenCapability &&
    isScreenSharingAllowedBySettings;
  const screenShareDisabled =
    !call ||
    !canShareScreen ||
    uiStatus !== "connected" ||
    loading ||
    Boolean(error);
  const reactionsDisabled =
    !call ||
    !canCreateReactions ||
    uiStatus !== "connected" ||
    loading ||
    Boolean(error);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    onEndCallRef.current = onEndCall;
  }, [onEndCall]);

  useEffect(() => {
    localUserRef.current = localUser;
  }, [localUser]);

  useEffect(() => {
    micMutedRef.current = isMicMuted;
  }, [isMicMuted]);

  useEffect(() => {
    cameraOffRef.current = isCameraOff;
  }, [isCameraOff]);

  useEffect(() => {
    if (!isOpen || !call) {
      setIsScreenSharing(false);
      return undefined;
    }

    const syncScreenShareState = () => {
      setIsScreenSharing(Boolean(call.screenShare?.enabled));
    };

    syncScreenShareState();
    const status$ = call?.screenShare?.state?.status$;

    if (!status$?.subscribe) {
      return undefined;
    }

    const subscription = status$.subscribe((nextStatus) => {
      setIsScreenSharing(nextStatus === "enabled");
    });

    return () => {
      subscription?.unsubscribe?.();
    };
  }, [call, isOpen]);

  useEffect(() => {
    if (!isOpen || uiStatus !== "connected") {
      setConnectedAt(null);
      setElapsedSeconds(0);
      return;
    }

    setConnectedAt((prev) => prev || Date.now());
  }, [isOpen, uiStatus]);

  useEffect(() => {
    if (!connectedAt || uiStatus !== "connected") {
      return undefined;
    }

    const updateElapsed = () => {
      const seconds = Math.floor((Date.now() - connectedAt) / 1000);
      setElapsedSeconds(Math.max(0, seconds));
    };

    updateElapsed();
    const intervalId = setInterval(updateElapsed, 1000);

    return () => {
      clearInterval(intervalId);
    };
  }, [connectedAt, uiStatus]);

  useEffect(() => {
    if (uiStatus !== "connected") {
      setIsReactionMenuOpen(false);
    }
  }, [uiStatus]);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
  }, []);

  const detachCallListeners = useCallback(() => {
    if (!callUnsubsRef.current.length) return;
    for (const off of callUnsubsRef.current) {
      try {
        off?.();
      } catch {
        // Ignore listener cleanup issues.
      }
    }
    callUnsubsRef.current = [];
  }, []);

  const detachClientListeners = useCallback(() => {
    if (!clientUnsubsRef.current.length) return;
    for (const off of clientUnsubsRef.current) {
      try {
        off?.();
      } catch {
        // Ignore listener cleanup issues.
      }
    }
    clientUnsubsRef.current = [];
  }, []);

  const closeModalOnce = useCallback((details) => {
    if (closeRequestedRef.current) return;
    closeRequestedRef.current = true;
    clearReconnectTimer();
    onCloseRef.current?.(details);
  }, [clearReconnectTimer]);

  // Closing or reloading the page leaves the call, so its minutes must stop.
  useEffect(() => {
    if (!isOpen || !callId || isPendingCall || !localIdentityId) return undefined;
    const leave = (event) => {
      if (event.persisted) return;
      const token = localStorage.getItem("accessToken") || localStorage.getItem("token") || "";
      void fetch(`${API_BASE_URL}/api/video/calls/${callId}/end`, {
        method: "PUT",
        keepalive: true,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: localIdentityId }),
      }).catch(() => {});
    };
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, [callId, isOpen, isPendingCall, localIdentityId]);

  // The server ends the shared call for both participants. Stream's own
  // `call.ended` event is not guaranteed when the other participant ends it
  // through the backend API, so also close this modal from the authenticated
  // participant socket event.
  useEffect(() => {
    if (!isOpen || !callId) return undefined;

    let disposed = false;
    let subscribedSocket = null;
    const onCallEnded = (payload = {}) => {
      const endedCallId = String(payload.callId || payload.id || "");
      if (endedCallId && endedCallId === String(callId)) {
        closeModalOnce({ status: normalizeCallStatus(payload.status) || "ended" });
      }
    };
    const attach = (socket) => {
      if (disposed || !socket || subscribedSocket === socket) return;
      subscribedSocket = socket;
      socket.on("call_ended", onCallEnded);
      socket.on("call-ended", onCallEnded);
    };

    void socketService.connect().then(attach).catch(() => {
      // The Stream call lifecycle still handles disconnects if Socket.IO is
      // temporarily unavailable.
      attach(socketService.getSocket?.());
    });

    return () => {
      disposed = true;
      subscribedSocket?.off("call_ended", onCallEnded);
      subscribedSocket?.off("call-ended", onCallEnded);
    };
  }, [callId, closeModalOnce, isOpen]);

  useEffect(() => {
    if (isOpen && isTerminalCall) closeModalOnce({ status: callStatus });
  }, [isOpen, isTerminalCall, callStatus, closeModalOnce]);

  // A stale accepted/status socket event can arrive just after hang-up. Never
  // leave an empty call shell mounted; close it before rendering an error page.
  useEffect(() => {
    if (!isOpen || callId) return;
    closeModalOnce();
  }, [isOpen, callId, closeModalOnce]);

  const handleCallLeft = useCallback(() => {
    closeModalOnce();
  }, [closeModalOnce]);

  const attemptRejoinCall = useCallback(async () => {
    const activeCall = callRef.current;
    if (
      !activeCall ||
      reconnectInFlightRef.current ||
      !canJoinCall ||
      !isOpen
    ) {
      return;
    }

    reconnectInFlightRef.current = true;
    try {
      setLoading(true);
      setError("Connection interrupted. Reconnecting...");
      if (isVoiceMode && activeCall.camera?.disable) {
        await activeCall.camera.disable();
      } else if (!isVoiceMode && activeCall.camera && cameraOffRef.current) {
        await activeCall.camera.disable?.();
      }

      if (activeCall.microphone && micMutedRef.current) {
        await activeCall.microphone.disable?.();
      }

      await activeCall.join({ create: true });

      reconnectAttemptRef.current = 0;
      setError("");
      clearReconnectTimer();
    } catch (err) {
      setError(err?.message || "Reconnection failed. Retrying...");
    } finally {
      reconnectInFlightRef.current = false;
      setLoading(false);
    }
  }, [canJoinCall, clearReconnectTimer, isOpen, isVoiceMode]);

  const scheduleReconnect = useCallback(() => {
    if (!isOpen || !canJoinCall) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    if (reconnectTimeoutRef.current) return;

    const attempt = reconnectAttemptRef.current + 1;
    reconnectAttemptRef.current = attempt;
    const delay = Math.min(10000, 1000 * 2 ** (attempt - 1));

    reconnectTimeoutRef.current = setTimeout(() => {
      reconnectTimeoutRef.current = null;
      void attemptRejoinCall();
    }, delay);
  }, [attemptRejoinCall, canJoinCall, isOpen]);

  const handleEndForEveryone = useCallback(async () => {
    onHangupRef.current?.();
    const activeCall = callRef.current;
    const activeClient = clientRef.current;
    clearReconnectTimer();
    setIsReactionMenuOpen(false);
    setIsScreenSharing(false);

    if (activeCall?.endCall) {
      try {
        await activeCall.endCall();
      } catch (err) {
        console.error(
          `Failed to end Stream ${isVoiceMode ? "voice" : "video"} call:`,
          err,
        );
      }
    }

    if (callId && onEndCallRef.current) {
      try {
        await onEndCallRef.current(callId);
      } catch {
        // Ignore API failures so local UI can still close.
      }
    }

    detachCallListeners();
    detachClientListeners();

    if (activeCall || activeClient) {
      await cleanupStreamSession({
        call: activeCall,
        client: activeClient,
        cleanupPromise: null,
      });
    }

    callRef.current = null;
    clientRef.current = null;
    setCall(null);
    setClient(null);
    reconnectAttemptRef.current = 0;

    closeModalOnce();
  }, [
    callId,
    clearReconnectTimer,
    closeModalOnce,
    detachCallListeners,
    detachClientListeners,
    isVoiceMode,
  ]);

  const handleToggleMic = useCallback(async () => {
    const nextMuted = !micMutedRef.current;
    const activeCall = callRef.current;

    try {
      if (activeCall?.microphone) {
        if (nextMuted) {
          await activeCall.microphone.disable?.();
        } else {
          await activeCall.microphone.enable?.();
        }
      }

      micMutedRef.current = nextMuted;
      setIsMicMuted(nextMuted);
    } catch (err) {
      console.error("Failed to toggle microphone:", err);
    }
  }, []);

  const handleToggleCamera = useCallback(async () => {
    if (isVoiceMode) return;

    const nextCameraOff = !cameraOffRef.current;
    const activeCall = callRef.current;

    try {
      if (activeCall?.camera) {
        if (nextCameraOff) {
          await activeCall.camera.disable?.();
        } else {
          await activeCall.camera.enable?.();
        }
      }

      cameraOffRef.current = nextCameraOff;
      setIsCameraOff(nextCameraOff);
    } catch (err) {
      console.error("Failed to toggle camera:", err);
    }
  }, [isVoiceMode]);

  const handleSwitchCamera = useCallback(async () => {
    if (isVoiceMode || cameraOffRef.current) return;

    try {
      await callRef.current?.camera?.flip?.();
    } catch (err) {
      console.error("Failed to switch camera:", err);
    }
  }, [isVoiceMode]);

  const handleToggleSpeaker = useCallback(async () => {
    const nextMuted = !speakerMutedRef.current;

    try {
      modalContainerRef.current
        ?.querySelectorAll("video, audio")
        .forEach((media) => {
          media.muted = nextMuted;
        });
      speakerMutedRef.current = nextMuted;
      setIsSpeakerMuted(nextMuted);
    } catch (err) {
      console.error("Failed to toggle speaker:", err);
    }
  }, []);

  const handleToggleScreenShare = useCallback(async () => {
    if (isVoiceMode) return;

    const activeCall = callRef.current;
    if (!activeCall?.screenShare?.toggle) return;

    try {
      await activeCall.screenShare.toggle();
      setIsScreenSharing(Boolean(activeCall.screenShare.enabled));
    } catch (err) {
      console.error("Failed to toggle screen sharing:", err);
    }
  }, [isVoiceMode]);

  const handleToggleReactionMenu = useCallback(() => {
    if (!callRef.current) return;
    setIsReactionMenuOpen((prev) => !prev);
  }, []);

  const handleSendReaction = useCallback(async (reaction) => {
    const activeCall = callRef.current;
    if (!activeCall?.sendReaction) return;

    try {
      await activeCall.sendReaction({
        type: reaction.type,
        emoji_code: reaction.emojiCode,
      });
    } catch (err) {
      console.error("Failed to send reaction:", err);
    } finally {
      setIsReactionMenuOpen(false);
    }
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const container = modalContainerRef.current;
    if (!container || typeof document === "undefined") return;

    try {
      if (document.fullscreenElement === container) {
        await document.exitFullscreen();
        return;
      }

      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }

      await container.requestFullscreen();
    } catch (err) {
      console.error("Failed to toggle fullscreen:", err);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      closeRequestedRef.current = false;
      setCallStatus(initialCallStatus);
      setError("");
      setLoading(false);
      setIsMicMuted(false);
      setIsCameraOff(isVoiceMode);
      setIsScreenSharing(false);
      setIsReactionMenuOpen(false);
      micMutedRef.current = false;
      cameraOffRef.current = isVoiceMode;
      setConnectedAt(null);
      setElapsedSeconds(0);
      reconnectAttemptRef.current = 0;
      reconnectInFlightRef.current = false;
      clearReconnectTimer();
    }
  }, [clearReconnectTimer, initialCallStatus, isOpen, isVoiceMode]);

  useEffect(() => {
    if (typeof document === "undefined") return undefined;

    const syncFullscreenState = () => {
      const container = modalContainerRef.current;
      setIsFullscreen(
        Boolean(container && document.fullscreenElement === container),
      );
    };

    document.addEventListener("fullscreenchange", syncFullscreenState);
    return () => {
      document.removeEventListener("fullscreenchange", syncFullscreenState);
    };
  }, []);

  useEffect(() => {
    if (!isReactionMenuOpen || typeof document === "undefined") {
      return undefined;
    }

    const handlePointerDown = (event) => {
      const menuNode = reactionsMenuRef.current;
      if (!menuNode || menuNode.contains(event.target)) {
        return;
      }

      setIsReactionMenuOpen(false);
    };

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setIsReactionMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isReactionMenuOpen]);

  useEffect(() => {
    if (isOpen || typeof document === "undefined") return;

    const container = modalContainerRef.current;
    if (container && document.fullscreenElement === container) {
      void document.exitFullscreen().catch(() => undefined);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || typeof window === "undefined") return undefined;

    const handleOffline = () => {
      setError("Network offline. Waiting for reconnection...");
      clearReconnectTimer();
    };

    const handleOnline = () => {
      setError("Network restored. Reconnecting...");
      reconnectAttemptRef.current = 0;
      clearReconnectTimer();
      scheduleReconnect();
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [clearReconnectTimer, isOpen, scheduleReconnect]);

  useEffect(() => {
    if (!isOpen || !callId || !isPendingCall) return undefined;

    let stopped = false;
    const token = getAuthToken();
    const statusProbeUserId = String(
      localUser?.id ||
        currentUserId ||
        currentUserDbId ||
        callData?.currentUserId ||
        "",
    ).trim();
    const userType = resolvedUserType;

    const closeWithStatusMessage = (status) => {
      const normalizedStatus = normalizeCallStatus(status);
      if (normalizedStatus === "rejected") {
        // setError("Call was declined by the other participant.");
      } else if (
        normalizedStatus === "cancelled" ||
        normalizedStatus === "canceled"
      ) {
        setError("Call was canceled.");
      } else if (normalizedStatus === "expired") {
        setError("Call request expired.");
      } else {
        setError("Call is no longer available.");
      }

      setTimeout(() => {
        if (!stopped) {
          closeModalOnce({ status: normalizedStatus });
        }
      }, 900);
    };

    const syncCallStatus = async () => {
      try {
        const params = {};
        if (statusProbeUserId) {
          params.userId = statusProbeUserId;
        }
        if (userType) {
          params.userType = userType;
        }

        const response = await axios.get(
          `${API_BASE_URL}/api/video/calls/${callId}/details`,
          {
            params,
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          },
        );

        if (stopped) return;

        const nextStatus = normalizeCallStatus(response.data?.call?.status);
        if (!nextStatus) return;

        if (TERMINAL_STATUSES.has(nextStatus)) {
          setCallStatus(nextStatus);
          closeWithStatusMessage(nextStatus);
          return;
        }

        if (JOINABLE_STATUSES.has(nextStatus)) {
          onCallAcceptedRef.current?.({ callId, status: nextStatus });
          setCallStatus(nextStatus);
          setError("");
        }
      } catch (err) {
        if (stopped) return;

        if (err?.response?.status === 404) {
          closeWithStatusMessage("expired");
          return;
        }

        const nextStatus = normalizeCallStatus(
          err?.response?.data?.call?.status,
        );

        if (TERMINAL_STATUSES.has(nextStatus)) {
          setCallStatus(nextStatus);
          closeWithStatusMessage(nextStatus);
        }
      }
    };

    void syncCallStatus();
    const intervalId = setInterval(() => {
      void syncCallStatus();
    }, 1500);

    return () => {
      stopped = true;
      clearInterval(intervalId);
    };
  }, [
    isOpen,
    callId,
    isPendingCall,
    localUser?.id,
    currentUserId,
    currentUserDbId,
    callData?.currentUserId,
    resolvedUserType,
    closeModalOnce,
  ]);

  useEffect(() => {
    if (!isOpen || !canJoinCall) return undefined;

    const runId = ++joinRunRef.current;
    let disposed = false;
    const isAborted = () => disposed || joinRunRef.current !== runId;

    const initCall = async () => {
      if (!callId) {
        closeModalOnce();
        return;
      }

      const existingCall = callRef.current;
      const existingClient = clientRef.current;
      if (existingCall && existingClient && existingCall.id === callId) {
        setClient(existingClient);
        setCall(existingCall);
        setError("");
        return;
      }

      setLoading(true);
      setError("");

      try {
        const tokenPayload = await getStreamToken();
        if (isAborted()) return;

        validateStreamTokenPayload(tokenPayload);

        const user = resolveStreamUserFromToken(
          localUserRef.current || {},
          tokenPayload,
        );

        user.role = resolvedUserType;
        user.anonymous = resolvedAnonymousName;

        if (resolvedUserType === "user") {
          user.name = resolvedAnonymousName;
        } else {
          user.name =
            localUserRef.current?.name ||
            currentUserFullName ||
            currentUserName ||
            storedCurrentUser?.fullName ||
            storedCurrentUser?.name ||
            "Counselor";
        }

        if (!user.id) {
          throw new Error("Missing current user ID");
        }

        const streamToken = tokenPayload.token;
        const apiKey = resolveStreamApiKey(tokenPayload);

        if (!streamToken) {
          throw new Error("Missing Stream token from backend");
        }

        if (!apiKey) {
          throw new Error("Missing Stream API key. Set VITE_STREAM_API_KEY");
        }

        const tokenProvider = async () => {
          const refreshedPayload = await getStreamToken();
          validateStreamTokenPayload(refreshedPayload);
          return refreshedPayload.token;
        };

        let nextClient = clientRef.current;
        const connectedUserId = String(
          nextClient?.state?.connectedUser?.id || "",
        ).trim();
        const targetUserId = String(user.id || "").trim();

        if (!nextClient || connectedUserId !== targetUserId) {
          if (nextClient) {
            await cleanupStreamSession({
              call: callRef.current,
              client: nextClient,
              cleanupPromise: null,
            });
          }

          nextClient = StreamVideoClient.getOrCreateInstance({
            apiKey,
            user,
            token: streamToken,
            tokenProvider,
          });
        }

        if (isAborted()) {
          await cleanupStreamSession({
            call: callRef.current,
            client: nextClient,
            cleanupPromise: null,
          });
          return;
        }

        const nextCall = nextClient.call("default", callId);

        detachCallListeners();
        callUnsubsRef.current = [
          nextCall.on("call.ended", () => {
            closeModalOnce();
          }),
          nextCall.on("call.session_ended", () => {
            closeModalOnce();
          }),
        ];

        detachClientListeners();
        clientUnsubsRef.current = [
          nextClient.on("connection.changed", (event) => {
            if (event?.online === false) {
              setError("Connection interrupted. Reconnecting...");
              scheduleReconnect();
              return;
            }
            setError("");
          }),
          nextClient.on("network.changed", (event) => {
            if (event?.online === false) {
              setError("Network offline. Waiting for reconnection...");
              clearReconnectTimer();
              return;
            }
            setError("Network restored. Reconnecting...");
            scheduleReconnect();
          }),
          nextClient.on("connection.recovered", () => {
            reconnectAttemptRef.current = 0;
            clearReconnectTimer();
            setError("");
          }),
        ];

        if (isVoiceMode && nextCall.camera?.disable) {
          await nextCall.camera.disable();
        } else if (!isVoiceMode && nextCall.camera && cameraOffRef.current) {
          await nextCall.camera.disable?.();
        }

        if (nextCall.microphone && micMutedRef.current) {
          await nextCall.microphone.disable?.();
        }

        await nextCall.join({ create: true });

        if (!isVoiceMode && nextCall.camera && !cameraOffRef.current) {
          await nextCall.camera.enable?.();
        }

        if (nextCall.microphone && !micMutedRef.current) {
          await nextCall.microphone.enable?.();
        }

        if (isAborted()) {
          await cleanupStreamSession({
            call: nextCall,
            client: nextClient,
            cleanupPromise: null,
          });
          return;
        }

        clientRef.current = nextClient;
        callRef.current = nextCall;
        setClient(nextClient);
        setCall(nextCall);
        reconnectAttemptRef.current = 0;
        clearReconnectTimer();
        setError("");
      } catch (err) {
        if (!isAborted()) {
          setError(
            err?.message ||
              `Unable to join ${isVoiceMode ? "voice" : "video"} call.`,
          );
          scheduleReconnect();
        }
      } finally {
        if (!isAborted()) setLoading(false);
      }
    };

    void initCall();

    return () => {
      disposed = true;
      if (joinRunRef.current === runId) {
        joinRunRef.current += 1;
      }

      clearReconnectTimer();
      detachCallListeners();
      detachClientListeners();

      const currentCall = callRef.current;
      const currentClient = clientRef.current;
      setCall(null);
      setClient(null);
      callRef.current = null;
      clientRef.current = null;
      reconnectAttemptRef.current = 0;
      reconnectInFlightRef.current = false;

      if (currentCall || currentClient) {
        void cleanupStreamSession({
          call: currentCall,
          client: currentClient,
          cleanupPromise: null,
        });
      }
    };
  }, [
    isOpen,
    canJoinCall,
    callId,
    localUser?.id,
    localUser?.name,
    closeModalOnce,
    isVoiceMode,
    clearReconnectTimer,
    detachCallListeners,
    detachClientListeners,
    scheduleReconnect,
    resolvedUserType,
    resolvedAnonymousName,
    currentUserFullName,
    currentUserName,
    storedCurrentUser?.fullName,
    storedCurrentUser?.name,
  ]);

  if (!isOpen) return null;

  return (
    <div className="stream-modal-overlay" role="dialog" aria-modal="true">
      <div
        ref={modalContainerRef}
        className={`stream-modal-container ${isVoiceMode ? "stream-modal-container-voice" : ""}`.trim()}
      >
        <div className="stream-modal-header">
          <h3>{isVoiceMode ? "Voice Call" : "Video Call"}</h3>
          {showTopActions && (
            <div className="stream-modal-actions">
              {!isVoiceMode && (
                <button
                  type="button"
                  onClick={() => {
                    void handleToggleFullscreen();
                  }}
                  className="stream-fullscreen-btn"
                >
                  {isFullscreen ? (
                    <>
                      <FaCompress aria-hidden="true" />
                      <span>Exit Full Screen</span>
                    </>
                  ) : (
                    <>
                      <FaExpand aria-hidden="true" />
                      <span>Full Screen</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  void handleEndForEveryone();
                }}
                className="stream-close-btn"
              >
                {isPendingCall ? "Cancel" : "End"}
              </button>
            </div>
          )}
        </div>

        <div className="stream-modal-content">
          {showConnectingAnimation && (
            <div className="stream-connecting-state" aria-live="polite">
              <div className="stream-connecting-center">
                <div className="stream-avatar-rings" aria-hidden="true">
                  <div className="stream-pulse-ring stream-pulse-ring-1" />
                  <div className="stream-pulse-ring stream-pulse-ring-2" />
                  <div className="stream-pulse-ring stream-pulse-ring-3" />
                  <div className="stream-avatar-glow">
                    <CallAvatar image={remoteProfilePhoto} name={maskedCalleeName} />
                  </div>
                </div>
                <h1 className="stream-callee-name">{maskedCalleeName}</h1>
                <p className="stream-connecting-note">
                  {isPendingCall && callData?.receiverOffline ? 'Waiting for patient to join' : uiStatus === "ringing" ? "Ringing" : "Connecting call"}
                  <span className="stream-ellipsis" aria-hidden="true">
                    <span>.</span>
                    <span>.</span>
                  </span>
                </p>
              </div>
            </div>
          )}

          {showConnectedTimer && (
            <div className="stream-connected-timer" aria-live="polite">
              Connected • {formatDuration(elapsedSeconds)}
            </div>
          )}

          {showConnectedTimer && <SessionTimeLeft peerId={participantId(remoteParticipant)} />}

          {!loading && !error && isPendingCall && !showConnectingAnimation && (
            <p className="stream-modal-note">Waiting for call acceptance...</p>
          )}
          {loading && !showConnectingAnimation && (
            <p className="stream-modal-note">Connecting call...</p>
          )}
          {!loading && error && <p className="stream-modal-error">{error}</p>}

          {!loading && !error && client && call && (
            <StreamVideo client={client}>
              <StreamCall call={call}>
                <StreamVideoBody
                  calleeName={maskedCalleeName}
                  isVoiceMode={isVoiceMode}
                  localUserId={localUser?.id}
                  onLeave={handleCallLeft}
                  elapsedSeconds={elapsedSeconds}
                  remoteProfilePhoto={remoteProfilePhoto}
                  muteRemoteAudio={isSpeakerMuted}
                  isMicMuted={isMicMuted}
                />
              </StreamCall>
            </StreamVideo>
          )}

          <div className="stream-bottom-controls-wrap">
            <div
              className="stream-bottom-controls"
              role="toolbar"
              aria-label="Call controls"
            >
              <button
                type="button"
                className={`stream-icon-btn ${isMicMuted ? "stream-icon-btn-muted" : ""}`.trim()}
                onClick={() => {
                  void handleToggleMic();
                }}
                aria-label={
                  isMicMuted ? "Unmute microphone" : "Mute microphone"
                }
                data-tooltip={isMicMuted ? "Unmute" : "Mute"}
              >
                {isMicMuted ? (
                  <FaMicrophoneSlash aria-hidden="true" />
                ) : (
                  <FaMicrophone aria-hidden="true" />
                )}
              </button>

              {!isVoiceMode && (
                <button
                  type="button"
                  className={`stream-icon-btn ${isCameraOff ? "stream-icon-btn-muted" : ""}`.trim()}
                  onClick={() => {
                    void handleToggleCamera();
                  }}
                  aria-label={
                    isCameraOff ? "Turn camera on" : "Turn camera off"
                  }
                  data-tooltip={isCameraOff ? "Camera On" : "Camera Off"}
                >
                  {isCameraOff ? (
                    <FaVideoSlash aria-hidden="true" />
                  ) : (
                    <FaVideo aria-hidden="true" />
                  )}
                </button>
              )}

              {!isVoiceMode && (
                <button
                  type="button"
                  className="stream-icon-btn stream-switch-camera-mobile-only"
                  onClick={() => {
                    void handleSwitchCamera();
                  }}
                  disabled={isCameraOff || loading || Boolean(error)}
                  aria-label="Switch camera"
                  data-tooltip="Switch Camera"
                >
                  <FaSyncAlt aria-hidden="true" />
                </button>
              )}

              <button
                type="button"
                className={`stream-icon-btn ${isSpeakerMuted ? "stream-icon-btn-muted" : ""}`.trim()}
                onClick={() => {
                  void handleToggleSpeaker();
                }}
                aria-label={isSpeakerMuted ? "Turn speaker on" : "Mute speaker"}
                data-tooltip={isSpeakerMuted ? "Speaker On" : "Speaker Off"}
              >
                {isSpeakerMuted ? (
                  <FaVolumeMute aria-hidden="true" />
                ) : (
                  <FaVolumeUp aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                className="stream-icon-btn stream-icon-btn-danger"
                onClick={() => {
                  void handleEndForEveryone();
                }}
                aria-label="End call"
                data-tooltip="End Call"
              >
                <FaPhoneSlash aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VideoCallModal;
