import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Home } from "lucide-react";
import { useAuth } from "../context/useAuth";

const categories = [
  ["cleaning", "Home Cleaning"],
  ["plumbing", "Plumbing"],
  ["electrical", "Electrical"],
  ["ac-repair", "AC Repair"],
  ["appliance-repair", "Appliance Repair"],
];

export default function ProfessionalRegister() {
  const { registerProfessional } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    experience: "0",
    address: "",
    city: "",
    serviceCategories: [],
    documentType: "aadhaar",
    documentNumber: "",
    documentUrl: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const toggleCategory = (category) => {
    setForm((current) => ({
      ...current,
      serviceCategories: current.serviceCategories.includes(category)
        ? current.serviceCategories.filter((item) => item !== category)
        : [...current.serviceCategories, category],
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (form.serviceCategories.length === 0) {
      setError("Select at least one service category.");
      return;
    }

    setLoading(true);

    const payload = {
      name: form.name,
      email: form.email,
      password: form.password,
      phone: form.phone,
      experience: Number(form.experience),
      address: form.address,
      city: form.city,
      serviceCategories: form.serviceCategories,
      documents: [{
        documentType: form.documentType,
        documentNumber: form.documentNumber,
        documentUrl: form.documentUrl,
      }],
    };

    try {
      await registerProfessional(payload);
      navigate("/professional/pending");
    } catch (err) {
      setError(err.response?.data?.message || "Professional registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card auth-card-wide">
        <Link to="/" className="brand">
          <span className="brand-icon"><Home size={23} /></span>
          <span>Home<span className="brand-accent">Care</span></span>
        </Link>

        <div className="auth-heading">
          <p className="eyebrow">PROFESSIONAL PARTNER</p>
          <h1>Join our professional network</h1>
          <p>Tell us about your services and experience.</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-grid">
            <div>
              <label htmlFor="name">Full name</label>
              <input id="name" name="name" value={form.name} onChange={handleChange} required />
            </div>
            <div>
              <label htmlFor="email">Email address</label>
              <input id="email" type="email" name="email" value={form.email} onChange={handleChange} required />
            </div>
            <div>
              <label htmlFor="phone">Phone number</label>
              <input id="phone" name="phone" value={form.phone} onChange={handleChange} required />
            </div>
            <div>
              <label htmlFor="password">Password</label>
              <input id="password" type="password" name="password" minLength={6} value={form.password} onChange={handleChange} required />
            </div>
            <div>
              <label htmlFor="experience">Experience (years)</label>
              <input id="experience" type="number" name="experience" min="0" max="60" step="1" value={form.experience} onChange={handleChange} required />
            </div>
            <div>
              <label htmlFor="city">City</label>
              <input id="city" name="city" value={form.city} onChange={handleChange} required />
            </div>
          </div>

          <label htmlFor="address">Full address</label>
          <textarea id="address" name="address" rows="2" value={form.address} onChange={handleChange} required />

          <label>Services you provide</label>
          <div className="category-grid">
            {categories.map(([value, label]) => (
              <label className="check-option" key={value}>
                <input
                  type="checkbox"
                  checked={form.serviceCategories.includes(value)}
                  onChange={() => toggleCategory(value)}
                />
                {label}
              </label>
            ))}
          </div>

          <div className="section-divider">
            <h3>Identity verification</h3>
            <p>Provide one verification document. Keep this information private.</p>
          </div>

          <div className="form-grid">
            <div>
              <label htmlFor="documentType">Document type</label>
              <select id="documentType" name="documentType" value={form.documentType} onChange={handleChange}>
                <option value="aadhaar">Aadhaar</option>
                <option value="pan">PAN</option>
                <option value="driving-license">Driving licence</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="documentNumber">Document number</label>
              <input id="documentNumber" name="documentNumber" value={form.documentNumber} onChange={handleChange} required autoComplete="off" />
            </div>
          </div>

          <label htmlFor="documentUrl">Document URL (optional)</label>
          <input id="documentUrl" type="url" name="documentUrl" value={form.documentUrl} onChange={handleChange} placeholder="https://..." />

          {error && <p className="error-message">{error}</p>}

          <button className="primary-button" disabled={loading}>
            {loading ? "Submitting application..." : "Submit for verification"}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </main>
  );
}
