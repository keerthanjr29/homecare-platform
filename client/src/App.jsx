
import { Link, Navigate, Route, Routes } from "react-router-dom";
import {
  Home,
  CalendarDays,
  BriefcaseBusiness,
  Sparkles,
  Droplet,
  Plug,
  Snowflake,
  Wrench,
  ShieldCheck,
  Zap,
  IndianRupee,
  Headset,
  Star,
  ArrowRight
} from "lucide-react";

import ProtectedRoute from "./components/ProtectedRoute";

import Login from "./pages/Login";
import CustomerRegister from "./pages/CustomerRegister";
import ProfessionalRegister from "./pages/ProfessionalRegister";
import ProfessionalPending from "./pages/ProfessionalPending";
import CustomerDashboardPage from "./pages/CustomerDashboard";
import AdminDashboardPage from "./pages/AdminDashboard";
import ProfessionalDashboardPage from "./pages/ProfessionalDashboard";

import heroImage from "./assets/homepage/hero-professional.png";
import cleaningImage from "./assets/homepage/service-cleaning.jpg";
import plumbingImage from "./assets/homepage/service-plumbing.jpg";
import electricalImage from "./assets/homepage/service-electrical.jpg";
import acImage from "./assets/homepage/service-ac-repair.jpg";
import applianceImage from "./assets/homepage/service-appliance-repair.jpg";
import familyImage from "./assets/homepage/customer-family.jpg";
import professionalImage from "./assets/homepage/professional-join.jpg";


const services = [
  { name: "Home Cleaning", image: cleaningImage, icon: Sparkles },
  { name: "Plumbing", image: plumbingImage, icon: Droplet },
  { name: "Electrical", image: electricalImage, icon: Plug },
  { name: "AC Servicing", image: acImage, icon: Snowflake },
  { name: "Appliance Repair", image: applianceImage, icon: Wrench },
];

const plans = [
  {
    name: "Basic Plan",
    price: "₹1,599",
    duration: "30 days",
    description: "Ideal for regular home services",
  },
  {
    name: "Standard Plan",
    price: "₹4,999",
    duration: "90 days",
    description: "More savings, more benefits",
    popular: true,
  },
  {
    name: "Premium Plan",
    price: "₹14,999",
    duration: "365 days",
    description: "The complete home care solution",
  },
];

function HomePage() {
  return (
    <main className="landing-page">
      <nav className="landing-navbar">
        <Link to="/" className="landing-brand">
          <span className="landing-brand-icon"><Home size={25} /></span>
          <span>Home<span>Care</span></span>
        </Link>

        <div className="landing-nav-links">
          <Link to="/login">Sign in</Link>
          <Link to="/register" className="landing-nav-button">Get started</Link>
        </div>
      </nav>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <span className="landing-eyebrow">YOUR HOME, OUR CARE</span>
          <h1>
            Professional home services.
            <span> Made simple.</span>
          </h1>
          <p>
            Find trusted professionals for cleaning, plumbing,
            electrical work and more.
          </p>

          <div className="landing-hero-actions">
            <Link to="/register/customer" className="landing-primary-button">
              <CalendarDays size={18} /> Book a service
            </Link>
            <Link to="/register/professional" className="landing-secondary-button">
              <BriefcaseBusiness size={18} /> Join as a professional
            </Link>
          </div>
        </div>

        <div className="landing-hero-image">
          <img src={heroImage} alt="HomeCare service professional" />
          <div className="landing-hero-tagline">
            Trusted. Reliable.
            <span>At your service.</span>
          </div>
        </div>
      </section>

      <section className="landing-services" id="services">
        <div className="landing-section-title">
          <h2>Our Services</h2>
          <p>Everything you need for a better home</p>
        </div>

        <div className="landing-service-grid">
          {services.map((service) => {
            const Icon = service.icon;

            return (
              <Link
                to="/register/customer"
                className="landing-service-card"
                key={service.name}
              >
                <img src={service.image} alt={service.name} />
                <div className="landing-service-label">
                  <span><Icon size={22} /></span>
                  <strong>{service.name}</strong>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="landing-plans" id="plans">
        <div className="landing-plans-intro">
          <span className="landing-eyebrow">SUBSCRIPTION PLANS</span>
          <h2>Get more value with our subscription plans</h2>
          <p>Save more. Book more. Worry less.</p>
        </div>

        <div className="landing-plan-grid">
          {plans.map((plan) => (
            <article
              className={`landing-plan-card ${plan.popular ? "popular" : ""}`}
              key={plan.name}
            >
              {plan.popular && <span className="landing-popular-label">Most Popular</span>}
              <h3>{plan.name}</h3>
              <p>{plan.description}</p>
              <div className="landing-plan-price">
                <strong>{plan.price}</strong>
                <span> / {plan.duration}</span>
              </div>
              <Link to="/register/customer" className="landing-plan-button">
                Choose Plan
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-benefits">
        <div className="landing-section-title">
          <h2>Why Choose HomeCare?</h2>
        </div>

        <div className="landing-benefit-grid">
          <div className="landing-benefit">
            <span><ShieldCheck size={25} /></span>
            <div><strong>Trusted Professionals</strong><p>Verified and approved professionals</p></div>
          </div>
          <div className="landing-benefit">
            <span><Zap size={25} /></span>
            <div><strong>Fast & Reliable Service</strong><p>At your convenience</p></div>
          </div>
          <div className="landing-benefit">
            <span><IndianRupee size={25} /></span>
            <div><strong>Transparent Pricing</strong><p>No hidden charges</p></div>
          </div>
          <div className="landing-benefit">
            <span><Headset size={25} /></span>
            <div><strong>Dedicated Support</strong><p>We're here to help</p></div>
          </div>
        </div>
      </section>

      <section className="landing-promo-grid">
        <div className="landing-family-card">
          <img src={familyImage} alt="Family relaxing at home" />
          <div>
            <h2>Care for the place you call home</h2>
            <div className="landing-stars" aria-label="Five stars">
              {Array.from({ length: 5 }, (_, index) => <Star key={index} size={20} fill="currentColor" />)}
            </div>
            <p>Your home deserves dependable care.</p>
          </div>
        </div>

        <div className="landing-professional-card">
          <img src={professionalImage} alt="Home service professional" />
          <div>
            <h2>Join a growing community of skilled professionals</h2>
            <p>Grow your service business with HomeCare.</p>
            <Link to="/register/professional">Register Today <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <Link to="/" className="landing-footer-brand">
          <span><Home size={23} /></span> HomeCare
        </Link>

        <div className="landing-footer-links">
          <a href="#services">Services</a>
          <a href="#plans">Subscriptions</a>
          <Link to="/register/professional">For Professionals</Link>
          <Link to="/login">Support</Link>
          <Link to="/register">Get Started</Link>
        </div>

      </footer>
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
