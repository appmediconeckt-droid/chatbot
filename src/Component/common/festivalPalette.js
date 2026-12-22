// Sample the banner edges, avoiding text in the center, and soften the result
// so dark clinical text remains legible on the surrounding dashboard surface.
export function backgroundFromPixels(pixels, width, height) {
  let red = 0, green = 0, blue = 0, weight = 0;
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    if (x > width * .32 && x < width * .68 && y > height * .25 && y < height * .75) continue;
    const i = (y * width + x) * 4;
    if (pixels[i + 3] < 128) continue;
    const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2];
    const saturation = Math.max(r, g, b) - Math.min(r, g, b);
    if (Math.max(r, g, b) < 55 || saturation < 12) continue;
    const w = Math.min(saturation, 100);
    red += r * w; green += g * w; blue += b * w; weight += w;
  }
  if (!weight) return null;
  const soften = value => Math.round(255 - (255 - value / weight) * .14);
  return `rgb(${soften(red)}, ${soften(green)}, ${soften(blue)})`;
}
