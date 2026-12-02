export function qrImageFile(dataUrl, filename) {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=\s]+)$/.exec(String(dataUrl || ''));
  if (!match) throw new Error('QR image is unavailable. Refresh the QR and try again.');
  const bytes = Uint8Array.from(atob(match[1]), character => character.charCodeAt(0));
  return new File([bytes], filename, { type: 'image/png' });
}

export async function shareQrImage({ dataUrl, filename, title }, {
  navigator: shareNavigator = globalThis.navigator,
  document: shareDocument = globalThis.document,
} = {}) {
  const file = qrImageFile(dataUrl, filename);
  // Prepare the file synchronously so the native share call retains the click gesture.
  const payload = { files: [file] };
  try {
    if (shareNavigator?.share && (!shareNavigator.canShare || shareNavigator.canShare(payload))) {
      await shareNavigator.share({ ...payload, title });
      return 'shared';
    }
  } catch (error) {
    if (error.name === 'AbortError') return 'cancelled';
  }
  // Always fall back to the QR image itself, never a text URL share.
  const link = shareDocument.createElement('a');
  try {
    link.href = dataUrl;
    link.download = filename;
    shareDocument.body.appendChild(link);
    link.click();
  } finally { link.remove(); }
  return 'downloaded';
}
