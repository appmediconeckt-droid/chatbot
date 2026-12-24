export const isPresetFestivalBanner = value => typeof value === 'string' && /^\/api\/festival-assets\/banners\//.test(value);

export function festivalBannerCandidates(assets = {}, mobile = false) {
  const ordered = mobile ? [assets.mobileBanner, assets.desktopBanner] : [assets.desktopBanner, assets.mobileBanner];
  const unique = [...new Set(ordered.filter(Boolean))];
  return [...unique.filter(asset => !isPresetFestivalBanner(asset)), ...unique.filter(isPresetFestivalBanner)];
}
