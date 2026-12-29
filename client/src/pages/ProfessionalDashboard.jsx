import NotificationBell from "../components/NotificationBell";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Home, LogOut, RefreshCw, CalendarDays, MapPin,
  Clock, User, Phone, CheckCircle2, XCircle,
  Wallet, ClipboardList, Star, BriefcaseBusiness,
  MessageSquareWarning, Send
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import api from "../services/api";
import "./ProfessionalDashboard.css";

const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  })}`;

const formatDate = (value) =>
  new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short"
  });

const getError = (error) =>
  error.response?.data?.message || "Something went wrong. Please try again.";

const formatReason = (reason) =>
  (reason || "other")
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

export default function ProfessionalDashboard() {
  const { user, logout } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [earnings, setEarnings] = useState(null);
  const [disputes, setDisputes] = useState([]);
  const [responseDrafts, setResponseDrafts] = useState({});
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [disputeBusyId, setDisputeBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        dashboardResult,
        bookingsResult,
        earningsResult,
        disputesResult
      ] = await Promise.all([
        api.get("/professionals/dashboard"),
        api.get("/bookings/professional"),
        api.get("/professionals/earnings"),
        api.get("/disputes/professional")
      ]);

      setDashboard(dashboardResult.data.dashboard);
      setBookings(bookingsResult.data.bookings || []);
      setEarnings(earningsResult.data);
      setDisputes(disputesResult.data.disputes || []);
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => loadDashboard(), 0);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  const counts = dashboard?.statistics || {};
  const totals = dashboard?.earnings || {};

  const visibleBookings = useMemo(() => {
    if (filter === "all") return bookings;
    if (filter === "action") {
      return bookings.filter((booking) =>
        ["assigned", "accepted"].includes(booking.status)
      );
    }
    return bookings.filter((booking) => booking.status === filter);
  }, [bookings, filter]);

  const updateStatus = async (booking, status) => {
    setBusyId(booking._id);
    setError("");
    setNotice("");

    try {
      const response = await api.patch(
        `/bookings/${booking._id}/status`,
        { status }
      );

      setNotice(response.data.message || `Booking ${status} successfully.`);
      await loadDashboard();
    } catch (err) {
      setError(getError(err));
    } finally {
      setBusyId("");
    }
  };

  const handleResponseChange = (disputeId, value) => {
    setResponseDrafts((previous) => ({
      ...previous,
      [disputeId]: value
    }));
  };

  const submitDisputeResponse = async (dispute) => {
    const responseText = responseDrafts[dispute._id]?.trim();

    if (!responseText) {
      setError("Please enter your response before submitting.");
      return;
    }

    if (responseText.length > 1000) {
      setError("Your response cannot exceed 1000 characters.");
      return;
    }

    setDisputeBusyId(dispute._id);
    setError("");
    setNotice("");

    try {
      const result = await api.patch(
        `/disputes/${dispute._id}/respond`,
        { response: responseText }
      );

      setNotice(
        result.data.message || "Your dispute response was submitted successfully."
      );

      setResponseDrafts((previous) => ({
        ...previous,
        [dispute._id]: ""
      }));

      await loadDashboard();
    } catch (err) {
      setError(getError(err));
    } finally {
      setDisputeBusyId("");
    }
  };

  const pendingDisputes = disputes.filter((dispute) =>
    ["open", "under_review"].includes(dispute.status)
  );

  return (
    <main className="professional-page">
      <nav className="professional-navbar">
        <Link to="/" className="professional-brand">
          <span className="professional-brand-icon">
            <Home size={21} />
          </span>
          <span>Home<span>Care</span></span>
        </Link>

        <div className="professional-nav-right">
          <span>{user?.name || "Professional"}</span>
          <NotificationBell />
          <button onClick={logout}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </nav>

      <div className="professional-container">
        <header className="professional-heading">
          <div>
            <p className="professional-eyebrow">PROFESSIONAL WORKSPACE</p>
            <h1>Welcome, {user?.name || "Professional"}!</h1>
            <p>Manage your service bookings, work status and earnings.</p>
          </div>

          <button
            className="professional-refresh"
            onClick={loadDashboard}
            disabled={loading}
          >
            <RefreshCw size={16} /> Refresh
          </button>
        </header>

        {error && <div className="professional-alert error">{error}</div>}
        {notice && <div className="professional-alert success">{notice}</div>}

        {loading && !dashboard ? (
          <div className="professional-empty">Loading your dashboard...</div>
        ) : dashboard ? (
          <>
            <section className="professional-stats">
              <div className="professional-stat">
                <span><ClipboardList size={21} /></span>
                <div>
                  <strong>{counts.totalBookings || 0}</strong>
                  <small>Total bookings</small>
                </div>
              </div>

              <div className="professional-stat">
                <span><CalendarDays size={21} /></span>
                <div>
                  <strong>{counts.assignedBookings || 0}</strong>
                  <small>New assignments</small>
                </div>
              </div>

              <div className="professional-stat">
                <span><CheckCircle2 size={21} /></span>
                <div>
                  <strong>{counts.completedBookings || 0}</strong>
                  <small>Completed jobs</small>
                </div>
              </div>

              <div className="professional-stat">
                <span><Star size={21} /></span>
                <div>
                  <strong>{counts.averageRating || "—"}</strong>
                  <small>{counts.totalReviews || 0} reviews</small>
                </div>
              </div>
            </section>

            <section className="professional-earnings">
              <div className="professional-earnings-heading">
                <div>
                  <p className="professional-eyebrow">YOUR INCOME</p>
                  <h2>Earnings overview</h2>
                </div>
                <Wallet size={25} />
              </div>

              <div className="professional-earnings-grid">
                <div>
                  <small>Total earnings</small>
                  <strong>{money(totals.totalEarnings)}</strong>
                  <span>Your 80% share</span>
                </div>
                <div>
                  <small>Service revenue</small>
                  <strong>{money(totals.serviceRevenue)}</strong>
                  <span>Total completed service value</span>
                </div>
                <div>
                  <small>Platform commission</small>
                  <strong>{money(totals.platformCommission)}</strong>
                  <span>{totals.commissionPercentage || 20}% commission</span>
                </div>
              </div>

              <p className="professional-demo-note">
                Earnings are calculated from completed bookings. Payouts are
                not processed through a real payment gateway.
              </p>
            </section>

            <section className="professional-bookings">
              <div className="professional-section-heading">
                <div>
                  <p className="professional-eyebrow">YOUR WORK</p>
                  <h2>Service bookings</h2>
                </div>
                <span>{visibleBookings.length} bookings</span>
              </div>

              <div className="professional-filters">
                {[
                  ["all", "All"],
                  ["action", "Needs action"],
                  ["assigned", "Assigned"],
                  ["accepted", "Accepted"],
                  ["completed", "Completed"],
                  ["rejected", "Rejected"]
                ].map(([value, label]) => (
                  <button
                    key={value}
                    className={filter === value ? "active" : ""}
                    onClick={() => setFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {visibleBookings.length === 0 ? (
                <div className="professional-empty">
                  <BriefcaseBusiness size={34} />
                  <h3>No bookings here</h3>
                  <p>New assigned service bookings will appear here.</p>
                </div>
              ) : (
                <div className="professional-booking-list">
                  {visibleBookings.map((booking) => (
                    <article
                      className="professional-booking-card"
                      key={booking._id}
                    >
                      <div className="professional-booking-top">
                        <div>
                          <span className="professional-booking-label">
                            SERVICE BOOKING
                          </span>
                          <h3>{booking.service?.name || "Home service"}</h3>
                        </div>
                        <span className={`professional-status status-${booking.status}`}>
                          {booking.status}
                        </span>
                      </div>

                      <div className="professional-booking-details">
                        <div>
                          <User size={16} />
                          <span>
                            Customer: <strong>{booking.customer?.name || "Customer"}</strong>
                          </span>
                        </div>

                        {booking.customer?.phone && (
                          <div>
                            <Phone size={16} />
                            <span>{booking.customer.phone}</span>
                          </div>
                        )}

                        <div>
                          <CalendarDays size={16} />
                          <span>{formatDate(booking.scheduledAt)}</span>
                        </div>

                        <div>
                          <MapPin size={16} />
                          <span>{booking.address}</span>
                        </div>

                        <div>
                          <Clock size={16} />
                          <span>
                            {booking.serviceDuration || booking.service?.duration || "—"} minutes
                          </span>
                        </div>
                      </div>

                      {booking.notes && (
                        <p className="professional-booking-notes">
                          Customer notes: {booking.notes}
                        </p>
                      )}

                      <div className="professional-booking-footer">
                        <strong>
                          {money(booking.servicePrice)}
                          <small>Service value</small>
                        </strong>

                        {booking.status === "assigned" && (
                          <div className="professional-actions">
                            <button
                              className="reject-button"
                              disabled={busyId === booking._id}
                              onClick={() => updateStatus(booking, "rejected")}
                            >
                              <XCircle size={16} /> Reject
                            </button>

                            <button
                              className="accept-button"
                              disabled={busyId === booking._id}
                              onClick={() => updateStatus(booking, "accepted")}
                            >
                              <CheckCircle2 size={16} />
                              {busyId === booking._id ? "Please wait..." : "Accept booking"}
                            </button>
                          </div>
                        )}

                        {booking.status === "accepted" && (
                          <button
                            className="complete-button"
                            disabled={busyId === booking._id}
                            onClick={() => updateStatus(booking, "completed")}
                          >
                            <CheckCircle2 size={16} />
                            {busyId === booking._id ? "Please wait..." : "Mark completed"}
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* PROFESSIONAL DISPUTES */}
            <section className="professional-disputes">
              <div className="professional-section-heading">
                <div>
                  <p className="professional-eyebrow">CUSTOMER SUPPORT</p>
                  <h2>Service disputes</h2>
                </div>
                <span>
                  {pendingDisputes.length} requiring attention
                </span>
              </div>

              <p className="professional-disputes-intro">
                Review customer complaints and submit your response.
                Your response will be shared with the customer and sent
                to the HomeCare admin team for review.
              </p>

              {disputes.length === 0 ? (
                <div className="professional-empty">
                  <MessageSquareWarning size={34} />
                  <h3>No disputes received</h3>
                  <p>Customer service disputes assigned to you will appear here.</p>
                </div>
              ) : (
                <div className="professional-dispute-list">
                  {disputes.map((dispute) => {
                    const canRespond = ["open", "under_review"].includes(
                      dispute.status
                    );

                    return (
                      <article
                        className="professional-dispute-card"
                        key={dispute._id}
                      >
                        <div className="professional-dispute-header">
                          <div>
                            <span className="professional-booking-label">
                              CUSTOMER COMPLAINT
                            </span>
                            <h3>{formatReason(dispute.reason)}</h3>
                          </div>

                          <span
                            className={`professional-dispute-status dispute-${dispute.status}`}
                          >
                            {dispute.status.replace("_", " ")}
                          </span>
                        </div>

                        <div className="professional-dispute-details">
                          <p>
                            <strong>Customer:</strong>{" "}
                            {dispute.customer?.name || "Customer"}
                          </p>

                          {dispute.customer?.email && (
                            <p>
                              <strong>Email:</strong> {dispute.customer.email}
                            </p>
                          )}

                          <p>
                            <strong>Service date:</strong>{" "}
                            {dispute.booking?.scheduledAt
                              ? formatDate(dispute.booking.scheduledAt)
                              : "Not available"}
                          </p>

                          <p>
                            <strong>Booking status:</strong>{" "}
                            {dispute.booking?.status || "Not available"}
                          </p>
                        </div>

                        <div className="professional-dispute-complaint">
                          <strong>Customer's complaint</strong>
                          <p>{dispute.description}</p>
                        </div>

                        {dispute.professionalResponse && (
                          <div className="professional-dispute-previous-response">
                            <strong>Your submitted response</strong>
                            <p>{dispute.professionalResponse}</p>
                          </div>
                        )}

                        {canRespond ? (
                          <div className="professional-dispute-form">
                            <label htmlFor={`response-${dispute._id}`}>
                              {dispute.professionalResponse
                                ? "Update your response"
                                : "Your response"}
                            </label>

                            <textarea
                              id={`response-${dispute._id}`}
                              value={responseDrafts[dispute._id] || ""}
                              onChange={(event) =>
                                handleResponseChange(
                                  dispute._id,
                                  event.target.value
                                )
                              }
                              placeholder="Explain your side of the situation..."
                              rows={4}
                              maxLength={1000}
                            />

                            <div className="professional-dispute-form-footer">
                              <small>
                                {(responseDrafts[dispute._id] || "").length}/1000 characters
                              </small>

                              <button
                                type="button"
                                className="professional-dispute-submit"
                                disabled={
                                  disputeBusyId === dispute._id ||
                                  !(responseDrafts[dispute._id] || "").trim()
                                }
                                onClick={() => submitDisputeResponse(dispute)}
                              >
                                <Send size={15} />
                                {disputeBusyId === dispute._id
                                  ? "Submitting..."
                                  : "Submit response"}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="professional-dispute-closed">
                            This dispute has been {dispute.status}. No further
                            response can be submitted.
                          </div>
                        )}

                        {dispute.resolutionNote && (
                          <div className="professional-dispute-resolution">
                            <strong>Admin resolution</strong>
                            <p>{dispute.resolutionNote}</p>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="professional-history">
              <div className="professional-section-heading">
                <div>
                  <p className="professional-eyebrow">PAYMENT BREAKDOWN</p>
                  <h2>Completed work earnings</h2>
                </div>
              </div>

              {!earnings?.earnings?.length ? (
                <p className="professional-history-empty">
                  Complete your first booking to see your earnings history.
                </p>
              ) : (
                <div className="professional-table-wrap">
                  <table className="professional-table">
                    <thead>
                      <tr>
                        <th>Service</th>
                        <th>Customer</th>
                        <th>Service value</th>
                        <th>Your earnings</th>
                        <th>Completed</th>
                      </tr>
                    </thead>

                    <tbody>
                      {earnings.earnings.map((item) => (
                        <tr key={item.bookingId}>
                          <td>{item.service}</td>
                          <td>{item.customer}</td>
                          <td>{money(item.servicePrice)}</td>
                          <td className="earning-value">
                            {money(item.professionalEarnings)}
                          </td>
                          <td>{formatDate(item.completedAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        ) : (
          <div className="professional-empty">
            Your dashboard could not be loaded. Please refresh.
          </div>
        )}
      </div>
    </main>
  );
}