import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Apple, Download, QrCode } from "lucide-react";
import { SiGoogleplay } from "react-icons/si";
import logoHorizontal from "../assets/humaeli-logo-horizontal.png";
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
