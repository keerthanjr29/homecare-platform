
import { useCallback, useEffect, useState } from "react";
import {
  Home, LogOut, CalendarDays, Clock, MapPin, Wrench,
  Sparkles, CheckCircle2, AlertCircle, X, RefreshCw,
  CreditCard, ClipboardList, Package, MessageSquareWarning
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import api from "../services/api";
import "./CustomerDashboard.css";
import NotificationBell from "../components/NotificationBell";
import familyImage from "../assets/homepage/customer-family.jpg";
import cleaningImage from "../assets/homepage/service-cleaning.jpg";
import plumbingImage from "../assets/homepage/service-plumbing.jpg";
import electricalImage from "../assets/homepage/service-electrical.jpg";
import acRepairImage from "../assets/homepage/service-ac-repair.jpg";
import applianceRepairImage from "../assets/homepage/service-appliance-repair.jpg";

const currency = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount || 0);

const benefitKeys = {
  cleaning: "cleaning",
  plumbing: "plumbing",
  electrical: "electrical",
  "ac-repair": "acServicing",
  "appliance-repair": "applianceServicing",
};

const categories = [
  "all",
  "cleaning",
  "plumbing",
  "electrical",
  "ac-repair",
  "appliance-repair",
];

const categoryLabels = {
  all: "All services",
  cleaning: "Cleaning",
  plumbing: "Plumbing",
  electrical: "Electrical",
  "ac-repair": "AC repair",
  "appliance-repair": "Appliance repair",
};

const serviceImages = {
  cleaning: cleaningImage,
  plumbing: plumbingImage,
  electrical: electricalImage,
  "ac-repair": acRepairImage,
  "appliance-repair": applianceRepairImage,
};

const dashboardSections = [
  { id: "customer-overview", label: "Overview" },
  { id: "customer-subscription", label: "Subscription" },
  { id: "customer-plans", label: "Plans" },
  { id: "customer-services", label: "Services" },
  { id: "customer-bookings", label: "Bookings" },
  { id: "customer-disputes", label: "Disputes" },
];

function getError(error, fallback) {
  return error.response?.data?.message || fallback;
}

function getLocalDateTime() {
  const date = new Date(Date.now() + 60 * 60 * 1000);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function CustomerDashboard() {
  const { user, logout } = useAuth();

  const [services, setServices] = useState([]);
  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [myReviews, setMyReviews] = useState([]);
  const [myDisputes, setMyDisputes] = useState([]);

  const [disputeBookingId, setDisputeBookingId] = useState(null);
  const [disputeReason, setDisputeReason] = useState("poor_service");
  const [disputeDescription, setDisputeDescription] = useState("");

  const [reviewingBookingId, setReviewingBookingId] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const [selectedService, setSelectedService] = useState(null);
  const [scheduledAt, setScheduledAt] = useState(getLocalDateTime);
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");

  const [selectedPlan, setSelectedPlan] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("upi");

  const loadDashboard = useCallback(async () => {
    setPageError("");

    const results = await Promise.allSettled([
      api.get("/services"),
      api.get("/plans"),
      api.get("/subscriptions/my-subscription"),
      api.get("/bookings/my-bookings"),
      api.get("/reviews/my"),
      api.get("/disputes/my"),
    ]);

    const [
      serviceResult,
      planResult,
      subscriptionResult,
      bookingResult,
      reviewResult,
      disputeResult,
    ] = results;

    if (serviceResult.status === "fulfilled") {
      setServices(serviceResult.value.data.services || []);
    } else {
      setPageError(getError(serviceResult.reason, "Unable to load services."));
    }

    if (planResult.status === "fulfilled") {
      setPlans(planResult.value.data.plans || []);
    }

    if (subscriptionResult.status === "fulfilled") {
      setSubscription(subscriptionResult.value.data.subscription || null);
    } else {
      setSubscription(null);
    }

    if (bookingResult.status === "fulfilled") {
      setBookings(bookingResult.value.data.bookings || []);
    }

    if (reviewResult.status === "fulfilled") {
      setMyReviews(reviewResult.value.data.reviews || []);
    }

    if (disputeResult.status === "fulfilled") {
      setMyDisputes(disputeResult.value.data.disputes || []);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => loadDashboard(), 0);
    return () => clearTimeout(timer);
  }, [loadDashboard]);

  const filteredServices = services.filter(
    (service) => category === "all" || service.category === category
  );

  const activeSubscription =
    subscription &&
    subscription.status === "active" &&
    new Date(subscription.endDate) > new Date();

  const getBenefitStatus = (service) => {
    if (!activeSubscription) {
      return { available: false, label: "Subscription required" };
    }

    const key = benefitKeys[service.category];
    if (!key) return { available: false, label: "Not included" };

    const allowances = subscription.serviceAllowances || {};
    const usedBenefits = subscription.benefitsUsed || {};
    const allowance = Number(allowances[key] ?? 0);
    const used = Number(usedBenefits[key] ?? 0);

    if (allowance === -1) {
      return { available: true, label: "Included in plan" };
    }

    if (used < allowance) {
      return {
        available: true,
        label: `${allowance - used} benefit(s) left`,
      };
    }

    return { available: false, label: "Benefit limit reached" };
  };

  const handlePurchase = async (event) => {
    event.preventDefault();
    if (!selectedPlan) return;

    setBusy(true);
    setNotice("");
    setPageError("");

    try {
      const response = await api.post("/subscriptions/purchase", {
        planId: selectedPlan._id,
        paymentMethod,
      });

      setNotice(response.data.message || "Subscription purchased successfully.");
      setSelectedPlan(null);
      await loadDashboard();
    } catch (error) {
      setPageError(getError(error, "Unable to purchase this plan."));
    } finally {
      setBusy(false);
    }
  };

  const handleBooking = async (event) => {
    event.preventDefault();
    if (!selectedService) return;

    setBusy(true);
    setNotice("");
    setPageError("");

    try {
      await api.post("/bookings", {
        serviceId: selectedService._id,
        scheduledAt: new Date(scheduledAt).toISOString(),
        address,
        notes,
      });

      setNotice("Your service booking has been placed successfully.");
      setSelectedService(null);
      setAddress("");
      setNotes("");
      setScheduledAt(getLocalDateTime());
      await loadDashboard();
    } catch (error) {
      setPageError(getError(error, "Unable to create your booking."));
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (bookingId) => {
    if (!window.confirm("Are you sure you want to cancel this booking?")) return;

    setBusy(true);
    setNotice("");
    setPageError("");

    try {
      const response = await api.patch(`/bookings/${bookingId}/cancel`);
      setNotice(response.data.message || "Booking cancelled.");
      await loadDashboard();
    } catch (error) {
      setPageError(getError(error, "Unable to cancel this booking."));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitReview = async (bookingId) => {
    setBusy(true);
    setNotice("");
    setPageError("");

    try {
      const response = await api.post(`/reviews/${bookingId}`, {
        rating: reviewRating,
        comment: reviewComment,
      });

      setNotice(response.data.message || "Review submitted successfully.");
      setReviewingBookingId(null);
      setReviewRating(5);
      setReviewComment("");
      await loadDashboard();
    } catch (error) {
      setPageError(getError(error, "Unable to submit your review."));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitDispute = async (event) => {
    event.preventDefault();
    if (!disputeBookingId || !disputeDescription.trim()) return;

    setBusy(true);
    setNotice("");
    setPageError("");

    try {
      const response = await api.post(`/disputes/${disputeBookingId}`, {
        reason: disputeReason,
        description: disputeDescription.trim(),
      });

      setNotice(response.data.message || "Dispute submitted successfully.");
      setDisputeBookingId(null);
      setDisputeReason("poor_service");
      setDisputeDescription("");
      await loadDashboard();
    } catch (error) {
      setPageError(getError(error, "Unable to submit your dispute."));
    } finally {
      setBusy(false);
    }
  };

  const getDisputeForBooking = (bookingId) =>
    myDisputes.find((dispute) => {
      const disputeBookingId =
        typeof dispute.booking === "object"
          ? dispute.booking?._id
          : dispute.booking;

      return String(disputeBookingId) === String(bookingId);
    });

  const subscriptionPlan =
    subscription?.plan && typeof subscription.plan === "object"
      ? subscription.plan
      : null;

  const planName =
    subscriptionPlan?.name || subscription?.planName || "Active plan";

  const currentPlanId = subscription?.plan?._id || subscription?.plan;

  const currentPlan =
    plans.find((plan) => String(plan._id) === String(currentPlanId)) ||
    subscriptionPlan;

  const currentPlanPrice = Number(currentPlan?.price || 0);

  const isCurrentPlan = (plan) =>
    activeSubscription && String(plan._id) === String(currentPlanId);

  const canUpgradeTo = (plan) =>
    !activeSubscription || Number(plan.price) > currentPlanPrice;

  const upgradeAmount = selectedPlan
    ? Number(selectedPlan.price) - (activeSubscription ? currentPlanPrice : 0)
    : 0;

  return (
    <main className="customer-page">
      <nav className="customer-navbar">
        <Link to="/" className="customer-brand">
          <span className="customer-brand-icon">
            <Home size={21} />
          </span>
          <span>
            Home<span>Care</span>
          </span>
        </Link>

        <div className="customer-nav-right">
          <span className="customer-user-name">{user?.name}</span>
          <NotificationBell />
          <button className="customer-logout" onClick={logout}>
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </nav>

      <div className="customer-container">
        <nav className="customer-section-nav" aria-label="Dashboard sections">
          {dashboardSections.map((section) => (
            <a key={section.id} href={`#${section.id}`}>
              {section.label}
            </a>
          ))}
        </nav>

        <section id="customer-overview" className="customer-welcome">
          <div>
            <p className="customer-eyebrow">CUSTOMER DASHBOARD</p>
            <h1>Welcome back, {user?.name?.split(" ")[0] || "there"}!</h1>
            <p>What can we take care of for you today?</p>
          </div>
          <div className="welcome-decoration">
  <Home size={62} />
</div>

        </section>

        {notice && (
          <div className="customer-alert success-alert">
            <CheckCircle2 size={19} />
            {notice}
            <button onClick={() => setNotice("")} aria-label="Dismiss">
              <X size={17} />
            </button>
          </div>
        )}

        {pageError && (
          <div className="customer-alert error-alert">
            <AlertCircle size={19} />
            {pageError}
            <button onClick={() => setPageError("")} aria-label="Dismiss">
              <X size={17} />
            </button>
          </div>
        )}

        {loading ? (
          <div className="customer-loading">
            <RefreshCw className="spin" size={24} />
            <p>Loading your HomeCare dashboard...</p>
          </div>
        ) : (
          <>
            <section className="customer-stats">
              <div className="customer-stat-card">
                <span className="stat-icon">
                  <ClipboardList size={21} />
                </span>
                <div>
                  <strong>{bookings.length}</strong>
                  <span>Total bookings</span>
                </div>
              </div>

              <div className="customer-stat-card">
                <span className="stat-icon">
                  <Package size={21} />
                </span>
                <div>
                  <strong>{activeSubscription ? "Active" : "None"}</strong>
                  <span>Subscription</span>
                </div>
              </div>

              <div className="customer-stat-card">
                <span className="stat-icon">
                  <CalendarDays size={21} />
                </span>
                <div>
                  <strong>
                    {bookings.filter((booking) =>
                      ["pending", "assigned", "accepted"].includes(booking.status)
                    ).length}
                  </strong>
                  <span>Upcoming / ongoing</span>
                </div>
              </div>
            </section>

            <section
              id="customer-subscription"
              className="customer-section"
            >
              <div className="section-heading">
                <div>
                  <p className="customer-eyebrow">YOUR MEMBERSHIP</p>
                  <h2>My subscription</h2>
                </div>
              </div>

              {activeSubscription ? (
                <div className="active-subscription-card">
                  <div className="subscription-card-top">
                    <span className="subscription-symbol">
                      <Sparkles size={23} />
                    </span>
                    <span className="active-pill">
                      <CheckCircle2 size={14} /> Active
                    </span>
                  </div>

                  <h3>{planName}</h3>
                  <p>Your HomeCare benefits are ready to use.</p>

                  <div className="subscription-details">
                    <div>
                      <span>Amount paid</span>
                      <strong>{currency(subscription.amountPaid)}</strong>
                    </div>
                    <div>
                      <span>Valid until</span>
                      <strong>
                        {new Date(subscription.endDate).toLocaleDateString("en-IN")}
                      </strong>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="no-subscription-card">
                  <div className="empty-icon">
                    <Package size={25} />
                  </div>
                  <div>
                    <h3>No active subscription</h3>
                    <p>
                      Choose a plan below to unlock service benefits and book
                      your home services.
                    </p>
                  </div>
                </div>
              )}
            </section>

            <section id="customer-plans" className="customer-section">
              <div className="section-heading">
                <div>
                  <p className="customer-eyebrow">CHOOSE YOUR MEMBERSHIP</p>
                  <h2>Subscription plans</h2>
                </div>
              </div>

              <div className="plans-grid">
                {plans.map((plan) => (
                  <article className="plan-card" key={plan._id}>
                    <span className="plan-duration">
                      {plan.durationDays} days
                    </span>

                    <h3>{plan.name}</h3>
                    <p className="plan-description">{plan.description}</p>
                    <div className="plan-price">{currency(plan.price)}</div>
                    <p className="plan-validity">
                      for {plan.durationDays} days
                    </p>

                    <ul>
                      {(plan.features || []).map((feature, index) => (
                        <li key={`${plan._id}-${index}`}>
                          <CheckCircle2 size={16} /> {feature}
                        </li>
                      ))}

                      {plan.emergencyDiscount > 0 && (
                        <li>
                          <CheckCircle2 size={16} />
                          {plan.emergencyDiscount}% emergency discount
                        </li>
                      )}

                      {plan.prioritySupport && (
                        <li>
                          <CheckCircle2 size={16} /> Priority support
                        </li>
                      )}
                    </ul>

                    <button
                      className="plan-button"
                      disabled={busy || !canUpgradeTo(plan)}
                      onClick={() => setSelectedPlan(plan)}
                    >
                      {isCurrentPlan(plan)
                        ? "Already subscribed"
                        : activeSubscription && !canUpgradeTo(plan)
                          ? "Not an upgrade"
                          : activeSubscription
                            ? "Upgrade this plan"
                            : "Choose this plan"}
                    </button>
                  </article>
                ))}

                {plans.length === 0 && (
                  <p className="empty-message">
                    No subscription plans are currently available.
                  </p>
                )}
              </div>

              <p className="demo-note">
                Payments are currently simulated for project demonstration.
                No real money is charged.
              </p>
            </section>

            <section id="customer-services" className="customer-section">
              <div className="section-heading">
                <div>
                  <p className="customer-eyebrow">HOME SERVICES</p>
                  <h2>Explore services</h2>
                  <p className="section-subtitle">
                    Choose a service to see whether your plan covers it.
                  </p>
                </div>
              </div>

              <div className="category-filters">
                {categories.map((item) => (
                  <button
                    key={item}
                    className={
                      category === item
                        ? "category-filter selected"
                        : "category-filter"
                    }
                    onClick={() => setCategory(item)}
                  >
                    {categoryLabels[item]}
                  </button>
                ))}
              </div>

              <div className="services-grid">
                {filteredServices.map((service) => {
                  const benefit = getBenefitStatus(service);

                  return (
                    <article className="service-card" key={service._id}>
  <img
    src={serviceImages[service.category] || familyImage}
    alt={service.name}
    className="service-card-image"
  />

  <div className="service-icon">
    <Wrench size={23} />
  </div>

                      <span className="service-category">
                        {categoryLabels[service.category] || service.category}
                      </span>

                      <h3>{service.name}</h3>
                      <p>{service.description}</p>

                      <div className="service-meta">
                        <strong>{currency(service.basePrice)}</strong>
                        <span>
                          <Clock size={15} /> {service.duration} min
                        </span>
                      </div>

                      <div
                        className={
                          benefit.available
                            ? "benefit-label benefit-available"
                            : "benefit-label"
                        }
                      >
                        {benefit.available ? (
                          <CheckCircle2 size={15} />
                        ) : (
                          <AlertCircle size={15} />
                        )}
                        {benefit.label}
                      </div>

                      <button
                        className="service-book-button"
                        disabled={!benefit.available}
                        onClick={() => setSelectedService(service)}
                      >
                        {benefit.available
                          ? "Book this service"
                          : "Unavailable"}
                      </button>
                    </article>
                  );
                })}

                {filteredServices.length === 0 && (
                  <p className="empty-message">
                    No services found in this category.
                  </p>
                )}
              </div>
            </section>

            <section
              id="customer-bookings"
              className="customer-section bookings-section"
            >
              <div className="section-heading">
                <div>
                  <p className="customer-eyebrow">YOUR ACTIVITY</p>
                  <h2>My bookings</h2>
                </div>

                <button className="refresh-button" onClick={loadDashboard}>
                  <RefreshCw size={16} /> Refresh
                </button>
              </div>

              {bookings.length === 0 ? (
                <div className="empty-bookings">
                  <CalendarDays size={30} />
                  <h3>No bookings yet</h3>
                  <p>Your service bookings will appear here.</p>
                </div>
              ) : (
                <div className="booking-list">
                  {bookings.map((booking) => {
                    const serviceName =
                      typeof booking.service === "object"
                        ? booking.service?.name
                        : "Home service";

                    const canCancel = ["pending", "assigned"].includes(
                      booking.status
                    );

                    const existingReview = myReviews.find((review) => {
                      const reviewedBookingId =
                        typeof review.booking === "object"
                          ? review.booking?._id
                          : review.booking;

                      return (
                        String(reviewedBookingId) === String(booking._id)
                      );
                    });

                    return (
                      <article className="booking-card" key={booking._id}>
                        <div className="booking-main">
                          <div className="booking-icon">
                            <Wrench size={21} />
                          </div>

                          <div className="booking-info">
                            <h3>{serviceName || "Home service"}</h3>
                            <p>
                              <CalendarDays size={15} />
                              {new Date(booking.scheduledAt).toLocaleString(
                                "en-IN",
                                { dateStyle: "medium", timeStyle: "short" }
                              )}
                            </p>
                            <p>
                              <MapPin size={15} /> {booking.address}
                            </p>

                            {booking.professional?.user?.name && (
                              <p>
                                Professional: {booking.professional.user.name}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="booking-side">
                          <strong>{currency(booking.servicePrice)}</strong>
                          <span
                            className={`booking-status status-${booking.status}`}
                          >
                            {booking.status?.replaceAll("_", " ")}
                          </span>

                          {canCancel && (
                            <button
                              className="cancel-booking-button"
                              disabled={busy}
                              onClick={() => handleCancel(booking._id)}
                            >
                              Cancel booking
                            </button>
                          )}
                        </div>

                        {(() => {
                          const existingDispute = getDisputeForBooking(
                            booking._id
                          );

                          const canRaiseDispute = [
                            "assigned",
                            "accepted",
                            "completed",
                          ].includes(booking.status) && Boolean(booking.professional);

                          return canRaiseDispute ? (
                            <div className="booking-dispute">
                              {existingDispute ? (
                                <span
                                  className={`dispute-status dispute-${existingDispute.status}`}
                                >
                                  Dispute{" "}
                                  {existingDispute.status?.replaceAll("_", " ")}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className="raise-dispute-button"
                                  disabled={busy}
                                  onClick={() => {
                                    setDisputeBookingId(booking._id);
                                    setDisputeReason("poor_service");
                                    setDisputeDescription("");
                                  }}
                                >
                                  <MessageSquareWarning size={15} />
                                  Raise Dispute
                                </button>
                              )}
                            </div>
                          ) : null;
                        })()}

                        {booking.status === "completed" && (
                          <div className="booking-review">
                            {existingReview ? (
                              <div className="review-submitted">
                                <div className="review-success-icon">
                                  <CheckCircle2 size={19} />
                                </div>

                                <div className="review-result-info">
                                  <strong>Review submitted</strong>
                                  <span className="review-result-stars">
                                    {"★".repeat(existingReview.rating)}
                                    {"☆".repeat(5 - existingReview.rating)}
                                  </span>
                                </div>

                                <span className="review-done">
                                  Verified review
                                </span>
                              </div>
                            ) : reviewingBookingId === booking._id ? (
                              <div className="review-form">
                                <h4>Rate your experience</h4>

                                <div className="review-stars">
                                  {[1, 2, 3, 4, 5].map((star) => (
                                    <button
                                      key={star}
                                      type="button"
                                      className={
                                        star <= reviewRating ? "star-active" : ""
                                      }
                                      onClick={() => setReviewRating(star)}
                                      aria-label={`${star} star${
                                        star > 1 ? "s" : ""
                                      }`}
                                    >
                                      ★
                                    </button>
                                  ))}
                                </div>

                                <textarea
                                  value={reviewComment}
                                  onChange={(event) =>
                                    setReviewComment(event.target.value)
                                  }
                                  placeholder="Share your experience (optional)"
                                  maxLength={500}
                                  rows={3}
                                />

                                <div className="review-actions">
                                  <button
                                    type="button"
                                    className="review-submit"
                                    disabled={busy}
                                    onClick={() =>
                                      handleSubmitReview(booking._id)
                                    }
                                  >
                                    {busy ? "Submitting..." : "Submit review"}
                                  </button>

                                  <button
                                    type="button"
                                    className="review-cancel"
                                    disabled={busy}
                                    onClick={() => setReviewingBookingId(null)}
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="rate-service-button"
                                onClick={() => {
                                  setReviewingBookingId(booking._id);
                                  setReviewRating(5);
                                  setReviewComment("");
                                }}
                              >
                                ★ Rate this service
                              </button>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            <section
              id="customer-disputes"
              className="customer-section disputes-section"
            >
              <div className="section-heading">
                <div>
                  <p className="customer-eyebrow">SUPPORT & RESOLUTION</p>
                  <h2>My Disputes</h2>
                  <p className="section-subtitle">
                    Track reported service issues, responses and refunds.
                  </p>
                </div>

                <button className="refresh-button" onClick={loadDashboard}>
                  <RefreshCw size={16} /> Refresh
                </button>
              </div>

              {myDisputes.length === 0 ? (
                <div className="empty-bookings dispute-empty">
                  <MessageSquareWarning size={29} />
                  <h3>No disputes submitted</h3>
                  <p>
                    If you have an issue with an assigned or completed service,
                    you can report it from its booking card.
                  </p>
                </div>
              ) : (
                <div className="dispute-list">
                  {myDisputes.map((dispute) => {
                    const disputeService =
                      typeof dispute.booking?.service === "object"
                        ? dispute.booking.service?.name
                        : "Home service";

                    const professionalName =
                      dispute.professional?.user?.name ||
                      "Assigned professional";

                    return (
                      <article className="dispute-card" key={dispute._id}>
                        <div className="dispute-card-top">
                          <div>
                            <span className="dispute-reason-label">
                              {dispute.reason?.replaceAll("_", " ")}
                            </span>
                            <h3>{disputeService}</h3>
                          </div>

                          <span
                            className={`dispute-status dispute-${dispute.status}`}
                          >
                            {dispute.status?.replaceAll("_", " ")}
                          </span>
                        </div>

                        <p className="dispute-description">
                          {dispute.description}
                        </p>

                        <div className="dispute-meta">
                          <span>Professional: {professionalName}</span>
                          {dispute.booking?.scheduledAt && (
                            <span>
                              Service date:{" "}
                              {new Date(
                                dispute.booking.scheduledAt
                              ).toLocaleDateString("en-IN")}
                            </span>
                          )}
                        </div>

                        {dispute.professionalResponse && (
                          <div className="dispute-response">
                            <strong>Professional response</strong>
                            <p>{dispute.professionalResponse}</p>
                          </div>
                        )}

                        {dispute.resolutionNote && (
                          <div className="dispute-resolution">
                            <strong>Admin resolution</strong>
                            <p>{dispute.resolutionNote}</p>
                          </div>
                        )}

                        {Number(dispute.refundAmount) > 0 && (
                          <div className="dispute-refund">
                            <span>Demo refund</span>
                            <strong>{currency(dispute.refundAmount)}</strong>
                            <small>
                              {dispute.refundStatus || "processed"}
                            </small>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {disputeBookingId && (
        <div
          className="customer-modal-backdrop"
          onClick={() => !busy && setDisputeBookingId(null)}
        >
          <form
            className="customer-modal dispute-modal"
            onSubmit={handleSubmitDispute}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setDisputeBookingId(null)}
              aria-label="Close"
            >
              <X size={20} />
            </button>

            <span className="modal-icon">
              <MessageSquareWarning size={23} />
            </span>

            <p className="customer-eyebrow">CUSTOMER SUPPORT</p>
            <h2>Raise a dispute</h2>
            <p className="dispute-modal-copy">
              Tell us what went wrong. Our team will review your report.
            </p>

            <label htmlFor="dispute-reason">Reason</label>
            <select
              id="dispute-reason"
              value={disputeReason}
              onChange={(event) => setDisputeReason(event.target.value)}
              required
            >
              <option value="poor_service">Poor service</option>
              <option value="incomplete_service">Incomplete service</option>
              <option value="professional_behavior">Professional behavior</option>
              <option value="damage">Property damage</option>
              <option value="billing_issue">Billing issue</option>
              <option value="other">Other</option>
            </select>

            <label htmlFor="dispute-description">Describe the issue</label>
            <textarea
              id="dispute-description"
              value={disputeDescription}
              onChange={(event) => setDisputeDescription(event.target.value)}
              placeholder="Explain what happened..."
              maxLength={1000}
              rows={5}
              required
            />

            <p className="dispute-character-count">
              {disputeDescription.length}/1000 characters
            </p>

            <button
              className="modal-primary-button"
              type="submit"
              disabled={busy || !disputeDescription.trim()}
            >
              {busy ? "Submitting..." : "Submit dispute"}
            </button>
          </form>
        </div>
      )}

      {selectedPlan && (
        <div
          className="customer-modal-backdrop"
          onClick={() => !busy && setSelectedPlan(null)}
        >
          <form
            className="customer-modal"
            onSubmit={handlePurchase}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setSelectedPlan(null)}
              aria-label="Close"
            >
              <X size={20} />
            </button>

            <span className="modal-icon">
              <CreditCard size={23} />
            </span>

            <p className="customer-eyebrow">
              {activeSubscription
                ? "CONFIRM PLAN UPGRADE"
                : "CONFIRM SUBSCRIPTION"}
            </p>

            <h2>{selectedPlan.name}</h2>
            <div className="modal-price">{currency(upgradeAmount)}</div>

            {activeSubscription && (
              <p>Current plan: {currency(currentPlanPrice)}</p>
            )}

            <label htmlFor="payment-method">Payment method</label>
            <select
              id="payment-method"
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value)}
            >
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="netbanking">Net banking</option>
            </select>

            <p className="demo-note">
              Demo payment only. No real money will be charged.
            </p>

            <button
              className="modal-primary-button"
              type="submit"
              disabled={busy}
            >
              {busy
                ? "Processing..."
                : activeSubscription
                  ? "Confirm upgrade"
                  : "Confirm purchase"}
            </button>
          </form>
        </div>
      )}

      {selectedService && (
        <div
          className="customer-modal-backdrop"
          onClick={() => !busy && setSelectedService(null)}
        >
          <form
            className="customer-modal booking-modal"
            onSubmit={handleBooking}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setSelectedService(null)}
              aria-label="Close"
            >
              <X size={20} />
            </button>

            <span className="modal-icon">
              <CalendarDays size={23} />
            </span>

            <p className="customer-eyebrow">NEW SERVICE BOOKING</p>
            <h2>{selectedService.name}</h2>
            <p className="booking-modal-price">
              Covered by your subscription
            </p>

            <label htmlFor="booking-date">Preferred date and time</label>
            <input
              id="booking-date"
              type="datetime-local"
              min={getLocalDateTime()}
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
              required
            />

            <label htmlFor="booking-address">Service address</label>
            <textarea
              id="booking-address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="Enter your complete address"
              maxLength={500}
              rows={3}
              required
            />

            <label htmlFor="booking-notes">
              Additional notes (optional)
            </label>
            <textarea
              id="booking-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Any instructions for the professional?"
              maxLength={1000}
              rows={2}
            />

            <button
              className="modal-primary-button"
              type="submit"
              disabled={busy}
            >
              {busy ? "Placing booking..." : "Confirm booking"}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}

export default CustomerDashboard;
