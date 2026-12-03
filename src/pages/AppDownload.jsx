import { useEffect } from "react";
import { Apple, Download, Smartphone } from "lucide-react";
import "./appDownload.css";

const ANDROID_URL = "https://play.google.com/store/apps/details?id=com.mindcrawller.humaeli";
const ANDROID_PLAY_STORE_INTENT = "intent://details?id=com.mindcrawller.humaeli#Intent;scheme=market;package=com.android.vending;S.browser_fallback_url=https%3A%2F%2Fplay.google.com%2Fstore%2Fapps%2Fdetails%3Fid%3Dcom.mindcrawller.humaeli;end";
const IOS_URL = "https://apps.apple.com/in/app/humaeli/id6796962978";

function isAppleMobile() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

export default function AppDownload() {
  useEffect(() => {
    if (isAppleMobile()) window.location.replace(IOS_URL);
    else if (/Android/i.test(navigator.userAgent)) window.location.replace(ANDROID_PLAY_STORE_INTENT);
  }, []);

  return (
    <main className="app-download-page">
      <section className="app-download-card" aria-labelledby="app-download-title">
        <div className="app-download-mark" aria-hidden="true">H</div>
        <p className="app-download-eyebrow">Humaeli on mobile</p>
        <h1 id="app-download-title">Download Humaeli</h1>
        <p className="app-download-copy">Choose your platform to get the Humaeli app.</p>
        <div className="app-download-actions">
          <a className="app-store-link" href={IOS_URL}>
            <Apple size={21} aria-hidden="true" />
            <span><small>Download on the</small><strong>App Store</strong></span>
          </a>
          <a className="app-store-link" href={ANDROID_URL}>
            <Smartphone size={21} aria-hidden="true" />
            <span><small>GET IT ON</small><strong>Google Play</strong></span>
          </a>
        </div>
        <p className="app-download-footnote"><Download size={15} aria-hidden="true" /> Available for iPhone and Android</p>
      </section>
    </main>
  );
}
