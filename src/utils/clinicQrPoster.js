import { logoHorizontal as fallbackLogo } from '../assets/brandAssets';
const load = (src, cors = false) => new Promise((resolve, reject) => { const image = new Image(); if (cors) image.crossOrigin = 'anonymous'; image.onload = () => resolve(image); image.onerror = () => reject(new Error('Unable to load the image. Please try again.')); image.src = src; });
// Trim only empty transparent or near-white outer space from uploaded logos.
function logoBounds(image) {
  const sample = document.createElement('canvas');
  const ratio = Math.min(1, 512 / Math.max(image.width, image.height));
  sample.width = Math.max(1, Math.round(image.width * ratio));
  sample.height = Math.max(1, Math.round(image.height * ratio));
  const context = sample.getContext('2d', { willReadFrequently: true });
  if (!context) return { x: 0, y: 0, width: image.width, height: image.height };
  context.drawImage(image, 0, 0, sample.width, sample.height);
  const pixels = context.getImageData(0, 0, sample.width, sample.height).data;
  let left = sample.width, top = sample.height, right = -1, bottom = -1;
  for (let y = 0; y < sample.height; y++) for (let x = 0; x < sample.width; x++) {
    const i = (y * sample.width + x) * 4;
    if (pixels[i + 3] > 20 && (pixels[i] < 245 || pixels[i + 1] < 245 || pixels[i + 2] < 245)) {
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (right < left || bottom < top) return { x: 0, y: 0, width: image.width, height: image.height };
  return { x: left / ratio, y: top / ratio, width: (right - left + 1) / ratio, height: (bottom - top + 1) / ratio };
}
export async function createClinicQrPoster({ qrDataUrl, clinicName, doctorName, logoUrl }) {
  if (!qrDataUrl || !clinicName || !doctorName) throw new Error('Clinic or doctor details are unavailable. Please refresh and try again.');
  const qr = await load(qrDataUrl, /^https?:/i.test(qrDataUrl));
  const logo = await load(logoUrl || fallbackLogo, Boolean(logoUrl && /^https?:/i.test(logoUrl)));
  const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 1710;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Unable to prepare the QR image in this browser.');
  const box = (x,y,w,h,r) => { ctx.beginPath(); ctx.roundRect(x,y,w,h,r); };
  ctx.fillStyle = '#eff3f9'; ctx.fillRect(0,0,1200,1710);
  const gradient = ctx.createLinearGradient(0,0,1200,0); gradient.addColorStop(0,'#117f79'); gradient.addColorStop(1,'#2bc8b8'); ctx.fillStyle = gradient; ctx.fillRect(0,0,1200,585);
  ctx.fillStyle = '#fff'; box(485,38,230,170,26); ctx.fill();
  // The login logo asset has a large transparent margin around its artwork.
  // Trim empty margins from uploaded logos so their artwork remains readable.
  const source = logoUrl ? logoBounds(logo) :
    { x: logo.width * 16 / 512, y: logo.height * 198 / 512, width: logo.width * 152 / 512, height: logo.height * 148 / 512 };
  const scale = Math.min(200 / source.width, 140 / source.height);
  ctx.drawImage(logo, source.x, source.y, source.width, source.height,
    600 - source.width * scale / 2, 123 - source.height * scale / 2, source.width * scale, source.height * scale);
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = '700 68px Arial'; ctx.fillText(String(clinicName).trim(),600,292,1050); ctx.font = '40px Arial'; ctx.fillText(String(doctorName).trim(),600,374,1050);
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 28; ctx.shadowOffsetY = 12; ctx.fillStyle = '#fff'; box(155,430,890,890,48); ctx.fill(); ctx.restore();
  ctx.strokeStyle = '#117f79'; ctx.lineWidth = 6; box(182,457,836,836,36); ctx.stroke(); ctx.imageSmoothingEnabled = false; ctx.drawImage(qr,262,537,676,676);
  ctx.fillStyle = '#111b2d'; ctx.font = '700 50px Arial'; ctx.fillText("Scan to join today's queue",600,1430,1050);
  ctx.fillStyle = '#68798d'; ctx.font = '34px Arial'; ctx.fillText('Open your phone camera or any QR scanner and point it at the',600,1500,1050); ctx.fillText('code.',600,1545);
  ctx.strokeStyle = '#dce2ea'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(90,1625); ctx.lineTo(1110,1625); ctx.stroke(); ctx.font = '30px Arial'; ctx.fillText('Walk-in booking  |  Provided by Humaeli',600,1685,1050);
  return canvas.toDataURL('image/png');
}
