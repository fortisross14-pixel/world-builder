import { ui } from './state.svelte';

/** Installing works from the game's own site, not from inside another page. */
interface Prompt extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let offer: Prompt | null = null;
const inApp = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;
export function setupInstall() {
  let framed = true; try { framed = self !== top; } catch { /* another site's frame */ }
  if (framed || !/^https?:$/.test(location.protocol) || /claude/.test(location.hostname) || !('serviceWorker' in navigator)) return;
  for (const [rel, href] of [['manifest', 'manifest.webmanifest'], ['apple-touch-icon', 'icon-192.png']]) { const l = document.createElement('link'); l.rel = rel; l.href = href; document.head.append(l); }
  void navigator.serviceWorker.register('sw.js').catch(() => {}); if (inApp()) return; ui.install = true;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as Prompt; }); addEventListener('appinstalled', () => { offer = null; ui.install = false; ui.installHow = ''; });
}
export async function install() {
  if (offer) { const o = offer; offer = null; await o.prompt(); if ((await o.userChoice).outcome === 'accepted') ui.install = false; return; }
  const a = navigator.userAgent; ui.installHow = /iPhone|iPad/.test(a) || (/Mac/.test(a) && navigator.maxTouchPoints > 1) ? 'Tap Share, then Add to Home Screen' : /Safari/.test(a) && !/Chrom|Edg/.test(a) ? 'Open the File menu, then Add to Dock' : /Firefox/.test(a) ? 'Firefox cannot install games. Open this page in Chrome or Edge' : 'Open the browser menu, then Install Of Gods and Men';
}
