import NotificationBell from "../components/NotificationBell";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ClipboardList,
  Users,
  RefreshCw,
  MapPin,
  Clock,
  UserCheck,
  BriefcaseBusiness,
  MessageSquareWarning,
  MessageSquare,
  Star,
  Wallet,
  CheckCircle2,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import api from "../services/api";
import "./AdminDashboard.css";

const statuses = [
  "all",
  "pending",
  "assigned",
  "accepted",
  "rejected",
  "completed",
  "cancelled",
];

const disputeStatuses = ["all", "open", "under_review", "resolved", "rejected"];

const formatDate = (value) => {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const currency = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const formatReason = (value) =>
  (value || "other")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

const getError = (error) =>
  error.response?.data?.message || "Something went wrong. Please try again.";

export default function AdminDashboard() {
  const { user, logout } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [professionals, setProfessionals] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [reviews, setReviews] = useState([]);

  const [filter, setFilter] = useState("all");
  const [disputeFilter, setDisputeFilter] = useState("all");
  const [assignments, setAssignments] = useState({});
  const [decisions, setDecisions] = useState({});
  const [resolutionNotes, setResolutionNotes] = useState({});
  const [refundAmounts, setRefundAmounts] = useState({});
  const [services, setServices] = useState([]);
  const [plans, setPlans] = useState([]);
  const [serviceForm, setServiceForm] = useState({
    name: "", description: "", category: "cleaning", basePrice: "", duration: ""
  });
  const [planForm, setPlanForm] = useState({
    name: "basic", description: "", price: "", durationDays: 30,
    features: "", cleaning: 0, plumbing: 0, electrical: 0,
    acServicing: 0, applianceServicing: 0
  });
  const [rejectionReasons, setRejectionReasons] = useState({});
  const [editingService, setEditingService] = useState(null);
  const [editingPlan, setEditingPlan] = useState(null);

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
  bookingResponse,
  professionalResponse,
  disputeResponse,
  refundResponse,
  serviceResponse,
  planResponse,
  reviewResponse,
] = await Promise.all([
  api.get("/admin/bookings"),
  api.get("/admin/professionals"),
  api.get("/disputes/admin/all"),
  api.get("/disputes/admin/refunds"),
  api.get("/services/admin/all"),
  api.get("/plans/admin/all"),
  api.get("/admin/reviews"),
]);

      setBookings(bookingResponse.data.bookings || []);
      setProfessionals(professionalResponse.data.professionals || []);
      setDisputes(disputeResponse.data.disputes || []);
      setRefunds(refundResponse.data.refunds || []);
      setServices(serviceResponse.data.services || []);
      setPlans(planResponse.data.plans || []);
      setReviews(reviewResponse.data.reviews || []);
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

  const counts = useMemo(() => {
    const result = { all: bookings.length };

    statuses.slice(1).forEach((status) => {
      result[status] = bookings.filter(
        (booking) => booking.status === status
      ).length;
    });

    return result;
  }, [bookings]);

  const visibleBookings = useMemo(
    () =>
      filter === "all"
        ? bookings
        : bookings.filter((booking) => booking.status === filter),
    [bookings, filter]
  );

  const visibleDisputes = useMemo(
    () =>
      disputeFilter === "all"
        ? disputes
        : disputes.filter((dispute) => dispute.status === disputeFilter),
    [disputes, disputeFilter]
  );

  const getEligibleProfessionals = (booking) => {
  const category = booking.service?.category;

  const rejectedProfessionalId =
    booking.status === "rejected"
      ? String(
          booking.professional?._id ||
          booking.professional?.id ||
          booking.professional ||
          ""
        )
      : "";

  return professionals.filter((professional) => {
    const professionalId = String(professional._id || professional.id);

    return (
      professional.verificationStatus === "approved" &&
      professional.isAvailable === true &&
      professional.user?.isActive === true &&
      professional.serviceCategories?.includes(category) &&
      professionalId !== rejectedProfessionalId
    );
  });
};


  const handleApproveProfessional = async (professional) => {
    const id = professional._id || professional.id;
    setBusyId(id);
    setError("");
    setNotice("");

    try {
      const response = await api.patch(`/admin/professionals/${id}/approve`);
      setNotice(response.data.message || "Professional approved successfully.");
      await loadDashboard();
    } catch (err) {
      setError(getError(err));
    } finally {
      setBusyId("");
    }
  };

  const handleRejectProfessional = async (professional) => {
    const id = professional._id || professional.id;
    const reason = rejectionReasons[id]?.trim();

    if (!reason) {
      setError("Please enter a rejection reason.");
      return;
    }

    setBusyId(id);
    setError("");
    setNotice("");

    try {
      const response = await api.patch(
        `/admin/professionals/${id}/reject`,
        { reason }
      );
      setNotice(response.data.message || "Professional application rejected.");
      await loadDashboard();
    } catch (err) {
      setError(getError(err));
    } finally {
      setBusyId("");
    }
  };


  const handleCreateService = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const payload = {
        ...serviceForm,
        basePrice: Number(serviceForm.basePrice),
        duration: Number(serviceForm.duration),
      };
      const response = await api.post("/services", payload);
      setNotice(response.data.message || "Service created successfully.");
      setServiceForm({ name: "", description: "", category: "cleaning", basePrice: "", duration: "" });
      await loadDashboard();
    } catch (err) {
      setError(getError(err));
    }
  };

  const handleCreatePlan = async (event) => {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const payload = {
        name: planForm.name,
        description: planForm.description,
        price: Number(planForm.price),
        durationDays: Number(planForm.durationDays),
        features: planForm.features.split("\
").map(item => item.trim()).filter(Boolean),
        serviceAllowances: {
          cleaning: Number(planForm.cleaning),
          plumbing: Number(planForm.plumbing),
          electrical: Number(planForm.electrical),
          acServicing: Number(planForm.acServicing),
          applianceServicing: Number(planForm.applianceServicing),
        },
        emergencyDiscount: 0,
        prioritySupport: false,
        dedicatedManager: false,
      };
      const response = await api.post("/plans", payload);
      setNotice(response.data.message || "Plan created successfully.");
      setPlanForm({
        name: "basic", description: "", price: "", durationDays: 30,
        features: "", cleaning: 0, plumbing: 0, electrical: 0,
        acServicing: 0, applianceServicing: 0
      });
      await loadDashboard();
    } catch (err) {
      setError(getError(err));
    }
  };


  const handleSaveService = async (event) => {
    event.preventDefault();
    if (!editingService) return;
    setBusyId(editingService._id);
    setError("");
    setNotice("");
    try {
      const payload = {
        name: editingService.name,
        description: editingService.description,
        category: editingService.category,
        basePrice: Number(editingService.basePrice),
        duration: Number(editingService.duration),
        isActive: editingService.isActive
      };
      const response = await api.patch(`/services/${editingService._id}`, payload);
      setNotice(response.data.message || "Service updated successfully.");
      setEditingService(null);
      await loadDashboard();
    } catch (err) {
      setError(getError(err));
    } finally {
      setBusyId("");
    }
  };

  const handleSavePlan = async (event) => {
    event.preventDefault();
    if (!editingPlan) return;
    setBusyId(editingPlan._id);
    setError("");
    setNotice("");
    try {
      const payload = {
        description: editingPlan.description,
        price: Number(editingPlan.price),
        durationDays: Number(editingPlan.durationDays),
        features: typeof editingPlan.features === "string"
          ? editingPlan.features.split("\n").map(item => item.trim()).filter(Boolean)
          : editingPlan.features,
        serviceAllowances: {
          cleaning: Number(editingPlan.serviceAllowances?.cleaning ?? 0),
          plumbing: Number(editingPlan.serviceAllowances?.plumbing ?? 0),
          electrical: Number(editingPlan.serviceAllowances?.electrical ?? 0),
          acServicing: Number(editingPlan.serviceAllowances?.acServicing ?? 0),
          applianceServicing: Number(editingPlan.serviceAllowances?.applianceServicing ?? 0)
        },
        emergencyDiscount: Number(editingPlan.emergencyDiscount || 0),
        prioritySupport: Boolean(editingPlan.prioritySupport),
        dedicatedManager: Boolean(editingPlan.dedicatedManager),
        isActive: editingPlan.isActive
      };
      const response = await api.patch(`/plans/${editingPlan._id}`, payload);
      setNotice(response.data.message || "Subscription plan updated successfully.");
      setEditingPlan(null);
      await loadDashboard();
    } catch (err) {
      setError(getError(err));
    } finally {
      setBusyId("");
    }
  };

  const toggleCatalogStatus = async (type, item) => {
    const endpoint = type === "service" ? "/services" : "/plans";
    const id = item._id;
    setBusyId(id);
    setError("");
    setNotice("");
    try {
      const response = await api.patch(`${endpoint}/${id}`, {
        isActive: !item.isActive
      });
      setNotice(response.data.message || "Status updated successfully.");
      await loadDashboard();
    } catch (err) {
      setError(getError(err));
    } finally {
      setBusyId("");
    }
  };

  const handleAssign = async (booking) => {
    const professionalId = assignments[booking._id];

    if (!professionalId) {
      setError("Please select a professional first.");
      return;
    }

    setBusyId(booking._id);
    setError("");
    setNotice("");

    try {
      const response = await api.patch(
        `/bookings/${booking._id}/assign`,
        { professionalId }
      );

      setNotice(response.data.message || "Professional assigned successfully.");
      setAssignments((previous) => {
        const next = { ...previous };
        delete next[booking._id];
        return next;
      });

      await loadDashboard();
    } catch (err) {
      setError(getError(err));
    } finally {
      setBusyId("");
    }
  };

  const updateDecision = (disputeId, value) => {
    setDecisions((previous) => ({
      ...previous,
      [disputeId]: value,
    }));
  };

  const updateResolutionNote = (disputeId, value) => {
    setResolutionNotes((previous) => ({
      ...previous,
      [disputeId]: value,
    }));
  };

  const updateRefundAmount = (disputeId, value) => {
    setRefundAmounts((previous) => ({
      ...previous,
      [disputeId]: value,
    }));
  };

  const handleResolveDispute = async (dispute) => {
    const decision = decisions[dispute._id] || "resolved";
    const resolutionNote = resolutionNotes[dispute._id] || "";
    const refundAmount = Number(refundAmounts[dispute._id] || 0);
    const servicePrice = Number(dispute.booking?.servicePrice || 0);

    if (!["resolved", "rejected"].includes(decision)) {
      setError("Please select a valid decision.");
      return;
    }

    if (resolutionNote.trim().length > 1000) {
      setError("Resolution note cannot exceed 1000 characters.");
      return;
    }

    if (!Number.isFinite(refundAmount) || refundAmount < 0) {
      setError("Enter a valid refund amount.");
      return;
    }

    if (refundAmount > 0 && decision === "rejected") {
      setError("A rejected dispute cannot receive a refund.");
      return;
    }

    if (refundAmount > servicePrice) {
      setError(`Refund cannot exceed the service price (${currency(servicePrice)}).`);
      return;
    }

    setBusyId(dispute._id);
    setError("");
    setNotice("");

    try {
      const response = await api.patch(
        `/disputes/admin/${dispute._id}/resolve`,
        {
          decision,
          resolutionNote: resolutionNote.trim(),
          refundAmount,
        }
      );

      setNotice(response.data.message || "Dispute decision submitted successfully.");
      await loadDashboard();
    } catch (err) {
      setError(getError(err));
    } finally {
      setBusyId("");
    }
  };

  const openDisputes = disputes.filter(
    (dispute) => ["open", "under_review"].includes(dispute.status)
  ).length;

  const totalRefunds = refunds.reduce(
    (total, refund) => total + Number(refund.amount || 0),
    0
  );

  return (
    <main className="admin-page">
      <nav className="admin-navbar">
        <Link to="/" className="admin-brand">
          <span className="admin-brand-icon">
            <BriefcaseBusiness size={21} />
          </span>
          <span>Home<span>Care</span></span>
        </Link>

        <div className="admin-nav-right">
          <span>{user?.name || "Administrator"}</span>
          <NotificationBell />
          <button onClick={logout}>Sign out</button>
        </div>
      </nav>

      <div className="admin-container">
        <header className="admin-heading">
          <div>
            <p className="admin-eyebrow">HOMECARE MANAGEMENT</p>
            <h1>Admin dashboard</h1>
            <p>Manage bookings, service professionals, disputes and refunds.</p>
          </div>

          <button
            className="admin-refresh"
            onClick={loadDashboard}
            disabled={loading}
          >
            <RefreshCw size={16} /> Refresh
          </button>
        </header>

        {error && <div className="admin-alert admin-error">{error}</div>}
        {notice && <div className="admin-alert admin-success">{notice}</div>}

        <section className="admin-stats">
          <div className="admin-stat">
            <span><ClipboardList size={20} /></span>
            <div>
              <strong>{counts.all || 0}</strong>
              <small>Total bookings</small>
            </div>
          </div>

          <div className="admin-stat">
            <span><CalendarDays size={20} /></span>
            <div>
              <strong>{counts.pending || 0}</strong>
              <small>Pending bookings</small>
            </div>
          </div>

          <div className="admin-stat">
            <span><UserCheck size={20} /></span>
            <div>
              <strong>{counts.assigned || 0}</strong>
              <small>Assigned bookings</small>
            </div>
          </div>

          <div className="admin-stat">
            <span><Users size={20} /></span>
            <div>
              <strong>
                {professionals.filter(
                  (p) =>
                    p.verificationStatus === "approved" &&
                    p.isAvailable &&
                    p.user?.isActive
                ).length}
              </strong>
              <small>Available professionals</small>
            </div>
          </div>
        </section>

        
        <section className="admin-verification-section">
          <div className="admin-section-heading">
            <div>
              <p className="admin-eyebrow">APPLICATION MANAGEMENT</p>
              <h2>Professional verification</h2>
            </div>
            <span>{professionals.filter(p => p.verificationStatus === "pending").length} pending</span>
          </div>

          {professionals.filter(p => p.verificationStatus === "pending").length === 0 ? (
            <div className="admin-empty">No pending professional applications.</div>
          ) : (
            <div className="admin-verification-grid">
              {professionals.filter(p => p.verificationStatus === "pending").map(professional => {
                const id = professional._id || professional.id;
                return (
                  <article className="admin-verification-card" key={id}>
                    <h3>{professional.user?.name || professional.name || "Professional"}</h3>
                    <p>{professional.user?.email || professional.email || "No email"}</p>
                    <p>{professional.user?.phone || professional.phone || "No phone"}</p>
                    <p><strong>City:</strong> {professional.city || "Not provided"}</p>
                    <p><strong>Experience:</strong> {professional.experience ?? "—"} years</p>
                    <p><strong>Services:</strong> {(professional.serviceCategories || []).join(", ") || "Not specified"}</p>
                    <textarea
                      value={rejectionReasons[id] || ""}
                      onChange={event => setRejectionReasons(previous => ({
                        ...previous,
                        [id]: event.target.value
                      }))}
                      placeholder="Enter reason if rejecting this application..."
                      maxLength={1000}
                      rows={3}
                    />
                    <div className="admin-verification-actions">
                      <button
                        className="admin-approve-button"
                        disabled={busyId === id}
                        onClick={() => handleApproveProfessional(professional)}
                      >
                        {busyId === id ? "Processing..." : "Approve"}
                      </button>
                      <button
                        className="admin-reject-button"
                        disabled={busyId === id}
                        onClick={() => handleRejectProfessional(professional)}
                      >
                        Reject
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        
        <section className="admin-verification-section">
          <div className="admin-section-heading">
            <div><p className="admin-eyebrow">CATALOG MANAGEMENT</p><h2>Service management</h2></div>
            <span>{services.length} services</span>
          </div>

          <form className="admin-management-form" onSubmit={handleCreateService}>
            <h3>Add a service</h3>
            <div className="admin-form-grid">
              <input required minLength={2} maxLength={100} placeholder="Service name"
                value={serviceForm.name}
                onChange={e => setServiceForm({...serviceForm, name:e.target.value})} />
              <select value={serviceForm.category}
                onChange={e => setServiceForm({...serviceForm, category:e.target.value})}>
                <option value="cleaning">Cleaning</option>
                <option value="plumbing">Plumbing</option>
                <option value="electrical">Electrical</option>
                <option value="ac-repair">AC repair</option>
                <option value="appliance-repair">Appliance repair</option>
              </select>
              <input required type="number" min="0" step="0.01" placeholder="Price (₹)"
                value={serviceForm.basePrice}
                onChange={e => setServiceForm({...serviceForm, basePrice:e.target.value})} />
              <input required type="number" min="1" step="1" placeholder="Duration (minutes)"
                value={serviceForm.duration}
                onChange={e => setServiceForm({...serviceForm, duration:e.target.value})} />
            </div>
            <textarea required maxLength={1000} placeholder="Service description"
              value={serviceForm.description}
              onChange={e => setServiceForm({...serviceForm, description:e.target.value})} />
            <button type="submit" className="admin-approve-button">Create service</button>
          </form>

          <div className="admin-management-list">
            {services.map(service => (
              <article key={service._id} className="admin-management-item admin-catalog-item">
                {editingService?._id === service._id ? (
                  <form className="admin-edit-form" onSubmit={handleSaveService}>
                    <h3>Edit {service.name}</h3>
                    <div className="admin-form-grid">
                      <input required minLength={2} maxLength={100} value={editingService.name}
                        onChange={e => setEditingService({...editingService, name:e.target.value})} placeholder="Name" />
                      <select value={editingService.category}
                        onChange={e => setEditingService({...editingService, category:e.target.value})}>
                        <option value="cleaning">Cleaning</option>
                        <option value="plumbing">Plumbing</option>
                        <option value="electrical">Electrical</option>
                        <option value="ac-repair">AC repair</option>
                        <option value="appliance-repair">Appliance repair</option>
                      </select>
                      <input type="number" min="0" step="0.01" required value={editingService.basePrice}
                        onChange={e => setEditingService({...editingService, basePrice:e.target.value})} placeholder="Price" />
                      <input type="number" min="1" step="1" required value={editingService.duration}
                        onChange={e => setEditingService({...editingService, duration:e.target.value})} placeholder="Duration" />
                    </div>
                    <textarea required maxLength={1000} value={editingService.description}
                      onChange={e => setEditingService({...editingService, description:e.target.value})} />
                    <div className="admin-edit-actions">
                      <button type="submit" disabled={busyId === service._id}>Save changes</button>
                      <button type="button" onClick={() => setEditingService(null)}>Cancel</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div>
                      <strong>{service.name}</strong>
                      <p>{service.category} · {service.duration} min · {currency(service.basePrice)}</p>
                      <small>{service.isActive ? "Active" : "Inactive"}</small>
                    </div>
                    <div className="admin-edit-actions">
                      <button type="button" onClick={() => setEditingService({...service})}>Edit</button>
                      <button type="button" disabled={busyId === service._id}
                        onClick={() => toggleCatalogStatus("service", service)}>
                        {service.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        </section>

        <section className="admin-verification-section">
          <div className="admin-section-heading">
            <div><p className="admin-eyebrow">SUBSCRIPTION MANAGEMENT</p><h2>Subscription plans</h2></div>
            <span>{plans.length} plans</span>
          </div>

          <form className="admin-management-form" onSubmit={handleCreatePlan}>
            <h3>Create a subscription plan</h3>
            <div className="admin-form-grid">
              <select value={planForm.name}
                onChange={e => setPlanForm({...planForm, name:e.target.value})}>
                <option value="basic">Basic</option>
                <option value="standard">Standard</option>
                <option value="premium">Premium</option>
              </select>
              <input required type="number" min="0" step="0.01" placeholder="Price (₹)"
                value={planForm.price}
                onChange={e => setPlanForm({...planForm, price:e.target.value})} />
              <input required type="number" min="1" placeholder="Duration (days)"
                value={planForm.durationDays}
                onChange={e => setPlanForm({...planForm, durationDays:e.target.value})} />
            </div>
            <textarea required maxLength={1000} placeholder="Plan description"
              value={planForm.description}
              onChange={e => setPlanForm({...planForm, description:e.target.value})} />
            <textarea required placeholder={"Features (one per line)"} value={planForm.features}
              onChange={e => setPlanForm({...planForm, features:e.target.value})} />
            <h4>Service allowances (-1 means unlimited)</h4>
            <div className="admin-form-grid">
              {[
                ["cleaning","Cleaning"],["plumbing","Plumbing"],
                ["electrical","Electrical"],["acServicing","AC servicing"],
                ["applianceServicing","Appliance servicing"]
              ].map(([key,label]) => (
                <label key={key}>{label}
                  <input type="number" min="-1" step="1" value={planForm[key]}
                    onChange={e => setPlanForm({...planForm,[key]:e.target.value})} />
                </label>
              ))}
            </div>
            <button type="submit" className="admin-approve-button">Create plan</button>
          </form>

          <div className="admin-management-list">
            {plans.map(plan => (
              <article key={plan._id} className="admin-management-item admin-catalog-item">
                {editingPlan?._id === plan._id ? (
                  <form className="admin-edit-form" onSubmit={handleSavePlan}>
                    <h3>Edit {plan.name} plan</h3>
                    <div className="admin-form-grid">
                      <input type="number" min="0" step="0.01" required value={editingPlan.price}
                        onChange={e => setEditingPlan({...editingPlan, price:e.target.value})} placeholder="Price" />
                      <input type="number" min="1" step="1" required value={editingPlan.durationDays}
                        onChange={e => setEditingPlan({...editingPlan, durationDays:e.target.value})} placeholder="Duration in days" />
                    </div>
                    <textarea required maxLength={1000} value={editingPlan.description}
                      onChange={e => setEditingPlan({...editingPlan, description:e.target.value})} placeholder="Description" />
                    <textarea required value={Array.isArray(editingPlan.features) ? editingPlan.features.join("\n") : editingPlan.features}
                      onChange={e => setEditingPlan({...editingPlan, features:e.target.value})} placeholder="Features, one per line" />
                    <h4>Service allowances (-1 means unlimited)</h4>
                    <div className="admin-form-grid">
                      {[
                        ["cleaning","Cleaning"],["plumbing","Plumbing"],["electrical","Electrical"],
                        ["acServicing","AC servicing"],["applianceServicing","Appliance servicing"]
                      ].map(([key,label]) => (
                        <label key={key}>{label}
                          <input type="number" min="-1" step="1"
                            value={editingPlan.serviceAllowances?.[key] ?? 0}
                            onChange={e => setEditingPlan({
                              ...editingPlan,
                              serviceAllowances:{...editingPlan.serviceAllowances,[key]:e.target.value}
                            })} />
                        </label>
                      ))}
                    </div>
                    <div className="admin-edit-actions">
                      <button type="submit" disabled={busyId === plan._id}>Save changes</button>
                      <button type="button" onClick={() => setEditingPlan(null)}>Cancel</button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div>
                      <strong>{plan.name.charAt(0).toUpperCase() + plan.name.slice(1)}</strong>
                      <p>{currency(plan.price)} · {plan.durationDays} days</p>
                      <small>{plan.isActive ? "Active" : "Inactive"}</small>
                    </div>
                    <div className="admin-edit-actions">
                      <button type="button" onClick={() => setEditingPlan({...plan})}>Edit</button>
                      <button type="button" disabled={busyId === plan._id}
                        onClick={() => toggleCatalogStatus("plan", plan)}>
                        {plan.isActive ? "Deactivate" : "Activate"}
                      </button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        </section>

        <section className="admin-bookings-section">
          <div className="admin-section-heading">
            <div>
              <p className="admin-eyebrow">SERVICE MANAGEMENT</p>
              <h2>Customer bookings</h2>
            </div>
            <span>{visibleBookings.length} bookings</span>
          </div>

          <div className="admin-filters">
            {statuses.map((status) => (
              <button
                key={status}
                className={filter === status ? "active" : ""}
                onClick={() => setFilter(status)}
              >
                {status === "all" ? "All" : status.replace("-", " ")}
                <span>{counts[status] || 0}</span>
              </button>
            ))}
          </div>

          {loading ? (
            <div className="admin-empty">Loading bookings...</div>
          ) : visibleBookings.length === 0 ? (
            <div className="admin-empty">
              <ClipboardList size={34} />
              <h3>No bookings found</h3>
              <p>Bookings matching this filter will appear here.</p>
            </div>
          ) : (
            <div className="admin-booking-list">
              {visibleBookings.map((booking) => {
                const eligible = getEligibleProfessionals(booking);
                const assignedName = booking.professional?.user?.name;

                return (
                  <article className="admin-booking-card" key={booking._id}>
                    <div className="admin-booking-top">
                      <div>
                        <span className="admin-booking-label">SERVICE BOOKING</span>
                        <h3>{booking.service?.name || "Home service"}</h3>
                      </div>
                      <span className={`admin-status status-${booking.status}`}>
                        {booking.status}
                      </span>
                    </div>

                    <div className="admin-booking-details">
                      <div>
                        <Users size={16} />
                        <span>
                          Customer: <strong>{booking.customer?.name || "Unknown"}</strong>
                        </span>
                      </div>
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
                          {currency(booking.servicePrice)} ·{" "}
                          {booking.serviceDuration || booking.service?.duration || "—"} min
                        </span>
                      </div>
                    </div>

                    {booking.notes && (
                      <p className="admin-booking-notes">
                        Customer notes: {booking.notes}
                      </p>
                    )}

                    {booking.professional && booking.status !== "rejected" ? (
                      <div className="admin-assigned">
                        <UserCheck size={18} />
                        <div>
                          <strong>{assignedName || "Professional assigned"}</strong>
                          <small>{booking.professional.city || ""}</small>
                        </div>
                      </div>
                    ) : ["pending", "rejected"].includes(booking.status) ? (
                      <div className="admin-assign-area">
                        <label htmlFor={`professional-${booking._id}`}>
                          {booking.status === "rejected"
                            ? "Reassign to another professional"
                            : "Assign a professional"}
                        </label>

                        <div className="admin-assign-controls">
                          <select
                            id={`professional-${booking._id}`}
                            value={assignments[booking._id] || ""}
                            onChange={(event) =>
                              setAssignments((previous) => ({
                                ...previous,
                                [booking._id]: event.target.value,
                              }))
                            }
                          >
                            <option value="">Select eligible professional</option>
                            {eligible.map((professional) => (
                              <option
                                key={professional.id}
                                value={professional.id}
                              >
                                {professional.user?.name || "Professional"} ·{" "}
                                {professional.city} · {professional.experience} yrs
                              </option>
                            ))}
                          </select>

                          <button
                            onClick={() => handleAssign(booking)}
                            disabled={
                              !assignments[booking._id] ||
                              busyId === booking._id
                            }
                          >
                            {busyId === booking._id
                              ? "Assigning..."
                              : booking.status === "rejected"
                                ? "Reassign"
                                : "Assign"}
                          </button>
                        </div>

                        {eligible.length === 0 && (
                          <small className="admin-no-professional">
                            No approved and available professional matches this
                            service category.
                          </small>
                        )}
                      </div>
                    ) : null}

                    {booking.cancellationReason && (
                      <p className="admin-booking-notes">
                        Cancellation reason: {booking.cancellationReason}
                      </p>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="admin-disputes-section">
          <div className="admin-section-heading">
            <div>
              <p className="admin-eyebrow">CUSTOMER SUPPORT</p>
              <h2>Dispute management</h2>
              <p>Review complaints and make resolution decisions.</p>
            </div>
            <span>{openDisputes} requiring attention</span>
          </div>

          <div className="admin-dispute-stats">
            <div>
              <MessageSquareWarning size={19} />
              <strong>{disputes.length}</strong>
              <span>Total disputes</span>
            </div>
            <div>
              <Clock size={19} />
              <strong>{openDisputes}</strong>
              <span>Awaiting decision</span>
            </div>
            <div>
              <Wallet size={19} />
              <strong>{currency(totalRefunds)}</strong>
              <span>Total demo refunds</span>
            </div>
          </div>

          <div className="admin-filters admin-dispute-filters">
            {disputeStatuses.map((status) => (
              <button
                key={status}
                className={disputeFilter === status ? "active" : ""}
                onClick={() => setDisputeFilter(status)}
              >
                {status === "all" ? "All" : formatReason(status)}
                <span>
                  {status === "all"
                    ? disputes.length
                    : disputes.filter((item) => item.status === status).length}
                </span>
              </button>
            ))}
          </div>

          {loading ? (
            <div className="admin-empty">Loading disputes...</div>
          ) : visibleDisputes.length === 0 ? (
            <div className="admin-empty">
              <MessageSquareWarning size={34} />
              <h3>No disputes found</h3>
              <p>Customer complaints will appear here.</p>
            </div>
          ) : (
            <div className="admin-dispute-list">
              {visibleDisputes.map((dispute) => {
                const customer = dispute.customer;
                const professional = dispute.professional;
                const booking = dispute.booking;
                const isPending = ["open", "under_review"].includes(dispute.status);
                const decision = decisions[dispute._id] || "resolved";

                return (
                  <article className="admin-dispute-card" key={dispute._id}>
                    <div className="admin-dispute-header">
                      <div>
                        <span className="admin-booking-label">CUSTOMER COMPLAINT</span>
                        <h3>{formatReason(dispute.reason)}</h3>
                      </div>
                      <span className={`admin-dispute-status status-${dispute.status}`}>
                        {formatReason(dispute.status)}
                      </span>
                    </div>

                    <div className="admin-dispute-people">
                      <div>
                        <small>Customer</small>
                        <strong>{customer?.name || "Unknown customer"}</strong>
                        <span>{customer?.email || "—"}</span>
                      </div>
                      <div>
                        <small>Professional</small>
                        <strong>
                          {professional?.user?.name || "Assigned professional"}
                        </strong>
                        <span>{professional?.user?.email || professional?.city || "—"}</span>
                      </div>
                    </div>

                    <div className="admin-dispute-booking">
                      <div>
                        <small>Service date</small>
                        <strong>{formatDate(booking?.scheduledAt)}</strong>
                      </div>
                      <div>
                        <small>Booking status</small>
                        <strong>{booking?.status || "—"}</strong>
                      </div>
                      <div>
                        <small>Service value</small>
                        <strong>{currency(booking?.servicePrice)}</strong>
                      </div>
                    </div>

                    <div className="admin-dispute-message">
                      <strong>Customer complaint</strong>
                      <p>{dispute.description}</p>
                    </div>

                    {dispute.professionalResponse && (
                      <div className="admin-dispute-response">
                        <strong>Professional's response</strong>
                        <p>{dispute.professionalResponse}</p>
                      </div>
                    )}

                    {isPending ? (
                      <div className="admin-resolution-form">
                        <h4>Admin decision</h4>

                        <label htmlFor={`decision-${dispute._id}`}>
                          Decision
                        </label>
                        <select
                          id={`decision-${dispute._id}`}
                          value={decision}
                          onChange={(event) =>
                            updateDecision(dispute._id, event.target.value)
                          }
                        >
                          <option value="resolved">Resolve dispute</option>
                          <option value="rejected">Reject dispute</option>
                        </select>

                        <label htmlFor={`note-${dispute._id}`}>
                          Resolution note
                        </label>
                        <textarea
                          id={`note-${dispute._id}`}
                          rows={3}
                          maxLength={1000}
                          placeholder="Explain the admin decision..."
                          value={resolutionNotes[dispute._id] || ""}
                          onChange={(event) =>
                            updateResolutionNote(dispute._id, event.target.value)
                          }
                        />

                        <div className="admin-refund-input">
                          <label htmlFor={`refund-${dispute._id}`}>
                            Demo refund amount (₹)
                          </label>
                          <input
                            id={`refund-${dispute._id}`}
                            type="number"
                            min="0"
                            max={booking?.servicePrice || 0}
                            step="0.01"
                            disabled={decision === "rejected"}
                            value={refundAmounts[dispute._id] ?? ""}
                            placeholder="0"
                            onChange={(event) =>
                              updateRefundAmount(dispute._id, event.target.value)
                            }
                          />
                          <small>
                            Maximum: {currency(booking?.servicePrice)}. Leave at
                            zero if no refund is required.
                          </small>
                        </div>

                        <button
                          className="admin-resolve-button"
                          onClick={() => handleResolveDispute(dispute)}
                          disabled={busyId === dispute._id}
                        >
                          <CheckCircle2 size={17} />
                          {busyId === dispute._id
                            ? "Submitting..."
                            : decision === "resolved"
                              ? "Resolve dispute"
                              : "Reject dispute"}
                        </button>
                      </div>
                    ) : (
                      <div className="admin-resolution-result">
                        <strong>Admin resolution</strong>
                        <p>{dispute.resolutionNote || "No resolution note provided."}</p>
                        <div>
                          <span>Status: {formatReason(dispute.status)}</span>
                          {Number(dispute.refundAmount) > 0 && (
                            <span>
                              Refund: {currency(dispute.refundAmount)} ·{" "}
                              {dispute.refundStatus}
                            </span>
                          )}
                        </div>
                        {dispute.reviewedAt && (
                          <small>Reviewed: {formatDate(dispute.reviewedAt)}</small>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

                {/* REVIEW MANAGEMENT */}
        <section className="admin-reviews-section">
          <div className="admin-section-heading">
            <div>
              <p className="admin-eyebrow">CUSTOMER FEEDBACK</p>
              <h2>Review management</h2>
              <p>Monitor customer ratings and professional feedback.</p>
            </div>
            <span>{reviews.length} reviews</span>
          </div>

          <div className="admin-review-stats">
            <div>
              <MessageSquare size={19} />
              <strong>{reviews.length}</strong>
              <span>Total reviews</span>
            </div>

            <div>
              <Star size={19} />
              <strong>
                {reviews.length
                  ? (
                      reviews.reduce(
                        (total, review) =>
                          total + Number(review.rating || 0),
                        0
                      ) / reviews.length
                    ).toFixed(1)
                  : "0.0"}
              </strong>
              <span>Average rating</span>
            </div>
          </div>

          {loading ? (
            <div className="admin-empty">Loading reviews...</div>
          ) : reviews.length === 0 ? (
            <div className="admin-empty">
              <MessageSquare size={34} />
              <h3>No reviews yet</h3>
              <p>Customer reviews will appear here after completed bookings.</p>
            </div>
          ) : (
            <div className="admin-review-list">
              {reviews.map((review) => (
                <article
                  className="admin-review-card"
                  key={review._id}
                >
                  <div className="admin-review-top">
                    <div>
                      <span className="admin-booking-label">
                        CUSTOMER REVIEW
                      </span>
                      <h3>
                        {review.customer?.name || "Unknown customer"}
                      </h3>
                    </div>

                    <span className="admin-review-rating">
                      <Star size={16} />
                      {review.rating}/5
                    </span>
                  </div>

                  <div className="admin-review-people">
                    <div>
                      <small>Professional</small>
                      <strong>
                        {review.professional?.user?.name ||
                          "Unknown professional"}
                      </strong>
                    </div>

                    <div>
                      <small>Customer email</small>
                      <strong>
                        {review.customer?.email || "—"}
                      </strong>
                    </div>
                  </div>

                  <div className="admin-review-message">
                    <strong>Customer comment</strong>
                    <p>
                      {review.comment?.trim() ||
                        "No written comment provided."}
                    </p>
                  </div>

                  <div className="admin-review-footer">
                    <span>
                      Booking: {review.booking?._id || "—"}
                    </span>
                    <span>{formatDate(review.createdAt)}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="admin-refunds-section">
          <div className="admin-section-heading">
            <div>
              <p className="admin-eyebrow">PAYMENT MANAGEMENT</p>
              <h2>Refund history</h2>
              <p>Demo refund records generated from resolved disputes.</p>
            </div>
            <span>{refunds.length} refunds</span>
          </div>

          {loading ? (
            <div className="admin-empty">Loading refunds...</div>
          ) : refunds.length === 0 ? (
            <div className="admin-empty">
              <Wallet size={34} />
              <h3>No refunds processed</h3>
              <p>Refund records will appear here after an admin processes one.</p>
            </div>
          ) : (
            <div className="admin-refund-list">
              {refunds.map((refund) => (
                <article className="admin-refund-card" key={refund._id}>
                  <div className="admin-refund-top">
                    <div>
                      <span className="admin-booking-label">REFUND TRANSACTION</span>
                      <h3>{currency(refund.amount)}</h3>
                    </div>
                    <span className={`admin-dispute-status status-${refund.status}`}>
                      {formatReason(refund.status)}
                    </span>
                  </div>

                  <div className="admin-refund-details">
                    <div>
                      <small>Customer</small>
                      <strong>{refund.customer?.name || "Unknown customer"}</strong>
                      <span>{refund.customer?.email || "—"}</span>
                    </div>
                    <div>
                      <small>Dispute reason</small>
                      <strong>{formatReason(refund.dispute?.reason)}</strong>
                      <span>{formatReason(refund.dispute?.status)}</span>
                    </div>
                    <div>
                      <small>Transaction ID</small>
                      <strong>{refund.transactionId || "—"}</strong>
                    </div>
                    <div>
                      <small>Processed date</small>
                      <strong>{formatDate(refund.processedAt)}</strong>
                    </div>
                  </div>
                  <p className="admin-refund-demo-note">
                    Demo refund record. No real payment was transferred.
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
