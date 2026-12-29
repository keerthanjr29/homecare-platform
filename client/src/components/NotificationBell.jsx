import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  RefreshCw,
  X,
  CalendarDays,
  CreditCard,
  Info,
} from "lucide-react";
import api from "../services/api";
import "./NotificationBell.css";

const iconForType = (type) => {
  if (type?.startsWith("booking_")) return CalendarDays;
  if (type === "subscription_purchased" || type === "subscription_expiring") {
    return CreditCard;
  }
  return Info;
};

const timeAgo = (date) => {
  if (!date) return "";

  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);

  if (!Number.isFinite(seconds)) return "";
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const loadNotifications = useCallback(async (requestedPage = 1) => {
    setLoading(true);
    setError("");

    try {
      const response = await api.get("/notifications/my", {
        params: { page: requestedPage, limit: 10 },
      });

      const data = response.data;

      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      setPage(data.page || requestedPage);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
  const timer = setTimeout(() => {
    loadNotifications(1);
  }, 0);

  return () => clearTimeout(timer);
}, [loadNotifications]);

  const handleMarkRead = async (notificationId) => {
    setBusyId(notificationId);

    try {
      await api.patch(`/notifications/${notificationId}/read`);
      await loadNotifications(page);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update notification."
      );
    } finally {
      setBusyId("");
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;

    setBusyId("all");

    try {
      await api.patch("/notifications/mark-all-read");
      await loadNotifications(page);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update notifications."
      );
    } finally {
      setBusyId("");
    }
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages) return;
    loadNotifications(nextPage);
  };

  return (
    <div className="notification-wrapper">
      <button
        type="button"
        className={`notification-trigger ${open ? "is-open" : ""}`}
        onClick={() => setOpen((current) => !current)}
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={open}
      >
        <Bell size={19} />
        {unreadCount > 0 && (
          <span className="notification-badge">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <button
            type="button"
            className="notification-backdrop"
            aria-label="Close notifications"
            onClick={() => setOpen(false)}
          />

          <section className="notification-panel">
            <header className="notification-panel-header">
              <div>
                <h3>Notifications</h3>
                <p>
                  {unreadCount} unread notification
                  {unreadCount === 1 ? "" : "s"}
                </p>
              </div>

              <button
                type="button"
                className="notification-close"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </header>

            <div className="notification-toolbar">
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={unreadCount === 0 || busyId === "all"}
              >
                <CheckCheck size={15} />
                Mark all as read
              </button>

              <button
                type="button"
                onClick={() => loadNotifications(1)}
                disabled={loading}
                aria-label="Refresh notifications"
              >
                <RefreshCw
                  size={15}
                  className={loading ? "notification-spin" : ""}
                />
                Refresh
              </button>
            </div>

            {error && (
              <div className="notification-error">
                {error}
              </div>
            )}

            <div className="notification-list">
              {loading && notifications.length === 0 ? (
                <div className="notification-empty">
                  <RefreshCw className="notification-spin" size={22} />
                  <p>Loading notifications...</p>
                </div>
              ) : notifications.length === 0 ? (
                <div className="notification-empty">
                  <Bell size={27} />
                  <strong>You're all caught up!</strong>
                  <p>New notifications will appear here.</p>
                </div>
              ) : (
                notifications.map((notification) => {
                  const TypeIcon = iconForType(notification.type);

                  return (
                    <article
                      key={notification._id}
                      className={`notification-item ${
                        notification.isRead ? "read" : "unread"
                      }`}
                    >
                      <span className="notification-item-icon">
                        <TypeIcon size={18} />
                      </span>

                      <div className="notification-item-content">
                        <div className="notification-item-heading">
                          <strong>{notification.title}</strong>
                          {!notification.isRead && (
                            <span className="notification-unread-dot" />
                          )}
                        </div>

                        <p>{notification.message}</p>

                        <div className="notification-item-footer">
                          <span>{timeAgo(notification.createdAt)}</span>

                          {!notification.isRead && (
                            <button
                              type="button"
                              onClick={() =>
                                handleMarkRead(notification._id)
                              }
                              disabled={busyId === notification._id}
                            >
                              <Check size={14} />
                              Mark read
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {totalPages > 1 && (
              <footer className="notification-pagination">
                <button
                  type="button"
                  onClick={() => handlePageChange(page - 1)}
                  disabled={page <= 1 || loading}
                >
                  Previous
                </button>

                <span>
                  Page {page} of {totalPages}
                </span>

                <button
                  type="button"
                  onClick={() => handlePageChange(page + 1)}
                  disabled={page >= totalPages || loading}
                >
                  Next
                </button>
              </footer>
            )}
          </section>
        </>
      )}
    </div>
  );
}