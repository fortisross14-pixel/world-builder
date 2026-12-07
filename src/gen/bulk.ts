// The "names line": type many things at once.
//   Madrid, Toledo, Unnamed (*5)        → 2 named + 5 generated names
//   Port # (*3)                         → Port 1, Port 2, Port 3
//   Toledo [2000@100, 40000@1000]       → Toledo with population 2,000 in year 100 and 40,000 in 1000

export interface BulkItem {
  /** Typed name, or undefined when the app should invent one. */
  name?: string;
  /** Population keyframes typed in brackets: [value, year] pairs. */
  pop: [number, number][];
}

export const BULK_LIMIT = 500;

function splitTop(text: string): string[] {
  const out: string[] = [];
  let depth = 0,
    cur = '';
  for (const ch of text) {
    if (ch === '[') depth++;
    if (ch === ']') depth = Math.max(0, depth - 1);
    if (depth === 0 && (ch === ',' || ch === ';' || ch === '\n')) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

export function parseAmount(s: string): number | undefined {
  const m = /^(-?\d[\d_.]*)\s*([kKmM]?)$/.exec(s.trim());
  if (!m) return undefined;
  const n = parseFloat(m[1].replace(/_/g, ''));
  if (!Number.isFinite(n)) return undefined;
  const mult = m[2].toLowerCase() === 'k' ? 1e3 : m[2].toLowerCase() === 'm' ? 1e6 : 1;
  return Math.round(n * mult);
}

function parseAttrs(text: string): [number, number][] {
  const pop: [number, number][] = [];
  for (const token of text.replace(/\bpop(ulation)?\b:?/gi, ' ').split(/[\s,]+/)) {
    const m = /^(.+)@(-?\d+)$/.exec(token);
    if (!m) continue;
    const v = parseAmount(m[1]);
    if (v !== undefined && v >= 0) pop.push([v, parseInt(m[2], 10)]);
  }
  return pop;
}

const BLANK = /^(unnamed|random|\?+|)$/i;

export function parseBulk(text: string): BulkItem[] {
  const items: BulkItem[] = [];
  for (let raw of splitTop(text)) {
    if (items.length >= BULK_LIMIT) break;
    let pop: [number, number][] = [];
    const attr = /\[([^\]]*)\]/.exec(raw);
    if (attr) {
      pop = parseAttrs(attr[1]);
      raw = raw.replace(attr[0], ' ');
    }
    raw = raw.trim().replace(/\s+/g, ' ');
    if (!raw && pop.length === 0) continue;
    let base = raw;
    let n = 1;
    const mult = /^(.*?)\s*\(\s*[*x×]\s*(\d+)\s*\)$/i.exec(raw) ?? /^(.*?)\s+[*x×]\s*(\d+)$/i.exec(raw) ?? /^()[*x×]\s*(\d+)$/i.exec(raw);
    if (mult) {
      base = mult[1].trim();
      n = Math.max(1, Math.min(BULK_LIMIT, parseInt(mult[2], 10)));
    }
    for (let i = 1; i <= n && items.length < BULK_LIMIT; i++) {
      if (BLANK.test(base)) items.push({ pop });
      else if (base.includes('#')) items.push({ name: base.replace(/#/g, String(i)), pop });
      else if (n > 1) items.push({ name: `${base} ${i}`, pop });
      else items.push({ name: base, pop });
    }
  }
  return items;
}
