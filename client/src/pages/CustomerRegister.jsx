import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Home } from "lucide-react";
import { useAuth } from "../context/useAuth";

export default function CustomerRegister() {
  const { registerCustomer } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await registerCustomer(form);
      navigate("/login", {
        state: { message: "Account created successfully. Please sign in." },
      });
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link to="/" className="brand">
          <span className="brand-icon"><Home size={23} /></span>
          <span>Home<span className="brand-accent">Care</span></span>
        </Link>

        <div className="auth-heading">
          <p className="eyebrow">CUSTOMER ACCOUNT</p>
          <h1>Create your account</h1>
          <p>Book trusted professionals for your home.</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <label htmlFor="name">Full name</label>
          <input id="name" name="name" value={form.name} onChange={handleChange} placeholder="Your full name" required />

          <label htmlFor="email">Email address</label>
          <input id="email" type="email" name="email" value={form.email} onChange={handleChange} placeholder="you@example.com" required />

          <label htmlFor="phone">Phone number</label>
          <input id="phone" type="tel" name="phone" value={form.phone} onChange={handleChange} placeholder="Phone number" required />

          <label htmlFor="password">Password</label>
          <input id="password" type="password" name="password" value={form.password} onChange={handleChange} placeholder="At least 6 characters" minLength={6} required />

          {error && <p className="error-message">{error}</p>}

          <button className="primary-button" disabled={loading}>
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="auth-footer">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
        <p className="auth-footer">
          Want to offer services? <Link to="/register/professional">Join as a professional</Link>
        </p>
      </section>
    </main>
  );
}
