import useSocketRefresh from "../../../../hooks/useSocketRefresh";
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaSearch } from 'react-icons/fa';
import './ChatInterface.css';
import { API_BASE_URL } from '../../../../axiosConfig';
import axiosInstance from '../../../../axiosConfig';
import { useUserTranslation } from '../../../../i18n/LanguageContext';
import { getPresence } from '../../../../utils/presence';
import socketService from '../../../../services/socketService';

const LAST_OPEN_USER_CHAT_KEY = 'humaeli:last-open-chat:user';

const ChatInterface = ({ setActiveTab, onOpenConversation, selectedChatId }) => {
    const navigate = useNavigate();
    const { t, lang, setLang } = useUserTranslation();
    const [isMobile, setIsMobile] = useState(() => window.innerWidth <= 768);

    // State for counselors and chats
    const [counselors, setCounselors] = useState([]);
    const [originalCounselors, setOriginalCounselors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [initialLoading, setInitialLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeFilter, setActiveFilter] = useState('all');
    const [contextMenu, setContextMenu] = useState({
        visible: false,
        x: 0,
        y: 0,
        counselor: null
    });
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [counselorToDelete, setCounselorToDelete] = useState(null);
    const [error, setError] = useState(null);
    const [isTranslating, setIsTranslating] = useState(false);

    // Refs for long press
    const longPressTimer = useRef(null);
    const pressedItem = useRef(null);
    const touchMoved = useRef(false);
    const initialConversationOpened = useRef(false);

    // Function to get profile photo URL
    const getProfilePhotoUrl = (counselor) => {
        if (counselor?.profilePhoto?.url) {
            return counselor.profilePhoto.url;
        }
        if (counselor?.avatar && typeof counselor.avatar === 'string' && counselor.avatar.startsWith('http')) {
            return counselor.avatar;
        }
        return null;
    };

    // Get avatar initials
    const getInitials = (name) => {
        if (!name) return '👤';
        return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
    };

    // Get random color for avatar based on name
    const getAvatarColor = (name) => {
        if (!name) return '#4f46e5';

        const colors = [
            '#4f46e5', '#0891b2', '#059669', '#b45309', '#c2410c',
            '#7e22ce', '#be123c', '#1e40af', '#0f766e', '#6b21a8',
            '#d97706', '#dc2626', '#16a34a', '#9333ea', '#db2777'
        ];

        let hash = 0;
        for (let i = 0; i < name.length; i++) {
            hash = name.charCodeAt(i) + ((hash << 5) - hash);
        }

        const index = Math.abs(hash) % colors.length;
        return colors[index];
    };

    // Format time for display (relative time)
    const formatTime = (timeString) => {
        if (!timeString) return '';

        try {
            const messageTime = new Date(timeString);
            const now = new Date();
            const diffMs = now - messageTime;
            const diffMins = Math.floor(diffMs / (1000 * 60));
            const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
            const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

            if (diffMins < 1) return t('just_now');
            if (diffHours < 1) return `${diffMins}m ago`;
            if (diffDays === 0) return messageTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            if (diffDays === 1) return t('yesterday');
            if (diffDays < 7) return messageTime.toLocaleDateString([], { weekday: 'short' });
            if (diffDays < 30) return `${diffDays}d ago`;
            return messageTime.toLocaleDateString([], { month: 'short', day: 'numeric' });
        } catch (error) {
            return timeString;
        }
    };

    // Format full date and time for tooltip
    const formatFullDateTime = (timeString) => {
        if (!timeString) return '';
        try {
            const date = new Date(timeString);
            return date.toLocaleString([], {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            });
        } catch (error) {
            return timeString;
        }
    };

    // Format last seen time
    const formatLastSeen = (lastSeen) => {
        if (!lastSeen) return t('offline');

        try {
            const lastSeenTime = new Date(lastSeen);
            const now = new Date();
            const diffMs = now - lastSeenTime;
            const diffMins = Math.floor(diffMs / (1000 * 60));
            const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
            const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

            if (diffMins < 1) return t('just_now');
            if (diffHours < 1) return `${diffMins} ${t('min_ago')}`;
            if (diffHours < 24) return `${diffHours} ${t('hour_ago')}`;
            if (diffDays === 1) return t('yesterday');
            if (diffDays < 7) return `${diffDays} ${t('day_ago')}`;
            return lastSeenTime.toLocaleDateString();
        } catch (error) {
            return t('offline');
        }
    };

    // Fetch chats from API
    const fetchChats = useCallback(async (isInitial = false) => {
        try {
            if (isInitial) {
                setInitialLoading(true);
            }
            setLoading(true);
            setError(null);

            // Get token from localStorage
            const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
            if (!token) {
                console.log('No access token found');
                setCounselors([]);
                setLoading(false);
                setInitialLoading(false);
                return;
            }

                const response = await axiosInstance.get(`${API_BASE_URL}/api/chat/chats`, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                });

                const data = response.data;
                console.log('Chat data received:', data);

                // Check for chats in multiple possible locations
                const chatsArray = data.chats || data.data?.chats || (Array.isArray(data) ? data : []);

                if (Array.isArray(chatsArray)) {
                    // Transform API data to counselor list format
                    const counselorList = chatsArray.map(chat => {
                    const otherParty = chat.otherParty || {};
                    const lastMessage = chat.lastMessage?.content || t('no_messages');
                    const lastMessageTime = chat.lastMessage?.createdAt || chat.updatedAt || chat.startedAt;

                    // Get the specialization as string
                    let specialization = t('counselor');
                    if (otherParty.specialization) {
                        if (Array.isArray(otherParty.specialization) && otherParty.specialization.length > 0) {
                            specialization = otherParty.specialization[0];
                        } else if (typeof otherParty.specialization === 'string') {
                            specialization = otherParty.specialization;
                        }
                    }

                    const presence = getPresence(otherParty);

                    return {
                        id: otherParty.id || chat.chatId,
                        chatMongoId: chat.id || chat._id || null,
                        name: otherParty.name || t('unknown_counselor'),
                        lastMessage: lastMessage,
                        lastMessageTime: lastMessageTime,
                        fullDateTime: formatFullDateTime(lastMessageTime),
                        unread: chat.unreadCount || 0,
                        online: presence.isOnline,
                        isOnline: presence.isOnline,
                        lastSeen: presence.lastSeen,
                        avatar: otherParty.avatar || null,
                        avatarType: 'image',
                        specialization: specialization,
                        chatId: chat.chatId,
                        user: {},
                        startedAt: chat.startedAt,
                        acceptedAt: chat.acceptedAt,
                        status: chat.status,
                        isArchived: Boolean(chat.isArchived),
                        isExpired: chat.isExpired,
                        messages: [],
                        messageCount: 0
                    };
                });

                // Sort by latest message time (most recent first)
                counselorList.sort((a, b) => {
                    const timeA = a.lastMessageTime ? new Date(a.lastMessageTime).getTime() : 0;
                    const timeB = b.lastMessageTime ? new Date(b.lastMessageTime).getTime() : 0;
                    return timeB - timeA;
                });

                    console.log('Transformed counselor list:', counselorList);
                    setOriginalCounselors(counselorList);
                    setCounselors(counselorList);

                    // Also save to localStorage for offline access
                    try {
                        const savedChats = JSON.parse(localStorage.getItem('activeChats') || '[]');
                        const mergedChats = chatsArray.map(chat => {
                            const saved = savedChats.find(item => item.chatId === chat.chatId && chat.chatId);
                            return { ...chat, messages: Array.isArray(saved?.messages) ? saved.messages : [] };
                        });
                        localStorage.setItem('activeChats', JSON.stringify(mergedChats));
                    } catch (error) {
                        console.error('Error saving chats to localStorage:', error);
                    }
                } else {
                    console.log('No valid chats array found in response');
                    setCounselors([]);
                    localStorage.setItem('activeChats', JSON.stringify([]));
                }
        } catch (error) {
            console.error('Error fetching chats:', error);
            setError(error.message);

            // Try to load from localStorage as fallback
            try {
                if (error.response) return;
                const savedChats = localStorage.getItem('activeChats');
                if (savedChats) {
                    const chats = JSON.parse(savedChats);
                    if (Array.isArray(chats) && chats.length > 0) {
                        const counselorList = chats.map(chat => {
                            const otherParty = chat.otherParty || {};
                            const lastMessage = chat.lastMessage?.content || 'No messages yet';
                            const lastMessageTime = chat.lastMessage?.createdAt || chat.updatedAt || chat.startedAt;

                            let specialization = t('counselor');
                            if (otherParty.specialization) {
                                if (Array.isArray(otherParty.specialization) && otherParty.specialization.length > 0) {
                                    specialization = otherParty.specialization[0];
                                } else if (typeof otherParty.specialization === 'string') {
                                    specialization = otherParty.specialization;
                                }
                            }

                            const presence = getPresence(otherParty);

                            return {
                                id: otherParty.id || chat.chatId,
                                chatMongoId: chat.id || chat._id || null,
                                name: otherParty.name || t('unknown_counselor'),
                                lastMessage: lastMessage,
                                lastMessageTime: lastMessageTime,
                                fullDateTime: formatFullDateTime(lastMessageTime),
                                unread: chat.unreadCount || 0,
                                online: presence.isOnline,
                                isOnline: presence.isOnline,
                                lastSeen: presence.lastSeen,
                                avatar: otherParty.avatar || null,
                                avatarType: 'image',
                                specialization: specialization,
                                chatId: chat.chatId,
                                user: {},
                                startedAt: chat.startedAt,
                                acceptedAt: chat.acceptedAt,
                                status: chat.status,
                                isArchived: Boolean(chat.isArchived),
                                isExpired: chat.isExpired,
                                messages: [],
                                messageCount: 0
                            };
                        });

                        counselorList.sort((a, b) => {
                            const timeA = a.lastMessageTime ? new Date(a.lastMessageTime).getTime() : 0;
                            const timeB = b.lastMessageTime ? new Date(b.lastMessageTime).getTime() : 0;
                            return timeB - timeA;
                        });

                        setOriginalCounselors(counselorList);
                        setCounselors(counselorList);
                        setError(null);
                    }
                }
            } catch (localError) {
                console.error('Error loading chats from localStorage:', localError);
            }
        } finally {
            setLoading(false);
            setInitialLoading(false);
        }
    }, []);

    useEffect(() => {
        const refreshOnReconnect = () => fetchChats(false);
        window.addEventListener('online', refreshOnReconnect);
        return () => window.removeEventListener('online', refreshOnReconnect);
    }, [fetchChats]);

    // Mark chat as read
    const markChatAsRead = useCallback(async (chatId) => {
        try {
            const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
            if (!token) return;

                const response = await axiosInstance.post(`${API_BASE_URL}/api/chat/mark-all-read`, {
                    chatId: chatId,
                }, {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                    }
                });

            if (response.status === 200) {
                // Update local state
                setCounselors(prev => prev.map(c =>
                    c.id === chatId ? { ...c, unread: 0 } : c
                ));
            }
        } catch (error) {
            console.error('Error marking chat as read:', error);
        }
    }, []);

    // Delete chat
    const deleteChat = useCallback(async (chatId) => {
        try {
            const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
            if (!token) return false;

            const response = await fetch(`${API_BASE_URL}/api/chat/chat/${chatId}`, {
                    method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                // Remove from local state
                setCounselors(prev => prev.filter(c =>
                    c.id !== chatId && c.chatId !== chatId && c.chatMongoId !== chatId
                ));

                // Also remove from localStorage
                try {
                    const savedChats = JSON.parse(localStorage.getItem('activeChats') || '[]');
                    const updatedChats = savedChats.filter(chat =>
                        chat.chatId !== chatId && chat.id !== chatId && chat._id !== chatId
                    );
                    localStorage.setItem('activeChats', JSON.stringify(updatedChats));
                } catch (error) {
                    console.error('Error updating localStorage:', error);
                }

                return true;
            }
            return false;
        } catch (error) {
            console.error('Error deleting chat:', error);
            return false;
        }
    }, []);

    // Load active chats from API
    useEffect(() => {


        // Listen for storage changes (for multiple tabs)
        const handleStorageChange = (e) => {
            if (e.key === 'activeChats') {
                fetchChats(false);
            }
        };

        const handleManualRefresh = () => fetchChats(false);

        window.addEventListener('storage', handleStorageChange);
        window.addEventListener('chat:refresh-list', handleManualRefresh);

        return () => {
            window.removeEventListener('storage', handleStorageChange);
            window.removeEventListener('chat:refresh-list', handleManualRefresh);
        };
    }, [fetchChats]);

    useSocketRefresh(() => fetchChats(false), ["chat-list-update", "chats:updated", "chat-status-update", "messages-read"]);

    // Translate counselor list messages when language changes
    useEffect(() => {
        if (!lang || lang === 'en' || !originalCounselors || originalCounselors.length === 0) {
            return;
        }

        const translateCounselors = async () => {
        };

        if (originalCounselors.length > 0) {
            setCounselors(originalCounselors);
        }
    }, [originalCounselors]);

    // Handle counselor selection
    const handleCounselorSelect = useCallback(async (counselor) => {
        if (contextMenu.visible) return;

        // Mark messages as read
        await markChatAsRead(counselor.id);

        const conversation = {
            chatId: counselor.chatId,
            counselor: {
                id: counselor.id,
                name: counselor.name,
                specialization: counselor.specialization,
                online: counselor.online,
                lastSeen: counselor.lastSeen,
                avatar: counselor.avatar,
                profilePhoto: counselor.avatar,
                avatarType: counselor.avatarType
            },
            user: counselor.user
        };

        localStorage.setItem(LAST_OPEN_USER_CHAT_KEY, counselor.chatId);

        if (onOpenConversation) {
            onOpenConversation(conversation);
            return;
        }

        navigate("/chat", { state: conversation });
    }, [contextMenu.visible, markChatAsRead, navigate, onOpenConversation]);

    // Keep the most recently opened conversation visible whenever the Chat tab
    // is revisited. On a fresh account/browser, the newest conversation is used.
    useEffect(() => {
        if (
            initialConversationOpened.current ||
            loading ||
            selectedChatId ||
            counselors.length === 0
        ) {
            return;
        }

        const lastChatId = localStorage.getItem(LAST_OPEN_USER_CHAT_KEY);
        const conversationToOpen =
            counselors.find((item) => String(item.chatId) === String(lastChatId)) ||
            counselors.find((item) => !item.isArchived && item.status !== 'archived') ||
            counselors[0];

        if (!conversationToOpen) return;
        initialConversationOpened.current = true;
        handleCounselorSelect(conversationToOpen);
    }, [counselors, handleCounselorSelect, loading, selectedChatId]);

    // Handle start new chat
    const handleStartNewChat = useCallback(() => {
        if (setActiveTab) {
            setActiveTab("Live Chat");
        } else {
            navigate('/counselor-directory');
        }
    }, [setActiveTab, navigate]);

    // Handle right click (desktop context menu)
    const handleContextMenu = useCallback((e, counselor) => {
        e.preventDefault();
        e.stopPropagation();
        setContextMenu({
            visible: true,
            x: e.pageX,
            y: e.pageY,
            counselor: counselor
        });
    }, []);

    // Handle long press start (mobile)
    const handleTouchStart = useCallback((e, counselor) => {
        touchMoved.current = false;
        pressedItem.current = counselor;

        longPressTimer.current = setTimeout(() => {
            if (pressedItem.current && !touchMoved.current) {
                if (window.navigator.vibrate) {
                    window.navigator.vibrate(50);
                }

                const touch = e.touches[0];
                setContextMenu({
                    visible: true,
                    x: touch.pageX,
                    y: touch.pageY,
                    counselor: counselor
                });
            }
        }, 500);
    }, []);

    // Handle touch end (clears long press timer; actual click handling is done elsewhere)
    const handleTouchEnd = useCallback((e) => {
        if (longPressTimer.current) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
        }
        // No additional actions needed here; click is handled by onClick/onTouchStart logic.
    }, []);

    // Handle touch move
    const handleTouchMove = useCallback((e) => {
        touchMoved.current = true;

        if (longPressTimer.current) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
        }
        pressedItem.current = null;
    }, []);

    // Handle touch cancel
    const handleTouchCancel = useCallback(() => {
        if (longPressTimer.current) {
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
        }
        pressedItem.current = null;
        touchMoved.current = false;
    }, []);

    // Handle click for mobile
    const handleItemClick = useCallback((e, counselor) => {
        if (contextMenu.visible || touchMoved.current) {
            return;
        }
        handleCounselorSelect(counselor);
    }, [contextMenu.visible, handleCounselorSelect]);

    // Close context menu
    const closeContextMenu = useCallback(() => {
        setContextMenu({ visible: false, x: 0, y: 0, counselor: null });
    }, []);

    // Handle delete chat
    const handleDeleteChat = useCallback((counselor) => {
        setCounselorToDelete(counselor);
        setShowDeleteConfirm(true);
        closeContextMenu();
    }, [closeContextMenu]);

    const handleArchiveChat = useCallback(async (counselor) => {
        const chatId = counselor.chatMongoId || counselor.chatId;
        const nextArchived = !counselor.isArchived;

        closeContextMenu();
        try {
            const token = localStorage.getItem('accessToken') || localStorage.getItem('token');
            if (!token) return;

            await axiosInstance.patch(
                `${API_BASE_URL}/api/chat/chat/${chatId}/archive`,
                { archived: nextArchived },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            const updateArchiveState = (items) => items.map((item) =>
                (item.chatMongoId === chatId || item.chatId === chatId)
                    ? { ...item, isArchived: nextArchived }
                    : item
            );
            setCounselors(updateArchiveState);
            setOriginalCounselors(updateArchiveState);

            if (window.navigator.vibrate) {
                window.navigator.vibrate(40);
            }
        } catch (error) {
            console.error('Error updating archive status:', error);
            setError(error.response?.data?.error || 'Unable to update archived chat');
        }
    }, [closeContextMenu]);

    // Confirm delete chat
    const confirmDeleteChat = useCallback(async () => {
        if (counselorToDelete) {
            const success = await deleteChat(
                counselorToDelete.chatMongoId || counselorToDelete.chatId
            );

            if (success && window.navigator.vibrate) {
                window.navigator.vibrate([50, 30, 50]);
            }

            setShowDeleteConfirm(false);
            setCounselorToDelete(null);
        }
    }, [counselorToDelete, deleteChat]);

    // Handle click outside context menu
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (!e.target.closest('.context-menu')) {
                closeContextMenu();
            }
        };

        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
    }, [closeContextMenu]);

    // Handle escape key
    useEffect(() => {
        const handleEscKey = (e) => {
            if (e.key === 'Escape') {
                closeContextMenu();
            }
        };

        document.addEventListener('keydown', handleEscKey);
        return () => document.removeEventListener('keydown', handleEscKey);
    }, [closeContextMenu]);

    // Filter counselors by search and inbox status.
    const filteredCounselors = counselors.filter((counselor) => {
        const query = searchTerm.trim().toLowerCase();
        const matchesSearch =
            counselor.name.toLowerCase().includes(query) ||
            counselor.specialization.toLowerCase().includes(query) ||
            String(counselor.lastMessage || '').toLowerCase().includes(query);
        const isArchived = counselor.status === 'archived' || counselor.isArchived;
        const matchesFilter =
            activeFilter === 'all'
                ? !isArchived
                : activeFilter === 'unread'
                    ? counselor.unread > 0 && !isArchived
                    : isArchived;

        return matchesSearch && matchesFilter;
    });

    // Render avatar with profile photo support
    const renderAvatar = useCallback((counselor, size = 'md') => {
        const profilePhotoUrl = getProfilePhotoUrl(counselor);

        if (profilePhotoUrl) {
            return (
                <img
                    src={profilePhotoUrl}
                    alt={counselor.name}
                    className={`counselor-avatar-img-${size}`}
                    onError={(e) => {
                        e.target.style.display = 'none';
                        const parent = e.target.parentElement;
                        if (parent) {
                            parent.classList.add('avatar-fallback');
                            parent.setAttribute('data-initials', getInitials(counselor.name));
                            parent.style.backgroundColor = getAvatarColor(counselor.name);
                            parent.innerHTML = getInitials(counselor.name);
                        }
                    }}
                />
            );
        }

        return (
            <div
                className={`counselor-avatar-initials-${size}`}
                style={{ backgroundColor: getAvatarColor(counselor.name) }}
            >
                {getInitials(counselor.name)}
            </div>
        );
    }, []);

    return (
        <div className="chatAppContainer">
            <div className="counselorSidebar">
                <div className="counselorSidebarHeader">
                    <div data-search-field className="counselorSearchBox">
                        <FaSearch className="counselorSearchIcon" aria-hidden="true" />
                        <input
                            type="search"
                            placeholder={t('search_chats')}
                            className="counselorSearchInput"
                            value={searchTerm}
                            onChange={(event) => setSearchTerm(event.target.value)}
                            aria-label={t('search_chats')}
                        />
                    </div>
                </div>

                <div className="chatFilterBar" role="tablist" aria-label={t('search_chats')}>
                    {[
                        { id: 'all', label: `${t('all')} ${t('chat')}` },
                        { id: 'unread', label: t('unread') },
                        { id: 'archived', label: t('archived') }
                    ].map((filter) => (
                        <button
                            key={filter.id}
                            type="button"
                            role="tab"
                            aria-selected={activeFilter === filter.id}
                            className={`chatFilterPill ${activeFilter === filter.id ? 'active' : ''}`}
                            onClick={() => setActiveFilter(filter.id)}
                        >
                            {filter.label}
                        </button>
                    ))}
                </div>

                <div className="counselorListContainer">
                    {/* Initial Loading - Full screen centered */}
                    

                    {/* Refresh Loading - Overlay style */}
                   

                    {/* Error State */}
                    {!initialLoading && !loading && error && (
                        <div className="error-message">
                            <p>⚠️ {error}</p>
                            <button onClick={() => fetchChats(false)} className="retry-button">
                                {t('retry')}
                            </button>
                        </div>
                    )}

                    {/* Chat List */}
                    {!initialLoading && !loading && !error && filteredCounselors.length > 0 && (
                        filteredCounselors.map(counselor => (
                            <div
                                key={counselor.id}
                                className={`counselorListItemWrapper ${selectedChatId === counselor.chatId ? "selected" : ""}`}
                                onClick={(e) => handleItemClick(e, counselor)}
                                onContextMenu={(e) => handleContextMenu(e, counselor)}
                                onTouchStart={(e) => handleTouchStart(e, counselor)}
                                onTouchEnd={handleTouchEnd}
                                onTouchMove={handleTouchMove}
                                onTouchCancel={handleTouchCancel}
                            >
                                <div className="counselorListItem">
                                    <div className="counselorAvatarContainer">
                                        <div className="counselorAvatar">
                                            {renderAvatar(counselor, 'md')}
                                        </div>
                                        <div className={`counselorStatus ${counselor.online ? 'counselorStatusOnline' : 'counselorStatusOffline'}`} />
                                    </div>

                                    <div className="counselorInfo">
                                        <div className="counselorNameRow">
                                            <h3 className="counselorName">{counselor.name}</h3>
                                            <div className="counselorHeaderMeta">
                                                {!counselor.online && counselor.lastSeen && (
                                                    <span className="counselorLastSeen">
                                                        {t('last_seen')}: {formatLastSeen(counselor.lastSeen)}
                                                    </span>
                                                )}
                                                <span className="counselorTime" title={counselor.fullDateTime}>
                                                    {formatTime(counselor.lastMessageTime)}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="counselorDetailsRow">
                                            <div className="counselorMetaInfo">
                                                <span className="counselorSpecialization">{counselor.specialization}</span>
                                                {counselor.status === 'accepted' && (
                                                    <span className="counselorStatusBadge accepted">{t('accepted_status')}</span>
                                                )}
                                                {counselor.isExpired && (
                                                    <span className="counselorStatusBadge expired">{t('expired_status')}</span>
                                                )}
                                            </div>
                                            <div className="counselorLastMessageRow">
                                                <p className="counselorLastMessage">{counselor.lastMessage}</p>
                                            </div>
                                        </div>
                                        {counselor.unread > 0 && (
                                            <span className="counselorUnreadBadge">{counselor.unread}</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ))
                    )}

                    {/* No Chats State */}
                    {!initialLoading && !loading && !error && filteredCounselors.length === 0 && !initialLoading && (
                        <div className="no-chats-message">
                            {searchTerm ? (
                                <>
                                    <p>No chats match “{searchTerm}”.</p>
                                    <button onClick={() => setSearchTerm('')} className="start-chat-link">
                                        Clear search
                                    </button>
                                </>
                            ) : (
                                <>
                                    <p>{t('no_chats')}</p>
                                    <button onClick={handleStartNewChat} className="start-chat-link">
                                        {t('start_chat')}
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Context Menu */}
            {contextMenu.visible && contextMenu.counselor && (
                <div
                    className="context-menu"
                    style={{
                        position: 'fixed',
                        top: Math.min(contextMenu.y, window.innerHeight - 200),
                        left: Math.min(contextMenu.x, window.innerWidth - 220),
                        zIndex: 1000
                    }}
                >
                    <div className="context-menu-header">
                        <div className="context-menu-avatar">
                            {renderAvatar(contextMenu.counselor, 'sm')}
                        </div>
                        <div className="context-menu-header-info">
                            <span className="context-menu-counselor-name">
                                {contextMenu.counselor.name}
                            </span>
                            <span className="context-menu-status">
                                {contextMenu.counselor.online ? `🟢 ${t('online')}` : `⚫ ${t('offline')}`}
                            </span>
                            <span className="context-menu-time">
                                {t('last_message')}: {contextMenu.counselor.fullDateTime}
                            </span>
                        </div>
                    </div>
                    <div className="context-menu-items">
                        <button
                            className="context-menu-item"
                            onClick={() => {
                                markChatAsRead(contextMenu.counselor.id);
                                closeContextMenu();
                            }}
                        >
                            <span className="context-menu-icon">✓</span>
                            <span className="context-menu-text">{t('mark_as_read')}</span>
                        </button>
                        <button
                            className="context-menu-item"
                            onClick={() => handleArchiveChat(contextMenu.counselor)}
                        >
                            <span className="context-menu-icon" aria-hidden="true">
                                {contextMenu.counselor.isArchived ? '↩' : '▣'}
                            </span>
                            <span className="context-menu-text">
                                {contextMenu.counselor.isArchived ? 'Unarchive chat' : 'Archive chat'}
                            </span>
                        </button>
                        <button
                            className="context-menu-item delete"
                            onClick={() => handleDeleteChat(contextMenu.counselor)}
                        >
                            <span className="context-menu-icon">🗑️</span>
                            <span className="context-menu-text">{t('delete_chat')}</span>
                        </button>
                        <button
                            className="context-menu-item"
                            onClick={closeContextMenu}
                        >
                            <span className="context-menu-icon">✕</span>
                            <span className="context-menu-text">{t('cancel')}</span>
                        </button>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {showDeleteConfirm && counselorToDelete && (
                <div className="modal-overlay" onClick={() => setShowDeleteConfirm(false)}>
                    <div className="modal-container" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3 className="modal-title">{t('delete_chat')}</h3>
                        </div>
                        <div className="modal-body">
                            <div className="delete-counselor-info">
                                <div className="delete-avatar">
                                    {renderAvatar(counselorToDelete, 'lg')}
                                </div>
                                <div className="delete-info">
                                    <strong>{counselorToDelete.name}</strong>
                                    <span className="delete-specialization">{counselorToDelete.specialization}</span>
                                </div>
                            </div>
                            <p>{t('delete_chat')}?</p>
                            {counselorToDelete.fullDateTime && (
                                <p className="chat-time-info">
                                    Last message: {counselorToDelete.fullDateTime}
                                </p>
                            )}
                        </div>
                        <div className="modal-footer">
                            <button
                                className="btn-secondary"
                                onClick={() => setShowDeleteConfirm(false)}
                            >
                                {t('cancel')}
                            </button>
                            <button
                                className="btn-danger"
                                onClick={confirmDeleteChat}
                            >
                                {t('delete_chat')}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ChatInterface;
