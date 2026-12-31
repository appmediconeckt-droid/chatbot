import { subscribeSocketRefresh } from "../../../../hooks/useSocketRefresh";
import ParticipantPhoto from "../../../common/ParticipantPhoto";
import { normalizeProfileImage, resolveProfileImage } from "../../../../utils/profileImage";
import { isProfessionalRole } from "../../../../authtication/authSession.js";
// // SMSInput.jsx - Fully Responsive Chat Interface with Zero Padding Issues on Mobile
// import React, { useState, useRef, useEffect, useCallback } from "react";
// import { useLocation, useNavigate } from "react-router-dom";
// import axios from "axios";
// import { FaChevronDown, FaPhoneAlt, FaSpinner, FaVideo, FaCamera } from "react-icons/fa";
// import "./SMSInput.css";
// import { API_BASE_URL } from "../../../../axiosConfig";
// import socketService from "../../../../services/socketService";
// import VideoCallModal from "../../../UserDashboard/Tab/CallModal/VideoCallModal";
// import PhotoPreviewModal from "../../../common/PhotoPreviewModal/PhotoPreviewModal";
// import useRingtone from "../../../../hooks/useRingtone";
// import IncomingCallModal from "../../../common/IncomingCallModal/IncomingCallModal";
// import { useCounselorTranslation, useCounselorApiTranslation } from "../../../../i18n/LanguageContext";
// import {
//   formatPresenceText,
//   getPresence,
//   getPresenceUserId,
//   resolveOfflineLastSeen,
// } from "../../../../utils/presence";
// import { getAnonymousUserDisplay } from "../../../../utils/anonymousUser";
// import TranslatedMessage from "../../../common/TranslatedMessage";
// import ChatCallHistory from "../../../common/ChatCallHistory";

// const SMSInput = () => {
//   const location = useLocation();
//   const navigate = useNavigate();
//   const { t, lang } = useCounselorTranslation();
//   const { translate } = useCounselorApiTranslation();
//   const [message, setMessage] = useState("");
//   const messagesEndRef = useRef(null);
//   const messagesContainerRef = useRef(null);
//   const fileInputRef = useRef(null);
//   const cameraInputRef = useRef(null);
//   const messageInputRef = useRef(null);
//   const chatSocketRef = useRef(null);
//   const typingTimeoutRef = useRef(null);
//   const [remoteIsTyping, setRemoteIsTyping] = useState(false);
//   const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);
//   const isInitialLoadRef = useRef(true);

//   // Call modal states
//   const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
//   const [selectedCall, setSelectedCall] = useState(null);
//   const [isInitiatingCall, setIsInitiatingCall] = useState(false);
//   const [callError, setCallError] = useState(null);

//   // Receiving Call States
//   const [showIncomingModal, setShowIncomingModal] = useState(false);
//   const [incomingCallData, setIncomingCallData] = useState({
//     name: "",
//     avatar: "👤",
//     callId: "",
//     roomId: "",
//     callType: "video",
//   });
//   const { startRinging, stopRinging } = useRingtone();

//   // Message states
//   const [messages, setMessages] = useState([]);
//   const [originalMessages, setOriginalMessages] = useState([]);
//   const [isLoadingMessages, setIsLoadingMessages] = useState(false);
//   const [isSending, setIsSending] = useState(false);
//   const [error, setError] = useState(null);
//   const [chatStatus, setChatStatus] = useState(null);
//   const [photoPreview, setPhotoPreview] = useState(null);
//   const [photoSending, setPhotoSending] = useState(false);
//   const [deletingMessageId, setDeletingMessageId] = useState(null);
//   const [openMessageMenuId, setOpenMessageMenuId] = useState(null);
//   // Live desktop camera (getUserMedia), same flow as user-side ChatBox.
//   const [cameraStream, setCameraStream] = useState(null);
//   const [showCameraPreview, setShowCameraPreview] = useState(false);
//   const videoRef = useRef(null);

//   const handleSessionExpired = () => {
//     localStorage.clear();
//     sessionStorage.clear();
//     navigate("/login", {
//       replace: true,
//       state: {
//         reason: "session-expired",
//         message:
//           "You were logged out because your account was used on another device.",
//       },
//     });
//   };

//   const focusMessageInput = () => {
//     const input = messageInputRef.current;
//     if (!input) return;
//     requestAnimationFrame(() => input.focus({ preventScroll: true }));
//     setTimeout(
//       () => messageInputRef.current?.focus({ preventScroll: true }),
//       50,
//     );
//   };

//   // Get selected user from navigation state
//   const selectedUser = location.state?.selectedUser;
//   const chatId = location.state?.chatId;
//   const selectedUserPresence = getPresence(selectedUser || {});
//   const [remotePresence, setRemotePresence] = useState({
//     isOnline: selectedUserPresence.isOnline,
//     lastSeen: selectedUserPresence.lastSeen,
//   });

//   const getCurrentCounselor = () => {
//     let counselorData = null;
//     const storedCounselor = localStorage.getItem("counselor");
//     if (storedCounselor) {
//       try {
//         counselorData = JSON.parse(storedCounselor);
//       } catch (e) {}
//     }
//     if (!counselorData) {
//       const sessionCounselor = sessionStorage.getItem("counselor");
//       if (sessionCounselor) {
//         try {
//           counselorData = JSON.parse(sessionCounselor);
//         } catch (e) {}
//       }
//     }
//     if (!counselorData) {
//       const userData =
//         localStorage.getItem("user") || localStorage.getItem("userData");
//       if (userData) {
//         try {
//           const user = JSON.parse(userData);
//           if (
//             user.role === "counselor" ||
//             user.role === "counsellor" ||
//             user.userType === "counselor"
//           ) {
//             counselorData = user;
//           }
//         } catch (e) {}
//       }
//     }
//     return counselorData;
//   };

//   const getCounselorId = () => {
//     if (currentCounselor) {
//       if (currentCounselor._id) return currentCounselor._id;
//       if (currentCounselor.id) return currentCounselor.id;
//       if (currentCounselor.counselorId) return currentCounselor.counselorId;
//     }
//     const storedId =
//       localStorage.getItem("counselorId") ||
//       localStorage.getItem("counsellorId");
//     if (storedId) return storedId;
//     const sessionId =
//       sessionStorage.getItem("counselorId") ||
//       sessionStorage.getItem("counsellorId");
//     if (sessionId) return sessionId;
//     return "69c679b6e0e8f0800ff08fd1";
//   };

//   const currentCounselor = getCurrentCounselor();
//   const COUNSELOR_ID = getCounselorId();
//   const COUNSELOR_NAME =
//     currentCounselor?.name || currentCounselor?.fullName || "Counselor";

//   const getSelectedUserId = () => {
//     if (!selectedUser) return null;
//     return (
//       selectedUser.receiverId ||
//       selectedUser._id ||
//       selectedUser.id ||
//       selectedUser.userId ||
//       selectedUser.user_id ||
//       selectedUser.user?._id ||
//       selectedUser.user?.id ||
//       selectedUser.user?.userId ||
//       selectedUser.otherParty?._id ||
//       selectedUser.otherParty?.id ||
//       null
//     );
//   };

//   const getUserDetails = () => {
//     const id = getSelectedUserId();
//     const anonymousDisplay = getAnonymousUserDisplay(selectedUser || {});
//     return {
//       id,
//       name:
//         selectedUser?.name ||
//         selectedUser?.fullName ||
//         selectedUser?.user?.name ||
//         selectedUser?.otherParty?.name ||
//         "User",
//       gender:
//         selectedUser?.gender ||
//         selectedUser?.user?.gender ||
//         selectedUser?.otherParty?.gender,
//       phone:
//         selectedUser?.phone ||
//         selectedUser?.phoneNumber ||
//         selectedUser?.user?.phone ||
//         selectedUser?.otherParty?.phone,
//       email:
//         selectedUser?.email ||
//         selectedUser?.user?.email ||
//         selectedUser?.otherParty?.email,
//       avatar:
//         anonymousDisplay.avatar ||
//         selectedUser?.avatar ||
//         selectedUser?.user?.avatar ||
//         selectedUser?.otherParty?.avatar,
//       avatarUrl:
//         anonymousDisplay.avatarUrl ||
//         selectedUser?.avatarUrl ||
//         selectedUser?.anonymousAvatarUrl ||
//         selectedUser?.profilePhoto?.url ||
//         selectedUser?.profilePhoto ||
//         selectedUser?.profilePic ||
//         selectedUser?.avatarImage ||
//         selectedUser?.user?.avatarUrl ||
//         selectedUser?.user?.anonymousAvatarUrl ||
//         selectedUser?.user?.profilePhoto?.url ||
//         selectedUser?.user?.profilePhoto ||
//         selectedUser?.user?.profilePic ||
//         selectedUser?.user?.avatarImage ||
//         selectedUser?.otherParty?.avatarUrl ||
//         selectedUser?.otherParty?.anonymousAvatarUrl ||
//         selectedUser?.otherParty?.profilePhoto?.url ||
//         selectedUser?.otherParty?.profilePhoto ||
//         selectedUser?.otherParty?.profilePic ||
//         selectedUser?.otherParty?.avatarImage,
//     };
//   };

//   const userDetails = getUserDetails();
//   const USER_ID = userDetails.id;
//   const USER_NAME = userDetails.name;
//   const remoteStatusClass = remotePresence.isOnline ? "online" : "offline";
//   const remotePresenceText = formatPresenceText(remotePresence, {
//     onlineText: t('online') || "Online",
//     offlineText: t('offline') || "Offline",
//   });

//   const getMessageDayKey = (messageItem) => {
//     const timestamp = messageItem?.fullTime || messageItem?.createdAt || messageItem?.timestamp;
//     const date = new Date(timestamp);
//     return Number.isNaN(date.getTime()) ? null : date.toDateString();
//   };

//   const formatMessageDay = (messageItem) => {
//     const timestamp = messageItem?.fullTime || messageItem?.createdAt || messageItem?.timestamp;
//     const date = new Date(timestamp);
//     if (Number.isNaN(date.getTime())) return null;
//     const today = new Date();
//     const yesterday = new Date(today);
//     yesterday.setDate(today.getDate() - 1);
//     if (date.toDateString() === today.toDateString()) return "Today";
//     if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
//     return date.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" });
//   };

//   useEffect(() => {
//     const presence = getPresence(selectedUser || {});
//     setRemotePresence({
//       isOnline: presence.isOnline,
//       lastSeen: presence.lastSeen,
//     });
//   }, [selectedUser]);

//   const getChatIdForAPI = () => {
//     const candidateChatId =
//       chatId ||
//       selectedUser?.chatId ||
//       selectedUser?.chat_id ||
//       selectedUser?.chat?.chatId ||
//       selectedUser?.chat?._id ||
//       selectedUser?.chat?.id;
//     if (candidateChatId) return candidateChatId;

//     const possibleId = selectedUser?.id || selectedUser?._id;
//     if (typeof possibleId === "string" && possibleId.startsWith("chat_")) {
//       return possibleId;
//     }

//     return null;
//   };

//   const fetchMessagesFromAPI = async () => {
//     if (!selectedUser) return;
//     try {
//       const apiChatId = getChatIdForAPI();
//       if (!apiChatId) {
//         setError("Chat ID not found");
//         return;
//       }
//       const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
//       setIsLoadingMessages(true);
//       setError(null);
//       const response = await axios.get(
//         `${API_BASE_URL}/api/chat/chat/${apiChatId}/messages`,
//         {
//           headers: {
//             "Content-Type": "application/json",
//             Authorization: token ? `Bearer ${token}` : "",
//           },
//         },
//       );
//       if (response.data && response.data.messages) {
//         if (response.data.chatStatus) setChatStatus(response.data.chatStatus);
//         const transformedMessages = response.data.messages.map(
//           (msg, index) => ({
//             id: msg._id || msg.id || msg.messageId || index,
//             _id: msg._id || msg.id,
//             messageId: msg.messageId,
//             text: msg.content,
//             sender: msg.senderRole === "counsellor" ? "me" : "user",
//             senderRole: msg.senderRole,
//             time: new Date(msg.createdAt).toLocaleTimeString([], {
//               hour: "2-digit",
//               minute: "2-digit",
//             }),
//             fullTime: msg.createdAt,
//             contentType: msg.contentType,
//             attachmentUrl: msg.attachmentUrl || null,
//             attachmentName: msg.attachmentName || null,
//             isRead: msg.isRead,
//             status: "sent",
//           }),
//         );
//         setOriginalMessages(transformedMessages);
//         setMessages(transformedMessages);
//         saveMessagesToLocalStorage(transformedMessages);
//       }
//     } catch (error) {
//       console.error("Error fetching messages:", error);
//       if (error?.response?.status === 401) {
//         handleSessionExpired();
//         return;
//       }
//       loadMessagesFromLocalStorage();
//     } finally {
//       setIsLoadingMessages(false);
//     }
//   };

//   const saveMessagesToLocalStorage = (messagesToSave) => {
//     try {
//       const savedChats = JSON.parse(localStorage.getItem("smsChats") || "[]");
//       const chatIdToSave = getChatIdForAPI();
//       const existingChatIndex = savedChats.findIndex(
//         (chat) => chat.chatId === chatIdToSave,
//       );
//       const chatData = {
//         chatId: chatIdToSave,
//         userId: USER_ID,
//         userName: USER_NAME,
//         messages: messagesToSave,
//         chatStatus,
//         lastUpdated: new Date().toISOString(),
//       };
//       if (existingChatIndex >= 0) savedChats[existingChatIndex] = chatData;
//       else savedChats.push(chatData);
//       localStorage.setItem("smsChats", JSON.stringify(savedChats));
//     } catch (error) {}
//   };

//   const loadMessagesFromLocalStorage = () => {
//     try {
//       const savedChats = JSON.parse(localStorage.getItem("smsChats") || "[]");
//       const chatIdToLoad = getChatIdForAPI();
//       const savedChat = savedChats.find((chat) => chat.chatId === chatIdToLoad);
//       if (savedChat && savedChat.messages) {
//         setOriginalMessages(savedChat.messages);
//         setMessages(savedChat.messages);
//       }
//     } catch (error) {}
//   };

//   const sendMessageToAPI = async ({ messageContent = "", file = null }) => {
//     try {
//       const apiChatId = getChatIdForAPI();
//       if (!apiChatId) {
//         throw new Error("Chat ID not found");
//       }
//       const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
//       let response;
//       if (file) {
//         const formData = new FormData();
//         if (messageContent.trim())
//           formData.append("content", messageContent.trim());
//         formData.append("attachment", file);
//         response = await axios.post(
//           `${API_BASE_URL}/api/chat/chat/${apiChatId}/message`,
//           formData,
//           {
//             headers: { Authorization: token ? `Bearer ${token}` : "" },
//           },
//         );
//       } else {
//         response = await axios.post(
//           `${API_BASE_URL}/api/chat/chat/${apiChatId}/message`,
//           { content: messageContent },
//           {
//             headers: {
//               "Content-Type": "application/json",
//               Authorization: token ? `Bearer ${token}` : "",
//             },
//           },
//         );
//       }
//       if (response.data && response.data.success) return response.data.message;
//       else throw new Error("Invalid API response");
//     } catch (error) {
//       console.error("Error sending message:", error);
//       if (error?.response?.status === 401) {
//         handleSessionExpired();
//       }
//       throw error;
//     }
//   };

//   const getMessageIdentifier = (msg) => msg?._id || msg?.id || msg?.messageId;

//   const removeMessageFromState = (messageToDelete) => {
//     const targetId = getMessageIdentifier(messageToDelete);
//     const isSameMessage = (msg) => {
//       const currentId = getMessageIdentifier(msg);
//       return currentId && targetId && String(currentId) === String(targetId);
//     };

//     setMessages((prev) => prev.filter((msg) => !isSameMessage(msg)));
//     setOriginalMessages((prev) => {
//       const updatedMessages = prev.filter((msg) => !isSameMessage(msg));
//       saveMessagesToLocalStorage(updatedMessages);
//       return updatedMessages;
//     });
//   };

//   const toggleMessageMenu = (msg) => {
//     const messageId = getMessageIdentifier(msg);
//     if (!messageId) return;
//     setOpenMessageMenuId((currentId) =>
//       String(currentId) === String(messageId) ? null : messageId,
//     );
//   };

//   const handleDeleteMessage = async (messageToDelete) => {
//     if (!selectedUser || isSending) return;

//     const messageId = getMessageIdentifier(messageToDelete);
//     if (!messageId || String(messageId).startsWith("temp_")) {
//       alert("This message cannot be deleted yet.");
//       return;
//     }

//     const confirmed = window.confirm("Are you sure you want to delete this message?");
//     if (!confirmed) return;

//     try {
//       setDeletingMessageId(messageId);
//       setOpenMessageMenuId(null);
//       setError(null);

//       const token = localStorage.getItem("token") || localStorage.getItem("accessToken");

//       const headers = {
//         "Content-Type": "application/json",
//         Authorization: token ? `Bearer ${token}` : "",
//       };
//       const encodedMessageId = encodeURIComponent(messageId);

//       await axios.delete(`${API_BASE_URL}/api/chat/message/${encodedMessageId}`, {
//         headers,
//       });

//       removeMessageFromState(messageToDelete);
//     } catch (error) {
//       console.error("Error deleting message:", error);
//       if (error?.response?.status === 401) {
//         handleSessionExpired();
//         return;
//       }
//       const errorMsg =
//         error.response?.data?.error ||
//         error.response?.data?.message ||
//         error.message ||
//         "Failed to delete message";
//       alert(errorMsg);
//     } finally {
//       setDeletingMessageId(null);
//       focusMessageInput();
//     }
//   };

//   const handleSendMessage = async (e) => {
//     e.preventDefault();
//     if (!message.trim() || !selectedUser || isSending) return;
//     const messageText = message.trim();
//     const tempMessage = {
//       id: `temp_${Date.now()}`,
//       text: messageText,
//       sender: "me",
//       senderRole: "counsellor",
//       time: new Date().toLocaleTimeString([], {
//         hour: "2-digit",
//         minute: "2-digit",
//       }),
//       createdAt: new Date().toISOString(),
//       status: "sending",
//       isTemporary: true,
//     };
//     setMessages((prev) => [...prev, tempMessage]);
//     setMessage("");
//     focusMessageInput();
//     setIsSending(true);
//     setError(null);
//     try {
//       const sentMsg = await sendMessageToAPI({ messageContent: messageText });
//       setMessages((prev) => {
//         const withoutTemp = prev.filter((m) => !m.isTemporary);
//         if (!sentMsg) return withoutTemp;
//         const alreadyHas = withoutTemp.some(
//           (m) =>
//             m.messageId &&
//             sentMsg.messageId &&
//             m.messageId === sentMsg.messageId,
//         );
//         if (alreadyHas) return withoutTemp;
//         return [
//           ...withoutTemp,
//           {
//             id: sentMsg._id || sentMsg.id || sentMsg.messageId,
//             _id: sentMsg._id || sentMsg.id,
//             messageId: sentMsg.messageId,
//             text: sentMsg.content,
//             sender: "me",
//             senderRole: "counsellor",
//             time: new Date(sentMsg.createdAt).toLocaleTimeString([], {
//               hour: "2-digit",
//               minute: "2-digit",
//             }),
//             fullTime: sentMsg.createdAt,
//             contentType: sentMsg.contentType,
//             isRead: sentMsg.isRead,
//             status: "sent",
//           },
//         ];
//       });
//     } catch (err) {
//       setMessages((prev) =>
//         prev.map((msg) =>
//           msg.id === tempMessage.id ? { ...msg, status: "error" } : msg,
//         ),
//       );
//       setError("Failed to send message");
//       setTimeout(
//         () =>
//           setMessages((prev) =>
//             prev.filter((msg) => msg.id !== tempMessage.id),
//           ),
//         3000,
//       );
//     } finally {
//       setIsSending(false);
//       focusMessageInput();
//     }
//   };

//   const handleInputKeyDown = (e) => {
//     if (e.key === "Enter" && !e.shiftKey && !isSending) {
//       e.preventDefault();
//       handleSendMessage(e);
//       focusMessageInput();
//     }
//   };

//   useEffect(() => {
//     if (!isSending) focusMessageInput();
//   }, [isSending]);

//   const handleFileAttachClick = () => {
//     if (isSending) return;
//     fileInputRef.current?.click();
//   };

//   // ─── Camera Functions (exact same logic as user-side ChatBox) ──────────────
//   const handleCameraClick = () => {
//     if (isSending) return;

//     const hasCamera =
//       navigator.mediaDevices && navigator.mediaDevices.getUserMedia;

//     if (!hasCamera) {
//       alert(
//         "Camera is not supported on this device. Please use the attachment option to share images."
//       );
//       return;
//     }

//     const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

//     if (isMobile) {
//       // On mobile, use the file input with capture
//       cameraInputRef.current?.click();
//     } else {
//       // On desktop, use getUserMedia API for live camera access
//       openDesktopCamera();
//     }
//   };

//   const openDesktopCamera = async () => {
//     try {
//       const stream = await navigator.mediaDevices.getUserMedia({
//         video: {
//           facingMode: "user",
//           width: { ideal: 1280 },
//           height: { ideal: 720 },
//         },
//       });

//       setCameraStream(stream);
//       setShowCameraPreview(true);

//       // Set video source after the overlay mounts.
//       setTimeout(() => {
//         if (videoRef.current) {
//           videoRef.current.srcObject = stream;
//           videoRef.current
//             .play()
//             .catch((err) => console.error("Video play error:", err));
//         }
//       }, 100);
//     } catch (error) {
//       console.error("Error accessing camera:", error);
//       if (error.name === "NotAllowedError") {
//         alert(
//           "Camera access was denied. Please allow camera access in your browser settings."
//         );
//       } else if (error.name === "NotFoundError") {
//         alert("No camera found on this device. Please use the attachment option.");
//       } else {
//         alert("Failed to access camera. Please use the attachment option instead.");
//       }
//     }
//   };

//   const capturePhoto = () => {
//     const video = videoRef.current;
//     if (!video) {
//       alert("Camera not ready. Please try again.");
//       return;
//     }

//     if (video.videoWidth === 0 || video.videoHeight === 0) {
//       alert("Camera not ready. Please wait a moment and try again.");
//       return;
//     }

//     const canvas = document.createElement("canvas");
//     canvas.width = video.videoWidth || 1280;
//     canvas.height = video.videoHeight || 720;

//     const context = canvas.getContext("2d");
//     context.drawImage(video, 0, 0, canvas.width, canvas.height);

//     const imageDataUrl = canvas.toDataURL("image/jpeg", 0.9);
//     setPhotoPreview(imageDataUrl);

//     closeCamera();
//   };

//   const closeCamera = () => {
//     if (cameraStream) {
//       cameraStream.getTracks().forEach((track) => track.stop());
//       setCameraStream(null);
//     }
//     setShowCameraPreview(false);
//   };

//   const renderCameraPreview = () => {
//     if (!showCameraPreview) return null;

//     return (
//       <div className="camera-preview-overlay" onClick={closeCamera}>
//         <div
//           className="camera-preview-content"
//           onClick={(e) => e.stopPropagation()}
//         >
//           <div className="camera-video-wrapper">
//             <video
//               ref={videoRef}
//               autoPlay
//               playsInline
//               muted
//               className="camera-preview-video"
//             />
//             <div className="camera-guide-frame">
//               <div className="camera-guide-corners">
//                 <span className="corner tl"></span>
//                 <span className="corner tr"></span>
//                 <span className="corner bl"></span>
//                 <span className="corner br"></span>
//               </div>
//             </div>
//           </div>
//           <div className="camera-preview-actions">
//             <button
//               className="camera-capture-btn"
//               onClick={capturePhoto}
//               disabled={photoSending}
//             >
//               {photoSending ? "⏳ Sending..." : "📸 Capture"}
//             </button>
//             <button className="camera-close-btn" onClick={closeCamera}>
//               ✕ Close
//             </button>
//           </div>
//         </div>
//       </div>
//     );
//   };

//   const handleSendPhoto = async () => {
//     if (!photoPreview) return;
//     setPhotoSending(true);
//     try {
//       const base64Data = photoPreview.split(",")[1];
//       const binaryString = atob(base64Data);
//       const bytes = new Uint8Array(binaryString.length);
//       for (let i = 0; i < binaryString.length; i++) {
//         bytes[i] = binaryString.charCodeAt(i);
//       }
//       const blob = new Blob([bytes], { type: "image/jpeg" });
//       const file = new File([blob], `photo_${Date.now()}.jpg`, { type: "image/jpeg" });
//       await sendMessageToAPI({ file });
//       setPhotoPreview(null);
//     } finally {
//       setPhotoSending(false);
//     }
//   };

//   const handleFileSelected = async (e) => {
//     const file = e.target.files?.[0];
//     if (!file || isSending || !selectedUser) return;

//     if (e.target === cameraInputRef.current) {
//       const reader = new FileReader();
//       reader.onload = (event) => {
//         setPhotoPreview(event.target?.result);
//       };
//       reader.readAsDataURL(file);
//     } else {
//       const tempFileMessage = {
//         id: `temp_file_${Date.now()}`,
//         text: file.name,
//         sender: "me",
//         senderRole: "counsellor",
//         time: new Date().toLocaleTimeString([], {
//           hour: "2-digit",
//           minute: "2-digit",
//         }),
//         contentType: file.type.startsWith("image/") ? "IMAGE" : "FILE",
//         status: "sending",
//         isTemporary: true,
//       };
//       setMessages((prev) => [...prev, tempFileMessage]);
//       setIsSending(true);
//       try {
//         await sendMessageToAPI({ file });
//         setMessages((prev) => prev.filter((msg) => !msg.isTemporary));
//       } catch (err) {
//         setMessages((prev) =>
//           prev.map((msg) =>
//             msg.id === tempFileMessage.id ? { ...msg, status: "error" } : msg
//           )
//         );
//         setError("Failed to send file");
//       } finally {
//         setIsSending(false);
//         e.target.value = "";
//       }
//     }
//     e.target.value = "";
//   };

//   const initiateStreamCall = async (requestedCallType = "video") => {
//     const normalizedMode =
//       requestedCallType === "audio" || requestedCallType === "voice"
//         ? "voice"
//         : "video";
//     if (!selectedUser) {
//       setCallError("No user selected for call");
//       return;
//     }
//     const counselorId = getCounselorId();
//     const userId = getSelectedUserId();
//     if (!counselorId || !userId) {
//       setCallError("Missing user information");
//       return;
//     }
//     setIsInitiatingCall(true);
//     setCallError(null);
//     try {
//       const token =
//         localStorage.getItem("token") || localStorage.getItem("accessToken");
//       if (!token) throw new Error("Authentication token not found");
//       const requestBody = {
//         initiatorId: counselorId,
//         initiatorType: "counsellor",
//         receiverId: userId,
//         receiverType: "user",
//         callType: normalizedMode === "voice" ? "audio" : "video",
//       };
//       const response = await axios.post(
//         `${API_BASE_URL}/api/video/calls/initiate`,
//         requestBody,
//         {
//           headers: {
//             "Content-Type": "application/json",
//             Authorization: `Bearer ${token}`,
//           },
//         },
//       );
//       if (response.data && response.data.success) {
//         const callData = {
//           id: response.data.callData?.id,
//           callId: response.data.callId,
//           roomId: response.data.roomId,
//           name: selectedUser.name || USER_NAME,
//           type: normalizedMode,
//           callType: normalizedMode,
//           profilePic: getUserAvatarUrl() || getUserAvatarIcon(),
//           phoneNumber: selectedUser.phone || selectedUser.phoneNumber,
//           status: response.data.status || "ringing",
//           date: "Today",
//           time: new Date().toLocaleTimeString([], {
//             hour: "2-digit",
//             minute: "2-digit",
//           }),
//           apiCallData: response.data.callData,
//         };
//         setSelectedCall(callData);
//         setIsVideoModalOpen(true);
//       } else {
//         throw new Error(
//           response.data?.message || `Failed to initiate ${normalizedMode} call`,
//         );
//       }
//     } catch (error) {
//       console.error("Call initiation error:", error);
//       setCallError(
//         error.response?.data?.message ||
//           error.message ||
//           "Failed to initiate call",
//       );
//     } finally {
//       setIsInitiatingCall(false);
//     }
//   };

//   const handleVideoCall = () => initiateStreamCall("video");
//   const handleVoiceCall = () => initiateStreamCall("audio");

//   const handleJoinIncomingCall = async (callId) => {
//     try {
//       const resolvedCallId =
//         callId ||
//         incomingCallData?.callId ||
//         incomingCallData?.id ||
//         incomingCallData?._id;

//       if (!resolvedCallId) {
//         throw new Error("Missing callId for incoming call");
//       }

//       const token =
//         localStorage.getItem("token") || localStorage.getItem("accessToken");

//       if (!COUNSELOR_ID) {
//         throw new Error("Counselor ID not found");
//       }

//       const response = await axios.put(
//         `${API_BASE_URL}/api/video/calls/${resolvedCallId}/accept`,
//         {
//           acceptorId: COUNSELOR_ID,
//           acceptorType: "counsellor",
//         },
//         {
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//         },
//       );

//       console.log("Join call response:", response.data);

//       if (response.data && response.data.success) {
//         let detailedCall = null;
//         try {
//           const detailsResponse = await axios.get(
//             `${API_BASE_URL}/api/video/calls/${resolvedCallId}/details`,
//             {
//               params: {
//                 userId: COUNSELOR_ID,
//                 userType: "counsellor",
//               },
//               headers: {
//                 Authorization: `Bearer ${token}`,
//               },
//             },
//           );

//           detailedCall = detailsResponse.data?.call || null;
//         } catch (detailsError) {
//           console.warn("Could not fetch accepted call details:", detailsError);
//         }

//         const incomingType = String(
//           incomingCallData.callType || detailedCall?.type || "video",
//         ).toLowerCase();
//         const modalType = incomingType === "audio" ? "voice" : incomingType;

//         const remoteParticipant = detailedCall
//           ? String(detailedCall.initiator?.id) === String(COUNSELOR_ID)
//             ? detailedCall.receiver
//             : detailedCall.initiator
//           : null;
//         const remoteParticipantDisplay = getAnonymousUserDisplay({
//           ...incomingCallData,
//           ...(remoteParticipant || {}),
//         });

//         const callDataForModal = {
//           id: detailedCall?.id || resolvedCallId,
//           callId: resolvedCallId,
//           roomId:
//             response.data.roomId ||
//             detailedCall?.roomId ||
//             incomingCallData.roomId,
//           name:
//             remoteParticipant?.displayName ||
//             remoteParticipant?.fullName ||
//             incomingCallData.name,
//           type: modalType,
//           callType: modalType,
//           profilePic:
//             remoteParticipantDisplay.avatarUrl ||
//             remoteParticipant?.profilePhoto ||
//             incomingCallData.avatar,
//           phoneNumber:
//             remoteParticipant?.phoneNumber || remoteParticipant?.phone || "",
//           status: response.data.status || detailedCall?.status || "active",
//           date: "Today",
//           time: new Date().toLocaleTimeString([], {
//             hour: "2-digit",
//             minute: "2-digit",
//           }),
//           apiCallData: detailedCall,
//           initiator: detailedCall?.initiator,
//           receiver: detailedCall?.receiver,
//           currentUserId: COUNSELOR_ID,
//           currentUserType: "counsellor",
//           isIncoming: true,
//         };
//         setSelectedCall(callDataForModal);
//         setIsVideoModalOpen(true);
//         return { success: true };
//       }
//       throw new Error("Failed to join call");
//     } catch (error) {
//       console.error("Error joining call:", error);
//       throw error;
//     }
//   };

//   const handleRejectIncomingCall = async (callId) => {
//     const resolvedCallId =
//       callId ||
//       incomingCallData?.callId ||
//       incomingCallData?.id ||
//       incomingCallData?._id;

//     try {
//       if (!resolvedCallId) {
//         return false;
//       }

//       const token =
//         localStorage.getItem("token") || localStorage.getItem("accessToken");
//       await axios.put(
//         `${API_BASE_URL}/api/video/calls/${resolvedCallId}/reject`,
//         {
//           userId: COUNSELOR_ID,
//           reason: "declined",
//         },
//         {
//           headers: { Authorization: `Bearer ${token}` },
//         },
//       );
//       return true;
//     } catch (error) {
//       // Fallback for older backend deployments that expose reject under /api/call.
//       if (error?.response?.status === 404) {
//         try {
//           const token =
//             localStorage.getItem("token") ||
//             localStorage.getItem("accessToken");
//           await axios.post(
//             `${API_BASE_URL}/api/call/${resolvedCallId}/reject`,
//             { reason: "declined" },
//             {
//               headers: { Authorization: `Bearer ${token}` },
//             },
//           );
//           return true;
//         } catch (fallbackError) {
//           console.error("Reject fallback failed:", fallbackError);
//         }
//       }
//       console.error("Error rejecting call:", error);
//       return false;
//     }
//   };

//   const handleEndIncomingCall = async (callId) => {
//     try {
//       const resolvedCallId =
//         callId ||
//         selectedCall?.callId ||
//         incomingCallData?.callId ||
//         selectedCall?.id ||
//         incomingCallData?.id;

//       if (!resolvedCallId) {
//         return false;
//       }

//       const token =
//         localStorage.getItem("token") || localStorage.getItem("accessToken");

//       await axios.put(
//         `${API_BASE_URL}/api/video/calls/${resolvedCallId}/end`,
//         {
//           userId: COUNSELOR_ID,
//           endedBy: "counsellor",
//         },
//         {
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//         },
//       );
//       return true;
//     } catch (error) {
//       return true;
//     }
//   };

//   useEffect(() => {
//     let isMounted = true;
//     let intervalId = null;
//     const fetchIncomingCalls = async () => {
//       try {
//         const token =
//           localStorage.getItem("token") || localStorage.getItem("accessToken");

//         if (!COUNSELOR_ID || !token || isVideoModalOpen) {
//           console.log("Skipping poll - missing data:", {
//             COUNSELOR_ID,
//             hasToken: !!token,
//             showIncomingModal,
//             isVideoModalOpen,
//           });
//           return;
//         }

//         console.log("Polling for calls with counselor ID:", COUNSELOR_ID);

//         const response = await axios.get(
//           `${API_BASE_URL}/api/video/calls/pending/${COUNSELOR_ID}`,
//           {
//             headers: { Authorization: `Bearer ${token}` },
//           },
//         );

//         if (!isMounted) return;

//         const callsList =
//           response.data.pendingRequests ||
//           response.data.waitingCalls ||
//           response.data.calls ||
//           [];

//         const currentIncomingId =
//           incomingCallData?.callId ||
//           incomingCallData?.id ||
//           incomingCallData?._id;
//         const stillWaiting = currentIncomingId
//           ? callsList.some(
//               (c) => (c.callId || c.id || c._id) === currentIncomingId,
//             )
//           : false;

//         if (showIncomingModal && currentIncomingId && !stillWaiting) {
//           setShowIncomingModal(false);
//           setIncomingCallData({
//             name: "",
//             avatar: "👤",
//             callId: "",
//             roomId: "",
//             callType: "video",
//           });
//           return;
//         }

//         if (response.data.success && callsList.length > 0) {
//           const waitingCall =
//             callsList.find((call) => {
//               const normalizedStatus = String(call.status || "").toLowerCase();
//               return (
//                 !normalizedStatus ||
//                 normalizedStatus === "waiting" ||
//                 normalizedStatus === "ringing" ||
//                 normalizedStatus === "pending" ||
//                 normalizedStatus === "requested"
//               );
//             }) || callsList[0];

//           if (!waitingCall || showIncomingModal) {
//             return;
//           }

//           const fromData = waitingCall.from || {};
//           const anonymousCaller = getAnonymousUserDisplay({
//             ...waitingCall,
//             ...fromData,
//           });
//           let displayName = "Anonymous User";
//           if (anonymousCaller.name) displayName = anonymousCaller.name;
//           else if (fromData.isAnonymous) displayName = fromData.isAnonymous;
//           else if (fromData.displayName) displayName = fromData.displayName;
//           else if (fromData.fullName) displayName = fromData.fullName;
//           else if (fromData.name) displayName = fromData.name;
//           setIncomingCallData({
//             callId: waitingCall.callId || waitingCall.id || waitingCall._id,
//             id: waitingCall.id || waitingCall.callId || waitingCall._id || "",
//             _id: waitingCall._id || waitingCall.callId || waitingCall.id || "",
//             roomId: waitingCall.roomId || waitingCall.callId || waitingCall.id,
//             name: displayName,
//             avatar: anonymousCaller.avatarUrl || anonymousCaller.avatar,
//             callType: waitingCall.callType || "video",
//             from: fromData,
//             requestMessage:
//               waitingCall.requestMessage ||
//               `Incoming ${waitingCall.callType || "video"} call...`,
//           });
//           setShowIncomingModal(true);
//         } else if (showIncomingModal) {
//           setShowIncomingModal(false);
//           setIncomingCallData({
//             name: "",
//             avatar: "👤",
//             callId: "",
//             roomId: "",
//             callType: "video",
//           });
//         }
//       } catch (error) {
//         console.error("Error polling for calls:", error);
//       }
//     };
//     intervalId = setInterval(fetchIncomingCalls, 5000);
//     return () => {
//       isMounted = false;
//       if (intervalId) clearInterval(intervalId);
//     };
//   }, [
//     showIncomingModal,
//     COUNSELOR_ID,
//     isVideoModalOpen,
//     incomingCallData?.callId,
//   ]);

//   useEffect(() => {
//     if (showIncomingModal && !isVideoModalOpen) {
//       void startRinging();
//       return;
//     }

//     stopRinging();
//   }, [showIncomingModal, isVideoModalOpen, startRinging, stopRinging]);

//   useEffect(() => {
//     return () => {
//       stopRinging();
//     };
//   }, [stopRinging]);

//   const handleCloseModal = () => {
//     setIsVideoModalOpen(false);
//     setSelectedCall(null);
//     setCallError(null);
//   };
//   const handleBack = () =>
//     navigate("/counselor-dashboard", { state: { selectedTab: "messages" } });
//   const getAvatarIcon = (gender) => {
//     if (gender === "male") return "👨";
//     if (gender === "female") return "👩";
//     return "👤";
//   };
//   const getUserAvatarIcon = () =>
//     userDetails.avatar || getAvatarIcon(userDetails.gender);

//   const getUserAvatarUrl = () => {
//     if (typeof userDetails.avatarUrl === "string" && userDetails.avatarUrl.trim()) {
//       return normalizeProfileImage(userDetails.avatarUrl, API_BASE_URL);
//     }
//     return null;
//   };
//   // Handle scroll events to detect if user is near bottom
//   const handleScroll = useCallback(() => {
//     if (!messagesContainerRef.current) return;
//     const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
//     // Consider "at bottom" if within 100px of the actual bottom
//     const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
//     setShouldScrollToBottom(isNearBottom);
//   }, []);

//   // Set up scroll listener
//   useEffect(() => {
//     const container = messagesContainerRef.current;
//     if (container) {
//       container.addEventListener("scroll", handleScroll);
//       return () => container.removeEventListener("scroll", handleScroll);
//     }
//   }, [handleScroll]);

//   const scrollToBottom = useCallback((behavior = "smooth", force = false) => {
//     if (messagesEndRef.current && (shouldScrollToBottom || force)) {
//       messagesEndRef.current.scrollIntoView({ behavior });
//     }
//   }, [shouldScrollToBottom]);

//   useEffect(() => {
//     if (messages.length === 0) return;

//     if (isInitialLoadRef.current) {
//       const timer = setTimeout(() => {
//         scrollToBottom("auto", true);
//         isInitialLoadRef.current = false;
//       }, 50);
//       return () => clearTimeout(timer);
//     } else if (shouldScrollToBottom) {
//       scrollToBottom("smooth");
//     }
//   }, [messages, scrollToBottom, shouldScrollToBottom]);
//   useEffect(() => {
//     if (selectedUser && COUNSELOR_ID) fetchMessagesFromAPI();
//   }, [selectedUser, chatId, COUNSELOR_ID]);
//   useEffect(() => {
//     if (callError) {
//       const timer = setTimeout(() => setCallError(null), 5000);
//       return () => clearTimeout(timer);
//     }
//   }, [callError]);

//   // Socket connection
//   useEffect(() => {
//     const apiChatId = chatId;
//     if (!apiChatId || !selectedUser) return;

//     let mounted = true;

//     const onNewMessage = (messageData) => {
//       if (!mounted) return;
//       if (
//         messageData.senderRole === "counsellor" &&
//         String(messageData.senderId) === String(COUNSELOR_ID)
//       ) {
//         setMessages((prev) => {
//           const withoutTemp = prev.filter((msg) => !msg.isTemporary);
//           const alreadyHas = withoutTemp.some(
//             (msg) => msg.messageId && messageData.messageId && msg.messageId === messageData.messageId,
//           );
//           if (alreadyHas) return withoutTemp;
//           return [
//             ...withoutTemp,
//             {
//               id: messageData._id || messageData.id || messageData.messageId,
//               _id: messageData._id || messageData.id,
//               messageId: messageData.messageId,
//               text: messageData.content,
//               sender: "me",
//               senderRole: "counsellor",
//               time: new Date(messageData.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
//               fullTime: messageData.createdAt,
//               contentType: messageData.contentType,
//               isRead: messageData.isRead,
//               status: "sent",
//             },
//           ];
//         });
//         return;
//       }
//       const transformedMessage = {
//         id: messageData._id || messageData.id || messageData.messageId,
//         _id: messageData._id || messageData.id,
//         messageId: messageData.messageId,
//         text: messageData.content,
//         sender: "user",
//         senderRole: messageData.senderRole,
//         time: new Date(messageData.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
//         fullTime: messageData.createdAt,
//         contentType: messageData.contentType,
//         isRead: messageData.isRead,
//         status: "sent",
//       };
//       setOriginalMessages((prev) => {
//         const isDuplicate = prev.some(
//           (msg) => msg.messageId && messageData.messageId && msg.messageId === messageData.messageId,
//         );
//         if (isDuplicate) return prev;
//         return [...prev, transformedMessage];
//       });

//       setMessages((prev) => {
//         const isDuplicate = prev.some(
//           (msg) => msg.messageId && messageData.messageId && msg.messageId === messageData.messageId,
//         );
//         if (isDuplicate) return prev;
//         return [...prev, transformedMessage];
//       });
//     };

//     const onTyping = ({ userRole, isTyping: typing }) => {
//       if (!mounted) return;
//       if (userRole === "user") setRemoteIsTyping(typing);
//     };

//     const onMessagesRead = () => {
//       if (!mounted) return;
//       setMessages((prev) => prev.map((msg) => msg.sender === "me" ? { ...msg, isRead: true } : msg));
//     };

//     const onPresenceUpdate = (payload = {}) => {
//       const presenceUserId = getPresenceUserId(payload);
//       if (!mounted || String(presenceUserId) !== String(USER_ID)) return;
//       const presence = getPresence(payload);
//       setRemotePresence((prev) => ({
//         isOnline: presence.isOnline,
//         lastSeen: resolveOfflineLastSeen(presence, prev.lastSeen),
//       }));
//     };

//     const onCallRejected = (payload) => {
//       if (!mounted) return;
//       const declinedBy = payload?.by ? ` by ${payload.by}` : "";
//       setCallError(`Call was declined${declinedBy}.`);
//       setIsVideoModalOpen(false);
//       setSelectedCall(null);
//       setShowIncomingModal(false);
//     };

//     const onCallStatusUpdate = ({ status }) => {
//       if (!mounted) return;
//       const normalizedStatus = String(status || "").toLowerCase();
//       if (normalizedStatus === "rejected" || normalizedStatus === "ended" || normalizedStatus === "cancelled" || normalizedStatus === "canceled" || normalizedStatus === "expired") {
//         setIsVideoModalOpen(false);
//         setSelectedCall(null);
//         setShowIncomingModal(false);
//       }
//     };

//     const onConnectError = (err) => {
//       console.error("Chat socket connection error:", err.message);
//     };

//     socketService.connect().then((socket) => {
//       if (!mounted) return;
//       chatSocketRef.current = socket;
//       socket.emit("join-chat", { chatId: apiChatId });
//       socket.on("new-message", onNewMessage);
//       socket.on("user-typing", onTyping);
//       socket.on("messages-read", onMessagesRead);
//       socket.on("presence-update", onPresenceUpdate);
//       socket.on("call_rejected", onCallRejected);
//       socket.on("call-status-update", onCallStatusUpdate);
//       socket.on("connect_error", onConnectError);
//     }).catch((err) => {
//       console.error("[SMSInput] Socket connect failed:", err.message);
//     });

//     return () => {
//       mounted = false;
//       const socket = chatSocketRef.current;
//       if (socket) {
//         socket.off("new-message", onNewMessage);
//         socket.off("user-typing", onTyping);
//         socket.off("messages-read", onMessagesRead);
//         socket.off("presence-update", onPresenceUpdate);
//         socket.off("call_rejected", onCallRejected);
//         socket.off("call-status-update", onCallStatusUpdate);
//         socket.off("connect_error", onConnectError);
//       }
//       chatSocketRef.current = null;
//     };
//   }, [chatId, selectedUser, COUNSELOR_ID, USER_ID]);

//   const renderMessageStatus = (message) => {
//     if (message.sender !== "me") return null;
//     switch (message.status) {
//       case "sending":
//         return <span className="msg-status sending">⌛</span>;
//       case "error":
//         return <span className="msg-status error">⚠️</span>;
//       default:
//         return null;
//     }
//   };

//   if (!selectedUser) {
//     return (
//       <div className="smsinput-container no-user">
//         <div className="smsinput-empty-state">
//           <span className="empty-icon">💬</span>
//           <h3>No user selected</h3>
//           <p>Please select a user from the list to start messaging</p>
//           <button className="back-to-list-btn" onClick={handleBack}>
//             ← Back to SMS List
//           </button>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <div className="smsinput-container">
//       {/* Header */}
//       <div className="smsinput-header">
//         <div className="header-left">
//           <button
//             className="back-button"
//             onClick={handleBack}
//             title="Back to SMS List"
//           >
//             <svg
//               width="24"
//               height="24"
//               viewBox="0 0 24 24"
//               fill="none"
//               xmlns="http://www.w3.org/2000/svg"
//             >
//               <path
//                 d="M20 11H7.83L13.42 5.41L12 4L4 12L12 20L13.41 18.59L7.83 13H20V11Z"
//                 fill="currentColor"
//               />
//             </svg>
//           </button>
//           <div className="smsinput-user-info">
//             <div className="smsinput-user-avatar">
//               {getUserAvatarUrl() ? (
//                 <img
//                   src={getUserAvatarUrl()}
//                   alt={USER_NAME}
//                   className="smsinput-user-avatar-img"
//                 />
//               ) : (
//                 <span className="avatar-icon">{getUserAvatarIcon()}</span>
//               )}
//               <span
//                 className={`status-dot ${remoteStatusClass}`}
//               ></span>
//             </div>
//             <div className="smsinput-user-details">
//               <h3>{USER_NAME}</h3>
//               <p className="smsinput-user-status">
//                 {remotePresenceText}
//               </p>
//             </div>
//           </div>
//         </div>
//         <div className="smsinput-call-buttons">
//           <button
//             className={`sms-call-btn sms-voice-call-btn ${isInitiatingCall ? "loading" : ""}`}
//             onClick={handleVoiceCall}
//             disabled={isInitiatingCall}
//             title="Voice call"
//             aria-label="Voice call"
//           >
//             <span className="call-icon" aria-hidden="true">
//               {isInitiatingCall ? <FaSpinner className="spinning" /> : <FaPhoneAlt />}
//             </span>
//           </button>
//           <button
//             className={`sms-call-btn sms-video-call-btn ${isInitiatingCall ? "loading" : ""}`}
//             onClick={handleVideoCall}
//             disabled={isInitiatingCall}
//             title="Video call"
//             aria-label="Video call"
//           >
//             <span className="call-icon" aria-hidden="true">
//               {isInitiatingCall ? <FaSpinner className="spinning" /> : <FaVideo />}
//             </span>
//           </button>
//         </div>
//       </div>

//       {/* Error Banner */}
//       {callError && (
//         <div className="sms-call-error-banner">
//           <span className="error-icon">⚠️</span>
//           <span className="error-text">{callError}</span>
//           <button className="error-close" onClick={() => setCallError(null)}>
//             ✕
//           </button>
//         </div>
//       )}

//       {/* Messages Area */}
//       <div className="smsinput-messages" ref={messagesContainerRef}>
//         {isLoadingMessages && messages.length === 0 ? (
//           <div className="sms-loading-messages">
//             <div className="sms-loading-spinner"></div>
//             <p>Loading messages...</p>
//           </div>
//         ) : error && messages.length === 0 ? (
//           <div className="sms-error-message">
//             <span className="error-icon">⚠️</span>
//             <p>{error}</p>
//             <button onClick={fetchMessagesFromAPI} className="retry-btn">
//               Retry
//             </button>
//           </div>
//         ) : messages.length === 0 ? (
//           <div className="sms-empty-messages">
//             <span className="empty-messages-icon">💬</span>
//             <p>No messages yet</p>
//             <p className="empty-messages-subtext">
//               Start a conversation by sending a message
//             </p>
//           </div>
//         ) : (
//           messages.map((msg, index) => (
//             <React.Fragment key={msg.id}>
//               {getMessageDayKey(msg) !== getMessageDayKey(messages[index - 1]) && formatMessageDay(msg) && (
//                 <div className="sms-chat-date-separator">{formatMessageDay(msg)}</div>
//               )}
//             <div
//               className={`smsinput-message ${msg.sender === "me" ? "sent" : "received"}`}
//             >
//               <div className="message-bubble">
//                 <button
//                   type="button"
//                   className="sms-message-menu-btn"
//                   onClick={() => toggleMessageMenu(msg)}
//                   disabled={String(deletingMessageId) === String(getMessageIdentifier(msg))}
//                   title="Message options"
//                   aria-label="Message options"
//                 >
//                   <FaChevronDown />
//                 </button>
//                 {String(openMessageMenuId) === String(getMessageIdentifier(msg)) && (
//                   <div className="sms-message-options-menu">
//                     <button
//                       type="button"
//                       className="sms-message-options-item delete"
//                       onClick={() => handleDeleteMessage(msg)}
//                       disabled={String(deletingMessageId) === String(getMessageIdentifier(msg))}
//                     >
//                       Delete
//                     </button>
//                   </div>
//                 )}
//                 {msg.contentType === "IMAGE" && msg.attachmentUrl ? (
//                   <>
//                     <img
//                       src={msg.attachmentUrl}
//                       alt={msg.attachmentName || "Shared image"}
//                       className="sms-attachment-image"
//                     />
//                     <a
//                       href={msg.attachmentUrl}
//                       target="_blank"
//                       rel="noreferrer"
//                       className="sms-attachment-link"
//                     >
//                       {msg.attachmentName || "Open image"}
//                     </a>
//                     {msg.text && <div className="message-text"><TranslatedMessage text={msg.text} translate={translate} lang={lang} /></div>}
//                   </>
//                 ) : msg.contentType === "FILE" && msg.attachmentUrl ? (
//                   <>
//                     <a
//                       href={msg.attachmentUrl}
//                       target="_blank"
//                       rel="noreferrer"
//                       className="sms-attachment-link"
//                     >
//                       {msg.attachmentName || msg.text || "Open attachment"}
//                     </a>
//                     {msg.text && <div className="message-text"><TranslatedMessage text={msg.text} translate={translate} lang={lang} /></div>}
//                   </>
//                 ) : (
//                   <div className="message-text"><TranslatedMessage text={msg.text} translate={translate} lang={lang}  /></div>
//                 )}
//                 <div className="message-footer">
//                   <span className="message-time">{msg.time}</span>
//                   {renderMessageStatus(msg)}
//                 </div>
//               </div>
//             </div>
//             </React.Fragment>
//           ))
//         )}
//         <ChatCallHistory userId={COUNSELOR_ID} peerId={USER_ID} />
//         {remoteIsTyping && (
//           <div className="smsinput-message received">
//             <div className="message-bubble typing-bubble">
//               <div className="typing-dots">
//                 <span></span>
//                 <span></span>
//                 <span></span>
//               </div>
//             </div>
//           </div>
//         )}
//         <div ref={messagesEndRef} />
//       </div>

//       {/* Input Form */}
//       <form className="smsinput-form" onSubmit={handleSendMessage}>
//         <div className="smsinput-input-wrapper">
//           <input
//             ref={fileInputRef}
//             type="file"
//             style={{ display: "none" }}
//             onChange={handleFileSelected}
//           />
//           <input
//             ref={cameraInputRef}
//             type="file"
//             capture="environment"
//             style={{ display: "none" }}
//             onChange={handleFileSelected}
//           />
//           <button
//             type="button"
//             className="attach-btn"
//             title="Attach file"
//             disabled={isSending}
//             onClick={handleFileAttachClick}
//           >
//             📎
//           </button>
//           <button
//             type="button"
//             className="camera-btn"
//             title="Take photo"
//             disabled={isSending}
//             onClick={handleCameraClick}
//           >
//             📷
//           </button>
//           <input
//             type="text"
//             ref={messageInputRef}
//             className="smsinput-input"
//             placeholder={isSending ? "Sending..." : "Type your message..."}
//             value={message}
//             onChange={(e) => setMessage(e.target.value)}
//             onKeyDown={handleInputKeyDown}
//             disabled={isSending}
//           />
//           <button
//             type="submit"
//             className={`send-btn ${message.trim() && !isSending ? "active" : ""}`}
//             disabled={!message.trim() || isSending}
//           >
//             {isSending ? "Sending..." : "Send"}
//           </button>
//         </div>
//       </form>

//       {/* Call Modals */}
//       <VideoCallModal
//         isOpen={isVideoModalOpen}
//         onClose={handleCloseModal}
//         callData={selectedCall}
//         callMode={selectedCall?.callType || selectedCall?.type || "video"}
//         currentUser={{ id: COUNSELOR_ID, role: "counsellor" }}
//         onEndCall={handleEndIncomingCall}
//       />

//       {/* Professional Incoming Call Modal */}
//       <IncomingCallModal
//         isOpen={showIncomingModal}
//         onClose={() => setShowIncomingModal(false)}
//         callType={incomingCallData.callType}
//         callerName={incomingCallData.name}
//         callerImage={incomingCallData.avatar}
//         callData={incomingCallData}
//         onAccept={handleJoinIncomingCall}
//         onReject={handleRejectIncomingCall}
//         fallbackName="Anonymous User"
//       />

//       {/* Live desktop camera preview overlay */}
//       {renderCameraPreview()}

//       {/* Photo Preview Modal */}
//       <PhotoPreviewModal
//         isOpen={!!photoPreview}
//         photoSrc={photoPreview}
//         onSend={handleSendPhoto}
//         onCancel={() => setPhotoPreview(null)}
//         loading={photoSending}
//       />
//     </div>
//   );
// };

// export default SMSInput;


// SMSInput.jsx - Fully Responsive Chat Interface with Merged Call History (No Separate Call History Component)





// import React, { useState, useRef, useEffect, useCallback } from "react";
// import { useLocation, useNavigate } from "react-router-dom";
// import axios from "axios";
// import { FaChevronDown, FaPhoneAlt, FaSpinner, FaVideo, FaCamera } from "react-icons/fa";
// import "./SMSInput.css";
// import { API_BASE_URL } from "../../../../axiosConfig";
// import socketService from "../../../../services/socketService";
// import VideoCallModal from "../../../UserDashboard/Tab/CallModal/VideoCallModal";
// import PhotoPreviewModal from "../../../common/PhotoPreviewModal/PhotoPreviewModal";
// import useRingtone from "../../../../hooks/useRingtone";
// import IncomingCallModal from "../../../common/IncomingCallModal/IncomingCallModal";
// import { useCounselorTranslation, useCounselorApiTranslation } from "../../../../i18n/LanguageContext";
// import {
//   formatPresenceText,
//   getPresence,
//   getPresenceUserId,
//   resolveOfflineLastSeen,
// } from "../../../../utils/presence";
// import { getAnonymousUserDisplay } from "../../../../utils/anonymousUser";
// import TranslatedMessage from "../../../common/TranslatedMessage";

// const SMSInput = () => {
//   const location = useLocation();
//   const navigate = useNavigate();
//   const { t, lang } = useCounselorTranslation();
//   const { translate } = useCounselorApiTranslation();
//   const [message, setMessage] = useState("");
//   const messagesEndRef = useRef(null);
//   const messagesContainerRef = useRef(null);
//   const fileInputRef = useRef(null);
//   const cameraInputRef = useRef(null);
//   const messageInputRef = useRef(null);
//   const chatSocketRef = useRef(null);
//   const typingTimeoutRef = useRef(null);
//   const [remoteIsTyping, setRemoteIsTyping] = useState(false);
//   const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);
//   const isInitialLoadRef = useRef(true);

//   // Call modal states
//   const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
//   const [selectedCall, setSelectedCall] = useState(null);
//   const [isInitiatingCall, setIsInitiatingCall] = useState(false);
//   const [callError, setCallError] = useState(null);

//   // Receiving Call States
//   const [showIncomingModal, setShowIncomingModal] = useState(false);
//   const [incomingCallData, setIncomingCallData] = useState({
//     name: "",
//     avatar: "👤",
//     callId: "",
//     roomId: "",
//     callType: "video",
//   });
//   const { startRinging, stopRinging } = useRingtone();

//   // Message states
//   const [messages, setMessages] = useState([]);
//   const [callHistory, setCallHistory] = useState([]);
//   const [originalMessages, setOriginalMessages] = useState([]);
//   const [isLoadingMessages, setIsLoadingMessages] = useState(false);
//   const [isSending, setIsSending] = useState(false);
//   const [error, setError] = useState(null);
//   const [chatStatus, setChatStatus] = useState(null);
//   const [photoPreview, setPhotoPreview] = useState(null);
//   const [photoSending, setPhotoSending] = useState(false);
//   const [deletingMessageId, setDeletingMessageId] = useState(null);
//   const [openMessageMenuId, setOpenMessageMenuId] = useState(null);
//   const [cameraStream, setCameraStream] = useState(null);
//   const [showCameraPreview, setShowCameraPreview] = useState(false);
//   const videoRef = useRef(null);

//   const handleSessionExpired = () => {
//     localStorage.clear();
//     sessionStorage.clear();
//     navigate("/login", {
//       replace: true,
//       state: {
//         reason: "session-expired",
//         message: "You were logged out because your account was used on another device.",
//       },
//     });
//   };

//   const focusMessageInput = () => {
//     const input = messageInputRef.current;
//     if (!input) return;
//     requestAnimationFrame(() => input.focus({ preventScroll: true }));
//     setTimeout(() => messageInputRef.current?.focus({ preventScroll: true }), 50);
//   };

//   const selectedUser = location.state?.selectedUser;
//   const chatId = location.state?.chatId;
//   const selectedUserPresence = getPresence(selectedUser || {});
//   const [remotePresence, setRemotePresence] = useState({
//     isOnline: selectedUserPresence.isOnline,
//     lastSeen: selectedUserPresence.lastSeen,
//   });

//   const getCurrentCounselor = () => {
//     let counselorData = null;
//     const storedCounselor = localStorage.getItem("counselor");
//     if (storedCounselor) {
//       try {
//         counselorData = JSON.parse(storedCounselor);
//       } catch (e) {}
//     }
//     if (!counselorData) {
//       const sessionCounselor = sessionStorage.getItem("counselor");
//       if (sessionCounselor) {
//         try {
//           counselorData = JSON.parse(sessionCounselor);
//         } catch (e) {}
//       }
//     }
//     if (!counselorData) {
//       const userData = localStorage.getItem("user") || localStorage.getItem("userData");
//       if (userData) {
//         try {
//           const user = JSON.parse(userData);
//           if (user.role === "counselor" || user.role === "counsellor" || user.userType === "counselor") {
//             counselorData = user;
//           }
//         } catch (e) {}
//       }
//     }
//     return counselorData;
//   };

//   const getCounselorId = () => {
//     if (currentCounselor) {
//       if (currentCounselor._id) return currentCounselor._id;
//       if (currentCounselor.id) return currentCounselor.id;
//       if (currentCounselor.counselorId) return currentCounselor.counselorId;
//     }
//     const storedId = localStorage.getItem("counselorId") || localStorage.getItem("counsellorId");
//     if (storedId) return storedId;
//     const sessionId = sessionStorage.getItem("counselorId") || sessionStorage.getItem("counsellorId");
//     if (sessionId) return sessionId;
//     return "69c679b6e0e8f0800ff08fd1";
//   };

//   const currentCounselor = getCurrentCounselor();
//   const COUNSELOR_ID = getCounselorId();
//   const COUNSELOR_NAME = currentCounselor?.name || currentCounselor?.fullName || "Counselor";

//   const getSelectedUserId = () => {
//     if (!selectedUser) return null;
//     return (
//       selectedUser.receiverId ||
//       selectedUser._id ||
//       selectedUser.id ||
//       selectedUser.userId ||
//       selectedUser.user_id ||
//       selectedUser.user?._id ||
//       selectedUser.user?.id ||
//       selectedUser.user?.userId ||
//       selectedUser.otherParty?._id ||
//       selectedUser.otherParty?.id ||
//       null
//     );
//   };

//   const getUserDetails = () => {
//     const id = getSelectedUserId();
//     const anonymousDisplay = getAnonymousUserDisplay(selectedUser || {});
//     return {
//       id,
//       name: selectedUser?.name || selectedUser?.fullName || selectedUser?.user?.name || selectedUser?.otherParty?.name || "User",
//       gender: selectedUser?.gender || selectedUser?.user?.gender || selectedUser?.otherParty?.gender,
//       phone: selectedUser?.phone || selectedUser?.phoneNumber || selectedUser?.user?.phone || selectedUser?.otherParty?.phone,
//       email: selectedUser?.email || selectedUser?.user?.email || selectedUser?.otherParty?.email,
//       avatar: anonymousDisplay.avatar || selectedUser?.avatar || selectedUser?.user?.avatar || selectedUser?.otherParty?.avatar,
//       avatarUrl: anonymousDisplay.avatarUrl || selectedUser?.avatarUrl || selectedUser?.anonymousAvatarUrl || selectedUser?.profilePhoto?.url || selectedUser?.profilePhoto || selectedUser?.profilePic || selectedUser?.avatarImage || selectedUser?.user?.avatarUrl || selectedUser?.user?.anonymousAvatarUrl || selectedUser?.user?.profilePhoto?.url || selectedUser?.user?.profilePhoto || selectedUser?.user?.profilePic || selectedUser?.user?.avatarImage || selectedUser?.otherParty?.avatarUrl || selectedUser?.otherParty?.anonymousAvatarUrl || selectedUser?.otherParty?.profilePhoto?.url || selectedUser?.otherParty?.profilePhoto || selectedUser?.otherParty?.profilePic || selectedUser?.otherParty?.avatarImage,
//     };
//   };

//   const userDetails = getUserDetails();
//   const USER_ID = userDetails.id;
//   const USER_NAME = userDetails.name;
//   const remoteStatusClass = remotePresence.isOnline ? "online" : "offline";
//   const remotePresenceText = formatPresenceText(remotePresence, {
//     onlineText: t('online') || "Online",
//     offlineText: t('offline') || "Offline",
//   });

//   // ─── Merge Messages and Call History ──────────────────────────────────
//   const getMergedTimeline = useCallback(() => {
//     const allItems = [...messages, ...callHistory];
    
//     // Sort by time (oldest first for display)
//     return allItems.sort((a, b) => {
//       const timeA = a.fullTime || a.createdAt || a.timestamp || a.time;
//       const timeB = b.fullTime || b.createdAt || b.timestamp || b.time;
//       return new Date(timeA) - new Date(timeB);
//     });
//   }, [messages, callHistory]);

//   const getMessageDayKey = (item) => {
//     const timestamp = item?.fullTime || item?.createdAt || item?.timestamp;
//     const date = new Date(timestamp);
//     return Number.isNaN(date.getTime()) ? null : date.toDateString();
//   };

//   const formatMessageDay = (item) => {
//     const timestamp = item?.fullTime || item?.createdAt || item?.timestamp;
//     const date = new Date(timestamp);
//     if (Number.isNaN(date.getTime())) return null;
//     const today = new Date();
//     const yesterday = new Date(today);
//     yesterday.setDate(today.getDate() - 1);
//     if (date.toDateString() === today.toDateString()) return "Today";
//     if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
//     return date.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" });
//   };

//   useEffect(() => {
//     const presence = getPresence(selectedUser || {});
//     setRemotePresence({
//       isOnline: presence.isOnline,
//       lastSeen: presence.lastSeen,
//     });
//   }, [selectedUser]);

//   const getChatIdForAPI = () => {
//     const candidateChatId = chatId || selectedUser?.chatId || selectedUser?.chat_id || selectedUser?.chat?.chatId || selectedUser?.chat?._id || selectedUser?.chat?.id;
//     if (candidateChatId) return candidateChatId;
//     const possibleId = selectedUser?.id || selectedUser?._id;
//     if (typeof possibleId === "string" && possibleId.startsWith("chat_")) {
//       return possibleId;
//     }
//     return null;
//   };

//   // ─── Fetch Call History ──────────────────────────────────────────────────
//   const fetchCallHistory = useCallback(async () => {
//     try {
//       const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
//       const userId = getSelectedUserId();
//       const counselorId = getCounselorId();

//       if (!userId || !counselorId) {
//         setCallHistory([]);
//         return;
//       }

//       const response = await axios.get(
//         `${API_BASE_URL}/api/video/calls/history/${counselorId}`,
//         {
//           params: { 
//             peerId: userId,
//             peerType: "user",
//             page: 1, 
//             limit: 100 
//           },
//           headers: token ? { Authorization: `Bearer ${token}` } : {},
//         }
//       );

//       // Extract calls from response - checking both 'calls' and 'history' fields
//       const callsData = response.data?.calls || response.data?.history || [];
      
//       if (callsData.length > 0) {
//         const formattedCalls = callsData
//           .filter((call) => String(call.withId || call.receiverId || call.peerId || call.receiver?.id || call.peer?.id) === String(userId))
//           .map((call) => ({
//             id: call.id || call._id || `call_${Date.now()}_${Math.random()}`,
//             callId: call.callId || call.id,
//             type: call.callType === "audio" ? "voice" : "video",
//             direction: call.role === "initiator" || call.initiator?.id === counselorId ? "outgoing" : "incoming",
//             status: call.status || "completed",
//             time: new Date(call.timestamp || call.createdAt || call.startedAt || call.updatedAt).toLocaleTimeString([], {
//               hour: "2-digit",
//               minute: "2-digit",
//             }),
//             fullTime: call.timestamp || call.createdAt || call.startedAt || call.updatedAt || new Date().toISOString(),
//             timestamp: call.timestamp || call.createdAt || call.startedAt || call.updatedAt || new Date().toISOString(),
//             duration: call.duration || 0,
//             isCall: true,
//             _original: call,
//           }));
//         setCallHistory(formattedCalls);
//       } else {
//         setCallHistory([]);
//       }
//     } catch (error) {
//       console.error("Error fetching call history:", error);
//       setCallHistory([]);
//     }
//   }, []);

//   // ─── Fetch Messages ──────────────────────────────────────────────────
//   const fetchMessagesFromAPI = async () => {
//     if (!selectedUser) return;
//     try {
//       const apiChatId = getChatIdForAPI();
//       if (!apiChatId) {
//         setError("Chat ID not found");
//         return;
//       }
//       const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
//       setIsLoadingMessages(true);
//       setError(null);
      
//       const response = await axios.get(
//         `${API_BASE_URL}/api/chat/chat/${apiChatId}/messages`,
//         {
//           headers: {
//             "Content-Type": "application/json",
//             Authorization: token ? `Bearer ${token}` : "",
//           },
//         }
//       );
      
//       if (response.data && response.data.messages) {
//         if (response.data.chatStatus) setChatStatus(response.data.chatStatus);
//         const transformedMessages = response.data.messages.map((msg, index) => ({
//           id: msg._id || msg.id || msg.messageId || index,
//           _id: msg._id || msg.id,
//           messageId: msg.messageId,
//           text: msg.content,
//           sender: msg.senderRole === "counsellor" ? "me" : "user",
//           senderRole: msg.senderRole,
//           time: new Date(msg.createdAt).toLocaleTimeString([], {
//             hour: "2-digit",
//             minute: "2-digit",
//           }),
//           fullTime: msg.createdAt,
//           contentType: msg.contentType,
//           attachmentUrl: msg.attachmentUrl || null,
//           attachmentName: msg.attachmentName || null,
//           isRead: msg.isRead,
//           status: "sent",
//           isCall: false,
//         }));
//         setOriginalMessages(transformedMessages);
//         setMessages(transformedMessages);
//         saveMessagesToLocalStorage(transformedMessages);
//       }
      
//       // Fetch call history after messages
//       await fetchCallHistory();
      
//     } catch (error) {
//       console.error("Error fetching messages:", error);
//       if (error?.response?.status === 401) {
//         handleSessionExpired();
//         return;
//       }
//       loadMessagesFromLocalStorage();
//       // Try to load call history even if messages fail
//       await fetchCallHistory();
//     } finally {
//       setIsLoadingMessages(false);
//     }
//   };

//   const saveMessagesToLocalStorage = (messagesToSave) => {
//     try {
//       const savedChats = JSON.parse(localStorage.getItem("smsChats") || "[]");
//       const chatIdToSave = getChatIdForAPI();
//       const existingChatIndex = savedChats.findIndex((chat) => chat.chatId === chatIdToSave);
//       const chatData = {
//         chatId: chatIdToSave,
//         userId: USER_ID,
//         userName: USER_NAME,
//         messages: messagesToSave,
//         chatStatus,
//         lastUpdated: new Date().toISOString(),
//       };
//       if (existingChatIndex >= 0) savedChats[existingChatIndex] = chatData;
//       else savedChats.push(chatData);
//       localStorage.setItem("smsChats", JSON.stringify(savedChats));
//     } catch (error) {}
//   };

//   const loadMessagesFromLocalStorage = () => {
//     try {
//       const savedChats = JSON.parse(localStorage.getItem("smsChats") || "[]");
//       const chatIdToLoad = getChatIdForAPI();
//       const savedChat = savedChats.find((chat) => chat.chatId === chatIdToLoad);
//       if (savedChat && savedChat.messages) {
//         setOriginalMessages(savedChat.messages);
//         setMessages(savedChat.messages);
//       }
//     } catch (error) {}
//   };

//   const sendMessageToAPI = async ({ messageContent = "", file = null }) => {
//     try {
//       const apiChatId = getChatIdForAPI();
//       if (!apiChatId) {
//         throw new Error("Chat ID not found");
//       }
//       const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
//       let response;
//       if (file) {
//         const formData = new FormData();
//         if (messageContent.trim()) formData.append("content", messageContent.trim());
//         formData.append("attachment", file);
//         response = await axios.post(
//           `${API_BASE_URL}/api/chat/chat/${apiChatId}/message`,
//           formData,
//           {
//             headers: { Authorization: token ? `Bearer ${token}` : "" },
//           }
//         );
//       } else {
//         response = await axios.post(
//           `${API_BASE_URL}/api/chat/chat/${apiChatId}/message`,
//           { content: messageContent },
//           {
//             headers: {
//               "Content-Type": "application/json",
//               Authorization: token ? `Bearer ${token}` : "",
//             },
//           }
//         );
//       }
//       if (response.data && response.data.success) return response.data.message;
//       else throw new Error("Invalid API response");
//     } catch (error) {
//       console.error("Error sending message:", error);
//       if (error?.response?.status === 401) {
//         handleSessionExpired();
//       }
//       throw error;
//     }
//   };

//   const getMessageIdentifier = (msg) => msg?._id || msg?.id || msg?.messageId;

//   const removeMessageFromState = (messageToDelete) => {
//     const targetId = getMessageIdentifier(messageToDelete);
//     const isSameMessage = (msg) => {
//       const currentId = getMessageIdentifier(msg);
//       return currentId && targetId && String(currentId) === String(targetId);
//     };

//     setMessages((prev) => prev.filter((msg) => !isSameMessage(msg)));
//     setOriginalMessages((prev) => {
//       const updatedMessages = prev.filter((msg) => !isSameMessage(msg));
//       saveMessagesToLocalStorage(updatedMessages);
//       return updatedMessages;
//     });
//   };

//   const toggleMessageMenu = (msg) => {
//     const messageId = getMessageIdentifier(msg);
//     if (!messageId) return;
//     setOpenMessageMenuId((currentId) =>
//       String(currentId) === String(messageId) ? null : messageId,
//     );
//   };

//   const handleDeleteMessage = async (messageToDelete) => {
//     if (!selectedUser || isSending) return;

//     const messageId = getMessageIdentifier(messageToDelete);
//     if (!messageId || String(messageId).startsWith("temp_")) {
//       alert("This message cannot be deleted yet.");
//       return;
//     }

//     const confirmed = window.confirm("Are you sure you want to delete this message?");
//     if (!confirmed) return;

//     try {
//       setDeletingMessageId(messageId);
//       setOpenMessageMenuId(null);
//       setError(null);

//       const token = localStorage.getItem("token") || localStorage.getItem("accessToken");

//       const headers = {
//         "Content-Type": "application/json",
//         Authorization: token ? `Bearer ${token}` : "",
//       };
//       const encodedMessageId = encodeURIComponent(messageId);

//       await axios.delete(`${API_BASE_URL}/api/chat/message/${encodedMessageId}`, {
//         headers,
//       });

//       removeMessageFromState(messageToDelete);
//     } catch (error) {
//       console.error("Error deleting message:", error);
//       if (error?.response?.status === 401) {
//         handleSessionExpired();
//         return;
//       }
//       const errorMsg = error.response?.data?.error || error.response?.data?.message || error.message || "Failed to delete message";
//       alert(errorMsg);
//     } finally {
//       setDeletingMessageId(null);
//       focusMessageInput();
//     }
//   };

//   const handleSendMessage = async (e) => {
//     e.preventDefault();
//     if (!message.trim() || !selectedUser || isSending) return;
//     const messageText = message.trim();
//     const tempMessage = {
//       id: `temp_${Date.now()}`,
//       text: messageText,
//       sender: "me",
//       senderRole: "counsellor",
//       time: new Date().toLocaleTimeString([], {
//         hour: "2-digit",
//         minute: "2-digit",
//       }),
//       fullTime: new Date().toISOString(),
//       status: "sending",
//       isTemporary: true,
//       isCall: false,
//     };
//     setMessages((prev) => [...prev, tempMessage]);
//     setMessage("");
//     focusMessageInput();
//     setIsSending(true);
//     setError(null);
//     try {
//       const sentMsg = await sendMessageToAPI({ messageContent: messageText });
//       setMessages((prev) => {
//         const withoutTemp = prev.filter((m) => !m.isTemporary);
//         if (!sentMsg) return withoutTemp;
//         const alreadyHas = withoutTemp.some(
//           (m) => m.messageId && sentMsg.messageId && m.messageId === sentMsg.messageId
//         );
//         if (alreadyHas) return withoutTemp;
//         return [
//           ...withoutTemp,
//           {
//             id: sentMsg._id || sentMsg.id || sentMsg.messageId,
//             _id: sentMsg._id || sentMsg.id,
//             messageId: sentMsg.messageId,
//             text: sentMsg.content,
//             sender: "me",
//             senderRole: "counsellor",
//             time: new Date(sentMsg.createdAt).toLocaleTimeString([], {
//               hour: "2-digit",
//               minute: "2-digit",
//             }),
//             fullTime: sentMsg.createdAt,
//             contentType: sentMsg.contentType,
//             isRead: sentMsg.isRead,
//             status: "sent",
//             isCall: false,
//           },
//         ];
//       });
//     } catch (err) {
//       setMessages((prev) =>
//         prev.map((msg) =>
//           msg.id === tempMessage.id ? { ...msg, status: "error" } : msg
//         )
//       );
//       setError("Failed to send message");
//       setTimeout(() => setMessages((prev) => prev.filter((msg) => msg.id !== tempMessage.id)), 3000);
//     } finally {
//       setIsSending(false);
//       focusMessageInput();
//     }
//   };

//   const handleInputKeyDown = (e) => {
//     if (e.key === "Enter" && !e.shiftKey && !isSending) {
//       e.preventDefault();
//       handleSendMessage(e);
//       focusMessageInput();
//     }
//   };

//   useEffect(() => {
//     if (!isSending) focusMessageInput();
//   }, [isSending]);

//   const handleFileAttachClick = () => {
//     if (isSending) return;
//     fileInputRef.current?.click();
//   };

//   // ─── Camera Functions ──────────────────────────────────────────────────
//   const handleCameraClick = () => {
//     if (isSending) return;

//     const hasCamera = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;

//     if (!hasCamera) {
//       alert("Camera is not supported on this device. Please use the attachment option to share images.");
//       return;
//     }

//     const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

//     if (isMobile) {
//       cameraInputRef.current?.click();
//     } else {
//       openDesktopCamera();
//     }
//   };

//   const openDesktopCamera = async () => {
//     try {
//       const stream = await navigator.mediaDevices.getUserMedia({
//         video: {
//           facingMode: "user",
//           width: { ideal: 1280 },
//           height: { ideal: 720 },
//         },
//       });

//       setCameraStream(stream);
//       setShowCameraPreview(true);

//       setTimeout(() => {
//         if (videoRef.current) {
//           videoRef.current.srcObject = stream;
//           videoRef.current.play().catch((err) => console.error("Video play error:", err));
//         }
//       }, 100);
//     } catch (error) {
//       console.error("Error accessing camera:", error);
//       if (error.name === "NotAllowedError") {
//         alert("Camera access was denied. Please allow camera access in your browser settings.");
//       } else if (error.name === "NotFoundError") {
//         alert("No camera found on this device. Please use the attachment option.");
//       } else {
//         alert("Failed to access camera. Please use the attachment option instead.");
//       }
//     }
//   };

//   const capturePhoto = () => {
//     const video = videoRef.current;
//     if (!video) {
//       alert("Camera not ready. Please try again.");
//       return;
//     }

//     if (video.videoWidth === 0 || video.videoHeight === 0) {
//       alert("Camera not ready. Please wait a moment and try again.");
//       return;
//     }

//     const canvas = document.createElement("canvas");
//     canvas.width = video.videoWidth || 1280;
//     canvas.height = video.videoHeight || 720;

//     const context = canvas.getContext("2d");
//     context.drawImage(video, 0, 0, canvas.width, canvas.height);

//     const imageDataUrl = canvas.toDataURL("image/jpeg", 0.9);
//     setPhotoPreview(imageDataUrl);

//     closeCamera();
//   };

//   const closeCamera = () => {
//     if (cameraStream) {
//       cameraStream.getTracks().forEach((track) => track.stop());
//       setCameraStream(null);
//     }
//     setShowCameraPreview(false);
//   };

//   const renderCameraPreview = () => {
//     if (!showCameraPreview) return null;

//     return (
//       <div className="camera-preview-overlay" onClick={closeCamera}>
//         <div className="camera-preview-content" onClick={(e) => e.stopPropagation()}>
//           <div className="camera-video-wrapper">
//             <video ref={videoRef} autoPlay playsInline muted className="camera-preview-video" />
//             <div className="camera-guide-frame">
//               <div className="camera-guide-corners">
//                 <span className="corner tl"></span>
//                 <span className="corner tr"></span>
//                 <span className="corner bl"></span>
//                 <span className="corner br"></span>
//               </div>
//             </div>
//           </div>
//           <div className="camera-preview-actions">
//             <button className="camera-capture-btn" onClick={capturePhoto} disabled={photoSending}>
//               {photoSending ? "⏳ Sending..." : "📸 Capture"}
//             </button>
//             <button className="camera-close-btn" onClick={closeCamera}>✕ Close</button>
//           </div>
//         </div>
//       </div>
//     );
//   };

//   const handleSendPhoto = async () => {
//     if (!photoPreview) return;
//     setPhotoSending(true);
//     try {
//       const base64Data = photoPreview.split(",")[1];
//       const binaryString = atob(base64Data);
//       const bytes = new Uint8Array(binaryString.length);
//       for (let i = 0; i < binaryString.length; i++) {
//         bytes[i] = binaryString.charCodeAt(i);
//       }
//       const blob = new Blob([bytes], { type: "image/jpeg" });
//       const file = new File([blob], `photo_${Date.now()}.jpg`, { type: "image/jpeg" });
//       await sendMessageToAPI({ file });
//       setPhotoPreview(null);
//     } finally {
//       setPhotoSending(false);
//     }
//   };

//  const handleFileSelected = async (e) => {
//   const file = e.target.files?.[0];
//   if (!file || isSending || !selectedUser) return;

//   if (e.target === cameraInputRef.current) {
//     const reader = new FileReader();
//     reader.onload = (event) => {
//       setPhotoPreview(event.target?.result);
//     };
//     reader.readAsDataURL(file);
//   } else {
//     // Create temporary message with local preview
//     const tempFileMessage = {
//       id: `temp_file_${Date.now()}`,
//       text: file.name,
//       sender: "me",
//       senderRole: "counsellor",
//       time: new Date().toLocaleTimeString([], {
//         hour: "2-digit",
//         minute: "2-digit",
//       }),
//       fullTime: new Date().toISOString(),
//       contentType: file.type.startsWith("image/") ? "IMAGE" : "FILE",
//       attachmentUrl: URL.createObjectURL(file), // Local preview
//       attachmentName: file.name,
//       attachmentMimeType: file.type,
//       status: "sending",
//       isTemporary: true,
//       isCall: false,
//     };
//     setMessages((prev) => [...prev, tempFileMessage]);
//     setIsSending(true);
    
//     try {
//       const sentMsg = await sendMessageToAPI({ file });
      
//       // Remove temporary message and add the actual message from server
//       setMessages((prev) => {
//         const withoutTemp = prev.filter((msg) => !msg.isTemporary);
//         if (!sentMsg) return withoutTemp;
        
//         // Check if message already exists
//         const alreadyHas = withoutTemp.some(
//           (m) => m.messageId && sentMsg.messageId && m.messageId === sentMsg.messageId
//         );
//         if (alreadyHas) return withoutTemp;
        
//         // Create proper message with server data
//         return [
//           ...withoutTemp,
//           {
//             id: sentMsg._id || sentMsg.id || sentMsg.messageId,
//             _id: sentMsg._id || sentMsg.id,
//             messageId: sentMsg.messageId,
//             text: sentMsg.content || file.name,
//             sender: "me",
//             senderRole: "counsellor",
//             time: new Date(sentMsg.createdAt).toLocaleTimeString([], {
//               hour: "2-digit",
//               minute: "2-digit",
//             }),
//             fullTime: sentMsg.createdAt,
//             contentType: sentMsg.contentType || (file.type.startsWith("image/") ? "IMAGE" : "FILE"),
//             attachmentUrl: sentMsg.attachmentUrl || URL.createObjectURL(file),
//             attachmentName: sentMsg.attachmentName || file.name,
//             attachmentMimeType: sentMsg.attachmentMimeType || file.type,
//             isRead: sentMsg.isRead,
//             status: "sent",
//             isCall: false,
//           },
//         ];
//       });
      
//       // Save to localStorage
//       setOriginalMessages((prev) => {
//         const withoutTemp = prev.filter((msg) => !msg.isTemporary);
//         if (!sentMsg) return withoutTemp;
//         const alreadyHas = withoutTemp.some(
//           (m) => m.messageId && sentMsg.messageId && m.messageId === sentMsg.messageId
//         );
//         if (alreadyHas) return withoutTemp;
//         return [
//           ...withoutTemp,
//           {
//             id: sentMsg._id || sentMsg.id || sentMsg.messageId,
//             _id: sentMsg._id || sentMsg.id,
//             messageId: sentMsg.messageId,
//             text: sentMsg.content || file.name,
//             sender: "me",
//             senderRole: "counsellor",
//             time: new Date(sentMsg.createdAt).toLocaleTimeString([], {
//               hour: "2-digit",
//               minute: "2-digit",
//             }),
//             fullTime: sentMsg.createdAt,
//             contentType: sentMsg.contentType || (file.type.startsWith("image/") ? "IMAGE" : "FILE"),
//             attachmentUrl: sentMsg.attachmentUrl || URL.createObjectURL(file),
//             attachmentName: sentMsg.attachmentName || file.name,
//             attachmentMimeType: sentMsg.attachmentMimeType || file.type,
//             isRead: sentMsg.isRead,
//             status: "sent",
//             isCall: false,
//           },
//         ];
//       });
      
//     } catch (err) {
//       setMessages((prev) =>
//         prev.map((msg) =>
//           msg.id === tempFileMessage.id ? { ...msg, status: "error" } : msg
//         )
//       );
//       setError("Failed to send file");
//     } finally {
//       setIsSending(false);
//       e.target.value = "";
//     }
//   }
//   e.target.value = "";
// };
//   // ─── Call Functions ─────────────────────────────────────────────────────
//   const initiateStreamCall = async (requestedCallType = "video") => {
//     const normalizedMode = requestedCallType === "audio" || requestedCallType === "voice" ? "voice" : "video";
//     if (!selectedUser) {
//       setCallError("No user selected for call");
//       return;
//     }
//     const counselorId = getCounselorId();
//     const userId = getSelectedUserId();
//     if (!counselorId || !userId) {
//       setCallError("Missing user information");
//       return;
//     }
//     setIsInitiatingCall(true);
//     setCallError(null);
//     try {
//       const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
//       if (!token) throw new Error("Authentication token not found");
//       const requestBody = {
//         initiatorId: counselorId,
//         initiatorType: "counsellor",
//         receiverId: userId,
//         receiverType: "user",
//         callType: normalizedMode === "voice" ? "audio" : "video",
//       };
//       const response = await axios.post(
//         `${API_BASE_URL}/api/video/calls/initiate`,
//         requestBody,
//         {
//           headers: {
//             "Content-Type": "application/json",
//             Authorization: `Bearer ${token}`,
//           },
//         }
//       );
//       if (response.data && response.data.success) {
//         const callData = {
//           id: response.data.callData?.id,
//           callId: response.data.callId,
//           roomId: response.data.roomId,
//           name: selectedUser.name || USER_NAME,
//           type: normalizedMode,
//           callType: normalizedMode,
//           profilePic: getUserAvatarUrl() || getUserAvatarIcon(),
//           phoneNumber: selectedUser.phone || selectedUser.phoneNumber,
//           status: response.data.status || "ringing",
//           date: "Today",
//           time: new Date().toLocaleTimeString([], {
//             hour: "2-digit",
//             minute: "2-digit",
//           }),
//           apiCallData: response.data.callData,
//         };
//         setSelectedCall(callData);
//         setIsVideoModalOpen(true);
        
//         // Refresh call history after initiating
//         setTimeout(() => fetchCallHistory(), 2000);
//       } else {
//         throw new Error(response.data?.message || `Failed to initiate ${normalizedMode} call`);
//       }
//     } catch (error) {
//       console.error("Call initiation error:", error);
//       setCallError(error.response?.data?.message || error.message || "Failed to initiate call");
//     } finally {
//       setIsInitiatingCall(false);
//     }
//   };

//   const handleVideoCall = () => initiateStreamCall("video");
//   const handleVoiceCall = () => initiateStreamCall("audio");

//   const handleJoinIncomingCall = async (callId) => {
//     try {
//       const resolvedCallId = callId || incomingCallData?.callId || incomingCallData?.id || incomingCallData?._id;

//       if (!resolvedCallId) {
//         throw new Error("Missing callId for incoming call");
//       }

//       const token = localStorage.getItem("token") || localStorage.getItem("accessToken");

//       if (!COUNSELOR_ID) {
//         throw new Error("Counselor ID not found");
//       }

//       const response = await axios.put(
//         `${API_BASE_URL}/api/video/calls/${resolvedCallId}/accept`,
//         {
//           acceptorId: COUNSELOR_ID,
//           acceptorType: "counsellor",
//         },
//         {
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//         }
//       );

//       if (response.data && response.data.success) {
//         let detailedCall = null;
//         try {
//           const detailsResponse = await axios.get(
//             `${API_BASE_URL}/api/video/calls/${resolvedCallId}/details`,
//             {
//               params: {
//                 userId: COUNSELOR_ID,
//                 userType: "counsellor",
//               },
//               headers: {
//                 Authorization: `Bearer ${token}`,
//               },
//             }
//           );
//           detailedCall = detailsResponse.data?.call || null;
//         } catch (detailsError) {
//           console.warn("Could not fetch accepted call details:", detailsError);
//         }

//         const incomingType = String(incomingCallData.callType || detailedCall?.type || "video").toLowerCase();
//         const modalType = incomingType === "audio" ? "voice" : incomingType;

//         const remoteParticipant = detailedCall
//           ? String(detailedCall.initiator?.id) === String(COUNSELOR_ID)
//             ? detailedCall.receiver
//             : detailedCall.initiator
//           : null;
//         const remoteParticipantDisplay = getAnonymousUserDisplay({
//           ...incomingCallData,
//           ...(remoteParticipant || {}),
//         });

//         const callDataForModal = {
//           id: detailedCall?.id || resolvedCallId,
//           callId: resolvedCallId,
//           roomId: response.data.roomId || detailedCall?.roomId || incomingCallData.roomId,
//           name: remoteParticipant?.displayName || remoteParticipant?.fullName || incomingCallData.name,
//           type: modalType,
//           callType: modalType,
//           profilePic: remoteParticipantDisplay.avatarUrl || remoteParticipant?.profilePhoto || incomingCallData.avatar,
//           phoneNumber: remoteParticipant?.phoneNumber || remoteParticipant?.phone || "",
//           status: response.data.status || detailedCall?.status || "active",
//           date: "Today",
//           time: new Date().toLocaleTimeString([], {
//             hour: "2-digit",
//             minute: "2-digit",
//           }),
//           apiCallData: detailedCall,
//           initiator: detailedCall?.initiator,
//           receiver: detailedCall?.receiver,
//           currentUserId: COUNSELOR_ID,
//           currentUserType: "counsellor",
//           isIncoming: true,
//         };
//         setSelectedCall(callDataForModal);
//         setIsVideoModalOpen(true);
        
//         // Refresh call history after accepting
//         await fetchCallHistory();
        
//         return { success: true };
//       }
//       throw new Error("Failed to join call");
//     } catch (error) {
//       console.error("Error joining call:", error);
//       throw error;
//     }
//   };

//   const handleRejectIncomingCall = async (callId) => {
//     const resolvedCallId = callId || incomingCallData?.callId || incomingCallData?.id || incomingCallData?._id;

//     try {
//       if (!resolvedCallId) {
//         return false;
//       }

//       const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
//       await axios.put(
//         `${API_BASE_URL}/api/video/calls/${resolvedCallId}/reject`,
//         {
//           userId: COUNSELOR_ID,
//           reason: "declined",
//         },
//         {
//           headers: { Authorization: `Bearer ${token}` },
//         }
//       );
      
//       // Refresh call history after rejecting
//       await fetchCallHistory();
      
//       return true;
//     } catch (error) {
//       if (error?.response?.status === 404) {
//         try {
//           const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
//           await axios.post(
//             `${API_BASE_URL}/api/call/${resolvedCallId}/reject`,
//             { reason: "declined" },
//             {
//               headers: { Authorization: `Bearer ${token}` },
//             }
//           );
//           await fetchCallHistory();
//           return true;
//         } catch (fallbackError) {
//           console.error("Reject fallback failed:", fallbackError);
//         }
//       }
//       console.error("Error rejecting call:", error);
//       return false;
//     }
//   };

//   const handleEndIncomingCall = async (callId) => {
//     try {
//       const resolvedCallId = callId || selectedCall?.callId || incomingCallData?.callId || selectedCall?.id || incomingCallData?.id;

//       if (!resolvedCallId) {
//         return false;
//       }

//       const token = localStorage.getItem("token") || localStorage.getItem("accessToken");

//       await axios.put(
//         `${API_BASE_URL}/api/video/calls/${resolvedCallId}/end`,
//         {
//           userId: COUNSELOR_ID,
//           endedBy: "counsellor",
//         },
//         {
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//         }
//       );
      
//       // Refresh call history after ending
//       await fetchCallHistory();
      
//       return true;
//     } catch (error) {
//       return true;
//     }
//   };

//   // ─── Incoming Calls Polling ────────────────────────────────────────────
//   useEffect(() => {
//     let isMounted = true;
//     let intervalId = null;
//     const fetchIncomingCalls = async () => {
//       try {
//         const token = localStorage.getItem("token") || localStorage.getItem("accessToken");

//         if (!COUNSELOR_ID || !token || isVideoModalOpen) {
//           return;
//         }

//         const response = await axios.get(
//           `${API_BASE_URL}/api/video/calls/pending/${COUNSELOR_ID}`,
//           {
//             headers: { Authorization: `Bearer ${token}` },
//           }
//         );

//         if (!isMounted) return;

//         const callsList = response.data.pendingRequests || response.data.waitingCalls || response.data.calls || [];

//         const currentIncomingId = incomingCallData?.callId || incomingCallData?.id || incomingCallData?._id;
//         const stillWaiting = currentIncomingId
//           ? callsList.some((c) => (c.callId || c.id || c._id) === currentIncomingId)
//           : false;

//         if (showIncomingModal && currentIncomingId && !stillWaiting) {
//           setShowIncomingModal(false);
//           setIncomingCallData({
//             name: "",
//             avatar: "👤",
//             callId: "",
//             roomId: "",
//             callType: "video",
//           });
//           return;
//         }

//         if (response.data.success && callsList.length > 0) {
//           const waitingCall = callsList.find((call) => {
//             const normalizedStatus = String(call.status || "").toLowerCase();
//             return (
//               !normalizedStatus ||
//               normalizedStatus === "waiting" ||
//               normalizedStatus === "ringing" ||
//               normalizedStatus === "pending" ||
//               normalizedStatus === "requested"
//             );
//           }) || callsList[0];

//           if (!waitingCall || showIncomingModal) {
//             return;
//           }

//           const fromData = waitingCall.from || {};
//           const anonymousCaller = getAnonymousUserDisplay({
//             ...waitingCall,
//             ...fromData,
//           });
//           let displayName = "Anonymous User";
//           if (anonymousCaller.name) displayName = anonymousCaller.name;
//           else if (fromData.isAnonymous) displayName = fromData.isAnonymous;
//           else if (fromData.displayName) displayName = fromData.displayName;
//           else if (fromData.fullName) displayName = fromData.fullName;
//           else if (fromData.name) displayName = fromData.name;
//           setIncomingCallData({
//             callId: waitingCall.callId || waitingCall.id || waitingCall._id,
//             id: waitingCall.id || waitingCall.callId || waitingCall._id || "",
//             _id: waitingCall._id || waitingCall.callId || waitingCall.id || "",
//             roomId: waitingCall.roomId || waitingCall.callId || waitingCall.id,
//             name: displayName,
//             avatar: anonymousCaller.avatarUrl || anonymousCaller.avatar,
//             callType: waitingCall.callType || "video",
//             from: fromData,
//             requestMessage: waitingCall.requestMessage || `Incoming ${waitingCall.callType || "video"} call...`,
//           });
//           setShowIncomingModal(true);
//         } else if (showIncomingModal) {
//           setShowIncomingModal(false);
//           setIncomingCallData({
//             name: "",
//             avatar: "👤",
//             callId: "",
//             roomId: "",
//             callType: "video",
//           });
//         }
//       } catch (error) {
//         console.error("Error polling for calls:", error);
//       }
//     };
//     intervalId = setInterval(fetchIncomingCalls, 5000);
//     return () => {
//       isMounted = false;
//       if (intervalId) clearInterval(intervalId);
//     };
//   }, [manageIncomingCalls, showIncomingModal, COUNSELOR_ID, isVideoModalOpen, incomingCallData?.callId]);

//   useEffect(() => {
//     if (showIncomingModal && !isVideoModalOpen) {
//       void startRinging();
//       return;
//     }
//     stopRinging();
//   }, [showIncomingModal, isVideoModalOpen, startRinging, stopRinging]);

//   useEffect(() => {
//     return () => {
//       stopRinging();
//     };
//   }, [stopRinging]);

//   const handleCloseModal = () => {
//     setIsVideoModalOpen(false);
//     setSelectedCall(null);
//     setCallError(null);
//   };
//   const handleBack = () => navigate("/counselor-dashboard", { state: { selectedTab: "messages" } });
//   const getAvatarIcon = (gender) => {
//     if (gender === "male") return "👨";
//     if (gender === "female") return "👩";
//     return "👤";
//   };
//   const getUserAvatarIcon = () => userDetails.avatar || getAvatarIcon(userDetails.gender);

//   const getUserAvatarUrl = () => {
//     if (typeof userDetails.avatarUrl === "string" && userDetails.avatarUrl.trim()) {
//       return normalizeProfileImage(userDetails.avatarUrl, API_BASE_URL);
//     }
//     return null;
//   };

//   // ─── Scroll Functions ──────────────────────────────────────────────────
//   const handleScroll = useCallback(() => {
//     if (!messagesContainerRef.current) return;
//     const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
//     const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
//     setShouldScrollToBottom(isNearBottom);
//   }, []);

//   useEffect(() => {
//     const container = messagesContainerRef.current;
//     if (container) {
//       container.addEventListener("scroll", handleScroll);
//       return () => container.removeEventListener("scroll", handleScroll);
//     }
//   }, [handleScroll]);

//   const scrollToBottom = useCallback((behavior = "smooth", force = false) => {
//     if (messagesEndRef.current && (shouldScrollToBottom || force)) {
//       messagesEndRef.current.scrollIntoView({ behavior });
//     }
//   }, [shouldScrollToBottom]);

//   // Scroll to bottom when new items arrive
//   useEffect(() => {
//     const mergedItems = getMergedTimeline();
//     if (mergedItems.length === 0) return;

//     if (isInitialLoadRef.current) {
//       const timer = setTimeout(() => {
//         scrollToBottom("auto", true);
//         isInitialLoadRef.current = false;
//       }, 50);
//       return () => clearTimeout(timer);
//     } else if (shouldScrollToBottom) {
//       scrollToBottom("smooth");
//     }
//   }, [messages, callHistory, scrollToBottom, shouldScrollToBottom, getMergedTimeline]);

//   // ─── Initialize Chat ──────────────────────────────────────────────────
//   useEffect(() => {
//     if (selectedUser && COUNSELOR_ID) {
//       fetchMessagesFromAPI();
//     }
//   }, [selectedUser, chatId, COUNSELOR_ID]);

//   useEffect(() => {
//     if (callError) {
//       const timer = setTimeout(() => setCallError(null), 5000);
//       return () => clearTimeout(timer);
//     }
//   }, [callError]);

//   // ─── Socket Connection ──────────────────────────────────────────────────
//   useEffect(() => {
//     const apiChatId = chatId;
//     if (!apiChatId || !selectedUser) return;

//     let mounted = true;

//     const onNewMessage = (messageData) => {
//       if (!mounted) return;
//       if (
//         messageData.senderRole === "counsellor" &&
//         String(messageData.senderId) === String(COUNSELOR_ID)
//       ) {
//         setMessages((prev) => {
//           const withoutTemp = prev.filter((msg) => !msg.isTemporary);
//           const alreadyHas = withoutTemp.some(
//             (msg) => msg.messageId && messageData.messageId && msg.messageId === messageData.messageId
//           );
//           if (alreadyHas) return withoutTemp;
//           return [
//             ...withoutTemp,
//             {
//               id: messageData._id || messageData.id || messageData.messageId,
//               _id: messageData._id || messageData.id,
//               messageId: messageData.messageId,
//               text: messageData.content,
//               sender: "me",
//               senderRole: "counsellor",
//               time: new Date(messageData.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
//               fullTime: messageData.createdAt,
//               contentType: messageData.contentType,
//               isRead: messageData.isRead,
//               status: "sent",
//               isCall: false,
//             },
//           ];
//         });
//         return;
//       }
//       const transformedMessage = {
//         id: messageData._id || messageData.id || messageData.messageId,
//         _id: messageData._id || messageData.id,
//         messageId: messageData.messageId,
//         text: messageData.content,
//         sender: "user",
//         senderRole: messageData.senderRole,
//         time: new Date(messageData.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
//         fullTime: messageData.createdAt,
//         contentType: messageData.contentType,
//         isRead: messageData.isRead,
//         status: "sent",
//         isCall: false,
//       };
//       setOriginalMessages((prev) => {
//         const isDuplicate = prev.some(
//           (msg) => msg.messageId && messageData.messageId && msg.messageId === messageData.messageId
//         );
//         if (isDuplicate) return prev;
//         return [...prev, transformedMessage];
//       });

//       setMessages((prev) => {
//         const isDuplicate = prev.some(
//           (msg) => msg.messageId && messageData.messageId && msg.messageId === messageData.messageId
//         );
//         if (isDuplicate) return prev;
//         return [...prev, transformedMessage];
//       });
//     };

//     const onTyping = ({ userRole, isTyping: typing }) => {
//       if (!mounted) return;
//       if (userRole === "user") setRemoteIsTyping(typing);
//     };

//     const onMessagesRead = () => {
//       if (!mounted) return;
//       setMessages((prev) => prev.map((msg) => msg.sender === "me" ? { ...msg, isRead: true } : msg));
//     };

//     const onPresenceUpdate = (payload = {}) => {
//       const presenceUserId = getPresenceUserId(payload);
//       if (!mounted || String(presenceUserId) !== String(USER_ID)) return;
//       const presence = getPresence(payload);
//       setRemotePresence((prev) => ({
//         isOnline: presence.isOnline,
//         lastSeen: resolveOfflineLastSeen(presence, prev.lastSeen),
//       }));
//     };

//     const onCallRejected = (payload) => {
//       if (!mounted) return;
//       const declinedBy = payload?.by ? ` by ${payload.by}` : "";
//       setCallError(`Call was declined${declinedBy}.`);
//       setIsVideoModalOpen(false);
//       setSelectedCall(null);
//       setShowIncomingModal(false);
//       fetchCallHistory();
//     };

//     const onCallStatusUpdate = ({ status }) => {
//       if (!mounted) return;
//       const normalizedStatus = String(status || "").toLowerCase();
//       if (normalizedStatus === "rejected" || normalizedStatus === "ended" || normalizedStatus === "cancelled" || normalizedStatus === "canceled" || normalizedStatus === "expired") {
//         setIsVideoModalOpen(false);
//         setSelectedCall(null);
//         setShowIncomingModal(false);
//         fetchCallHistory();
//       }
//     };

//     const onConnectError = (err) => {
//       console.error("Chat socket connection error:", err.message);
//     };

//     socketService.connect().then((socket) => {
//       if (!mounted) return;
//       chatSocketRef.current = socket;
//       socket.emit("join-chat", { chatId: apiChatId });
//       socket.on("new-message", onNewMessage);
//       socket.on("user-typing", onTyping);
//       socket.on("messages-read", onMessagesRead);
//       socket.on("presence-update", onPresenceUpdate);
//       socket.on("call_rejected", onCallRejected);
//       socket.on("call-status-update", onCallStatusUpdate);
//       socket.on("connect_error", onConnectError);
//     }).catch((err) => {
//       console.error("[SMSInput] Socket connect failed:", err.message);
//     });

//     return () => {
//       mounted = false;
//       const socket = chatSocketRef.current;
//       if (socket) {
//         socket.off("new-message", onNewMessage);
//         socket.off("user-typing", onTyping);
//         socket.off("messages-read", onMessagesRead);
//         socket.off("presence-update", onPresenceUpdate);
//         socket.off("call_rejected", onCallRejected);
//         socket.off("call-status-update", onCallStatusUpdate);
//         socket.off("connect_error", onConnectError);
//       }
//       chatSocketRef.current = null;
//     };
//   }, [chatId, selectedUser, COUNSELOR_ID, USER_ID]);

//   // ─── Render Call Item ──────────────────────────────────────────────────
//  // SMSInput.jsx - Updated with WhatsApp-style Call Display
// // ... (previous imports and code remain same until renderCallItem function)

//   // ─── Render Call Item (WhatsApp-style) ──────────────────────────────────
//   const renderCallItem = (call) => {
//     const isOutgoing = call.direction === "outgoing";
//     const callIcon = call.type === "video" ? "📹" : "📞";
    
//     // WhatsApp-style status text and icon
//     let statusText = "";
//     let statusIcon = "";
//     let statusColor = "#667781";
    
//     if (call.status === "completed" || call.status === "active") {
//       if (isOutgoing) {
//         statusText = "Call ended";
//         statusIcon = "📞";
//         statusColor = "#667781";
//       } else {
//         statusText = "Call ended";
//         statusIcon = "📞";
//         statusColor = "#667781";
//       }
//     } else if (call.status === "missed") {
//       if (isOutgoing) {
//         statusText = "Cancelled";
//         statusIcon = "📞";
//         statusColor = "#d32f2f";
//       } else {
//         statusText = "Missed";
//         statusIcon = "❌";
//         statusColor = "#d32f2f";
//       }
//     } else if (call.status === "rejected") {
//       if (isOutgoing) {
//         statusText = "Cancelled";
//         statusIcon = "📞";
//         statusColor = "#667781";
//       } else {
//         statusText = "Declined";
//         statusIcon = "📞";
//         statusColor = "#667781";
//       }
//     } else if (call.status === "cancelled" || call.status === "canceled") {
//       statusText = "Cancelled";
//       statusIcon = "📞";
//       statusColor = "#667781";
//     } else if (call.status === "ringing" || call.status === "waiting" || call.status === "pending" || call.status === "requested") {
//       statusText = "Calling...";
//       statusIcon = "⏳";
//       statusColor = "#f57c00";
//     } else {
//       statusText = call.status || "Call";
//       statusIcon = "📞";
//       statusColor = "#667781";
//     }

//     // Duration text
//     let durationText = "";
//     if (call.duration && call.duration > 0) {
//       const mins = Math.floor(call.duration / 60);
//       const secs = call.duration % 60;
//       if (mins > 0) {
//         durationText = ` (${mins}m ${secs}s)`;
//       } else {
//         durationText = ` (${secs}s)`;
//       }
//     }

//     return (
//       <div className={`smsinput-message ${isOutgoing ? "sent" : "received"}`}>
//         <div className="message-bubble call-item" style={{ 
//           background: isOutgoing ? "#d9fdd3" : "#ffffff",
//           border: `1px solid ${isOutgoing ? "#25d366" : "#e9edef"}`,
//           borderRadius: "8px",
//           padding: "8px 12px",
//           maxWidth: "300px",
//           marginLeft: isOutgoing ? "auto" : "0",
//           marginRight: isOutgoing ? "0" : "auto",
//         }}>
//           <div className="call-item-content" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
//             <span style={{ fontSize: "16px" }}>{callIcon}</span>
//             <div className="call-info" style={{ flex: 1 }}>
//               <div style={{ fontWeight: "500", fontSize: "14px", color: "#111b21" }}>
//                 {isOutgoing ? "Outgoing" : "Incoming"} {call.type} call
//               </div>
//               <div style={{ 
//                 display: "flex", 
//                 alignItems: "center", 
//                 gap: "4px",
//                 fontSize: "12px",
//                 color: statusColor
//               }}>
//                 <span>{statusIcon}</span>
//                 <span>{statusText}</span>
//                 {durationText && <span>{durationText}</span>}
//               </div>
//             </div>
//             <span className="message-time" style={{ 
//               fontSize: "11px", 
//               color: "#667781",
//               alignSelf: "flex-end"
//             }}>
//               {call.time}
//             </span>
//           </div>
//         </div>
//       </div>
//     );
//   };

//   // ─── Rest of the code remains the same until render ──────────────────

//   const renderMessageStatus = (message) => {
//     if (message.sender !== "me") return null;
//     switch (message.status) {
//       case "sending":
//         return <span className="msg-status sending">⌛</span>;
//       case "error":
//         return <span className="msg-status error">⚠️</span>;
//       default:
//         return null;
//     }
//   };

//   if (!selectedUser) {
//     return (
//       <div className="smsinput-container no-user">
//         <div className="smsinput-empty-state">
//           <span className="empty-icon">💬</span>
//           <h3>No user selected</h3>
//           <p>Please select a user from the list to start messaging</p>
//           <button className="back-to-list-btn" onClick={handleBack}>← Back to SMS List</button>
//         </div>
//       </div>
//     );
//   }

//   // ─── Render ──────────────────────────────────────────────────────────
//   const mergedTimeline = getMergedTimeline();

//   return (
//     <div className="smsinput-container">
//       {/* Header */}
//       <div className="smsinput-header">
//         <div className="header-left">
//           <button className="back-button" onClick={handleBack} title="Back to SMS List">
//             <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
//               <path d="M20 11H7.83L13.42 5.41L12 4L4 12L12 20L13.41 18.59L7.83 13H20V11Z" fill="currentColor" />
//             </svg>
//           </button>
//           <div className="smsinput-user-info">
//             <div className="smsinput-user-avatar">
//               {getUserAvatarUrl() ? (
//                 <ParticipantPhoto src={getUserAvatarUrl()} name={USER_NAME} className="smsinput-user-avatar-img" fallback={<span className="avatar-icon">{getUserAvatarIcon()}</span>} />
//               ) : (
//                 <span className="avatar-icon">{getUserAvatarIcon()}</span>
//               )}
//               <span className={`status-dot ${remoteStatusClass}`}></span>
//             </div>
//             <div className="smsinput-user-details">
//               <h3>{USER_NAME}</h3>
//               <p className="smsinput-user-status">{remotePresenceText}</p>
//             </div>
//           </div>
//         </div>
//         <div className="smsinput-call-buttons">
//           <button
//             className={`sms-call-btn sms-voice-call-btn ${isInitiatingCall ? "loading" : ""}`}
//             onClick={handleVoiceCall}
//             disabled={isInitiatingCall}
//             title="Voice call"
//             aria-label="Voice call"
//           >
//             <span className="call-icon" aria-hidden="true">
//               {isInitiatingCall ? <FaSpinner className="spinning" /> : <FaPhoneAlt />}
//             </span>
//           </button>
//           <button
//             className={`sms-call-btn sms-video-call-btn ${isInitiatingCall ? "loading" : ""}`}
//             onClick={handleVideoCall}
//             disabled={isInitiatingCall}
//             title="Video call"
//             aria-label="Video call"
//           >
//             <span className="call-icon" aria-hidden="true">
//               {isInitiatingCall ? <FaSpinner className="spinning" /> : <FaVideo />}
//             </span>
//           </button>
//         </div>
//       </div>

//       {/* Error Banner */}
//       {callError && (
//         <div className="sms-call-error-banner">
//           <span className="error-icon">⚠️</span>
//           <span className="error-text">{callError}</span>
//           <button className="error-close" onClick={() => setCallError(null)}>✕</button>
//         </div>
//       )}

//       {/* Messages Area - Using merged timeline */}
//       <div className="smsinput-messages" ref={messagesContainerRef}>
//         {isLoadingMessages && mergedTimeline.length === 0 ? (
//           <div className="sms-loading-messages">
//             <div className="sms-loading-spinner"></div>
//             <p>Loading messages...</p>
//           </div>
//         ) : error && mergedTimeline.length === 0 ? (
//           <div className="sms-error-message">
//             <span className="error-icon">⚠️</span>
//             <p>{error}</p>
//             <button onClick={fetchMessagesFromAPI} className="retry-btn">Retry</button>
//           </div>
//         ) : mergedTimeline.length === 0 ? (
//           <div className="sms-empty-messages">
//             <span className="empty-messages-icon">💬</span>
//             <p>No messages or calls yet</p>
//             <p className="empty-messages-subtext">Start a conversation by sending a message</p>
//           </div>
//         ) : (
//           mergedTimeline.map((item, index) => (
//             <React.Fragment key={item.id || `item_${index}`}>
//               {getMessageDayKey(item) !== getMessageDayKey(mergedTimeline[index - 1]) && formatMessageDay(item) && (
//                 <div className="sms-chat-date-separator">{formatMessageDay(item)}</div>
//               )}
              
//               {item.isCall ? (
//                 renderCallItem(item)
//               ) : (
//                 <div className={`smsinput-message ${item.sender === "me" ? "sent" : "received"}`}>
//                   <div className="message-bubble">
//                     <button
//                       type="button"
//                       className="sms-message-menu-btn"
//                       onClick={() => toggleMessageMenu(item)}
//                       disabled={String(deletingMessageId) === String(getMessageIdentifier(item))}
//                       title="Message options"
//                       aria-label="Message options"
//                     >
//                       <FaChevronDown />
//                     </button>
//                     {String(openMessageMenuId) === String(getMessageIdentifier(item)) && (
//                       <div className="sms-message-options-menu">
//                         <button
//                           type="button"
//                           className="sms-message-options-item delete"
//                           onClick={() => handleDeleteMessage(item)}
//                           disabled={String(deletingMessageId) === String(getMessageIdentifier(item))}
//                         >
//                           Delete
//                         </button>
//                       </div>
//                     )}
//                     {(item.contentType === "IMAGE" || item.attachmentMimeType?.startsWith("image/")) && item.attachmentUrl ? (
//                       <>
//                         <img src={item.attachmentUrl} alt={item.attachmentName || "Shared image"} className="sms-attachment-image" />
//                         <a href={item.attachmentUrl} target="_blank" rel="noreferrer" className="sms-attachment-link">
//                           {item.attachmentName || "Open image"}
//                         </a>
//                         {item.text && <div className="message-text"><TranslatedMessage text={item.text} translate={translate} lang={lang} /></div>}
//                       </>
//                     ) : item.contentType === "FILE" && item.attachmentUrl ? (
//                       <>
//                         <a href={item.attachmentUrl} target="_blank" rel="noreferrer" className="sms-attachment-link">
//                           {item.attachmentName || item.text || "Open attachment"}
//                         </a>
//                         {item.text && <div className="message-text"><TranslatedMessage text={item.text} translate={translate} lang={lang} /></div>}
//                       </>
//                     ) : (
//                       <div className="message-text"><TranslatedMessage text={item.text} translate={translate} lang={lang} /></div>
//                     )}
//                     <div className="message-footer">
//                       <span className="message-time">{item.time}</span>
//                       {renderMessageStatus(item)}
//                     </div>
//                   </div>
//                 </div>
//               )}
//             </React.Fragment>
//           ))
//         )}
//         {remoteIsTyping && (
//           <div className="smsinput-message received">
//             <div className="message-bubble typing-bubble">
//               <div className="typing-dots">
//                 <span></span>
//                 <span></span>
//                 <span></span>
//               </div>
//             </div>
//           </div>
//         )}
//         <div ref={messagesEndRef} />
//       </div>

//       {/* Input Form */}
//       <form className="smsinput-form" onSubmit={handleSendMessage}>
//         <div className="smsinput-input-wrapper">
//           <input ref={fileInputRef} type="file" style={{ display: "none" }} onChange={handleFileSelected} />
//           <input ref={cameraInputRef} type="file" capture="environment" style={{ display: "none" }} onChange={handleFileSelected} />
//           <button type="button" className="attach-btn" title="Attach file" disabled={isSending} onClick={handleFileAttachClick}>📎</button>
//           <button type="button" className="camera-btn" title="Take photo" disabled={isSending} onClick={handleCameraClick}>📷</button>
//           <input
//             type="text"
//             ref={messageInputRef}
//             className="smsinput-input"
//             placeholder={isSending ? "Sending..." : "Type your message..."}
//             value={message}
//             onChange={(e) => setMessage(e.target.value)}
//             onKeyDown={handleInputKeyDown}
//             disabled={isSending}
//           />
//           <button
//             type="submit"
//             className={`send-btn ${message.trim() && !isSending ? "active" : ""}`}
//             disabled={!message.trim() || isSending}
//           >
//             {isSending ? "Sending..." : "Send"}
//           </button>
//         </div>
//       </form>

//       {/* Call Modals */}
//       <VideoCallModal
//         isOpen={isVideoModalOpen}
//         onClose={handleCloseModal}
//         callData={selectedCall}
//         callMode={selectedCall?.callType || selectedCall?.type || "video"}
//         currentUser={{ id: COUNSELOR_ID, role: "counsellor" }}
//         onEndCall={handleEndIncomingCall}
//       />

//       <IncomingCallModal
//         isOpen={showIncomingModal}
//         onClose={() => setShowIncomingModal(false)}
//         callType={incomingCallData.callType}
//         callerName={incomingCallData.name}
//         callerImage={incomingCallData.avatar}
//         callData={incomingCallData}
//         onAccept={handleJoinIncomingCall}
//         onReject={handleRejectIncomingCall}
//         fallbackName="Anonymous User"
//       />

//       {renderCameraPreview()}

//       <PhotoPreviewModal
//         isOpen={!!photoPreview}
//         photoSrc={photoPreview}
//         onSend={handleSendPhoto}
//         onCancel={() => setPhotoPreview(null)}
//         loading={photoSending}
//       />
//     </div>
//   );
// };

// export default SMSInput;



// SMSInput.jsx - Complete Fixed Version
import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { FaEllipsisV, FaPaperPlane, FaPaperclip, FaPhoneAlt, FaSpinner, FaTrashAlt, FaVideo, FaCamera, FaPrescriptionBottleAlt, FaPlus, FaSearch, FaTimes } from "react-icons/fa";
import "./SMSInput.css";
import { API_BASE_URL } from "../../../../axiosConfig";
import socketService from "../../../../services/socketService";
import VideoCallModal from "../../../UserDashboard/Tab/CallModal/VideoCallModal";
import PhotoPreviewModal from "../../../common/PhotoPreviewModal/PhotoPreviewModal";
import useRingtone from "../../../../hooks/useRingtone";
import IncomingCallModal from "../../../common/IncomingCallModal/IncomingCallModal";
import { useCounselorTranslation, useCounselorApiTranslation } from "../../../../i18n/LanguageContext";
import {
  formatPresenceText,
  getPresence,
  getPresenceUserId,
  resolveOfflineLastSeen,
} from "../../../../utils/presence";
import {
  getAnonymousUserAvatarUrl,
  getAnonymousUserDisplay,
} from "../../../../utils/anonymousUser";
import TranslatedMessage from "../../../common/TranslatedMessage";
import SessionBar from "../../../common/session/SessionBar";
import { areCallsClosed } from "../../../common/session/sessionState";
import useConsultationSession from "../../../common/session/useConsultationSession";
import { getCallHistoryTone } from "../../../common/callHistoryStyle";
import { logoHorizontal } from "../../../../assets/brandAssets";

const SMSInput = ({ manageIncomingCalls = true, embeddedUser = null, embeddedChatId = null, onEmbeddedBack = null }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { t, lang } = useCounselorTranslation();
  const { translate } = useCounselorApiTranslation();
  const [message, setMessage] = useState("");
  const [psychiatrists, setPsychiatrists] = useState([]);
  const [mentionQuery, setMentionQuery] = useState(null);
  const [activeMentionIndex, setActiveMentionIndex] = useState(0);
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const messageInputRef = useRef(null);
  const chatSocketRef = useRef(null);
  const [remoteIsTyping, setRemoteIsTyping] = useState(false);
  const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);
  const isInitialLoadRef = useRef(true);

  // Call modal states
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [selectedCall, setSelectedCall] = useState(null);
  const [isInitiatingCall, setIsInitiatingCall] = useState(false);
  const [initiatingCallType, setInitiatingCallType] = useState(null);
  const [callError, setCallError] = useState(null);

  // Receiving Call States
  const [showIncomingModal, setShowIncomingModal] = useState(false);
  const [incomingCallData, setIncomingCallData] = useState({
    name: "",
    avatar: "👤",
    callId: "",
    roomId: "",
    callType: "video",
  });
  const { startRinging, stopRinging } = useRingtone();

  // Message states
  const [messages, setMessages] = useState([]);
  const [callHistory, setCallHistory] = useState([]);
  const [originalMessages, setOriginalMessages] = useState([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState(null);
  const [chatStatus, setChatStatus] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [photoSending, setPhotoSending] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState(null);
  const [deletingCallId, setDeletingCallId] = useState(null);
  const [cameraStream, setCameraStream] = useState(null);
  const [showCameraPreview, setShowCameraPreview] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [showChatSearch, setShowChatSearch] = useState(false);
  const [chatSearch, setChatSearch] = useState("");
  const [blockedByUser, setBlockedByUser] = useState(false);
  const [blockedByCounselor, setBlockedByCounselor] = useState(false);
  const chatBlocked = blockedByUser || blockedByCounselor;
  const [showPrescriptionModal, setShowPrescriptionModal] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [signatureMode, setSignatureMode] = useState("draw");
  const [isDrawingSignature, setIsDrawingSignature] = useState(false);
  const [prescription, setPrescription] = useState({
    medicines: [{ medicine: "", dosage: "", timeOfDay: [], timing: "", duration: "" }],
    problem: "",
    instructions: "",
  });
  const videoRef = useRef(null);
  const optionsRef = useRef(null);
  const signatureCanvasRef = useRef(null);

  const clearSignatureCanvas = useCallback(() => {
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    setSignatureDataUrl("");
  }, []);

  useEffect(() => {
    if (!showPrescriptionModal) return;
    const canvas = signatureCanvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const refreshCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(rect.width * ratio));
      canvas.height = Math.max(1, Math.round(rect.height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.lineCap = "round";
      context.lineJoin = "round";
      context.lineWidth = 2.5;
      context.strokeStyle = "#0f172a";
      context.clearRect(0, 0, rect.width, rect.height);
    };
    refreshCanvasSize();
    const resizeObserver = new ResizeObserver(() => refreshCanvasSize());
    resizeObserver.observe(canvas);
    return () => resizeObserver.disconnect();
  }, [showPrescriptionModal]);

  const handleSignaturePointerDown = (event) => {
    const canvas = signatureCanvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x, y);
    context.stroke();
    setIsDrawingSignature(true);
  };

  const handleSignaturePointerMove = (event) => {
    if (!isDrawingSignature) return;
    const canvas = signatureCanvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    context.lineTo(x, y);
    context.stroke();
  };

  const handleSignaturePointerEnd = () => {
    if (!isDrawingSignature) return;
    setIsDrawingSignature(false);
    const canvas = signatureCanvasRef.current;
    if (canvas) {
      setSignatureDataUrl(canvas.toDataURL("image/png"));
    }
  };

  const handleSignatureUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setSignatureDataUrl(String(reader.result || ""));
      setSignatureMode("draw");
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  useEffect(() => {
    let mounted = true;
    const loadPsychiatrists = async () => {
      try {
        const token = localStorage.getItem("counselorToken") || localStorage.getItem("token");
        const response = await axios.get(`${API_BASE_URL}/api/auth/counsellors`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const list = response.data?.counsellors || response.data?.counselors || [];
        // Keep @ suggestions identical to the Psychiatrist directory: only
        // profiles whose specialization is explicitly psychiatric belong here.
        const uniqueProfessionals = Array.from(
          new Map(
            list
              .filter((person) => person && (person._id || person.id))
              .map((person) => [String(person._id || person.id), person]),
          ).values(),
        ).filter((person) => {
          const values = [
            person.specialization,
            person.specializations,
            person.speciality,
            person.specialty,
          ].flatMap((value) => {
            if (Array.isArray(value)) return value;
            if (typeof value === "string") return value.split(",");
            return [];
          });
          return values.some((value) => /\bpsychiatr(?:ist|y|ic)\b/i.test(String(value).trim()));
        });
        if (mounted) setPsychiatrists(uniqueProfessionals);
      } catch (requestError) {
        console.error("Unable to load psychiatrist mentions:", requestError);
        if (mounted) setPsychiatrists([]);
      }
    };
    void loadPsychiatrists();
    return () => { mounted = false; };
  }, []);

  const mentionSuggestions = useMemo(() => {
    if (mentionQuery === null) return [];
    const query = mentionQuery.trim().toLowerCase();
    return psychiatrists
      .filter((person) => {
        const name = person.fullName || person.name || "";
        const specialization = Array.isArray(person.specialization)
          ? person.specialization.join(" ")
          : person.specialization || "";
        return !query || `${name} ${specialization}`.toLowerCase().includes(query);
      })
      .slice(0, 50);
  }, [mentionQuery, psychiatrists]);

  const updateMentionQuery = (value, caretPosition = value.length) => {
    const textBeforeCaret = value.slice(0, caretPosition);
    const match = textBeforeCaret.match(/(?:^|\s)@([^@\n]*)$/);
    setMentionQuery(match ? match[1] : null);
    setActiveMentionIndex(0);
  };

  const selectPsychiatristMention = (person) => {
    const name = String(person.fullName || person.name || "").trim();
    if (!name) return;
    const input = messageInputRef.current;
    const caretPosition = input?.selectionStart ?? message.length;
    const textBeforeCaret = message.slice(0, caretPosition);
    const atIndex = textBeforeCaret.lastIndexOf("@");
    if (atIndex < 0) return;
    const nextMessage = `${message.slice(0, atIndex)}@${name} ${message.slice(caretPosition)}`;
    const nextCaretPosition = atIndex + name.length + 2;
    setMessage(nextMessage);
    setMentionQuery(null);
    setActiveMentionIndex(0);
    window.requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(nextCaretPosition, nextCaretPosition);
    });
  };

  const handleSessionExpired = () => {
    localStorage.clear();
    sessionStorage.clear();
    navigate("/login", {
      replace: true,
      state: {
        reason: "session-expired",
        message: "You were logged out because your account was used on another device.",
      },
    });
  };

  const selectedUser = embeddedUser || location.state?.selectedUser;
  const chatId = embeddedChatId || location.state?.chatId;
  useEffect(() => {
    setShowChatSearch(false);
    setChatSearch("");
  }, [chatId, embeddedUser?.id, embeddedUser?._id]);
  const selectedUserPresence = getPresence(selectedUser || {});
  const [remotePresence, setRemotePresence] = useState({
    isOnline: selectedUserPresence.isOnline,
    lastSeen: selectedUserPresence.lastSeen,
  });

  const getCurrentCounselor = () => {
    let counselorData = null;
    const storedCounselor = localStorage.getItem("counselor");
    if (storedCounselor) {
      try {
        counselorData = JSON.parse(storedCounselor);
      } catch (e) {}
    }
    if (!counselorData) {
      const sessionCounselor = sessionStorage.getItem("counselor");
      if (sessionCounselor) {
        try {
          counselorData = JSON.parse(sessionCounselor);
        } catch (e) {}
      }
    }
    if (!counselorData) {
      const userData = localStorage.getItem("user") || localStorage.getItem("userData");
      if (userData) {
        try {
          const user = JSON.parse(userData);
          if (user.role === "counselor" || isProfessionalRole(user.role) || user.userType === "counselor") {
            counselorData = user;
          }
        } catch (e) {}
      }
    }
    return counselorData;
  };

  const getCounselorId = () => {
    if (currentCounselor) {
      if (currentCounselor._id) return currentCounselor._id;
      if (currentCounselor.id) return currentCounselor.id;
      if (currentCounselor.counselorId) return currentCounselor.counselorId;
    }
    const storedId = localStorage.getItem("counselorId") || localStorage.getItem("counsellorId");
    if (storedId) return storedId;
    const sessionId = sessionStorage.getItem("counselorId") || sessionStorage.getItem("counsellorId");
    if (sessionId) return sessionId;
    return "69c679b6e0e8f0800ff08fd1";
  };

  const currentCounselor = getCurrentCounselor();
  const COUNSELOR_ID = getCounselorId();
  const COUNSELOR_NAME = currentCounselor?.name || currentCounselor?.fullName || "Counselor";
  const counselorSpecialities = [
    currentCounselor?.specialization,
    currentCounselor?.specializations,
    currentCounselor?.speciality,
    currentCounselor?.specialty,
    currentCounselor?.profession,
    currentCounselor?.designation,
  ]
    .flat(Infinity)
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const canPrescribe = /psychiatrist|psychiatry/.test(counselorSpecialities);

  const getSelectedUserId = () => {
    if (!selectedUser) return null;
    return (
      selectedUser.receiverId ||
      selectedUser._id ||
      selectedUser.id ||
      selectedUser.userId ||
      selectedUser.user_id ||
      selectedUser.user?._id ||
      selectedUser.user?.id ||
      selectedUser.user?.userId ||
      selectedUser.otherParty?._id ||
      selectedUser.otherParty?.id ||
      null
    );
  };

  const { session } = useConsultationSession(getSelectedUserId());
  // Only a known closed session blocks the conversation.
  const callsClosed = areCallsClosed(session);
  const sessionClosed = Boolean(session) && !session.open && session.status !== "pending";
  const composerLocked = chatBlocked || sessionClosed;

  const getUserDetails = () => {
    const id = getSelectedUserId();
    const anonymousDisplay = getAnonymousUserDisplay(selectedUser || {});
    const selectedAvatarUrl = getAnonymousUserAvatarUrl(selectedUser || {});
    return {
      id,
      name: selectedUser?.name || selectedUser?.fullName || selectedUser?.user?.name || selectedUser?.otherParty?.name || "User",
      gender: selectedUser?.gender || selectedUser?.user?.gender || selectedUser?.otherParty?.gender,
      phone: selectedUser?.phone || selectedUser?.phoneNumber || selectedUser?.user?.phone || selectedUser?.otherParty?.phone,
      email: selectedUser?.email || selectedUser?.user?.email || selectedUser?.otherParty?.email,
      avatar: anonymousDisplay.avatar || selectedUser?.avatar || selectedUser?.user?.avatar || selectedUser?.otherParty?.avatar,
      avatarUrl: selectedAvatarUrl || anonymousDisplay.avatarUrl || selectedUser?.avatarUrl || selectedUser?.anonymousAvatarUrl || selectedUser?.profilePhoto?.url || selectedUser?.profilePhoto || selectedUser?.profilePic || selectedUser?.avatarImage || selectedUser?.user?.avatarUrl || selectedUser?.user?.anonymousAvatarUrl || selectedUser?.user?.profilePhoto?.url || selectedUser?.user?.profilePhoto || selectedUser?.user?.profilePic || selectedUser?.user?.avatarImage || selectedUser?.otherParty?.avatarUrl || selectedUser?.otherParty?.anonymousAvatarUrl || selectedUser?.otherParty?.profilePhoto?.url || selectedUser?.otherParty?.profilePhoto || selectedUser?.otherParty?.profilePic || selectedUser?.otherParty?.avatarImage,
    };
  };

  const userDetails = getUserDetails();
  const USER_ID = userDetails.id;
  const USER_NAME = userDetails.name;
  const [freshPeerPhoto, setFreshPeerPhoto] = useState(null);
  useEffect(() => {
    if (!USER_ID) return;
    let active = true;
    const token = localStorage.getItem("accessToken") || localStorage.getItem("token") || "";
    const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};
    Promise.allSettled([
      axios.get(`${API_BASE_URL}/api/chat/chats`, { headers: authHeaders }),
      axios.get(`${API_BASE_URL}/api/auth/getUser/${encodeURIComponent(USER_ID)}`, { headers: authHeaders }),
    ]).then((results) => {
      if (!active) return;
      const chatsData = results[0].status === "fulfilled" ? results[0].value.data : null;
      const userData = results[1].status === "fulfilled" ? results[1].value.data : null;
      const peer = chatsData?.chats?.find((chat) =>
        String(chat.otherParty?.id || chat.otherParty?._id || chat.userId) === String(USER_ID)
      )?.otherParty;
      const profileUser = userData?.user || userData?.data || userData;
      const image =
        getAnonymousUserAvatarUrl(profileUser) ||
        getAnonymousUserAvatarUrl(peer) ||
        resolveProfileImage(profileUser, API_BASE_URL) ||
        resolveProfileImage(peer, API_BASE_URL);
      if (image) setFreshPeerPhoto({ id: USER_ID, image });
    }).catch(() => { /* Keep the selected conversation's photo when offline. */ });
    return () => { active = false; };
  }, [USER_ID]);

  const remoteStatusClass = remotePresence.isOnline ? "online" : "offline";
  const remotePresenceText = formatPresenceText(remotePresence, {
    onlineText: t('online') || "Online",
    offlineText: t('offline') || "Offline",
    lastSeenText: t('last_seen'),
    todayText: t('today'),
    yesterdayText: t('yesterday'),
    atText: t('time'),
    locale: lang,
  });

  const getMergedTimeline = useCallback(() => {
    // Keep the counselor Chat menu message-only. Call records remain available
    // in the dedicated Call History menu and must not be mixed into chats.
    return [...messages].sort((a, b) => {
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
    if (date.toDateString() === today.toDateString()) return t("today");
    if (date.toDateString() === yesterday.toDateString()) return t("yesterday");
    return date.toLocaleDateString(lang || undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  };

  useEffect(() => {
    const presence = getPresence(selectedUser || {});
    setRemotePresence({
      isOnline: presence.isOnline,
      lastSeen: presence.lastSeen,
    });
  }, [selectedUser]);

  const getChatIdForAPI = () => {
    const candidateChatId = chatId || selectedUser?.chatId || selectedUser?.chat_id || selectedUser?.chat?.chatId || selectedUser?.chat?._id || selectedUser?.chat?.id;
    if (candidateChatId) return candidateChatId;
    const possibleId = selectedUser?.id || selectedUser?._id;
    if (typeof possibleId === "string" && possibleId.startsWith("chat_")) {
      return possibleId;
    }
    return null;
  };

  const normalizeCallType = (callType = "video") => {
    const normalized = String(callType || "").toLowerCase();
    return normalized === "audio" || normalized === "voice" ? "voice" : "video";
  };

  const fetchCallHistory = useCallback(async () => {
    try {
      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      const userId = getSelectedUserId();
      const counselorId = getCounselorId();

      if (!userId || !counselorId) {
        setCallHistory([]);
        return;
      }

      const response = await axios.get(
        `${API_BASE_URL}/api/video/calls/history/${counselorId}`,
        {
          params: { 
            peerId: userId,
            peerType: "user",
            page: 1, 
            limit: 100 
          },
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );

      const callsData = response.data?.calls || response.data?.history || [];
      
      if (callsData.length > 0) {
        const formattedCalls = callsData
          .filter((call) => String(call.withId || call.receiverId || call.peerId || call.receiver?.id || call.peer?.id) === String(userId))
          .map((call) => {
            const normalizedCallType = normalizeCallType(call.callType || call.type);

            return {
              id: call.id || call._id || `call_${Date.now()}_${Math.random()}`,
              callId: call.callId || call.id,
              type: normalizedCallType,
              direction: call.role === "initiator" || call.initiator?.id === counselorId ? "outgoing" : "incoming",
              status: call.status || "completed",
              time: new Date(call.timestamp || call.createdAt || call.startedAt || call.updatedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
              fullTime: call.timestamp || call.createdAt || call.startedAt || call.updatedAt || new Date().toISOString(),
              timestamp: call.timestamp || call.createdAt || call.startedAt || call.updatedAt || new Date().toISOString(),
              duration: call.duration || 0,
              isCall: true,
              _original: call,
            };
          });
        setCallHistory(formattedCalls);
      } else {
        setCallHistory([]);
      }
    } catch (error) {
      console.error("Error fetching call history:", error);
      setCallHistory([]);
    }
  }, []);

  const fetchMessagesFromAPI = async () => {
    if (!selectedUser) return;
    try {
      const apiChatId = getChatIdForAPI();
      if (!apiChatId) {
        setError("Chat ID not found");
        return;
      }
      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      setIsLoadingMessages(true);
      setError(null);
      
      const response = await axios.get(
        `${API_BASE_URL}/api/chat/chat/${apiChatId}/messages`,
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: token ? `Bearer ${token}` : "",
          },
        }
      );
      
      if (response.data && response.data.messages) {
        if (response.data.chatStatus) setChatStatus(response.data.chatStatus);
        setBlockedByUser(Boolean(response.data.blockedByUser));
        setBlockedByCounselor(Boolean(response.data.blockedByCounselor));
        const transformedMessages = response.data.messages.map((msg, index) => ({
          id: msg._id || msg.id || msg.messageId || index,
          _id: msg._id || msg.id,
          messageId: msg.messageId,
          text: msg.content,
          sender: isProfessionalRole(msg.senderRole) ? "me" : "user",
          senderRole: msg.senderRole,
          time: new Date(msg.createdAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          fullTime: msg.createdAt,
          contentType: msg.contentType,
          attachmentUrl: msg.attachmentUrl || null,
          attachmentName: msg.attachmentName || null,
          isRead: msg.isRead,
          status: "sent",
          isCall: false,
        }));
        setOriginalMessages(transformedMessages);
        setMessages(transformedMessages);
        saveMessagesToLocalStorage(transformedMessages);
      }
      
      await fetchCallHistory();
      
    } catch (error) {
      console.error("Error fetching messages:", error);
      if (error?.response?.status === 401) {
        handleSessionExpired();
        return;
      }
      loadMessagesFromLocalStorage();
      await fetchCallHistory();
    } finally {
      setIsLoadingMessages(false);
    }
  };

  const handleClearChat = async () => {
    const confirmed = window.confirm(
      t('confirm_clear_chat') || 'Are you sure? This will delete all messages in this chat. You can start a new conversation after.'
    );
    if (!confirmed) return;

    try {
      setIsSending(true);
      const apiChatId = getChatIdForAPI();

      if (!apiChatId) {
        alert(t('error_chat_id_not_found') || 'Error: Chat ID not found');
        return;
      }

      const token = localStorage.getItem('token') || localStorage.getItem('accessToken');

      await axios.delete(`${API_BASE_URL}/api/chat/clear/${apiChatId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      });

      setMessages([]);
      setOriginalMessages([]);
      setCallHistory([]);
      setMessage('');
      setChatStatus(null);
      saveMessagesToLocalStorage([]);

      alert(t('chat_cleared_restart') || 'Chat cleared! You can now start a new conversation.');
    } catch (error) {
      console.error('Error clearing chat:', error);
      const errorMsg = error.response?.data?.error || error.message || 'Failed to clear chat';
      alert(t('error_clear_chat') || `Error: ${errorMsg}`);
    } finally {
      setIsSending(false);
      setShowOptions(false);
    }
  };

  const counselorOptionsMenuItems = [
    { id: 'search-chat', label: lang?.startsWith('hi') ? 'चैट में खोजें' : 'Search in chat', icon: <FaSearch /> },
    ...(canPrescribe
      ? [{ id: 'prescription', label: 'Prescription', icon: <FaPrescriptionBottleAlt /> }]
      : []),
    { id: 'clear-chat', label: t('clear_chat') || 'Clear Chat', icon: <FaTrashAlt /> },
  ];

  const handleOptionsMenuClick = (item) => {
    setShowOptions(false);
    if (item.id === 'search-chat') {
      setShowChatSearch(true);
      return;
    }
    if (item.id === 'prescription') {
      setShowPrescriptionModal(true);
      return;
    }
    if (item.id === 'clear-chat') {
      handleClearChat();

    }
  };

  const handlePrescriptionChange = (event) => {
    const { name, value } = event.target;
    setPrescription((current) => ({ ...current, [name]: value }));
  };

  const handleMedicineChange = (index, event) => {
    const { name, value } = event.target;
    setPrescription((current) => ({
      ...current,
      medicines: current.medicines.map((medicine, medicineIndex) =>
        medicineIndex === index ? { ...medicine, [name]: value } : medicine
      ),
    }));
  };

  const toggleMedicineTime = (index, time) => {
    setPrescription((current) => ({
      ...current,
      medicines: current.medicines.map((medicine, medicineIndex) => {
        if (medicineIndex !== index) return medicine;
        const timeOfDay = medicine.timeOfDay.includes(time)
          ? medicine.timeOfDay.filter((item) => item !== time)
          : [...medicine.timeOfDay, time];
        return { ...medicine, timeOfDay };
      }),
    }));
  };

  const addPrescriptionMedicine = () => {
    setPrescription((current) => ({
      ...current,
      medicines: [
        ...current.medicines,
        { medicine: "", dosage: "", timeOfDay: [], timing: "", duration: "" },
      ],
    }));
  };

  const removePrescriptionMedicine = (index) => {
    setPrescription((current) => ({
      ...current,
      medicines: current.medicines.filter((_, medicineIndex) => medicineIndex !== index),
    }));
  };

  const escapePrescriptionText = (value) => String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

  const createPrescriptionPdf = async () => {
    const { default: html2pdf } = await import("html2pdf.js");
    const prescriptionDate = new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(new Date());
    const patientPhoto = getUserAvatarUrl();
    const patientInitial = USER_NAME?.trim()?.charAt(0)?.toUpperCase() || "P";
    const medicinesHtml = prescription.medicines.map((item, index) => `
      <tr>
        <td>${index + 1}</td>
        <td><strong>${escapePrescriptionText(item.medicine)}</strong></td>
        <td>${escapePrescriptionText(item.dosage)}</td>
        <td>${escapePrescriptionText(item.timeOfDay.join(", "))}</td>
        <td>${escapePrescriptionText(item.timing)}</td>
        <td>${escapePrescriptionText(item.duration || "—")}</td>
      </tr>
    `).join("");
    const signatureMarkup = signatureDataUrl
      ? `<div style="display:flex;justify-content:flex-end;align-items:flex-end;min-height:86px;margin-top:18px;">
          <div style="display:flex;flex-direction:column;align-items:center;gap:6px;min-width:220px;">
            <img src="${signatureDataUrl}" alt="Doctor signature" style="display:block;max-width:180px;max-height:72px;width:auto;height:auto;object-fit:contain;filter:drop-shadow(0 1px 0 rgba(15,23,42,0.08));" />
            <div style="width:100%;padding-top:9px;border-top:1px solid #94a3b8;text-align:center;font-size:12px;color:#475569;">Digitally prescribed by<br><strong style="color:#172033;">${escapePrescriptionText(COUNSELOR_NAME)}</strong></div>
          </div>
        </div>`
      : `<div style="margin-top:38px;text-align:right;"><div style="display:inline-block;min-width:220px;padding-top:10px;border-top:1px solid #94a3b8;font-size:12px;color:#475569;">Digitally prescribed by<br><strong style="color:#172033;">${escapePrescriptionText(COUNSELOR_NAME)}</strong></div></div>`;
    const container = document.createElement("div");
    container.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;z-index:-1;";
    container.innerHTML = `
      <article style="width:794px;min-height:1123px;padding:54px 58px;box-sizing:border-box;background:#fff;color:#172033;font-family:Arial,sans-serif;position:relative;">
        <style>.rx-table th,.rx-table td{padding:11px 8px;text-align:left;border-bottom:1px solid #dbe4ef;vertical-align:top}.rx-table tbody tr:nth-child(even){background:#f8fafc}</style>
        <header style="display:flex;justify-content:space-between;gap:28px;padding-bottom:25px;border-bottom:3px solid #2563eb;">
          <div><img src="${logoHorizontal}" alt="Humaeli" style="width:76px;height:76px;object-fit:contain;"><div style="margin-top:8px;color:#2563eb;font-size:12px;font-weight:700;letter-spacing:1.5px;">DIGITAL PRESCRIPTION</div></div>
          <div style="text-align:right;"><h1 style="margin:0 0 8px;font-size:25px;">${escapePrescriptionText(COUNSELOR_NAME)}</h1><div style="font-size:14px;color:#475569;">Psychiatrist</div><div style="margin-top:8px;font-size:12px;color:#64748b;">Practitioner ID: ${escapePrescriptionText(COUNSELOR_ID)}</div><div style="margin-top:4px;font-size:12px;color:#64748b;">Date: ${prescriptionDate}</div></div>
        </header>
        <section style="display:flex;align-items:center;gap:18px;margin:28px 0;padding:18px;border-radius:12px;background:#f1f5f9;">
          ${patientPhoto ? `<img src="${escapePrescriptionText(patientPhoto)}" alt="Patient" style="width:68px;height:68px;border-radius:50%;object-fit:cover;border:3px solid #fff;">` : `<div style="width:68px;height:68px;border-radius:50%;display:grid;place-items:center;background:#dbeafe;color:#1d4ed8;font-size:28px;font-weight:700;">${patientInitial}</div>`}
          <div><div style="font-size:11px;color:#64748b;text-transform:uppercase;letter-spacing:1px;">Patient</div><h2 style="margin:4px 0 7px;font-size:21px;">${escapePrescriptionText(USER_NAME)}</h2><div style="font-size:14px;"><strong>Problem:</strong> ${escapePrescriptionText(prescription.problem)}</div></div>
        </section>
        <h3 style="margin:0 0 12px;font-size:17px;">Medicines</h3>
        <table class="rx-table" style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr style="background:#1d4ed8;color:#fff;"><th>#</th><th>Medicine</th><th>Dosage</th><th>Time</th><th>How to take</th><th>Duration</th></tr></thead><tbody style="line-height:1.45;">${medicinesHtml}</tbody></table>
        ${prescription.instructions.trim() ? `<section style="margin-top:25px;padding:17px;border-left:4px solid #2563eb;background:#eff6ff;"><strong style="font-size:14px;">Additional instructions</strong><p style="margin:8px 0 0;line-height:1.6;font-size:13px;white-space:pre-wrap;">${escapePrescriptionText(prescription.instructions)}</p></section>` : ""}
        ${signatureMarkup}
        <footer style="position:absolute;left:58px;right:58px;bottom:42px;padding-top:15px;border-top:1px solid #dbe4ef;text-align:center;color:#64748b;font-size:11px;">This prescription was issued through <strong style="color:#2563eb;">Humaeli</strong> · www.humaeli.com · support@humaeli.com</footer>
      </article>`;
    document.body.appendChild(container);
    try {
      const pdfBlob = await html2pdf().set({
        margin: 0,
        filename: `prescription-${USER_NAME}-${new Date().toISOString().slice(0, 10)}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff" },
        jsPDF: { unit: "px", format: [794, 1123], orientation: "portrait" },
      }).from(container.firstElementChild).outputPdf("blob");
      return new File([pdfBlob], `Prescription-${USER_NAME}-${new Date().toISOString().slice(0, 10)}.pdf`, { type: "application/pdf" });
    } finally {
      container.remove();
    }
  };

  const handlePrescriptionSubmit = async (event) => {
    event.preventDefault();
    const hasInvalidMedicine = prescription.medicines.some(
      (item) => !item.medicine.trim() || !item.dosage.trim() || !item.timeOfDay.length || !item.timing.trim()
    );
    if (!prescription.medicines.length || hasInvalidMedicine || !prescription.problem.trim()) return;

    const medicineLines = prescription.medicines.flatMap((item, index) => [
      `Medicine ${index + 1}: ${item.medicine.trim()}`,
      `Dosage: ${item.dosage.trim()}`,
      `Time of day: ${item.timeOfDay.join(', ')}`,
      `When to take: ${item.timing.trim()}`,
      item.duration.trim() && `Duration: ${item.duration.trim()}`,
      '',
    ]);

    const prescriptionMessage = [
      '📋 PRESCRIPTION',
      `Patient: ${USER_NAME}`,
      `Problem: ${prescription.problem.trim()}`,
      '',
      ...medicineLines,
      prescription.instructions.trim() && `Instructions: ${prescription.instructions.trim()}`,
      `Prescribed by: ${COUNSELOR_NAME}`,
    ].filter(Boolean).join('\n');

    try {
      setIsSending(true);
      setError(null);
      const prescriptionPdf = await createPrescriptionPdf();
      const apiChatId = getChatIdForAPI();
      if (!apiChatId) throw new Error("Chat ID not found");
      const formData = new FormData();
      formData.append("problem", prescription.problem.trim());
      formData.append("instructions", prescription.instructions.trim());
      formData.append("medicines", JSON.stringify(prescription.medicines.map((item) => ({
        name: item.medicine.trim(),
        dosage: item.dosage.trim(),
        timeOfDay: item.timeOfDay,
        timing: item.timing.trim(),
        duration: item.duration.trim(),
      }))));
      formData.append("attachment", prescriptionPdf);
      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      await axios.post(`${API_BASE_URL}/api/prescriptions/chat/${apiChatId}`, formData, {
        headers: { Authorization: token ? `Bearer ${token}` : "" },
      });
      setPrescription({
        medicines: [{ medicine: '', dosage: '', timeOfDay: [], timing: '', duration: '' }],
        problem: '',
        instructions: '',
      });
      setSignatureDataUrl('');
      if (signatureCanvasRef.current) {
        const context = signatureCanvasRef.current.getContext('2d');
        context?.clearRect(0, 0, signatureCanvasRef.current.width, signatureCanvasRef.current.height);
      }
      setShowPrescriptionModal(false);
      alert(`Prescription sent successfully to ${USER_NAME}.`);
    } catch (error) {
      setError(error?.response?.data?.error || error?.response?.data?.message || 'Failed to send prescription');
    } finally {
      setIsSending(false);
    }
  };

  const saveMessagesToLocalStorage = (messagesToSave) => {
    try {
      const savedChats = JSON.parse(localStorage.getItem("smsChats") || "[]");
      const chatIdToSave = getChatIdForAPI();
      const existingChatIndex = savedChats.findIndex((chat) => chat.chatId === chatIdToSave);
      const chatData = {
        chatId: chatIdToSave,
        userId: USER_ID,
        userName: USER_NAME,
        messages: messagesToSave,
        chatStatus,
        lastUpdated: new Date().toISOString(),
      };
      if (existingChatIndex >= 0) savedChats[existingChatIndex] = chatData;
      else savedChats.push(chatData);
      localStorage.setItem("smsChats", JSON.stringify(savedChats));
    } catch (error) {}
  };

  const loadMessagesFromLocalStorage = () => {
    try {
      const savedChats = JSON.parse(localStorage.getItem("smsChats") || "[]");
      const chatIdToLoad = getChatIdForAPI();
      const savedChat = savedChats.find((chat) => chat.chatId === chatIdToLoad);
      if (savedChat && savedChat.messages) {
        setOriginalMessages(savedChat.messages);
        setMessages(savedChat.messages);
      }
    } catch (error) {}
  };

  const sendMessageToAPI = async ({ messageContent = "", file = null }) => {
    try {
      const apiChatId = getChatIdForAPI();
      if (!apiChatId) {
        throw new Error("Chat ID not found");
      }
      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      let response;
      if (file) {
        const formData = new FormData();
        if (messageContent.trim()) formData.append("content", messageContent.trim());
        formData.append("attachment", file);
        response = await axios.post(
          `${API_BASE_URL}/api/chat/chat/${apiChatId}/message`,
          formData,
          {
            headers: { Authorization: token ? `Bearer ${token}` : "" },
          }
        );
      } else {
        response = await axios.post(
          `${API_BASE_URL}/api/chat/chat/${apiChatId}/message`,
          { content: messageContent },
          {
            headers: {
              "Content-Type": "application/json",
              Authorization: token ? `Bearer ${token}` : "",
            },
          }
        );
      }
      if (response.data && response.data.success) return response.data.message;
      else throw new Error("Invalid API response");
    } catch (error) {
      console.error("Error sending message:", error);
      if (error?.response?.status === 401) {
        handleSessionExpired();
      }
      throw error;
    }
  };

  const getMessageIdentifier = (msg) => msg?._id || msg?.id || msg?.messageId;

  const removeMessageFromState = (messageToDelete) => {
    const targetId = getMessageIdentifier(messageToDelete);
    const isSameMessage = (msg) => {
      const currentId = getMessageIdentifier(msg);
      return currentId && targetId && String(currentId) === String(targetId);
    };

    setMessages((prev) => prev.filter((msg) => !isSameMessage(msg)));
    setOriginalMessages((prev) => {
      const updatedMessages = prev.filter((msg) => !isSameMessage(msg));
      saveMessagesToLocalStorage(updatedMessages);
      return updatedMessages;
    });
  };

  const handleDeleteMessage = async (messageToDelete) => {
    if (!selectedUser || isSending) return;

    const messageId = getMessageIdentifier(messageToDelete);
    if (!messageId || String(messageId).startsWith("temp_")) {
      alert("This message cannot be deleted yet.");
      return;
    }

    const confirmed = window.confirm("Are you sure you want to delete this message?");
    if (!confirmed) return;

    try {
      setDeletingMessageId(messageId);
      setError(null);

      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");

      const headers = {
        "Content-Type": "application/json",
        Authorization: token ? `Bearer ${token}` : "",
      };
      const encodedMessageId = encodeURIComponent(messageId);

      await axios.delete(`${API_BASE_URL}/api/chat/message/${encodedMessageId}`, {
        headers,
      });

      removeMessageFromState(messageToDelete);
    } catch (error) {
      console.error("Error deleting message:", error);
      if (error?.response?.status === 401) {
        handleSessionExpired();
        return;
      }
      const errorMsg = error.response?.data?.error || error.response?.data?.message || error.message || "Failed to delete message";
      alert(errorMsg);
    } finally {
      setDeletingMessageId(null);
    }
  };

  const handleSendMessage = async (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    if (composerLocked || !message.trim() || !selectedUser || isSending) return;
    const originalMessageText = message.trim();
    // Always persist and transmit exactly what the counselor typed.
    const messageText = originalMessageText;
    const tempMessage = {
      id: `temp_${Date.now()}`,
      text: messageText,
      sender: "me",
      senderRole: "counsellor",
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
      fullTime: new Date().toISOString(),
      status: "sending",
      isTemporary: true,
      isCall: false,
    };
    setMessages((prev) => [...prev, tempMessage]);
    setMessage("");
    setIsSending(true);
    setError(null);
    try {
      const sentMsg = await sendMessageToAPI({ messageContent: messageText });
      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => !m.isTemporary);
        if (!sentMsg) return withoutTemp;
        const alreadyHas = withoutTemp.some(
          (m) => m.messageId && sentMsg.messageId && m.messageId === sentMsg.messageId
        );
        if (alreadyHas) return withoutTemp;
        return [
          ...withoutTemp,
          {
            id: sentMsg._id || sentMsg.id || sentMsg.messageId,
            _id: sentMsg._id || sentMsg.id,
            messageId: sentMsg.messageId,
            text: sentMsg.content,
            sender: "me",
            senderRole: "counsellor",
            time: new Date(sentMsg.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
            fullTime: sentMsg.createdAt,
            contentType: sentMsg.contentType,
            isRead: sentMsg.isRead,
            status: "sent",
            isCall: false,
          },
        ];
      });
    } catch (err) {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === tempMessage.id ? { ...msg, status: "error" } : msg
        )
      );
      setError("Failed to send message");
      setTimeout(() => setMessages((prev) => prev.filter((msg) => msg.id !== tempMessage.id)), 3000);
    } finally {
      setIsSending(false);
    }
  };

  const handleInputKeyDown = (e) => {
    if (mentionQuery !== null && mentionSuggestions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveMentionIndex((index) => (index + 1) % mentionSuggestions.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveMentionIndex((index) => (index - 1 + mentionSuggestions.length) % mentionSuggestions.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        selectPsychiatristMention(mentionSuggestions[activeMentionIndex]);
        return;
      }
    }
    if (e.key === "Escape" && mentionQuery !== null) {
      e.preventDefault();
      setMentionQuery(null);
      return;
    }
    if (e.key === "Enter" && !e.shiftKey && !isSending) {
      e.preventDefault();
      handleSendMessage(e);
    }
  };

  const handleFileAttachClick = () => {
    if (isSending) return;
    fileInputRef.current?.click();
  };

  // ─── Camera Functions ──────────────────────────────────────────────────
  const handleCameraClick = () => {
    if (isSending) return;

    const hasCamera = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;

    if (!hasCamera) {
      alert("Camera is not supported on this device. Please use the attachment option to share images.");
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
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      setCameraStream(stream);
      setShowCameraPreview(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch((err) => console.error("Video play error:", err));
        }
      }, 100);
    } catch (error) {
      console.error("Error accessing camera:", error);
      if (error.name === "NotAllowedError") {
        alert("Camera access was denied. Please allow camera access in your browser settings.");
      } else if (error.name === "NotFoundError") {
        alert("No camera found on this device. Please use the attachment option.");
      } else {
        alert("Failed to access camera. Please use the attachment option instead.");
      }
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) {
      alert("Camera not ready. Please try again.");
      return;
    }

    if (video.videoWidth === 0 || video.videoHeight === 0) {
      alert("Camera not ready. Please wait a moment and try again.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;

    const context = canvas.getContext("2d");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageDataUrl = canvas.toDataURL("image/jpeg", 0.9);
    setPhotoPreview(imageDataUrl);

    closeCamera();
  };

  const closeCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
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
            <video ref={videoRef} autoPlay playsInline muted className="camera-preview-video" />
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
            <button className="camera-capture-btn" onClick={capturePhoto} disabled={photoSending}>
              {photoSending ? "⏳ Sending..." : "📸 Capture"}
            </button>
            <button className="camera-close-btn" onClick={closeCamera}>✕ Close</button>
          </div>
        </div>
      </div>
    );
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
      
      const tempFileMessage = {
        id: `temp_photo_${Date.now()}`,
        text: `📷 Photo`,
        sender: "me",
        senderRole: "counsellor",
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        fullTime: new Date().toISOString(),
        contentType: "IMAGE",
        attachmentUrl: photoPreview,
        attachmentName: `photo_${Date.now()}.jpg`,
        status: "sending",
        isTemporary: true,
        isCall: false,
      };
      setMessages((prev) => [...prev, tempFileMessage]);
      
      const sentMsg = await sendMessageToAPI({ file });
      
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
            id: sentMsg._id || sentMsg.id || sentMsg.messageId,
            _id: sentMsg._id || sentMsg.id,
            messageId: sentMsg.messageId,
            text: sentMsg.content || "📷 Photo",
            sender: "me",
            senderRole: "counsellor",
            time: new Date(sentMsg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            fullTime: sentMsg.createdAt,
            contentType: sentMsg.contentType || "IMAGE",
            attachmentUrl: sentMsg.attachmentUrl || photoPreview,
            attachmentName: sentMsg.attachmentName || `photo_${Date.now()}.jpg`,
            isRead: sentMsg.isRead,
            status: "sent",
            isCall: false,
          },
        ];
      });
      
      setPhotoPreview(null);
    } finally {
      setPhotoSending(false);
    }
  };

  // ─── FIXED: File Selection Handler ────────────────────────────────────
  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file || isSending || !selectedUser) return;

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
      sender: "me",
      senderRole: "counsellor",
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
          id: sentMsg._id || sentMsg.id || sentMsg.messageId,
          _id: sentMsg._id || sentMsg.id,
          messageId: sentMsg.messageId,
          text: sentMsg.content || (isImage ? "📷 Image" : `📎 ${file.name}`),
          sender: "me",
          senderRole: "counsellor",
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
          id: sentMsg._id || sentMsg.id || sentMsg.messageId,
          _id: sentMsg._id || sentMsg.id,
          messageId: sentMsg.messageId,
          text: sentMsg.content || (isImage ? "📷 Image" : `📎 ${file.name}`),
          sender: "me",
          senderRole: "counsellor",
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
        saveMessagesToLocalStorage(updated);
        return updated;
      });
      
    } catch (err) {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === tempFileMessage.id ? { ...msg, status: "error" } : msg
        )
      );
      setError("Failed to send file");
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

  // ─── Call Functions ─────────────────────────────────────────────────────
  const initiateStreamCall = async (requestedCallType = "video") => {
    const normalizedMode = requestedCallType === "audio" || requestedCallType === "voice" ? "voice" : "video";
    if (!selectedUser) {
      setCallError("No user selected for call");
      return;
    }
    const counselorId = getCounselorId();
    const userId = getSelectedUserId();
    if (!counselorId || !userId) {
      setCallError("Missing user information");
      return;
    }
    setIsInitiatingCall(true);
    setInitiatingCallType(normalizedMode);
    setCallError(null);
    try {
      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      if (!token) throw new Error("Authentication token not found");
      const requestBody = {
        initiatorId: counselorId,
        initiatorType: "counsellor",
        receiverId: userId,
        receiverType: "user",
        callType: normalizedMode === "voice" ? "audio" : "video",
      };
      const response = await axios.post(
        `${API_BASE_URL}/api/video/calls/initiate`,
        requestBody,
        {
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (response.data && response.data.success) {
        const callData = {
          id: response.data.callData?.id,
          callId: response.data.callId,
          roomId: response.data.roomId,
          name: selectedUser.name || USER_NAME,
          type: normalizedMode,
          callType: normalizedMode,
          profilePic: getUserAvatarUrl() || getUserAvatarIcon(),
          phoneNumber: selectedUser.phone || selectedUser.phoneNumber,
          status: response.data.status || "ringing",
          date: "Today",
          time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          apiCallData: response.data.callData,
        };
        setSelectedCall(callData);
        setIsVideoModalOpen(true);
        
        setTimeout(() => fetchCallHistory(), 2000);
      } else {
        throw new Error(response.data?.message || `Failed to initiate ${normalizedMode} call`);
      }
    } catch (error) {
      console.error("Call initiation error:", error);
      setCallError(error.response?.data?.error || error.response?.data?.message || error.message || "Failed to initiate call");
    } finally {
      setIsInitiatingCall(false);
      setInitiatingCallType(null);
    }
  };

  const handleDeleteCall = async (call) => {
    const callIdToDelete = call?.callId || call?.id || call?._id;
    if (!callIdToDelete) {
      alert("This call cannot be deleted yet.");
      return;
    }

    const confirmed = window.confirm("Are you sure you want to delete this call history item?");
    if (!confirmed) return;

    try {
      setDeletingCallId(String(callIdToDelete));
      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");

      await axios.delete(`${API_BASE_URL}/api/video/calls/${encodeURIComponent(callIdToDelete)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });

      const matchesDeletedCall = (item) =>
        String(item.callId || item.id || item._id) === String(callIdToDelete);

      setCallHistory((prev) => prev.filter((item) => !matchesDeletedCall(item)));
    } catch (error) {
      console.error("Error deleting call:", error);
      const errorMsg = error.response?.data?.error || error.response?.data?.message || error.message || "Failed to delete call";
      alert(errorMsg);
    } finally {
      setDeletingCallId(null);
    }
  };

  const handleVideoCall = () => initiateStreamCall("video");
  const handleVoiceCall = () => initiateStreamCall("audio");

  const handleJoinIncomingCall = async (callId) => {
    try {
      const resolvedCallId = callId || incomingCallData?.callId || incomingCallData?.id || incomingCallData?._id;

      if (!resolvedCallId) {
        throw new Error("Missing callId for incoming call");
      }

      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");

      if (!COUNSELOR_ID) {
        throw new Error("Counselor ID not found");
      }

      const response = await axios.put(
        `${API_BASE_URL}/api/video/calls/${resolvedCallId}/accept`,
        {
          acceptorId: COUNSELOR_ID,
          acceptorType: "counsellor",
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );

      if (response.data && response.data.success) {
        let detailedCall = null;
        try {
          const detailsResponse = await axios.get(
            `${API_BASE_URL}/api/video/calls/${resolvedCallId}/details`,
            {
              params: {
                userId: COUNSELOR_ID,
                userType: "counsellor",
              },
              headers: {
                Authorization: `Bearer ${token}`,
              },
            }
          );
          detailedCall = detailsResponse.data?.call || null;
        } catch (detailsError) {
          console.warn("Could not fetch accepted call details:", detailsError);
        }

        const incomingType = String(incomingCallData.callType || detailedCall?.type || "video").toLowerCase();
        const modalType = incomingType === "audio" ? "voice" : incomingType;

        const remoteParticipant = detailedCall
          ? String(detailedCall.initiator?.id) === String(COUNSELOR_ID)
            ? detailedCall.receiver
            : detailedCall.initiator
          : null;
        const remoteParticipantDisplay = getAnonymousUserDisplay({
          ...incomingCallData,
          ...(remoteParticipant || {}),
        });

        const callDataForModal = {
          id: detailedCall?.id || resolvedCallId,
          callId: resolvedCallId,
          roomId: response.data.roomId || detailedCall?.roomId || incomingCallData.roomId,
          name: remoteParticipant?.displayName || remoteParticipant?.fullName || incomingCallData.name,
          type: modalType,
          callType: modalType,
          profilePic: remoteParticipantDisplay.avatarUrl || remoteParticipant?.profilePhoto || incomingCallData.avatar,
          phoneNumber: remoteParticipant?.phoneNumber || remoteParticipant?.phone || "",
          status: response.data.status || detailedCall?.status || "active",
          date: "Today",
          time: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          apiCallData: detailedCall,
          initiator: detailedCall?.initiator,
          receiver: detailedCall?.receiver,
          currentUserId: COUNSELOR_ID,
          currentUserType: "counsellor",
          isIncoming: true,
        };
        setSelectedCall(callDataForModal);
        setIsVideoModalOpen(true);
        
        await fetchCallHistory();
        
        return { success: true };
      }
      throw new Error("Failed to join call");
    } catch (error) {
      console.error("Error joining call:", error);
      throw error;
    }
  };

  const handleRejectIncomingCall = async (callId) => {
    const resolvedCallId = callId || incomingCallData?.callId || incomingCallData?.id || incomingCallData?._id;

    try {
      if (!resolvedCallId) {
        return false;
      }

      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
      await axios.put(
        `${API_BASE_URL}/api/video/calls/${resolvedCallId}/reject`,
        {
          userId: COUNSELOR_ID,
          reason: "declined",
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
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
            }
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

  const handleEndIncomingCall = async (callId) => {
    try {
      const resolvedCallId = callId || selectedCall?.callId || incomingCallData?.callId || selectedCall?.id || incomingCallData?.id;

      if (!resolvedCallId) {
        return false;
      }

      const token = localStorage.getItem("token") || localStorage.getItem("accessToken");

      await axios.put(
        `${API_BASE_URL}/api/video/calls/${resolvedCallId}/end`,
        {
          userId: COUNSELOR_ID,
          endedBy: "counsellor",
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        }
      );
      
      await fetchCallHistory();
      
      return true;
    } catch (error) {
      return true;
    }
  };

  // ─── Incoming Calls Polling ────────────────────────────────────────────
  useEffect(() => {
    if (!manageIncomingCalls) return;
    let isMounted = true;
    let intervalId = null;
    const fetchIncomingCalls = async () => {
      try {
        const token = localStorage.getItem("token") || localStorage.getItem("accessToken");

        if (!COUNSELOR_ID || !token || isVideoModalOpen) {
          return;
        }

        const response = await axios.get(
          `${API_BASE_URL}/api/video/calls/pending/${COUNSELOR_ID}`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        if (!isMounted) return;

        const callsList = response.data.pendingRequests || response.data.waitingCalls || response.data.calls || [];

        const currentIncomingId = incomingCallData?.callId || incomingCallData?.id || incomingCallData?._id;
        const stillWaiting = currentIncomingId
          ? callsList.some((c) => (c.callId || c.id || c._id) === currentIncomingId)
          : false;

        if (showIncomingModal && currentIncomingId && !stillWaiting) {
          setShowIncomingModal(false);
          setIncomingCallData({
            name: "",
            avatar: "👤",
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
          const anonymousCaller = getAnonymousUserDisplay({
            ...waitingCall,
            ...fromData,
          });
          let displayName = "Anonymous User";
          if (anonymousCaller.name) displayName = anonymousCaller.name;
          else if (fromData.isAnonymous) displayName = fromData.isAnonymous;
          else if (fromData.displayName) displayName = fromData.displayName;
          else if (fromData.fullName) displayName = fromData.fullName;
          else if (fromData.name) displayName = fromData.name;
          setIncomingCallData({
            callId: waitingCall.callId || waitingCall.id || waitingCall._id,
            id: waitingCall.id || waitingCall.callId || waitingCall._id || "",
            _id: waitingCall._id || waitingCall.callId || waitingCall.id || "",
            roomId: waitingCall.roomId || waitingCall.callId || waitingCall.id,
            name: displayName,
            avatar: anonymousCaller.avatarUrl || anonymousCaller.avatar,
            callType: waitingCall.callType || "video",
            from: fromData,
            requestMessage: waitingCall.requestMessage || `Incoming ${waitingCall.callType || "video"} call...`,
          });
          setShowIncomingModal(true);
        } else if (showIncomingModal) {
          setShowIncomingModal(false);
          setIncomingCallData({
            name: "",
            avatar: "👤",
            callId: "",
            roomId: "",
            callType: "video",
          });
        }
      } catch (error) {
        console.error("Error polling for calls:", error);
      }
    };
    intervalId = setInterval(fetchIncomingCalls, 5000);
    return () => {
      isMounted = false;
      if (intervalId) clearInterval(intervalId);
    };
  }, [manageIncomingCalls, showIncomingModal, COUNSELOR_ID, isVideoModalOpen, incomingCallData?.callId]);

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

  const handleCloseModal = () => {
    setIsVideoModalOpen(false);
    setSelectedCall(null);
    setCallError(null);
  };
  const handleBack = () => {
    if (onEmbeddedBack) {
      onEmbeddedBack();
      return;
    }
    navigate("/counselor-dashboard", { state: { selectedTab: "messages" } });
  };
  const getAvatarIcon = (gender) => {
    if (gender === "male") return "👨";
    if (gender === "female") return "👩";
    return "👤";
  };
  const getUserAvatarIcon = () => userDetails.avatar || getAvatarIcon(userDetails.gender);

  const getUserAvatarUrl = () => {
    if (freshPeerPhoto?.id === USER_ID && freshPeerPhoto.image) return freshPeerPhoto.image;
    if (typeof userDetails.avatarUrl === "string" && userDetails.avatarUrl.trim()) {
      return normalizeProfileImage(userDetails.avatarUrl, API_BASE_URL);
    }
    return null;
  };

  // ─── Scroll Functions ──────────────────────────────────────────────────
  const handleScroll = useCallback(() => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
    setShouldScrollToBottom(isNearBottom);
  }, []);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (container) {
      container.addEventListener("scroll", handleScroll);
      return () => container.removeEventListener("scroll", handleScroll);
    }
  }, [handleScroll]);

  const scrollToBottom = useCallback((behavior = "smooth", force = false) => {
    if (messagesEndRef.current && (shouldScrollToBottom || force)) {
      messagesEndRef.current.scrollIntoView({ behavior });
    }
  }, [shouldScrollToBottom]);

  useEffect(() => {
    const mergedItems = getMergedTimeline();
    if (mergedItems.length === 0) return;

    if (isInitialLoadRef.current) {
      const timer = setTimeout(() => {
        scrollToBottom("auto", true);
        isInitialLoadRef.current = false;
      }, 50);
      return () => clearTimeout(timer);
    } else if (shouldScrollToBottom) {
      scrollToBottom("smooth");
    }
  }, [messages, callHistory, scrollToBottom, shouldScrollToBottom, getMergedTimeline]);

  // ─── Initialize Chat ──────────────────────────────────────────────────
  useEffect(() => {
    if (selectedUser && COUNSELOR_ID) {
      fetchMessagesFromAPI();
    }
  }, [selectedUser, chatId, COUNSELOR_ID]);

  useEffect(() => {
    if (!selectedUser || !COUNSELOR_ID) return;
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
  }, [selectedUser, chatId, COUNSELOR_ID]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (optionsRef.current && !optionsRef.current.contains(event.target)) {
        setShowOptions(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!selectedUser || !COUNSELOR_ID) return;

    let cancelled = false;

    const syncMessagesSilently = async () => {
      if (document.visibilityState !== "visible") return;

      const apiChatId = getChatIdForAPI();
      if (!apiChatId) return;

      try {
        const token = localStorage.getItem("token") || localStorage.getItem("accessToken");
        const response = await axios.get(
          `${API_BASE_URL}/api/chat/chat/${apiChatId}/messages`,
          {
            headers: {
              "Content-Type": "application/json",
              Authorization: token ? `Bearer ${token}` : "",
            },
          },
        );

        if (cancelled || !response.data?.messages) return;
        setBlockedByUser(Boolean(response.data.blockedByUser));
        setBlockedByCounselor(Boolean(response.data.blockedByCounselor));
        if (response.data.chatStatus) setChatStatus(response.data.chatStatus);

        const transformedMessages = response.data.messages.map((msg, index) => ({
          id: msg._id || msg.id || msg.messageId || index,
          _id: msg._id || msg.id,
          messageId: msg.messageId,
          text: msg.content,
          sender: isProfessionalRole(msg.senderRole) ? "me" : "user",
          senderRole: msg.senderRole,
          time: new Date(msg.createdAt).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          fullTime: msg.createdAt,
          contentType: msg.contentType,
          attachmentUrl: msg.attachmentUrl || null,
          attachmentName: msg.attachmentName || null,
          isRead: msg.isRead,
          status: "sent",
          isCall: false,
        }));

        const sameMessageList = (current) => {
          const withoutTemp = current.filter((msg) => !msg.isTemporary);
          if (withoutTemp.length !== transformedMessages.length) return false;
          return transformedMessages.every((msg, index) => {
            const currentMsg = withoutTemp[index];
            return (
              String(currentMsg?.messageId || currentMsg?.id || currentMsg?._id) ===
              String(msg.messageId || msg.id || msg._id)
            );
          });
        };

        setOriginalMessages((prev) => {
          if (sameMessageList(prev)) return prev;
          return transformedMessages;
        });
        setMessages((prev) => {
          if (sameMessageList(prev)) return prev;
          const temporaryMessages = prev.filter((msg) => msg.isTemporary);
          const nextMessages = [...transformedMessages, ...temporaryMessages];
          saveMessagesToLocalStorage(nextMessages);
          return nextMessages;
        });
      } catch (error) {
        if (error?.response?.status === 401) handleSessionExpired();
      }
    };

    const stopRefresh = subscribeSocketRefresh(syncMessagesSilently, ["chats:updated"], { initial: false });
    return () => {
      cancelled = true;
      stopRefresh();
    };
  }, [selectedUser, chatId, COUNSELOR_ID]);

  useEffect(() => {
    if (callError) {
      const timer = setTimeout(() => setCallError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [callError]);

  // ─── Socket Connection ──────────────────────────────────────────────────
  useEffect(() => {
    const apiChatId = getChatIdForAPI();
    if (!apiChatId || !selectedUser) return;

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
        selectedUser?.id,
        selectedUser?._id,
        selectedUser?.chatId,
        selectedUser?.publicChatId,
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
      if (
        isProfessionalRole(messageData.senderRole) &&
        String(messageData.senderId) === String(COUNSELOR_ID)
      ) {
        setMessages((prev) => {
          const withoutTemp = prev.filter((msg) => !msg.isTemporary);
          const alreadyHas = withoutTemp.some(
            (msg) => msg.messageId && messageData.messageId && msg.messageId === messageData.messageId
          );
          if (alreadyHas) return withoutTemp;
          return [
            ...withoutTemp,
            {
              id: messageData._id || messageData.id || messageData.messageId,
              _id: messageData._id || messageData.id,
              messageId: messageData.messageId,
              text: messageData.content,
              sender: "me",
              senderRole: "counsellor",
              time: new Date(messageData.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
              fullTime: messageData.createdAt,
              contentType: messageData.contentType,
              isRead: messageData.isRead,
              status: "sent",
              isCall: false,
            },
          ];
        });
        return;
      }
      const transformedMessage = {
        id: messageData._id || messageData.id || messageData.messageId,
        _id: messageData._id || messageData.id,
        messageId: messageData.messageId,
        text: messageData.content,
        sender: "user",
        senderRole: messageData.senderRole,
        time: new Date(messageData.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        fullTime: messageData.createdAt,
        contentType: messageData.contentType,
        isRead: messageData.isRead,
        status: "sent",
        isCall: false,
      };
      setOriginalMessages((prev) => {
        const isDuplicate = prev.some(
          (msg) => msg.messageId && messageData.messageId && msg.messageId === messageData.messageId
        );
        if (isDuplicate) return prev;
        return [...prev, transformedMessage];
      });

      setMessages((prev) => {
        const isDuplicate = prev.some(
          (msg) => msg.messageId && messageData.messageId && msg.messageId === messageData.messageId
        );
        if (isDuplicate) return prev;
        return [...prev, transformedMessage];
      });
    };

    const onTyping = ({ userRole, isTyping: typing }) => {
      if (!mounted) return;
      if (userRole === "user") setRemoteIsTyping(typing);
    };

    const onMessagesRead = () => {
      if (!mounted) return;
      setMessages((prev) => prev.map((msg) => msg.sender === "me" ? { ...msg, isRead: true } : msg));
    };

    const onPresenceUpdate = (payload = {}) => {
      const presenceUserId = getPresenceUserId(payload);
      if (!mounted || String(presenceUserId) !== String(USER_ID)) return;
      const presence = getPresence(payload);
      setRemotePresence((prev) => ({
        isOnline: presence.isOnline,
        lastSeen: resolveOfflineLastSeen(presence, prev.lastSeen),
      }));
    };

    const closeCallUi = () => {
      setIsVideoModalOpen(false);
      setSelectedCall(null);
      setShowIncomingModal(false);
      setIncomingCallData({
        name: "",
        avatar: "👤",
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
      socket.on("presence-update", onPresenceUpdate);
      socket.on("call_rejected", onCallRejected);
      socket.on("call_accepted", onCallAccepted);
      socket.on("call-status-update", onCallStatusUpdate);
      socket.on("call_ended", onCallTerminated);
      socket.on("call-ended", onCallTerminated);
      socket.on("call_cancelled", onCallTerminated);
      socket.on("call_expired", onCallTerminated);
      socket.on("connect_error", onConnectError);
    }).catch((err) => {
      console.error("[SMSInput] Socket connect failed:", err.message);
    });

    return () => {
      mounted = false;
      const socket = chatSocketRef.current;
      if (socket) {
        socket.off("new-message", onNewMessage);
        socket.off("message-notification", onNewMessage);
        socket.off("user-typing", onTyping);
        socket.off("messages-read", onMessagesRead);
        socket.off("presence-update", onPresenceUpdate);
        socket.off("call_rejected", onCallRejected);
        socket.off("call_accepted", onCallAccepted);
        socket.off("call-status-update", onCallStatusUpdate);
        socket.off("call_ended", onCallTerminated);
        socket.off("call-ended", onCallTerminated);
        socket.off("call_cancelled", onCallTerminated);
        socket.off("call_expired", onCallTerminated);
        socket.off("connect_error", onConnectError);
      }
      chatSocketRef.current = null;
    };
  }, [chatId, selectedUser, COUNSELOR_ID, USER_ID]);

  // ─── Render Call Item ──────────────────────────────────────────────────
  const renderCallItem = (call) => {
    const isOutgoing = call.direction === "outgoing";
    const callType = normalizeCallType(call.callType || call.type);
    const callLabel = callType === "video" ? t("video") : t("voice");
    const callIcon = callType === "video" ? <FaVideo aria-hidden="true" /> : <FaPhoneAlt aria-hidden="true" />;
    
    let statusText = "";
    let statusIcon = "";
    let statusColor = "#667781";
    
    if (call.status === "completed" || call.status === "active") {
      if (isOutgoing) {
        statusText = t("call_ended");
        statusIcon = <FaPhoneAlt aria-hidden="true" />;
        statusColor = "#667781";
      } else {
        statusText = t("call_ended");
        statusIcon = <FaPhoneAlt aria-hidden="true" />;
        statusColor = "#667781";
      }
    } else if (call.status === "missed") {
      statusText = t("missed_call");
      statusIcon = "❌";
      statusColor = "#d32f2f";
    } else if (call.status === "rejected") {
      if (isOutgoing) {
        statusText = t("cancelled");
        statusIcon = <FaPhoneAlt aria-hidden="true" />;
        statusColor = "#667781";
      } else {
        statusText = t("declined");
        statusIcon = <FaPhoneAlt aria-hidden="true" />;
        statusColor = "#667781";
      }
    } else if (call.status === "cancelled" || call.status === "canceled") {
      statusText = t("cancelled");
      statusIcon = <FaPhoneAlt aria-hidden="true" />;
      statusColor = "#667781";
    } else if (call.status === "ringing" || call.status === "waiting" || call.status === "pending" || call.status === "requested") {
      statusText = t("calling");
      statusIcon = "⏳";
      statusColor = "#f57c00";
    } else {
      statusText = call.status || t("call");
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
      <div className={`smsinput-message ${isOutgoing ? "sent" : "received"}`}>
        <div className="message-bubble call-item" style={{ 
          background: "#ffffff",
          "--call-history-border-color": callTone.borderColor,
          border: "1px solid #e9edef",
          borderLeft: `4px solid ${callTone.borderColor}`,
          borderRadius: "8px",
          padding: "8px 12px",
          maxWidth: "300px",
          marginLeft: isOutgoing ? "auto" : "0",
          marginRight: isOutgoing ? "0" : "auto",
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
            <span className="message-time" style={{ 
              fontSize: "11px", 
              color: "#64748b",
              alignSelf: "flex-end"
            }}>
              {call.time}
            </span>
            <button
              type="button"
              className="sms-message-delete-btn"
              onClick={() => handleDeleteCall(call)}
              disabled={String(deletingCallId) === String(call.callId || call.id || call._id)}
              title={t("delete_call")}
              aria-label={t("delete_call")}
            >
              {String(deletingCallId) === String(call.callId || call.id || call._id) ? (
                <span className="delete-loading">⌛</span>
              ) : (
                <span className="delete-icon">🗑️</span>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ─── Render Message Status ──────────────────────────────────────────────────
  const renderMessageStatus = (message) => {
    if (message.sender !== "me") return null;
    switch (message.status) {
      case "sending":
        return <span className="msg-status sending">⌛</span>;
      case "error":
        return <span className="msg-status error">⚠️</span>;
      default:
        return null;
    }
  };

  if (!selectedUser) {
    return (
      <div className="smsinput-container no-user">
        <div className="smsinput-empty-state">
          <span className="empty-icon">💬</span>
          <h3>{t("no_user_selected")}</h3>
          <p>{t("select_user_to_message")}</p>
          <button className="back-to-list-btn" onClick={handleBack}>← {t("back_to_chat_list")}</button>
        </div>
      </div>
    );
  }

  // ─── FIXED: Render Message Content ────────────────────────────────────
  const renderMessageContent = (item) => {
    // Check if it's an image
    const isImage = item.contentType === "IMAGE" || 
                    (item.attachmentUrl && 
                     (item.attachmentUrl.startsWith('data:image') || 
                      item.attachmentUrl.startsWith('blob:') ||
                      /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/i.test(item.attachmentUrl)));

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
            className="sms-attachment-image"
            loading="lazy"
            style={{ maxWidth: '100%', maxHeight: '300px', borderRadius: '8px' }}
            onError={(e) => {
              e.target.style.display = 'none';
              // Show fallback text
              const parent = e.target.parentElement;
              if (parent) {
                const fallback = document.createElement('div');
                fallback.className = 'message-text';
                fallback.textContent = `📷 ${item.attachmentName || 'Image'}`;
                parent.appendChild(fallback);
              }
            }}
          />
          {item.text && item.text !== item.attachmentName && (
            <div className="message-text" style={{ marginTop: '4px' }}>
              <TranslatedMessage text={item.text} translate={translate} lang={lang} />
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
              className="sms-attachment-link"
              style={{ color: '#075e54', textDecoration: 'underline' }}
            >
              {item.attachmentName || item.text || 'Attachment'}
            </a>
          </div>
          {item.text && item.text !== item.attachmentName && (
            <div className="message-text" style={{ marginTop: '4px' }}>
              <TranslatedMessage text={item.text} translate={translate} lang={lang} />
            </div>
          )}
        </div>
      );
    }

    // Regular text message
    return (
      <div className="message-text">
        {item.sender === 'me' ? (
          <p className="chatMsgText">{item.text}</p>
        ) : (
          <TranslatedMessage text={item.text} translate={translate} lang={lang} />
        )}
      </div>
    );
  };

  // ─── Render ──────────────────────────────────────────────────────────
  const mergedTimeline = getMergedTimeline();
  const searchTerm = chatSearch.trim().toLocaleLowerCase();
  const visibleTimeline = searchTerm
    ? mergedTimeline.filter((item) => String(item.text || "").toLocaleLowerCase().includes(searchTerm))
    : mergedTimeline;

  return (
    <div className="smsinput-container">
      {/* Header */}
      <div className="smsinput-header">
        <div className="header-left">
          <button className="back-button" onClick={handleBack} title={t("back_to_chat_list")}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M20 11H7.83L13.42 5.41L12 4L4 12L12 20L13.41 18.59L7.83 13H20V11Z" fill="currentColor" />
            </svg>
          </button>
          <div className="smsinput-user-info">
            <div className="smsinput-user-avatar">
              {getUserAvatarUrl() ? (
                <ParticipantPhoto src={getUserAvatarUrl()} name={USER_NAME} className="smsinput-user-avatar-img" fallback={<span className="avatar-icon">{getUserAvatarIcon()}</span>} />
              ) : (
                <span className="avatar-icon">{getUserAvatarIcon()}</span>
              )}
              <span className={`status-dot ${remoteStatusClass}`}></span>
            </div>
            <div className="smsinput-user-details">
              <h3>{USER_NAME}</h3>
              <p className="smsinput-user-status">{remotePresenceText}</p>
            </div>
          </div>
        </div>
        <div className="smsinput-call-buttons">
          <button
            className={`sms-call-btn sms-voice-call-btn ${initiatingCallType === "voice" ? "loading" : ""}`}
            onClick={handleVoiceCall}
            disabled={isInitiatingCall || callsClosed}
            title={t("voice_call")}
            aria-label={t("voice_call")}
          >
            <span className="call-icon" aria-hidden="true">
              {initiatingCallType === "voice" ? <FaSpinner className="spinning" /> : <FaPhoneAlt />}
            </span>
          </button>
          <button
            className={`sms-call-btn sms-video-call-btn ${initiatingCallType === "video" ? "loading" : ""}`}
            onClick={handleVideoCall}
            disabled={isInitiatingCall || callsClosed}
            title={t("video_call")}
            aria-label={t("video_call")}
          >
            <span className="call-icon" aria-hidden="true">
              {initiatingCallType === "video" ? <FaSpinner className="spinning" /> : <FaVideo />}
            </span>
          </button>
          <div className="sms-more-options" ref={optionsRef}>
            <button
              className="sms-call-btn sms-more-options-btn"
              onClick={() => setShowOptions((visible) => !visible)}
              title={t("more_options")}
              aria-label={t("more_options")}
              aria-expanded={showOptions}
              aria-haspopup="menu"
            >
              <span className="call-icon" aria-hidden="true">
                <FaEllipsisV />
              </span>
            </button>
            {showOptions && (
              <div className="sms-chat-dropdown-menu" role="menu">
                {counselorOptionsMenuItems.map((item) => (
                  <button
                    key={item.id}
                    className="sms-chat-dropdown-item"
                    onClick={() => handleOptionsMenuClick(item)}
                    role="menuitem"
                  >
                    <span className="sms-chat-dropdown-icon" aria-hidden="true">{item.icon}</span>
                    <span className="sms-chat-dropdown-text">{item.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showChatSearch && (
        <div className="sms-chat-search" role="search">
          <div className="sms-chat-search-input">
          <FaSearch aria-hidden="true" />
          <input
            type="search"
            value={chatSearch}
            onChange={(event) => setChatSearch(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Escape') { setShowChatSearch(false); setChatSearch(''); } }}
            placeholder={lang?.startsWith('hi') ? 'इस चैट में संदेश खोजें' : 'Search messages in this chat'}
            aria-label={lang?.startsWith('hi') ? 'इस चैट में संदेश खोजें' : 'Search messages in this chat'}
            autoFocus
          />
          </div>
          {searchTerm && <span className="sms-chat-search-count" role="status">{visibleTimeline.length} {lang?.startsWith('hi') ? 'मिले' : 'found'}</span>}
          <button type="button" onClick={() => { setShowChatSearch(false); setChatSearch(''); }} aria-label={lang?.startsWith('hi') ? 'खोज बंद करें' : 'Close search'}><FaTimes /></button>
        </div>
      )}

      {/* Error Banner */}
      {callError && (
        <div className="sms-call-error-banner">
          <span className="error-icon">⚠️</span>
          <span className="error-text">{callError}</span>
          <button className="error-close" onClick={() => setCallError(null)}>✕</button>
        </div>
      )}

      {/* Messages Area - FIXED: Using renderMessageContent properly */}
      <div className="smsinput-messages" ref={messagesContainerRef}>
        {isLoadingMessages && mergedTimeline.length === 0 ? (
          <div className="sms-loading-messages">
            <div className="sms-loading-spinner"></div>
            <p>{t("loading_messages")}</p>
          </div>
        ) : error && mergedTimeline.length === 0 ? (
          <div className="sms-error-message">
            <span className="error-icon">⚠️</span>
            <p>{error}</p>
            <button onClick={fetchMessagesFromAPI} className="retry-btn">{t("retry")}</button>
          </div>
        ) : searchTerm && visibleTimeline.length === 0 ? (
          <div className="sms-empty-messages" role="status"><p>{lang?.startsWith('hi') ? 'कोई संदेश नहीं मिला।' : 'No matching messages found.'}</p></div>
        ) : mergedTimeline.length === 0 ? (
          <div className="sms-empty-messages">
            <span className="empty-messages-icon">💬</span>
            <p>{t("no_messages_or_calls")}</p>
            <p className="empty-messages-subtext">{t("start_conversation_hint")}</p>
          </div>
        ) : (
          visibleTimeline.map((item, index) => (
            <React.Fragment key={item.id || `item_${index}`}>
              {getMessageDayKey(item) !== getMessageDayKey(visibleTimeline[index - 1]) && formatMessageDay(item) && (
                <div className="sms-chat-date-separator">{formatMessageDay(item)}</div>
              )}
              
              {item.contentType === "SYSTEM" ? (
                <div className="chat-system-message" role="note">{item.text}</div>
              ) : item.isCall ? (
                renderCallItem(item)
              ) : (
                <div className={`smsinput-message ${item.sender === "me" ? "sent" : "received"}`}>
                  <div className="message-bubble">
                    {/* Render message content based on type */}
                    {renderMessageContent(item)}
                    
                    <div className="message-footer">
                      <span className="message-time">{item.time}</span>
                      {renderMessageStatus(item)}
                      {!item.isTemporary && item.status !== "sending" && item.status !== "error" && (
                        <button
                          type="button"
                          className="sms-message-delete-btn"
                          onClick={() => handleDeleteMessage(item)}
                          disabled={String(deletingMessageId) === String(getMessageIdentifier(item))}
                          title={t("delete_message")}
                          aria-label={t("delete_message")}
                        >
                          {String(deletingMessageId) === String(getMessageIdentifier(item)) ? (
                            <span className="delete-loading">⌛</span>
                          ) : (
                            <span className="delete-icon">🗑️</span>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </React.Fragment>
          ))
        )}
        {remoteIsTyping && (
          <div className="smsinput-message received">
            <div className="message-bubble typing-bubble">
              <div className="typing-dots">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input Form */}
      <SessionBar session={session} viewer="provider" />
      {chatBlocked && <div role="status" className="call-error-banner">{blockedByCounselor ? "You blocked this chat." : "This chat is blocked by the user."}</div>}
      <div className="smsinput-form" role="group" aria-label={t("chat.typePlaceholder")}>
        <div className="smsinput-input-wrapper">
          {mentionQuery !== null && (
            <div className="psychiatrist-mention-menu" role="listbox" aria-label="Psychiatrist suggestions">
              <div className="psychiatrist-mention-heading">Psychiatrists</div>
              {mentionSuggestions.length > 0 ? mentionSuggestions.map((person, index) => {
                const id = person._id || person.id || index;
                const name = person.fullName || person.name || "Psychiatrist";
                const photo = typeof person.profilePhoto === "string"
                  ? person.profilePhoto
                  : person.profilePhoto?.url;
                const specialization = Array.isArray(person.specialization)
                  ? person.specialization[0]
                  : person.specialization;
                return (
                  <button
                    type="button"
                    role="option"
                    aria-selected={index === activeMentionIndex}
                    className={`psychiatrist-mention-option ${index === activeMentionIndex ? "active" : ""}`}
                    key={id}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => selectPsychiatristMention(person)}
                  >
                    <span className="psychiatrist-mention-avatar">
                      {photo ? <img src={photo} alt="" /> : name.charAt(0).toUpperCase()}
                    </span>
                    <span className="psychiatrist-mention-details">
                      <strong>{name}</strong>
                      <small>{specialization || person.qualification || "Psychiatrist"}</small>
                    </span>
                  </button>
                );
              }) : (
                <div className="psychiatrist-mention-empty">
                  {psychiatrists.length === 0 ? "No psychiatrists available" : "No matching psychiatrist"}
                </div>
              )}
            </div>
          )}
          <input ref={fileInputRef} type="file" style={{ display: "none" }} onChange={handleFileSelected} />
          <input ref={cameraInputRef} type="file" capture="environment" style={{ display: "none" }} onChange={handleFileSelected} />
          <button type="button" className="attach-btn" title={t("attach_file")} aria-label={t("attach_file")} disabled={isSending || composerLocked} onClick={handleFileAttachClick}><FaPaperclip aria-hidden="true" /></button>
          <input
            type="text"
            ref={messageInputRef}
            className="smsinput-input"
            placeholder={chatBlocked ? "Messaging is blocked" : sessionClosed ? "Session is not open" : isSending ? t("sending") : t("chat.typePlaceholder")}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              updateMentionQuery(e.target.value, e.target.selectionStart);
            }}
            onKeyDown={handleInputKeyDown}
            disabled={isSending || composerLocked}
          />
          <button
            type="button"
            className={`send-btn ${message.trim() && !isSending ? "active" : ""}`}
            disabled={composerLocked || !message.trim() || isSending}
            onClick={handleSendMessage}
            aria-label={isSending ? t("sending_message") : t("chat.sendMessage")}
            title={isSending ? t("sending") : t("chat.sendMessage")}
          >
            {isSending ? (
              <FaSpinner className="send-btn-spinner" aria-hidden="true" />
            ) : (
              <FaPaperPlane aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {showPrescriptionModal && canPrescribe && (
        <div
          className="prescription-modal-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSending) setShowPrescriptionModal(false);
          }}
        >
          <section className="prescription-modal" role="dialog" aria-modal="true" aria-labelledby="prescription-title">
            <div className="prescription-modal-header">
              <div>
                <span className="prescription-modal-kicker">Patient prescription</span>
                <h2 id="prescription-title">Create Prescription</h2>
                <p>For {USER_NAME}</p>
              </div>
              <button
                type="button"
                className="prescription-modal-close"
                onClick={() => setShowPrescriptionModal(false)}
                disabled={isSending}
                aria-label="Close prescription modal"
              >
                <span aria-hidden="true">&times;</span>
              </button>
            </div>

            <form className="prescription-form" onSubmit={handlePrescriptionSubmit}>
              <label>
                Patient problem <span>*</span>
                <textarea name="problem" value={prescription.problem} onChange={handlePrescriptionChange} placeholder="Describe the patient's problem or diagnosis" rows="2" required />
              </label>
              <div className="prescription-medicines">
                {prescription.medicines.map((item, index) => (
                  <fieldset className="prescription-medicine-card" key={index}>
                    <div className="prescription-medicine-heading">
                      <legend>Medicine {index + 1}</legend>
                      {prescription.medicines.length > 1 && (
                        <button type="button" onClick={() => removePrescriptionMedicine(index)} disabled={isSending} aria-label={`Remove medicine ${index + 1}`}>
                          <FaTrashAlt /> Remove
                        </button>
                      )}
                    </div>
                    <div className="prescription-form-row">
                      <label>
                        Medicine name <span>*</span>
                        <input name="medicine" value={item.medicine} onChange={(event) => handleMedicineChange(index, event)} placeholder="Medicine name" required autoFocus={index === 0} />
                      </label>
                      <label>
                        Dosage <span>*</span>
                        <input name="dosage" value={item.dosage} onChange={(event) => handleMedicineChange(index, event)} placeholder="e.g. 10 mg" required />
                      </label>
                    </div>
                    <div className="prescription-form-row prescription-schedule-row">
                      <div className="prescription-time-field">
                        <span className="prescription-field-label">Time of day <b>*</b></span>
                        <div className="prescription-time-options">
                          {['Morning', 'Afternoon', 'Evening', 'Night'].map((time) => (
                            <button
                              type="button"
                              key={time}
                              className={item.timeOfDay.includes(time) ? 'selected' : ''}
                              onClick={() => toggleMedicineTime(index, time)}
                              aria-pressed={item.timeOfDay.includes(time)}
                            >
                              {time}
                            </button>
                          ))}
                        </div>
                      </div>
                      <label>
                        When to take <span>*</span>
                        <input name="timing" value={item.timing} onChange={(event) => handleMedicineChange(index, event)} placeholder="e.g. After breakfast and dinner" required />
                      </label>
                      <label>
                        Duration
                        <input name="duration" value={item.duration} onChange={(event) => handleMedicineChange(index, event)} placeholder="e.g. 14 days" />
                      </label>
                    </div>
                  </fieldset>
                ))}
              </div>
              <button type="button" className="prescription-add-medicine" onClick={addPrescriptionMedicine} disabled={isSending}>
                <FaPlus /> Add another medicine
              </button>
              <label>
                Instructions
                <textarea name="instructions" value={prescription.instructions} onChange={handlePrescriptionChange} placeholder="Additional instructions for the patient" rows="3" />
              </label>

              <div className="prescription-signature-section">
                <div className="prescription-signature-header">
                  <div>
                    <span className="prescription-signature-label">Doctor signature</span>
                    <p>Draw or upload the psychiatrist signature for the final PDF.</p>
                  </div>
                  <div className="prescription-signature-toggle">
                    <button type="button" className={signatureMode === 'draw' ? 'active' : ''} onClick={() => setSignatureMode('draw')} disabled={isSending}>Draw</button>
                    <button type="button" className={signatureMode === 'upload' ? 'active' : ''} onClick={() => setSignatureMode('upload')} disabled={isSending}>Upload</button>
                  </div>
                </div>

                {signatureMode === 'draw' ? (
                  <div className="prescription-signature-pad-wrapper">
                    <canvas
                      ref={signatureCanvasRef}
                      className="prescription-signature-pad"
                      onPointerDown={handleSignaturePointerDown}
                      onPointerMove={handleSignaturePointerMove}
                      onPointerUp={handleSignaturePointerEnd}
                      onPointerLeave={handleSignaturePointerEnd}
                      onPointerCancel={handleSignaturePointerEnd}
                    />
                    <div className="prescription-signature-actions">
                      <button type="button" className="prescription-clear-signature-btn" onClick={clearSignatureCanvas} disabled={isSending || !signatureDataUrl}>Clear</button>
                    </div>
                  </div>
                ) : (
                  <div className="prescription-signature-upload-wrapper">
                    <label className="prescription-signature-upload-label">
                      <input type="file" accept="image/*" onChange={handleSignatureUpload} disabled={isSending} />
                      <span>Choose signature image</span>
                    </label>
                    {signatureDataUrl && (
                      <div className="prescription-signature-preview">
                        <img src={signatureDataUrl} alt="Uploaded doctor signature" />
                        <button type="button" className="prescription-clear-signature-btn" onClick={clearSignatureCanvas} disabled={isSending}>Remove</button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <div className="prescription-modal-actions">
                <button type="button" className="prescription-cancel-btn" onClick={() => setShowPrescriptionModal(false)} disabled={isSending}>Cancel</button>
                <button type="submit" className="prescription-send-btn" disabled={isSending || !prescription.problem.trim() || prescription.medicines.some((item) => !item.medicine.trim() || !item.dosage.trim() || !item.timeOfDay.length || !item.timing.trim())}>
                  {isSending ? <FaSpinner className="spinning" /> : <FaPrescriptionBottleAlt />}
                  {isSending ? 'Sending...' : 'Send Prescription'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Call Modals */}
      <VideoCallModal
        isOpen={isVideoModalOpen}
        onClose={handleCloseModal}
        callData={selectedCall}
        callMode={selectedCall?.callType || selectedCall?.type || "video"}
        currentUser={{ id: COUNSELOR_ID, role: "counsellor" }}
        onEndCall={handleEndIncomingCall}
      />

      <IncomingCallModal
        isOpen={showIncomingModal}
        onClose={() => setShowIncomingModal(false)}
        callType={incomingCallData.callType}
        callerName={incomingCallData.name}
        callerImage={incomingCallData.avatar}
        callData={incomingCallData}
        onAccept={handleJoinIncomingCall}
        onReject={handleRejectIncomingCall}
        fallbackName="Anonymous User"
      />

      {renderCameraPreview()}

      <PhotoPreviewModal
        isOpen={!!photoPreview}
        photoSrc={photoPreview}
        onSend={handleSendPhoto}
        onCancel={() => setPhotoPreview(null)}
        loading={photoSending}
      />
    </div>
  );
};

export default SMSInput;
