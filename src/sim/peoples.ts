import type { BType, MiracleId, NeedKind, People, State, Town, TownKind } from './types';

/** Who lives in a town. Each people builds, dresses and hopes in its own way. */
export interface PeopleDef {
  id: People; name: string; /** One short line about them. */ line: string;
  town: string; kind: TownKind; /** What they live for, and the words for having it or not. */
  want: string; plenty: string; lack: string;
  /** What gives it to them, and how much of it. */ ways: Record<string, number>;
  /** The town's own building, which keeps the want alive for longer. */ work: string;
  /** What a contented town gives. */ gift: string;
  /** Miracles they love, and ones that leave them cold. */ loves: MiracleId[]; wary: MiracleId[];
  /** Troubles that find them more often. */ troubles: NeedKind[];
  prayer: string[]; walls: string[]; cloth: string[]; first: string; last: string;
}
/**
 * No people depends on a single tome: tests hold every want to at least six of the ten.
 * Keys are the smallest miracle or skill of each kind, as in WAYS, plus the great ones that count for more.
 */
export const PEOPLES: Record<People, PeopleDef> = {
  coast: {
    id: 'coast', name: 'Ionai', line: 'Talkers, sailors and lovers of a good play', town: 'Halia', kind: 'port', want: 'Beauty', plenty: 'The theatre is full', lack: 'Life has gone grey', work: 'Theatre', gift: 'Happier people, and 25% more essence from worship',
    ways: { cut: 0.3, stones: 0.6, sprout: 0.25, bloom: 0.6, whisper: 0.3, dream: 0.5, sign: 0.35, omen: 1, courage: 0.25, counsel: 0.25, clouds: 0.3 }, loves: ['sign', 'omen', 'dream', 'bloom'], wary: ['bolt', 'quake'], troubles: ['quarrel', 'choice', 'grief', 'asking'],
    prayer: ['Nobody sings here any more. The theatre has had the same dust for a year.', 'We eat, we sleep. Was there not something else?'], walls: ['#fff3df', '#f6dfbd', '#f1cfa8', '#fbf6ec', '#eec6a4', '#f3e3c8'], cloth: ['#f1ead9', '#e6dcc6', '#d8e2e6', '#efd9c0', '#c9d6c4'],
    first: 'Myra Iason Petra Doros Lyra Ione Kleon Hektor Nerissa Iris Rhea Leto Elpis Zoe Idas Pavlos Thea Kleio Rhoda Kyros Phaedra Theon Hesper Kallia Nikon Damon', last: 'Argyros Halcyon Lindos Marathe Kosta Ionides Strabo Rhodes Bellos Satyra',
  },
  river: {
    id: 'river', name: 'Nahari', line: 'They count the years by the river', town: 'Nahar-Tem', kind: 'farm', want: 'The river', plenty: 'The river runs high', lack: 'The river is failing', work: 'Water stair', gift: '25% more food from the fields',
    ways: { drizzle: 0.25, rain: 0.6, catch: 0.3, shoal: 0.4, flood: 1, cut: 0.25, stones: 0.5, sprout: 0.2, bloom: 0.4, whisper: 0.2, dream: 0.35, counsel: 0.25, sign: 0.2, bolt: 0.25 }, loves: ['rain', 'drizzle', 'flood', 'catch', 'shoal'], wary: ['clouds', 'twister'], troubles: ['parched', 'thirst', 'well', 'bread'],
    prayer: ['The river mark is dry. My grandfather never saw it dry.', 'Come up, river. Come up as far as the third step.'], walls: ['#f0cfa0', '#e8bd8c', '#f3dcb4', '#dfb184', '#ecc79c'], cloth: ['#fbf7ee', '#f3ecdc', '#efe2c4', '#f6efe2'],
    first: 'Ankhet Nefri Khem Tiaa Hapu Merit Senu Isetna Pahor Teti Neshi Rahen Ipy Kawit Amsu Bekat Djau Henut Menna Sabu Tameri Weni', last: 'Setnakh Merneb Ptahor Neferu Khaba Imhat Senmut Horemh Amenti Tjeti',
  },
  steppe: {
    id: 'steppe', name: 'Tarkhai', line: 'Riders. They bow to strength, never to walls', town: 'Ordu-Sar', kind: 'market', want: 'Pasture', plenty: 'The herds are fat', lack: 'The herds are starving', work: 'Horse ring', gift: 'Carts twice as fast, and goods with every cart',
    ways: { drizzle: 0.2, rain: 0.5, sprout: 0.3, bloom: 0.7, soothe: 0.3, heal: 0.6, catch: 0.2, courage: 0.35, sign: 0.2, whisper: 0.25, bolt: 0.4, tempest: 0.7, militia: 0.4 }, loves: ['bolt', 'tempest', 'twister', 'courage', 'starfall'], wary: ['cut', 'stones', 'rampart', 'counsel'], troubles: ['goat', 'wolves', 'stray', 'afraid'],
    prayer: ['The foals are born thin. The grass is only roots now.', 'We should ride on. But where is there grass?'], walls: ['#f6eedf', '#e9dcc2', '#efe3cf', '#ded2bd'], cloth: ['#b5543f', '#8f6a45', '#a9762f', '#6f7f5a', '#9c4a3a', '#7a5a44'],
    first: 'Temur Sarnai Batu Altan Oyuna Kublen Togrul Naran Jochi Yesui Arslan Khulan Esen Borte Tolun Saran Bayar Zolzaya Orgil Tuya', last: 'Khasar Borjin Tarkhan Merkid Naiman Ongud Kereyid Jalair Sunid Dorben',
  },
  north: {
    id: 'north', name: 'Brennoi', line: 'Smiths of the cold woods, slow to trust', town: 'Dun Varra', kind: 'smiths', want: 'Warm hearths', plenty: 'Every hearth is burning', lack: 'The hearths are cold', work: 'Hearth hall', gift: '30% more wood and stone',
    ways: { sprout: 0.25, bloom: 0.6, grip: 0.35, cut: 0.25, stones: 0.4, clouds: 0.35, courage: 0.3, soothe: 0.25, heal: 0.5, bolt: 0.25, catch: 0.2, counsel: 0.25 }, loves: ['bloom', 'clouds', 'ward', 'stones', 'rampart'], wary: ['drizzle', 'rain', 'dream'], troubles: ['timber', 'blaze', 'wolves', 'ill'],
    prayer: ['We burned the benches last night. Tonight, the door.', 'The wood is wet and the old ones are coughing.'], walls: ['#efe6d2', '#e3d5b8', '#d9ccb4', '#f2ead9'], cloth: ['#5f7a5a', '#6e6a4a', '#7c5a43', '#4f6b78', '#86784f', '#6b4f5c'],
    first: 'Bran Morwen Cadoc Aife Drustan Nessa Conall Brida Fenn Sorcha Taran Una Garv Eithne Lugh Maeve Orin Rhosyn Talan Wynn', last: 'Ashfell Dunmar Garrach Varric Oakhand Brannoch Helder Corrin Ravenna Stanmoor',
  },
  stars: {
    id: 'stars', name: 'Zaggari', line: 'They have written down every night for 900 years', town: 'Ur-Zagesh', kind: 'scholars', want: 'Signs', plenty: 'The sky is speaking', lack: 'The sky is silent', work: 'Star tower', gift: 'Insight every month, once a third of them follow you',
    ways: { sign: 0.35, omen: 1, whisper: 0.3, dream: 0.5, counsel: 0.25, clouds: 0.35, bolt: 0.35, cut: 0.2, soothe: 0.2, catch: 0.2, drizzle: 0.2, starfall: 0.8 }, loves: ['omen', 'sign', 'dream', 'whisper', 'starfall', 'counsel'], wary: ['sprout', 'catch', 'militia'], troubles: ['asking', 'choice', 'afraid', 'ill'],
    prayer: ['Forty nights, and nothing has moved up there that should not.', 'The tablets say a sign was due. We have checked them twice.'], walls: ['#e3b183', '#d9a06e', '#ecc79c', '#cf9a72', '#e8d5b5'], cloth: ['#3f6aa6', '#d9c9a4', '#7a4f8c', '#2f5f86', '#c98f4a', '#e8dcc2'],
    first: 'Ninsar Enkir Belshun Ishara Zamug Adapa Kubaba Lugal Nidaba Shulgi Tashmet Uruk Geme Balih Sabit Ettu Nanna Irkal Meskal Puabi', last: 'Zagesi Naramsu Eshnar Adab Kishar Larsan Sippar Nippuri Urnamma Dagan',
  },
};
export const PEOPLE = Object.keys(PEOPLES) as People[];
/** Models a people has of its own. Everything else is shared. */
const OWN: Partial<Record<BType, (p: People, v: number) => string>> = {
  house: (p, v) => (p === 'coast' ? ['house_a', 'house_b', 'house_c'][v % 3] : `${p}_${v % 2 ? 'a' : 'b'}`), insula: (p, v) => (p === 'coast' ? ['insula_a', 'insula_b'][v % 2] : `${p}_big`),
  granary: (p) => (p === 'coast' || p === 'steppe' ? 'granary' : `${p}_granary`), healer: (p) => (p === 'coast' ? 'healer' : `${p}_healer`), forum: (p) => (p === 'coast' ? 'forum' : 'market'), work: (p) => `${p}_work`,
};
export const modelOf = (p: People, type: BType, v: number) => OWN[type]?.(p, v) ?? type;
export const MODELS = PEOPLE.flatMap((p) => [0, 1, 2].flatMap((v) => (Object.keys(OWN) as BType[]).map((b) => modelOf(p, b, v)))).filter((n, i, a) => a.indexOf(n) === i);

/** Worlds begun before there were peoples get them by trade, and daughter towns take after the town they came from. */
export function peopleOf(t: Town, s?: State): People {
  if (t.people) return t.people; const root = t.id > 4 && s ? s.towns.find((o) => o.id < 5 && t.name.includes(o.name)) : null;
  return PEOPLE.find((p) => PEOPLES[p].kind === (root ?? t).kind) ?? 'coast';
}
/** Give older worlds what they lack. */
export function gather(s: State) { for (const t of s.towns) { t.people ??= peopleOf(t, s); t.care ??= 0.6; } }

export const content = (t: Town) => (t.care ?? 0.6) > 0.66;
export const lacking = (t: Town) => (t.care ?? 0.6) < 0.25;
/** How much a people likes to see this, by kind of miracle. 1 is no opinion. */
export function taste(t: Town, key: string): number { const d = PEOPLES[t.people ?? 'coast']; return d.loves.includes(key as MiracleId) ? 1.4 : d.wary.includes(key as MiracleId) ? 0.6 : 1; }
