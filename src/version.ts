/** Written by the build from the date of the last change, so it goes up by itself every time the game does. */
declare const __BUILD__: { id: string; at: number };
export const BUILD = typeof __BUILD__ === 'undefined' ? { id: 'test', at: 0 } : __BUILD__;
const d = new Date(BUILD.at), two = (n: number) => String(n).padStart(2, '0');
export const VERSION = BUILD.at ? `${d.getUTCFullYear() % 100}.${d.getUTCMonth() + 1}.${d.getUTCDate()}.${two(d.getUTCHours())}${two(d.getUTCMinutes())}` : BUILD.id;
export const VERSION_DATE = BUILD.at ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
/** Only the game's own site knows of newer versions. */
export const canCheck = () => /^https?:$/.test(location.protocol) && !/claude/.test(location.hostname);
export async function newer(): Promise<'newer' | 'same' | 'unknown'> {
  try { const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' }); if (!r.ok) return 'unknown'; const v = await r.json(); return typeof v?.at !== 'number' ? 'unknown' : v.at > BUILD.at ? 'newer' : 'same'; } catch { return 'unknown'; }
}
