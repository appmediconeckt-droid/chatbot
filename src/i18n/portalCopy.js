import english from './locales/en-US.json';
import receptionistHindi from './locales/receptionist-hi-IN.json';
import doctorHindi from './locales/doctor-hi-IN.json';
import doctorCopy from './locales/doctor-copy.json';
const normalize = text => String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
const englishKeys = new Map();
for (const [key, value] of Object.entries(english)) {
 if (typeof value === 'string') {
  const normalized = normalize(value);
  const keys = englishKeys.get(normalized) || [];
  englishKeys.set(normalized, [...keys, key]);
 }
}
export const portalCopy = {
 ...doctorCopy,
 'hi-IN': {
  ...doctorCopy['hi-IN'],
  ...receptionistHindi,
  ...doctorHindi,
  'Feedback & Support': '\u092b\u0940\u0921\u092c\u0948\u0915 \u0914\u0930 \u0938\u0939\u093e\u092f\u0924\u093e',
  'Submit Feedback': '\u092b\u0940\u0921\u092c\u0948\u0915 \u092d\u0947\u091c\u0947\u0902',
  'You are using the Beta version. Your data will be migrated automatically in the coming updates.': 'आप बीटा वर्ज़न इस्तेमाल कर रहे हैं। आने वाले अपडेट में आपका डेटा अपने आप माइग्रेट हो जाएगा।',
  'Consultant available': 'सलाहकार उपलब्ध',
  'Book again': 'फिर से बुक करें',
  'I am currently not available. Please book a time when I am available.': 'मैं अभी उपलब्ध नहीं हूँ। कृपया मेरे उपलब्ध समय में बुक करें।',
  'Suggestion for Developer': 'डेवलपर के लिए सुझाव',
  'Report a problem': 'समस्या बताएं',
  'Give a suggestion': 'सुझाव दें',
  'Something else': 'कुछ और',
  'Your message': 'आपका संदेश',
  'Tell us about a problem you faced or what we should improve': 'बताएं कि आपको क्या समस्या आई या हमें क्या सुधारना चाहिए',
  'Please do not include passwords, OTPs or medical details.': 'कृपया पासवर्ड, OTP या मेडिकल जानकारी न लिखें।',
  'Please write at least 10 characters.': 'कृपया कम से कम 10 अक्षर लिखें।',
  'You can also share feedback later from Feedback & Support in the menu.': 'आप बाद में भी मेनू के फीडबैक और सहायता से अपनी राय भेज सकते हैं।',
  'Not now': 'अभी नहीं',
  'Thank you! Your message has been sent to our team.': 'धन्यवाद! आपका संदेश हमारी टीम को भेज दिया गया है।',
  'YOUR HEALTH AT A GLANCE': '\u0906\u092a\u0915\u093e \u0938\u094d\u0935\u093e\u0938\u094d\u0925\u094d\u092f \u090f\u0915 \u0928\u091c\u093c\u0930 \u092e\u0947\u0902',
  'Your active appointment': '\u0906\u092a\u0915\u0940 \u0938\u0915\u094d\u0930\u093f\u092f \u0905\u092a\u0949\u0907\u0902\u091f\u092e\u0947\u0902\u091f',
  'Book appointment': '\u0905\u092a\u0949\u0907\u0902\u091f\u092e\u0947\u0902\u091f \u092c\u0941\u0915 \u0915\u0930\u0947\u0902',
  'No upcoming appointments.': '\u0915\u094b\u0908 \u0906\u0917\u093e\u092e\u0940 \u0905\u092a\u0949\u0907\u0902\u091f\u092e\u0947\u0902\u091f \u0928\u0939\u0940\u0902 \u0939\u0948\u0964',
  'Live queue status': '\u0932\u093e\u0907\u0935 \u0915\u0924\u093e\u0930 \u0915\u0940 \u0938\u094d\u0925\u093f\u0924\u093f',
  'Upcoming appointments': '\u0906\u0917\u093e\u092e\u0940 \u0905\u092a\u0949\u0907\u0902\u091f\u092e\u0947\u0902\u091f',
  'Wallet balance': '\u0935\u0949\u0932\u0947\u091f \u092c\u0948\u0932\u0947\u0902\u0938',
  'Medical records': '\u092e\u0947\u0921\u093f\u0915\u0932 \u0930\u093f\u0915\u0949\u0930\u094d\u0921',
  'Doctor Portal': '\u0921\u0949\u0915\u094d\u091f\u0930 \u092a\u094b\u0930\u094d\u091f\u0932',
  'DOCTOR PANEL': '\u0921\u0949\u0915\u094d\u091f\u0930 \u092a\u0948\u0928\u0932',
  'Patient Details': '\u092e\u0930\u0940\u091c \u0915\u093e \u0935\u093f\u0935\u0930\u0923',
  'Follow Up': '\u092b\u0949\u0932\u094b \u0905\u092a',
  'QR Code': '\u0915\u094d\u092f\u0942\u0906\u0930 \u0915\u094b\u0921',
  'User Management': '\u0938\u094d\u091f\u093e\u092b \u092a\u094d\u0930\u092c\u0902\u0927\u0928',
  'Clinic Page': '\u0915\u094d\u0932\u093f\u0928\u093f\u0915',
  'Clinic Walk-in': '\u0915\u094d\u0932\u093f\u0928\u093f\u0915 \u0935\u0949\u0915-\u0907\u0928',
  'Available clinics': '\u0909\u092a\u0932\u092c\u094d\u0927 \u0915\u094d\u0932\u093f\u0928\u093f\u0915',
 },
 'mr-IN': {
  ...doctorCopy['mr-IN'],
  'Doctor Portal': '\u0921\u0949\u0915\u094d\u091f\u0930 \u092a\u094b\u0930\u094d\u091f\u0932',
  'DOCTOR PANEL': '\u0921\u0949\u0915\u094d\u091f\u0930 \u092a\u0945\u0928\u0932',
  'Patient Details': '\u0930\u0941\u0917\u094d\u0923\u093e\u091a\u0940 \u092e\u093e\u0939\u093f\u0924\u0940',
  'Follow Up': '\u092b\u0949\u0932\u094b \u0905\u092a',
  'QR Code': '\u0915\u094d\u092f\u0942\u0906\u0930 \u0915\u094b\u0921',
  'User Management': '\u0915\u0930\u094d\u092e\u091a\u093e\u0930\u0940 \u0935\u094d\u092f\u0935\u0938\u094d\u0925\u093e\u092a\u0928',
  'Clinic Page': '\u0915\u094d\u0932\u093f\u0928\u093f\u0915',
 },
};
// Case/whitespace variants of the same label share the reviewed override.
// Otherwise a generated "Patient name" entry could shadow "Patient Name".
const reviewedHindi = new Map(Object.entries(doctorHindi).map(([text, value]) => [normalize(text), value]));
for (const text of Object.keys(portalCopy['hi-IN'])) {
 const reviewed = reviewedHindi.get(normalize(text));
 if (reviewed) portalCopy['hi-IN'][text] = reviewed;
}
const normalizedPortalCopy = Object.fromEntries(Object.entries(portalCopy).map(([lang, copy]) => [
 lang, new Map(Object.entries(copy).map(([text, value]) => [normalize(text), value])),
]));
const templateCopies = new Map();
function lookupTemplateCopy(text, lang) {
 if (!templateCopies.has(lang)) {
  const templates = Object.entries(portalCopy[lang] || {}).flatMap(([original, localized]) => {
   const tokens = [...original.matchAll(/\{(\d+)\}/g)];
   if (!tokens.length || original.replace(/\{\d+\}/g, '').replace(/[^a-z]/gi, '').length < 4) return [];
   if (!tokens.every(([token]) => localized.includes(token))) return [];
   const parts = original.split(/\{\d+\}/g).map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
   return [{ pattern: new RegExp(`^${parts.join('(.*?)')}$`, 'i'), tokens, localized }];
  });
  templateCopies.set(lang, templates);
 }
 for (const { pattern, tokens, localized } of templateCopies.get(lang)) {
  const match = pattern.exec(String(text).trim().replace(/\s+/g, ' '));
  if (!match) continue;
  const values = Object.fromEntries(tokens.map(([, index], position) => [index, match[position + 1]]));
  return localized.replace(/\{(\d+)\}/g, (_, index) => values[index]);
 }
 return null;
}
export function lookupPortalCopy(text, lang, messages = {}) {
 if (!text || lang.startsWith('en')) return text;
 const explicit = normalizedPortalCopy[lang]?.get(normalize(text));
 if (explicit) return explicit;
 for (const key of englishKeys.get(normalize(text)) || []) {
  const value = messages[key];
  if (typeof value === 'string' && value && normalize(value) !== normalize(text)) return value;
 }
 return lookupTemplateCopy(text, lang);
}

export function formatPortalTemplate(localized, original, values) {
 const safe = values.every((_, index) => localized.includes(`{${index}}`)) ? localized : original;
 return safe.replace(/\{(\d+)\}/g, (_, index) => String(values[Number(index)]));
}
