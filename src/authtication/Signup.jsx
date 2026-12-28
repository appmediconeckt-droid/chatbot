import { useState } from "react";
import { FaArrowRight, FaCheck, FaUser, FaUserMd } from "react-icons/fa";
import { Link } from "react-router-dom";
import UserSignup from "./UserSignup";
import ProfessionalOnboarding from "./ProfessionalOnboarding";
import "./Signup.css";
import { useFestivalTheme } from "../Component/common/FestivalTheme";
import { logoHorizontal } from "../assets/brandAssets";

export default function Signup() {
  const [journey, setJourney] = useState(null);
  const festival = useFestivalTheme("public", true);

  if (journey === "support") return <UserSignup initialSignup onBackToRole={() => setJourney(null)} sharedFestival={festival} />;
  if (journey === "professional") return <ProfessionalOnboarding onBackToRole={() => setJourney(null)} sharedFestival={festival} />;

  return (
    <main className="signup-chooser-page">
      <header className="signup-chooser-header">
        <img src={logoHorizontal} alt="Humaeli" />
        <div className="signup-chooser-controls"><span>01 · Choose role</span><span>English</span></div>
      </header>
      <section className="signup-chooser-card">
        <aside className="signup-chooser-aside">
          <div className="signup-chooser-eyebrow"><span /> HUMAN EMPOWERED WELLNESS</div>
          <h1>A healthier mind starts with connection.</h1>
          <p>Connect with trusted professionals or bring your practice to a more accessible, compassionate mental wellness platform.</p>
          <div className="signup-chooser-orbit" aria-hidden="true"><span>H</span><b>Professional care</b></div>
          <div className="signup-chooser-trust"><FaCheck /> Professional-first · Privacy-conscious</div>
        </aside>
        <div className="signup-chooser-content">
          <div className="signup-chooser-copy"><strong>Welcome to Humaeli</strong><h2>Who are you?</h2><p>Choose how you'd like to get started.</p></div>
          <button type="button" className="signup-chooser-option support" onClick={() => setJourney("support")}>
            <span className="signup-chooser-option-icon"><FaUser /></span><span><b>I'm looking for support</b><small>Talk to a consultant or the AI companion.</small></span><FaArrowRight className="signup-chooser-arrow" />
          </button>
          <button type="button" className="signup-chooser-option professional" onClick={() => setJourney("professional")}>
            <span className="signup-chooser-option-icon"><FaUserMd /></span><span><b>I'm a wellness professional</b><small>Psychiatrists, psychologists, counsellors, coaches and wellness practitioners. Online, in a clinic, or both.</small></span><FaArrowRight className="signup-chooser-arrow" />
          </button>
          <div className="signup-chooser-note">Two roles, one platform. Doctors join as Consultants and select their professional designation.</div>
          <p className="signup-chooser-login">Already have an account? <Link to="/login">Log in</Link></p>
        </div>
      </section>
      <footer className="signup-chooser-footer"><span>© Humaeli · Human Empowered Mental Wellness Support</span><span>Care that meets you where you are</span></footer>
    </main>
  );
}
