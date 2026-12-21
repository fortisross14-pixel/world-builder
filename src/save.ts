const KEY = 'ogam-save', BAK = 'ogam-save-old', OPT = 'ogam-options';
/** Two copies: the newest, and the one before it in case the newest is damaged. Storage may be blocked, so nothing here throws. */
export function writeSave(json: string): boolean { try { const old = localStorage.getItem(KEY); if (old) localStorage.setItem(BAK, old); localStorage.setItem(KEY, json); return true; } catch { return false; } }
export function readSaves(): string[] { try { return [localStorage.getItem(KEY), localStorage.getItem(BAK)].filter((x): x is string => !!x); } catch { return []; } }
export function clearSave() { try { localStorage.removeItem(KEY); localStorage.removeItem(BAK); } catch { /* storage blocked */ } }
export interface Options { music: number; sfx: number; air: number; shake: number; calm: boolean; quality: number }
export const DEFAULTS: Options = { music: 0.55, sfx: 0.8, air: 0.6, shake: 1, calm: false, quality: -1 };
export function readOptions(): Options { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(OPT) ?? '{}') }; } catch { return { ...DEFAULTS }; } }
export function writeOptions(o: Options) { try { localStorage.setItem(OPT, JSON.stringify(o)); } catch { /* storage blocked */ } }
