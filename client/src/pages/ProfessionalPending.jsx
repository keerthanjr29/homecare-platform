import { Link } from "react-router-dom";
import { Clock3, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/useAuth";

export default function ProfessionalPending() {
  const { user, logout } = useAuth();

  return (
    <main className="auth-page">
      <section className="auth-card status-card">
        <div className="status-icon"><Clock3 size={34} /></div>
        <p className="eyebrow">APPLICATION RECEIVED</p>
        <h1>Verification pending</h1>
        <p>
          Thank you, {user?.name}. Your professional account has been created.
          An administrator must verify your profile before you can access
          professional services.
        </p>
        <div className="status-note">
          <ShieldCheck size={20} />
          Your application is awaiting admin review.
        </div>
        <button className="primary-button" onClick={logout}>Sign out</button>
        <Link to="/login" className="text-link">Back to sign in</Link>
      </section>
    </main>
  );
}
