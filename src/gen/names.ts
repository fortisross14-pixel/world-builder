// Name generators. Each naming style is a list of invented example names;
// a small Markov chain learns their sound and produces new ones.
import type { Rng } from '../core/rng';

export interface NamingStyle {
  id: string;
  label: string;
  seeds: string[];
}

export const STYLES: NamingStyle[] = [
  {
    id: 'southern',
    label: 'Soft southern',
    seeds: 'Alvera Tormano Casmira Velluna Oristo Marenza Solvano Pallera Ciravo Montesa Luvara Arvento Belmira Sarona Trevano Calmera Dovina Estorra Ferano Galmira Isorno Lorvena Navira Orvesta Perano Rivalta Savero Talmora Valmera Zorino Cordava Almeiro'.split(
      ' ',
    ),
  },
  {
    id: 'northern',
    label: 'Harsh northern',
    seeds: 'Skarhold Brundvik Torgast Hrimnor Valdrek Ulfgar Stenmark Kjarnvik Dravik Halgrund Norvald Ragnholt Sveldmar Thurnvik Grimstad Askvold Bjornhal Eikfjar Frosthal Gunnmark Hjalvik Isgard Jorvald Kaldrun Lodmar Morvik Rimstad Skolvar Tyrholt Vargund Hrafnmark Oddvar'.split(
      ' ',
    ),
  },
  {
    id: 'steppe',
    label: 'Steppe riders',
    seeds: 'Karatuz Tolgan Burkhai Samarik Uzgan Khorum Altanbek Baykul Darkhuz Ermek Tumenkh Orgoz Kazlyk Sarytau Temirkan Ulanbek Yeskol Zhargal Aktuz Bolgan Chagan Dzhamuk Kungar Nurtau Ozbar Saikhuz Targul Urgal Bektash Kyzgan Tashkul Amurzak'.split(
      ' ',
    ),
  },
  {
    id: 'desert',
    label: 'Desert cities',
    seeds: 'Zahrum Qasreth Tamurah Sabbrin Nazhar Ilmarah Dhurim Khazim Marrash Ubaran Yazreth Hadrim Jabbur Kasimar Lathrib Mazhun Rashmar Sumrah Tazrin Wadhir Azmarah Bahrun Fazrim Ghalib Harrum Ishmar Qudrah Samhar Tharim Zubrah Almazir Nasrun'.split(
      ' ',
    ),
  },
  {
    id: 'islands',
    label: 'Island folk',
    seeds: 'Kaluani Motuvea Tavora Hinalu Rarovei Malunoa Nukavi Olapea Pauketi Tuamea Vailoro Aponui Emalia Fakoro Halemu Itoki Kokuna Lanuvi Makoa Noelu Ohanui Pulavea Ravani Tokelu Uluvai Vanoa Wailea Hokuna Kanaloa Leimoa Manuvi Napua'.split(
      ' ',
    ),
  },
  {
    id: 'imperial',
    label: 'Old imperial',
    seeds: 'Kallistra Meridon Phaedris Thessara Oryndos Elaphon Hyperis Lykandros Myrrhene Nikaros Pelathon Sarapheia Tyrenos Xanthira Zephyros Andrion Basileon Chrysane Demetra Euphron Galatea Heliane Ioneia Korythos Leandris Melitene Nyseon Orestia Philane Rhodanthe Stephane Theodora'.split(
      ' ',
    ),
  },
  {
    id: 'highland',
    label: 'Green highlands',
    seeds: 'Caerwen Dunmael Brannoch Aelwen Glenmorr Tirnach Morwenna Rhoswyd Penlath Carrowen Dervanna Eilonn Fenwyth Gwynmor Hafren Inisgal Kilmorran Lochran Maelgwyn Nantgar Orlaith Pwyllan Rathmor Sionnach Talwyn Uisnech Wynhaven Ardrenn Ballymor Cwmbrae Dalriath Emrys'.split(
      ' ',
    ),
  },
  {
    id: 'riverlands',
    label: 'Eastern rivers',
    seeds: 'Shenlu Taikuan Meijing Luoyan Hanzho Qinshan Baolin Jinhao Xianlu Yunzhao Changwei Daming Fenghua Guilan Huaren Jiashan Kunlei Lanzhao Mingyue Nanqiu Pingshan Qiulin Ruoshi Suzhen Tianlu Weiyang Xuefeng Yanhua Zhaolin Anping Boshan Chenyu'.split(
      ' ',
    ),
  },
];

const styleById = new Map(STYLES.map((s) => [s.id, s]));

interface Model {
  order: number;
  table: Map<string, string[]>;
  seeds: Set<string>;
  minLen: number;
  maxLen: number;
}

const models = new Map<string, Model>();

function buildModel(seeds: string[], order = 2): Model {
  const table = new Map<string, string[]>();
  let minLen = 99,
    maxLen = 0;
  for (const raw of seeds) {
    const s = raw.toLowerCase();
    minLen = Math.min(minLen, s.length);
    maxLen = Math.max(maxLen, s.length);
    const padded = '^'.repeat(order) + s + '$';
    for (let i = order; i < padded.length; i++) {
      const k = padded.slice(i - order, i);
      let list = table.get(k);
      if (!list) table.set(k, (list = []));
      list.push(padded[i]);
    }
  }
  return { order, table, seeds: new Set(seeds.map((s) => s.toLowerCase())), minLen, maxLen };
}

function modelFor(styleId: string): Model {
  let m = models.get(styleId);
  if (!m) {
    const style = styleById.get(styleId) ?? STYLES[0];
    m = buildModel(style.seeds);
    models.set(styleId, m);
  }
  return m;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One new name in the given style, avoiding the names in `taken` (which it also updates). */
export function makeName(rng: Rng, styleId: string, taken?: Set<string>): string {
  const m = modelFor(styleId);
  const minLen = Math.max(4, m.minLen - 1);
  const maxLen = m.maxLen + 1;
  let fallback = '';
  for (let attempt = 0; attempt < 60; attempt++) {
    let state = '^'.repeat(m.order);
    let out = '';
    for (;;) {
      const options = m.table.get(state);
      if (!options) break;
      const ch = options[Math.floor(rng() * options.length)];
      if (ch === '$') break;
      out += ch;
      if (out.length > maxLen) break;
      state = (state + ch).slice(-m.order);
    }
    if (out.length < minLen || out.length > maxLen) continue;
    if (/(.)\1\1/.test(out)) continue;
    const name = cap(out);
    if (!fallback) fallback = name;
    if (m.seeds.has(out)) continue;
    if (taken?.has(name)) continue;
    taken?.add(name);
    return name;
  }
  // Could not find a fresh one: number a fallback.
  let base = fallback || cap([...m.seeds][Math.floor(rng() * m.seeds.size)]);
  let name = base;
  for (let i = 2; taken?.has(name); i++) name = `${base} ${toRoman(i)}`;
  taken?.add(name);
  return name;
}

function toRoman(n: number): string {
  const map: [number, string][] = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let s = '';
  for (const [v, r] of map) while (n >= v) ((s += r), (n -= v));
  return s;
}

/** A name for a faith, built on an invented word in the given style. */
export function religionName(rng: Rng, styleId: string, taken?: Set<string>): string {
  for (let attempt = 0; attempt < 30; attempt++) {
    const n = makeName(rng, styleId);
    const stem = n.replace(/[aeiou]+$/i, '');
    const forms = [`Faith of ${n}`, `The ${n} Way`, `${stem}ism`, `Cult of ${n}`, `Church of ${n}`, `Children of ${n}`, `The ${n} Rite`, `Order of ${n}`, `${stem}ite Creed`];
    const name = forms[Math.floor(rng() * forms.length)];
    if (taken?.has(name)) continue;
    taken?.add(name);
    return name;
  }
  return `Faith ${Math.floor(rng() * 900 + 100)}`;
}

export const GOVERNMENTS = ['Kingdom', 'Duchy', 'Republic', 'Empire', 'Principality', 'League', 'Khanate', 'Free Cities', 'Theocracy', 'Tribes'];

export function fullCountryName(name: string, government: string): string {
  switch (government) {
    case 'Republic':
    case 'Empire':
    case 'League':
    case 'Khanate':
    case 'Theocracy':
      return `${name} ${government}`;
    case 'Free Cities':
      return `Free Cities of ${name}`;
    case 'Tribes':
      return `Tribes of ${name}`;
    case '':
      return name;
    default:
      return `${government} of ${name}`;
  }
}
