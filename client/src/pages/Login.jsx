import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Home, LockKeyhole, Mail } from "lucide-react";
import { useAuth } from "../context/useAuth";
import heroImage from "../assets/homepage/hero-professional.png";

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [form, setForm] = useState({
    email: "",
    password: "",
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
      const user = await login(form.email, form.password);

      if (user.role === "customer") navigate("/customer/dashboard");
      else if (user.role === "professional") navigate("/professional/dashboard");
      else if (user.role === "admin") navigate("/admin/dashboard");
      else navigate("/unauthorized");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to log in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
  <main className="auth-page auth-split-page">
    <section className="auth-visual">
      <img src={heroImage} alt="HomeCare service professional" />
      <div className="auth-visual-overlay">
        <span className="auth-visual-brand">HomeCare</span>
        <h2>Your home deserves the best care.</h2>
        <p>Trusted professionals. Reliable services. Complete peace of mind.</p>
      </div>
    </section>

    <section className="auth-card">
      <Link to="/" className="brand">
        <span className="brand-icon"><Home size={23} /></span>
        <span>Home<span className="brand-accent">Care</span></span>
      </Link>

      <div className="auth-heading">
        <p className="eyebrow">WELCOME BACK</p>
        <h1>Sign in to your account</h1>
        <p>Manage your home services with ease.</p>
      </div>

      <form onSubmit={handleSubmit} className="auth-form">
        <label htmlFor="email">Email address</label>
        <div className="input-wrap">
          <Mail size={18} />
          <input
            id="email"
            type="email"
            name="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={handleChange}
            required
          />
        </div>

        <label htmlFor="password">Password</label>
        <div className="input-wrap">
          <LockKeyhole size={18} />
          <input
            id="password"
            type="password"
            name="password"
            placeholder="Enter your password"
            value={form.password}
            onChange={handleChange}
            required
          />
        </div>

        {error && <p className="error-message">{error}</p>}

        <button className="primary-button" disabled={loading}>
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <p className="auth-footer">
        New to HomeCare? <Link to="/register">Create an account</Link>
      </p>
    </section>
  </main>
);
}