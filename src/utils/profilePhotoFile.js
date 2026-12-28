// Same limits as the profile upload API.
const TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
export const PROFILE_PHOTO_ACCEPT = 'image/jpeg,image/png,image/gif,image/webp';

export const profilePhotoError = file => {
  if (!TYPES.includes(file?.type)) return 'Choose a JPG, PNG, GIF or WEBP image.';
  return file.size > 10 * 1024 * 1024 ? 'Choose an image smaller than 10 MB.' : '';
};

export const avatarUrlOf = avatar => (typeof avatar === 'string' ? avatar : avatar?.avatarUrl || avatar?.url || '');

// AI avatars arrive as image data and are uploaded as a file; others are links.
export async function avatarFile(url) {
  if (!url.startsWith('data:image/')) return null;
  const blob = await (await fetch(url)).blob();
  return new File([blob], 'avatar.png', { type: blob.type || 'image/png' });
}
