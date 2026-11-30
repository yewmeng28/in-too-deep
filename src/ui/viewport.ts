/**
 * Keep the game exactly the size of the visible screen. iOS Safari reports stale or mismatched sizes for a moment after the phone
 * is rotated (and can leave the page scrolled or zoomed), which showed up as an empty black strip along the top. We re-measure the
 * real visual viewport on every resize/rotation (and a few times shortly after, once iOS has settled), publish it as CSS variables,
 * reset any scroll, and block pinch zoom. Browsers cannot lock the screen orientation on iOS, so this is what makes rotating safe.
 */
export function installViewportGuard(onChange: () => void): void {
  const root = document.documentElement;
  const apply = (): void => {
    const vv = window.visualViewport;
    root.style.setProperty('--app-w', `${Math.round(vv?.width ?? window.innerWidth)}px`);
    root.style.setProperty('--app-h', `${Math.round(vv?.height ?? window.innerHeight)}px`);
    if (window.scrollX !== 0 || window.scrollY !== 0) window.scrollTo(0, 0);
    onChange();
  };
  const settle = (): void => {
    apply();
    for (const ms of [60, 200, 500, 1000]) window.setTimeout(apply, ms);
  };
  apply();
  window.addEventListener('resize', settle);
  window.addEventListener('orientationchange', settle);
  window.visualViewport?.addEventListener('resize', apply);
  window.visualViewport?.addEventListener('scroll', apply);
  window.addEventListener('pageshow', settle);
  // iOS ignores user-scalable=no for pinch; swallow the gesture events and two-finger moves.
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => e.touches.length > 1 && e.preventDefault(), { passive: false });
}
