// Preview avatar for profiles without a photo. Registration saves its own avatar
// on the backend. Hair names must exist in the DiceBear 9.x avataaars schema,
// otherwise the service answers 400 and the image is broken.
const HAIR = {
  female: { youth: 'bob', 'young-adult': 'straight01', adult: 'longButNotTooLong', senior: 'bun' },
  male: { youth: 'shortWaved', 'young-adult': 'shortFlat', adult: 'theCaesarAndSidePart', senior: 'sides' },
  other: { youth: 'shortCurly', 'young-adult': 'shortCurly', adult: 'shortFlat', senior: 'shortFlat' },
};

// Marks a preview so it is not mistaken for a saved photo.
const PREVIEW_MARK = '#default-avatar';
export const isPreviewAvatarUrl = (url) => String(url || '').endsWith(PREVIEW_MARK);

export function getDefaultAvatarUrl({ gender, age, seed } = {}) {
  const requested = String(gender || '').trim().toLowerCase();
  const group = Object.hasOwn(HAIR, requested) ? requested : 'other';
  const years = age === null || age === undefined || age === '' ? NaN : Number(age);
  const ageGroup = years < 18 ? 'youth' : years >= 60 ? 'senior' : years >= 40 ? 'adult' : 'young-adult';
  const params = new URLSearchParams({
    seed: seed || 'humaeli-user',
    size: '256',
    backgroundColor: 'e8f5ed',
    skinColor: 'ffdbb4,edb98a,d08b5b,ae5d29',
    top: HAIR[group][ageGroup],
    hairColor: ageGroup === 'senior' ? 'b6b6b6' : '2c1b18,4a312c',
    facialHairProbability: '0',
    accessoriesProbability: '0',
    eyes: 'default,happy',
    eyebrows: 'default,defaultNatural',
    mouth: 'smile,twinkle',
  });
  return `https://api.dicebear.com/9.x/avataaars/png?${params}${PREVIEW_MARK}`;
}
