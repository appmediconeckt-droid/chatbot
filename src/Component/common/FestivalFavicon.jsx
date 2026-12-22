import { useEffect } from 'react';
import { festivalAssetUrl, useFestivalTheme } from './FestivalTheme';

// The existing admin "Icon" image is the browser favicon for the public theme.
export default function FestivalFavicon() {
  const theme = useFestivalTheme('public');
  const icon = theme?.assets?.icon;
  useEffect(() => {
    if (!icon) return undefined;
    let active = true;
    let customLink;
    let originals = [];
    const image = new Image();
    image.onload = () => {
      if (!active) return;
      originals = [...document.head.querySelectorAll('link[rel="icon"]')];
      originals.forEach(link => link.remove());
      customLink = document.createElement('link');
      customLink.rel = 'icon';
      customLink.href = festivalAssetUrl(icon);
      document.head.appendChild(customLink);
    };
    image.src = festivalAssetUrl(icon);
    return () => {
      active = false;
      image.onload = null;
      customLink?.remove();
      originals.forEach(link => document.head.appendChild(link));
    };
  }, [icon]);
  return null;
}
