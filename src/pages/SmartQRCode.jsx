import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Apple, Download, QrCode } from "lucide-react";
import { SiGoogleplay } from "react-icons/si";
import { logoIcon } from "../assets/brandAssets.js";
import "./appDownload.css";

const loadImage = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = src;
});

const roundedRectPath = (context, x, y, width, height, radius) => {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + radius);
  context.lineTo(x + width, y + height - radius);
  context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  context.lineTo(x + radius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
};

export default function SmartQRCode({ embedded = false }) {
  const [qrImage, setQrImage] = useState("");
  const [error, setError] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);
  const downloadUrl = `${window.location.origin}/download`;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(downloadUrl, {
      width: 1200,
      margin: 4,
      errorCorrectionLevel: "H",
      color: { dark: "#102a43", light: "#ffffff" },
    }).then((dataUrl) => {
      if (active) setQrImage(dataUrl);
    }).catch(() => {
      if (active) setError("QR code could not be generated. Please refresh and try again.");
    });
    return () => { active = false; };
  }, [downloadUrl]);

  const downloadBrandedQr = async () => {
    if (!qrImage || isDownloading) return;
    setIsDownloading(true);
    setError("");

    try {
      const [qr, logo] = await Promise.all([
        loadImage(qrImage),
        loadImage(logoIcon),
      ]);
      const canvas = document.createElement("canvas");
      canvas.width = 1200;
      canvas.height = 1480;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas is unavailable");

      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#102a43";
      context.textAlign = "center";
      context.drawImage(logo, 520, 38, 160, 160);

      context.fillStyle = "#087f8c";
      context.font = "700 30px Arial, sans-serif";
      context.fillText("ONE QR CODE. BOTH PLATFORMS.", 600, 260);

      context.fillStyle = "#627d98";
      context.font = "400 28px Arial, sans-serif";
      context.fillText("Scan this QR code to download Humaeli", 600, 316);
      context.fillText("from the right app store for your phone.", 600, 356);

      context.drawImage(qr, 275, 390, 650, 650);

      const badgeY = 1115;
      context.fillStyle = "#f8fafc";
      context.strokeStyle = "#d9e4ec";
      context.lineWidth = 3;
      roundedRectPath(context, 204, badgeY, 350, 86, 18);
      context.fill();
      context.stroke();
      roundedRectPath(context, 646, badgeY, 350, 86, 18);
      context.fill();
      context.stroke();
      // Simple platform marks drawn directly on canvas to keep PNG export self-contained.
      context.fillStyle = "#102a43";
      context.beginPath();
      context.moveTo(270, badgeY + 28);
      context.bezierCurveTo(258, badgeY + 17, 243, badgeY + 24, 243, badgeY + 41);
      context.bezierCurveTo(243, badgeY + 58, 256, badgeY + 74, 267, badgeY + 67);
      context.bezierCurveTo(273, badgeY + 63, 278, badgeY + 63, 284, badgeY + 67);
      context.bezierCurveTo(296, badgeY + 73, 306, badgeY + 55, 307, badgeY + 43);
      context.bezierCurveTo(297, badgeY + 40, 294, badgeY + 27, 302, badgeY + 20);
      context.bezierCurveTo(291, badgeY + 12, 278, badgeY + 19, 270, badgeY + 28);
      context.fill();
      context.beginPath();
      context.ellipse(278, badgeY + 15, 9, 5, -0.6, 0, Math.PI * 2);
      context.fill();

      const playX = 688;
      const playY = badgeY + 14;
      context.fillStyle = "#20a464";
      context.beginPath();
      context.moveTo(playX, playY);
      context.lineTo(playX + 29, playY + 29);
      context.lineTo(playX, playY + 58);
      context.closePath();
      context.fill();
      context.fillStyle = "#4285f4";
      context.beginPath();
      context.moveTo(playX, playY);
      context.lineTo(playX + 47, playY + 24);
      context.lineTo(playX + 29, playY + 29);
      context.closePath();
      context.fill();
      context.fillStyle = "#fbbc04";
      context.beginPath();
      context.moveTo(playX + 29, playY + 29);
      context.lineTo(playX + 47, playY + 34);
      context.lineTo(playX, playY + 58);
      context.closePath();
      context.fill();
      context.fillStyle = "#ea4335";
      context.beginPath();
      context.moveTo(playX + 29, playY + 29);
      context.lineTo(playX + 47, playY + 24);
      context.lineTo(playX + 58, playY + 29);
      context.lineTo(playX + 47, playY + 34);
      context.closePath();
      context.fill();
      context.fillStyle = "#102a43";
      context.textAlign = "left";
      context.font = "700 28px Arial, sans-serif";
      context.fillText("App Store", 312, badgeY + 55);
      context.fillText("Google Play", 758, badgeY + 55);

      context.fillStyle = "#087f8c";
      roundedRectPath(context, 290, 1240, 620, 92, 20);
      context.fill();
      context.fillStyle = "#ffffff";
      context.textAlign = "center";
      context.font = "700 32px Arial, sans-serif";
      context.fillText("Download QR Code", 600, 1298);

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error("PNG export failed")), "image/png");
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = "Humaeli-Smart-QR.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (downloadError) {
      console.error("Unable to create branded Humaeli QR image:", downloadError);
      setError("Could not create the branded QR image. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <section className={`smart-qr-section${embedded ? " smart-qr-section-embedded" : " app-download-page smart-qr-page"}`} aria-labelledby="smart-qr-title">
      <div className="app-download-card smart-qr-card">
        <div className="app-download-mark"><img src={logoIcon} alt="Humaeli logo" /></div>
        <p className="app-download-eyebrow">One QR code. Both platforms.</p>
        <p className="app-download-copy">Scan this single QR code to download Humaeli from the App Store on iPhone or Google Play on Android.</p>
        <div className="smart-qr-image-wrap" aria-live="polite">
          {qrImage ? <img className="smart-qr-image" src={qrImage} alt="Humaeli app download QR code" /> : <div className="smart-qr-loading"><QrCode size={42} />Preparing your QR code…</div>}
        </div>
        {error && <p className="smart-qr-error" role="alert">{error}</p>}
        <div className="smart-qr-stores" aria-label="Available on the App Store and Google Play">
          <span><Apple size={20} aria-hidden="true" /> App Store</span>
          <span><SiGoogleplay size={18} aria-hidden="true" /> Google Play</span>
        </div>
        {qrImage && <button className="smart-qr-download" type="button" onClick={downloadBrandedQr} disabled={isDownloading}><Download size={18} /> {isDownloading ? "Preparing download…" : "Download QR Code"}</button>}
      </div>
    </section>
  );
}
