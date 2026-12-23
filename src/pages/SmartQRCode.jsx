import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Apple, Download, QrCode, CalendarDays, ArrowRight, Smile, Sprout, ChartNoAxesColumnIncreasing, Home, UserRound, Bell } from "lucide-react";
import { SiGoogleplay } from "react-icons/si";
import { FaApple } from "react-icons/fa";
import logoHorizontal from "../assets/humaeli-logo-horizontal.png";
import logoCropped from "../assets/humaeli-logo-horizontal-cropped.png";
import "./appDownload.css";

export default function SmartQRCode({ embedded = false }) {
  const [qrImage, setQrImage] = useState("");
  const [error, setError] = useState("");
  const downloadUrl = `${window.location.origin}/download`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(downloadUrl, {
      width: 1200,
      margin: 4,
      errorCorrectionLevel: "H",
      color: { dark: "#081216", light: "#ffffff" },
    }).then((dataUrl) => {
      if (active) setQrImage(dataUrl);
    }).catch(() => {
      if (active) setError("QR code could not be generated. Please refresh and try again.");
    });
    return () => { active = false; };
  }, [downloadUrl]);

  if (embedded) return (
    <section className="landing-app-download" aria-label="Download the Humaeli app">
      <div className="landing-app-download-card">
        <div className="landing-app-copy">
          <h2>Your Mental Wellness <span>Our Daily Support</span></h2>
          <p>Connect with consultants and manage your wellness journey — just a tap away.</p>
          <div className="landing-app-stores">
            <a href="https://apps.apple.com/in/app/humaeli/id6796962978" aria-label="Download Humaeli on the App Store"><FaApple aria-hidden="true" /><span><small>Download on the</small><strong>App Store</strong></span></a>
            <a href="https://play.google.com/store/apps/details?id=com.mindcrawller.humaeli" aria-label="Get Humaeli on Google Play"><SiGoogleplay aria-hidden="true" /><span><small>GET IT ON</small><strong>Google Play</strong></span></a>
          </div>
        </div>
        <div className="landing-app-visual">
          <div className="landing-app-phone" aria-hidden="true">
            <div className="landing-app-phone-screen">
              <div className="landing-app-phone-status"><b>9:41</b><span>●●● ▰</span></div>
              <div className="landing-app-phone-brand"><img src={logoCropped} alt="" /><Bell size={16} /><UserRound size={17} /></div>
              <h3>Hello, Sarah 👋</h3><p>How are you feeling today?</p>
              <div className="landing-app-phone-button"><CalendarDays size={17} /> Book Appointment <ArrowRight size={18} /></div>
              <h4>Your Wellness Overview</h4>
              <div className="landing-app-phone-row"><Smile /><span><b>Mood</b><small>Feeling good</small></span><span>›</span></div>
              <div className="landing-app-phone-row"><Sprout /><span><b>Stress Level</b><small>Low</small></span><span>›</span></div>
              <div className="landing-app-phone-row"><ChartNoAxesColumnIncreasing /><span><b>Wellness Progress</b><small>80% this week</small></span><span>›</span></div>
              <div className="landing-app-phone-nav"><span><Home />Home</span><span><CalendarDays />Appointments</span><span><Sprout />Wellness</span><span><UserRound />Me</span></div>
            </div>
          </div>
          <div className="landing-app-qr" aria-live="polite">
            {qrImage ? <img src={qrImage} alt="Scan to download the Humaeli app" /> : <div className="smart-qr-loading"><QrCode size={42} />{error || "Preparing your QR code…"}</div>}
            <strong>Scan to download</strong><span>One QR for iOS &amp; Android</span>
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <section
      className={`smart-qr-section${embedded ? " smart-qr-section-embedded" : " app-download-page smart-qr-page"}`}
      aria-label="Humaeli app download QR code"
    >
      <div className="app-download-card smart-qr-card">
        <img className="smart-qr-wordmark" src={logoHorizontal} alt="Humaeli" />
        <h1 className="smart-qr-title"><span>Your Mental Wellness</span><span>Our Daily Support</span></h1>
        <p className="smart-qr-tagline">Just a Tap Away</p>
        <div className="smart-qr-image-wrap" aria-live="polite">
          {qrImage ? <img className="smart-qr-image" src={qrImage} alt="Humaeli app download QR code" /> : <div className="smart-qr-loading"><QrCode size={42} />Preparing your QR code…</div>}
        </div>
        {error && <p className="smart-qr-error" role="alert">{error}</p>}
        <p className="smart-qr-scan">Scan to Download</p>
        <div className="smart-qr-available"><span>Available on</span></div>
        <div className="smart-qr-stores" aria-label="Available on the App Store and Google Play">
          <a href="https://apps.apple.com/in/app/humaeli/id6796962978" aria-label="Download Humaeli on the App Store"><Apple size={23} aria-hidden="true" /> App Store</a>
          <a href="https://play.google.com/store/apps/details?id=com.mindcrawller.humaeli" aria-label="Get Humaeli on Google Play"><SiGoogleplay size={21} color="#34a853" aria-hidden="true" /> Google Play</a>
        </div>
        {qrImage && <a className="smart-qr-download" href={qrImage} download="Humaeli-Smart-QR.png"><Download size={18} /> Download QR Code</a>}
      </div>
    </section>
  );
}
