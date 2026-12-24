import { useEffect, useState } from 'react';
import { API_BASE_URL } from '../../axiosConfig';
import { useSiteTranslation, usePortalLanguage, useCounselorTranslation } from '../../i18n/LanguageContext';
import './FestivalTheme.css';
import { backgroundFromPixels } from './festivalPalette.js';
import { festivalDelay } from './festivalSchedule.js';
import { festivalBannerCandidates, isPresetFestivalBanner } from './festivalBanner.js';

export const festivalAssetUrl = value => value?.startsWith('/api/festival-assets/') ? `${API_BASE_URL}${value}` : value;
export const isFestivalVideo = value => typeof value === 'string' && (/\/video\/upload\//i.test(value) || /\.(mp4|webm)(?:[?#]|$)/i.test(value));
export const festivalBrandLogo = theme => {
  const logo = theme?.assets?.logo;
  return logo && !/^\/api\/festival-assets\/logos\//.test(logo) ? logo : undefined;
};
export function festivalBackground(theme) {
  if (!theme?.sections?.dashboard && !theme?.sections?.banner) return undefined;
  const color = theme.colors?.background;
  if (!/^#[0-9a-f]{6}$/i.test(color || '')) return '#eff9f5';
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
  return rgb.every(channel => channel >= 200) ? color : '#eff9f5';
}

export function useFestivalBackground(theme) {
  const source = theme?.sections?.banner && (theme.assets?.desktopBanner || theme.assets?.mobileBanner);
  const [sample, setSample] = useState({ source: '', color: null });
  useEffect(() => {
    if (!source || isFestivalVideo(source)) return undefined;
    let active = true;
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 32; canvas.height = 32;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, 32, 32);
        const color = backgroundFromPixels(context.getImageData(0, 0, 32, 32).data, 32, 32);
        if (active) setSample({ source, color });
      } catch { if (active) setSample({ source, color: null }); }
    };
    image.onerror = () => { if (active) setSample({ source, color: null }); };
    image.src = festivalAssetUrl(source);
    return () => { active = false; image.onload = null; image.onerror = null; };
  }, [source]);
  return source && sample.source === source && sample.color ? sample.color : festivalBackground(theme);
}

export function useFestivalAuthStyle(theme, section) {
  // The Login image is shared by both public authentication pages.
  const enabled = section === 'registration'
    ? theme?.sections?.login || theme?.sections?.registration
    : theme?.sections?.[section];
  const image = enabled && theme?.assets?.login;
  return image ? (isFestivalVideo(image) ? {} : { backgroundImage: `url(${JSON.stringify(festivalAssetUrl(image))})` }) : undefined;
}

export function FestivalAuthVideo({ theme, enabled }) {
  const video = enabled && theme?.assets?.login;
  return isFestivalVideo(video) ? <video className="festival-auth-video" src={festivalAssetUrl(video)} autoPlay muted loop playsInline aria-hidden="true" /> : null;
}

export function useFestivalTheme(role = 'public', withLoading = false, enabled = true) {
  const site = useSiteTranslation();
  const portal = usePortalLanguage(role === 'doctor' || role === 'receptionist' ? role : 'patient');
  const consultant = useCounselorTranslation();
  const lang = role === 'public' ? site.lang : role === 'consultant' ? consultant.lang : portal.lang;
  const [theme, setTheme] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!enabled) return undefined;
    let active = true, requestNumber = 0, expiryTimer, boundaryTimer, deadline = null;
    setTheme(null);
    setLoading(true);
    const refresh = async () => {
      const request = ++requestNumber;
      const started = performance.now();
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const params = new URLSearchParams({ platform: 'web', role, language: lang || 'en' });
        const response = await fetch(`${API_BASE_URL}/api/festival-themes/active?${params}`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error('Theme unavailable');
        const data = await response.json();
        if (!active || request !== requestNumber) return;
        clearTimeout(expiryTimer);
        clearTimeout(boundaryTimer);
        const duration = performance.now() - started;
        const remaining = festivalDelay(data.theme?.endAt, data.serverTime, duration);
        const next = data.success && remaining !== null && remaining > 0 ? data.theme : null;
        setTheme(next);
        deadline = null;
        if (next) {
          deadline = Date.now() + remaining;
          const expire = () => {
            const delay = deadline - Date.now();
            if (delay <= 0) setTheme(null);
            else expiryTimer = setTimeout(expire, Math.min(delay, 2147483647));
          };
          expire();
        }
        const nextDelay = festivalDelay(data.nextChangeAt, data.serverTime, duration);
        if (nextDelay !== null) boundaryTimer = setTimeout(refresh, Math.min(Math.max(nextDelay + 250, 250), 2147483647));
      } catch { /* Keep a verified theme only until its scheduled expiry. */ }
      finally { clearTimeout(timeout); if (active && request === requestNumber) setLoading(false); }
    };
    refresh();
    const events = new EventSource(`${API_BASE_URL}/api/festival-themes/events`);
    events.addEventListener('theme-change', refresh);
    let connectedOnce = false;
    events.onopen = () => { if (connectedOnce) refresh(); connectedOnce = true; };
    const interval = setInterval(refresh, 60000);
    const onVisible = () => { if (document.visibilityState === 'visible') { if (deadline !== null && Date.now() >= deadline) setTheme(null); refresh(); } };
    document.addEventListener('visibilitychange', onVisible);
    return () => { active = false; events.close(); clearTimeout(expiryTimer); clearTimeout(boundaryTimer); clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); };
  }, [lang, role, enabled]);
  return withLoading ? { theme, loading } : theme;
}

export function FestivalGreeting({ theme, section = 'banner', className = '' }) {
  const [failedAssets, setFailedAssets] = useState([]);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 600px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 600px)');
    const onChange = event => setMobile(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  useEffect(() => { setFailedAssets([]); }, [theme?.id, theme?.version, theme?.assets?.desktopBanner, theme?.assets?.mobileBanner]);
  if (!theme?.sections?.[section]) return null;
  const candidates = festivalBannerCandidates(theme.assets, mobile);
  const image = candidates.find(asset => asset && !failedAssets.includes(asset));
  const imageKey = image || '';
  const showImage = Boolean(image);
  if (!showImage && !theme.greetingTitle && !theme.festival && !theme.greetingDescription) return null;
  const accent = /^#[0-9a-f]{6}$/i.test(theme.colors?.primary || '') ? theme.colors.primary : '#087568';
  return <section className={`festival-greeting ${showImage ? 'festival-greeting--image' : 'festival-greeting--text'} ${className}`} aria-label="Festival greeting" style={showImage ? undefined : { borderInlineStart: `5px solid ${accent}` }}>
    {showImage ? <div className="festival-greeting-art">{isFestivalVideo(image) ? <video key={imageKey} src={festivalAssetUrl(image)} autoPlay muted loop playsInline aria-label={theme.greetingTitle || theme.festival || 'Festival banner'} onError={() => setFailedAssets(current => [...current, imageKey])} /> : <img key={imageKey} src={festivalAssetUrl(image)} alt={isPresetFestivalBanner(image) ? '' : (theme.greetingTitle || theme.festival || 'Festival banner')} onError={() => setFailedAssets(current => [...current, imageKey])} />}{isPresetFestivalBanner(image) && <div className="festival-greeting-copy festival-greeting-copy--overlay"><strong>{theme.greetingTitle || theme.festival}</strong>{theme.greetingDescription && <p>{theme.greetingDescription}</p>}</div>}</div> : <div className="festival-greeting-copy"><strong>{theme.greetingTitle || theme.festival}</strong>{theme.greetingDescription && <p>{theme.greetingDescription}</p>}</div>}
  </section>;
}
