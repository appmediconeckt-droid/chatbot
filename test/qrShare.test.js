import test from 'node:test';
import assert from 'node:assert/strict';
import QRCode from 'qrcode';
import { qrImageFile, shareQrImage } from '../src/utils/qrShare.js';

const image = await QRCode.toDataURL('https://humaeli.com/walkin/clinic-1', { margin: 4, scale: 6 });
const input = { dataUrl: image, filename: 'clinic-1-qr.png', title: 'Clinic' };
const noDownload = { createElement() { throw new Error('Unexpected download'); } };

test('native share receives a PNG file with original QR bytes and no URL or text', async () => {
  let received;
  const pending = shareQrImage(input, { document: noDownload, navigator: {
    canShare: ({ files }) => files.length === 1 && files[0].type === 'image/png',
    share: async payload => { received = payload; },
  } });
  assert.ok(received, 'native share starts immediately within the button click');
  const result = await pending;
  assert.equal(result, 'shared');
  assert.deepEqual(Object.keys(received).sort(), ['files', 'title']);
  assert.equal(received.files[0].name, input.filename);
  assert.deepEqual(Buffer.from(await received.files[0].arrayBuffer()), Buffer.from(image.split(',')[1], 'base64'));
});

test('a rejected native file share also falls back to downloading the QR image', async () => {
  let clicked = false;
  const link = { click() { clicked = true; }, remove() {} };
  assert.equal(await shareQrImage(input, { navigator: {
    share: async () => { throw Object.assign(new Error('Unsupported'), { name: 'NotSupportedError' }); },
  }, document: { createElement: () => link, body: { appendChild() {} } } }), 'downloaded');
  assert.ok(clicked);
  assert.equal(link.href, image);
});

test('unsupported file sharing downloads the PNG instead of sharing a link', async () => {
  let clicked = false; let removed = false;
  const link = { click() { clicked = true; }, remove() { removed = true; } };
  const result = await shareQrImage(input, { navigator: { canShare: () => false }, document: {
    createElement: () => link, body: { appendChild() {} },
  } });
  assert.equal(result, 'downloaded');
  assert.equal(link.href, image);
  assert.equal(link.download, input.filename);
  assert.ok(clicked && removed);
});

test('cancelling the share sheet does not download an unwanted file', async () => {
  const result = await shareQrImage(input, { document: noDownload, navigator: {
    share: async () => { throw Object.assign(new Error('Cancelled'), { name: 'AbortError' }); },
  } });
  assert.equal(result, 'cancelled');
  assert.throws(() => qrImageFile('https://humaeli.com/walkin/clinic-1', 'qr.png'), /unavailable/);
});
