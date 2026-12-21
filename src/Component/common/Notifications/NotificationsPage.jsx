import useSocketRefresh from "../../../hooks/useSocketRefresh";
import { isProfessionalRole } from "../../../authtication/authSession.js";
import React, { useRef, useState } from "react";
import { FaBell, FaCalendarAlt, FaCheck, FaCommentAlt, FaTrash } from "react-icons/fa";
import axiosInstance from "../../../axiosConfig";
import { useCounselorTranslation, useUserTranslation, useCounselorApiTranslation, useUserApiTranslation } from "../../../i18n/LanguageContext";
import "./Notifications.css";
import CounselorNotificationsView from "./CounselorNotificationsView";
import { PortalText } from "../PortalTranslation";

const icons = {
  appointment: <FaCalendarAlt />,
  message: <FaCommentAlt />,
  chat: <FaCommentAlt />,
  ai: <i className="fas fa-robot" aria-hidden="true" />,
};

const localizeKnownNotification = (item, t) => {
  const title = String(item.title || "");
  const message = String(item.message || "");
  const amount = message.match(/₹\s*[\d,.]+/)?.[0] || "";
  const isPayment = /payment deducted|deducted from|deducted for/i.test(`${title} ${message}`);

  if (!isPayment) return null;

  const channel = /video/i.test(title)
    ? t("video_call")
    : /voice/i.test(title)
      ? t("voice_call")
      : t("chat");

  return {
    title: `${channel} · ${t("wallet_payments")}`,
    message: [amount, channel, t("wallet")].filter(Boolean).join(" · "),
  };
};

const NotificationsPage = ({ role = "user", onOpenNotification }) => {
  const isCounselor = role === "counselor" || isProfessionalRole(role);
  const userTranslation = useUserTranslation();
  const counselorTranslation = useCounselorTranslation();
  const userApiTranslation = useUserApiTranslation();
  const counselorApiTranslation = useCounselorApiTranslation();
  const { t, lang } = isCounselor ? counselorTranslation : userTranslation;
  const { translate } = isCounselor ? counselorApiTranslation : userApiTranslation;
  const filters = [
    { value: "all", label: t("all") },
    { value: "unread", label: t("unread") },
    { value: "appointment", label: t("appointments") },
    { value: "message", label: t("chats") },
  ];
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [type, setType] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const requestRef = useRef(0);

  const load = async () => {
    const requestId = ++requestRef.current;
    try {
      setLoading(true);
      const response = await axiosInstance.get("/api/notifications", {
        params: { page, limit: pageSize, ...(type ? { type } : {}), ...(unreadOnly ? { unread: true } : {}) },
      });
      const items = (response.data?.notifications || []).map((item) => ({ ...item, displayKind: /reminder/i.test(item.title || "") ? "reminder" : /new chat request/i.test(item.title || "") ? "request" : item.type }));
      const localizedItems = lang === "en-US" ? items : await Promise.all(items.map(async (item) => {
        const knownTranslation = localizeKnownNotification(item, t);
        if (knownTranslation) return { ...item, ...knownTranslation };
        return {
          ...item,
          title: item.title ? await translate(item.title) : item.title,
          message: item.message ? await translate(item.message) : item.message,
        };
      }));
      if (requestId !== requestRef.current) return;
      setNotifications(localizedItems);
      const totalItems = Number(response.data?.pagination?.total || 0);
      setTotal(totalItems);
      setPage(current => Math.min(current, Math.max(1, Math.ceil(totalItems / pageSize))));
      setUnreadCount(Number(response.data?.unreadCount || 0));
    } catch (error) {
      console.error("Notifications page load failed:", error);
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  };

  useSocketRefresh(load, ["notification:new", "notifications:updated"], true, {
    refreshKey: JSON.stringify([type, unreadOnly, lang, page, pageSize]),
  });

  const changed = () => window.dispatchEvent(new Event("notifications:changed"));

  const markRead = async (id) => {
    await axiosInstance.patch(`/api/notifications/${id}/read`);
    setNotifications((items) => unreadOnly ? items.filter((item) => item._id !== id) : items.map((item) => item._id === id ? { ...item, isRead: true } : item));
    setUnreadCount((count) => Math.max(0, count - 1));
    changed();
    if (unreadOnly) void load();
  };

  const markAll = async () => {
    await axiosInstance.patch("/api/notifications/read-all");
    setNotifications((items) => unreadOnly ? [] : items.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);
    changed();
    if (unreadOnly) void load();
  };

  const remove = async (id) => {
    await axiosInstance.delete(`/api/notifications/${id}`);
    const removed = notifications.find((item) => item._id === id);
    setNotifications((items) => items.filter((item) => item._id !== id));
    if (removed && !removed.isRead) setUnreadCount((count) => Math.max(0, count - 1));
    changed();
    void load();
  };

  const selectFilter = (value) => {
    setPage(1);
    if (value === "all") {
      setType("");
      setUnreadOnly(false);
      return;
    }
    if (value === "unread") {
      setType("");
      setUnreadOnly(true);
      return;
    }
    setUnreadOnly(false);
    setType(value);
  };

  const activeFilter = unreadOnly ? "unread" : (type || "all");

  if (["counselor", "counsellor", "counsellour"].includes(role)) {
    return <CounselorNotificationsView t={t} lang={lang} notifications={notifications} loading={loading} unreadCount={unreadCount} activeFilter={activeFilter} onFilter={selectFilter} onMarkRead={markRead} onMarkAll={markAll} onRemove={remove} onOpen={onOpenNotification} page={page} pageSize={pageSize} total={total} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); setPage(1); }} />;
  }

  return (
    <div className={`notifications-page ${isCounselor ? "notifications-page--counselor" : ""}`}>
      <header className="notifications-hero portal-page-header">
        <div>
          <h1>{t("notifications")}</h1>
          <p>{t("manage_reminders")}</p>
        </div>
        <button type="button" onClick={markAll} className="notifications-primary-action" disabled={unreadCount === 0}>
          {t("mark_all_read")}
        </button>
      </header>

      <div className="notifications-toolbar">
        <div className="notification-filter-group">
        {filters.map((filter) => (
          <button key={filter.label} type="button" onClick={() => selectFilter(filter.value)} className={`notification-filter ${activeFilter === filter.value ? "active" : ""}`}>
            {filter.label}
          </button>
        ))}
        </div>
      </div>

      <section className="notifications-panel">
        {loading ? (
          <div className="p-12 text-center text-slate-500">{t("loading_notifications")}</div>
        ) : notifications.length === 0 ? (
          <div className="notifications-empty" role="status">
            <span className="notifications-empty-icon"><FaBell aria-hidden="true" /></span>
            <h2>{t("no_notifications_found")}</h2>
            <p><PortalText text="There are no notifications in this category yet." /></p>
          </div>
        ) : notifications.map((notification) => (
          <article key={notification._id} className={`notifications-page-item ${notification.isRead ? "is-read" : "is-unread"}`}>
            <span className={`notifications-page-item-icon type-${notification.type || "system"}`}>
              {icons[notification.type] || <FaBell />}
            </span>
            <div className="notifications-page-item-copy">
              <div className="notifications-page-item-heading">
                <h3>{notification.title}</h3>
              </div>
              <p>{notification.message}</p>
              {!notification.isRead && (
                <button type="button" onClick={() => markRead(notification._id)} className="notification-inline-action">
                  <FaCheck /> {t("mark_as_read")}
                </button>
              )}
            </div>
            <time className="notifications-page-item-time">{new Date(notification.createdAt).toLocaleString(lang || "en-IN")}</time>
            {!notification.isRead && <span className="notifications-page-unread-dot" aria-label={t("unread")} />}
            <div className="notification-item-actions">
              <button type="button" onClick={() => remove(notification._id)} className="notification-action-delete" title={t("notification.delete")}><FaTrash /></button>
            </div>
          </article>
        ))}
      </section>
      {!loading && !isCounselor && total > 0 && <nav className="notifications-pagination" aria-label="Notifications pagination">
        <span><PortalText text="Showing" /> {total ? (page - 1) * pageSize + 1 : 0} <PortalText text="to" /> {Math.min(page * pageSize, total)} <PortalText text="of" /> {total}</span>
        <div><label><PortalText text="Show" /><select aria-label="Items per page" value={pageSize} onChange={event => { setPageSize(Number(event.target.value)); setPage(1); }}>{[10, 25, 50, 100].map(size => <option key={size} value={size}>{size}</option>)}</select><PortalText text="entries" /></label>
          <button aria-label="Previous page" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}><span aria-hidden="true">&#8249;</span></button>
          <span><PortalText text="Page" /> {page} <PortalText text="of" /> {Math.max(1, Math.ceil(total / pageSize))}</span>
          <button aria-label="Next page" type="button" disabled={page >= Math.ceil(total / pageSize)} onClick={() => setPage(page + 1)}><span aria-hidden="true">&#8250;</span></button>
        </div>
      </nav>}
    </div>
  );
};

export default NotificationsPage;
