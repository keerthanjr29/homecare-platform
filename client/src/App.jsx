import { Link, Navigate, Route, Routes } from "react-router-dom";
import { Home } from "lucide-react";

import ProtectedRoute from "./components/ProtectedRoute";

import Login from "./pages/Login";
import CustomerRegister from "./pages/CustomerRegister";
import ProfessionalRegister from "./pages/ProfessionalRegister";
import ProfessionalPending from "./pages/ProfessionalPending";
import CustomerDashboardPage from "./pages/CustomerDashboard";
import AdminDashboardPage from "./pages/AdminDashboard";
import ProfessionalDashboardPage from "./pages/ProfessionalDashboard";

function HomePage() {
  return (
    <main className="home-page">
      <nav className="navbar">
        <Link to="/" className="brand">
          <span className="brand-icon"><Home size={23} /></span>
          <span>Home<span className="brand-accent">Care</span></span>
        </Link>
        <div className="nav-links">
          <Link to="/login">Sign in</Link>
          <Link to="/register" className="nav-button">Get started</Link>
        </div>
      </nav>

      <section className="hero">
        <p className="eyebrow">YOUR HOME, OUR CARE</p>
        <h1>Professional home services.<br /><span>Made simple.</span></h1>
        <p>Find trusted professionals for cleaning, plumbing, electrical work and more.</p>
        <div className="hero-actions">
          <Link to="/register/customer" className="primary-button">Book a service</Link>
          <Link to="/register/professional" className="secondary-button">Join as a professional</Link>
        </div>
      </section>
    </main>
  );
}

function RegisterChoice() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link to="/" className="brand">
          <span className="brand-icon"><Home size={23} /></span>
          <span>Home<span className="brand-accent">Care</span></span>
        </Link>
        <div className="auth-heading">
          <p className="eyebrow">GET STARTED</p>
          <h1>Choose your account</h1>
          <p>How would you like to use HomeCare?</p>
        </div>
        <Link className="choice-card" to="/register/customer">
          <strong>I'm looking for home services</strong>
          <span>Create a customer account</span>
        </Link>
        <Link className="choice-card" to="/register/professional">
          <strong>I'm a service professional</strong>
          <span>Register your professional profile</span>
        </Link>
        <p className="auth-footer">Already registered? <Link to="/login">Sign in</Link></p>
      </section>
    </main>
  );
}

function Unauthorized() {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <h1>Access denied</h1>
        <p>You don't have permission to view this page.</p>
        <Link to="/" className="text-link">Return home</Link>
      </section>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<RegisterChoice />} />
      <Route path="/register/customer" element={<CustomerRegister />} />
      <Route path="/register/professional" element={<ProfessionalRegister />} />
      <Route path="/professional/pending" element={<ProtectedRoute allowedRoles={["professional"]} />}>
        <Route index element={<ProfessionalPending />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={["customer"]} />}>
        <Route path="/customer/dashboard" element={<CustomerDashboardPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={["professional"]} />}>
        <Route path="/professional/dashboard" element={<ProfessionalDashboardPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
      </Route>
      <Route path="/unauthorized" element={<Unauthorized />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
