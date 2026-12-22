import { MIRACLES } from './data';
import { RENOWN, renown } from './renown';
import type { Sim } from './sim';
import { YOU, type BodyKind, type MiracleId, type Town } from './types';

/** Twenty tomes: ten basic, and ten advanced that each grow out of one of them. A god never holds more than seven. */
export interface Book { id: string; name: string; line: string; icon: string; from: string | null }
export interface Leaf {
  id: string; book: string; name: string; line: string; cost: number; needs: string | null; miracle?: MiracleId;
  /** Something you ask of a town or a ruler, rather than a miracle or a lasting blessing. */
  ask?: boolean;
  /** Where it sits when the tome lies open. */
  x: number; y: number;
}
const b = (id: string, name: string, icon: string, line: string, from: string | null = null): Book => ({ id, name, icon, line, from });
export const BOOKS: Book[] = [
  b('might', 'Might', 'grip', 'Lift, carry and throw'), b('sky', 'Sky', 'rain', 'Rain and lightning'), b('harvest', 'Harvest', 'bloom', 'Food out of the ground'), b('stone', 'Stone', 'stones', 'Building, walls and repair'), b('sea', 'Sea', 'sea', 'Fish, springs and trade'),
  b('healing', 'Healing', 'heal', 'Health and long life'), b('mind', 'Mind', 'dream', 'Dreams, rumour and doubt'), b('war', 'War', 'militia', 'Soldiers of your own'), b('faith', 'Faith', 'temple', 'Festivals, priests and prayer'), b('crown', 'Crown', 'crown', 'The ear of rulers'),
  b('titans', 'Titans', 'guardian', 'A giant, and falling stars', 'might'), b('tempest', 'Tempest', 'tempest', 'Twisters and great storms', 'sky'), b('eden', 'Eden', 'eden', 'Paradise on the ground', 'harvest'), b('quake', 'Earthquake', 'quake', 'Shake and reshape the land', 'stone'), b('deluge', 'Deluge', 'flood', 'Floods and parted water', 'sea'),
  b('rebirth', 'Rebirth', 'dawn', 'Death is not the end', 'healing'), b('prophecy', 'Prophecy', 'omen', 'Signs, prophets and martyrs', 'mind'), b('conquest', 'Conquest', 'crusade', 'Armies that march for you', 'war'), b('temples', 'Temples', 'wonder', 'The greatest holy places', 'faith'), b('empire', 'Empire', 'union', 'One crown over many towns', 'crown'),
];
export const BOOK: Record<string, Book> = Object.fromEntries(BOOKS.map((q) => [q.id, q]));
export const BASIC = BOOKS.filter((q) => !q.from);
/** Followers it took to hold a second tome, a third and so on, before renown was counted. Older worlds keep what that gave them. */
export const SLOTS = [0, 6, 22, 42, 62, 82, 100];
/** Pages of a basic tome that must be known before its partner opens. */
export const GATE = 4;

type Row = [id: string, x: number, y: number, needs: string | null, cost: number, name?: string, line?: string, ask?: 'ask'];
/** A row without a name is a miracle, and takes its name and line from the miracle itself. */
const PAGES: Record<string, Row[]> = {
  might: [
    ['touch', 0, 1, null, 3, 'Light touch', 'Lift one person, gently.'], ['grip', 1, 1, 'touch', 6, 'Firm grip', 'Lift trees, rocks and carts. Towns build with them.'], ['soft', 1, 0, 'touch', 5, 'Soft landing', 'People you let go of always land safely.'], ['palm', 2, 0, 'soft', 8, 'Open palm', 'People you carry and set down think well of you.'],
    ['arm', 2, 1, 'grip', 9, 'Strong arm', 'Throw whatever you hold.'], ['heft', 3, 1, 'arm', 12, 'Heavy blow', 'Thrown trees and rocks hit twice as hard.'], ['haul', 2, 2, 'grip', 8, 'Heavy load', 'Trees and rocks give towns twice as much.'], ['backs', 3, 2, 'haul', 12, 'Strong backs', 'Your followers build half as fast again.'],
  ],
  sky: [
    ['drizzle', 0, 1, null, 3], ['rain', 1, 1, 'drizzle', 6], ['clouds', 1, 0, 'drizzle', 5], ['climate', 2, 0, 'clouds', 9, 'Kind climate', 'Your rain lasts longer, and fields stay greener where people follow you.'],
    ['bolt', 2, 1, 'rain', 10], ['fork', 3, 1, 'bolt', 13, 'Forked lightning', 'Bolts, twisters and tempests cost a third less.'], ['firewatch', 2, 2, 'rain', 8, 'Damp thatch', 'Fires in your towns die out quickly.'], ['dread', 3, 2, 'bolt', 13, 'Tremble', 'Fear of you lasts twice as long, and pays essence.'],
  ],
  harvest: [
    ['sprout', 0, 1, null, 3], ['seed', 1, 0, 'sprout', 5, 'Good seed', 'Your followers grow a quarter more food.'], ['granary', 2, 0, 'seed', 7, 'Deep granaries', 'Your towns can store far more food.'], ['plenty', 3, 0, 'granary', 13, 'Bread and faith', 'Well-fed followers pay a fifth more essence.'],
    ['bloom', 1, 1, 'sprout', 9], ['orchard', 2, 1, 'bloom', 10, 'Wild orchards', 'Trees you grow near a town go on feeding it.'], ['feast', 1, 2, 'sprout', 6, 'Shared table', 'Festivals for you cost no food.'], ['work', 2, 2, 'feast', 12, 'Work is prayer', 'Your followers farm, forge and build a quarter faster.'],
  ],
  stone: [
    ['cut', 0, 1, null, 3], ['quarry', 1, 0, 'cut', 6, 'Good quarry', 'Your followers make a third more wood and stone.'], ['mend', 2, 0, 'quarry', 8, 'Mending', 'Broken buildings in your towns repair themselves quickly.'], ['homes', 3, 0, 'mend', 11, 'Bigger hearths', 'Homes in towns that follow you hold one more person.'],
    ['stones', 1, 1, 'cut', 7], ['build', 2, 1, 'stones', 11, 'Sacred masonry', 'Your holy places cost 40% less.'], ['thick', 1, 2, 'cut', 7, 'Thick walls', 'Buildings in your towns take half the damage.'], ['rampart', 2, 2, 'thick', 12],
  ],
  sea: [
    ['catch', 0, 1, null, 3], ['nets', 1, 0, 'catch', 6, 'Full nets', 'Followers who live near water bring in fish.'], ['trade', 2, 0, 'nets', 10, 'Fair winds', 'Traders move faster, and bring goods to your towns.'], ['shoal', 1, 1, 'catch', 8], ['mist', 2, 1, 'shoal', 13],
    ['springs', 1, 2, 'catch', 6, 'Deep springs', 'Blocked springs in your towns soon clear themselves.'], ['clean', 2, 2, 'springs', 10, 'Clean water', 'Sickness finds half as many of your followers.'],
  ],
  healing: [
    ['soothe', 0, 1, null, 3], ['herbs', 1, 0, 'soothe', 5, 'Herb lore', 'Your followers recover twice as fast.'], ['long', 2, 0, 'herbs', 11, 'Long years', 'Your followers live ten years longer.'], ['heal', 1, 1, 'soothe', 7], ['mercy', 2, 1, 'heal', 10, 'Mercy first', 'Answered prayers move people half as much again.'], ['ward', 3, 1, 'mercy', 15],
    ['fruitful', 1, 2, 'soothe', 8, 'Be fruitful', 'Your followers have twice as many children.'], ['cradle', 2, 2, 'fruitful', 10, 'Cradle songs', 'Their children are born close to believing.'],
  ],
  mind: [
    ['whisper', 0, 1, null, 3], ['quiet', 1, 0, 'whisper', 6, 'Quiet minds', 'Your followers are happier.'], ['lore', 2, 0, 'quiet', 11, 'Old wisdom', 'You earn a third more insight.'], ['dream', 1, 1, 'whisper', 8], ['hush', 2, 1, 'dream', 14],
    ['word', 1, 2, 'whisper', 7, 'Spread the word', 'Rumours about you are 60% stronger.'], ['doubt', 2, 2, 'word', 12, 'Seeds of doubt', 'Faith in other gods fades faster where you have holy ground.'],
  ],
  war: [
    ['courage', 0, 1, null, 3], ['drill', 1, 0, 'courage', 6, 'Drill', 'Your followers hit a quarter harder in battle.'], ['veterans', 2, 0, 'drill', 11, 'Veterans', 'Every battle your followers win brings insight and faith.'], ['militia', 1, 1, 'courage', 8], ['bless', 2, 1, 'militia', 10, 'Blessed spears', 'Your followers are hurt a third less in battle.'], ['warcry', 3, 1, 'bless', 14, 'War cry', 'Armies facing your followers break sooner.'],
    ['watch', 2, 2, 'militia', 8, 'Night watch', 'Your soldiers put out fires and find lost children.'], ['rally', 3, 2, 'watch', 12],
  ],
  faith: [
    ['sign', 0, 1, null, 3], ['offerings', 1, 0, 'sign', 6, 'Offerings', 'Each holy place holds more essence, and pays some every month.'], ['keep', 2, 0, 'offerings', 9, 'Keep the faith', 'Faith in you fades half as fast.'], ['altars', 3, 0, 'keep', 13, 'Every altar is mine', 'People who half believe pay essence too.'],
    ['festival', 1, 1, 'sign', 7, 'Festivals', 'Ask a town for a feast in your name.', 'ask'], ['hymns', 2, 1, 'festival', 9, 'Hymns', 'Prayer deepens faith twice as fast.'], ['mission', 2, 2, 'festival', 10, 'Missionaries', 'Send the devoted to other towns.', 'ask'], ['priests', 3, 2, 'mission', 13, 'Learned priests', 'Each holy place keeps one more priest.'],
  ],
  crown: [
    ['counsel', 0, 1, null, 3], ['order', 1, 0, 'counsel', 5, 'Good order', 'Your followers rarely move away.'], ['market', 2, 0, 'order', 8, 'Fair markets', 'Your towns trade for whatever they lack.'], ['court', 1, 1, 'counsel', 8, 'Voice at court', 'Rulers who believe will hear you on peace, treaties and grain.', 'ask'], ['edict', 2, 1, 'court', 12, 'Edicts', 'Ask a ruler to make you their god, or to forbid another.', 'ask'],
    ['favour', 3, 1, 'edict', 14, 'Royal favour', 'Where you are the official god, hearts are won much faster.'], ['tithe', 3, 2, 'edict', 12, 'Tithes', 'Each realm that keeps you as its god pays 5 essence a month.'], ['settle', 3, 0, 'market', 14],
  ],
  titans: [['guardian', 0, 1, null, 12, 'Guardian', 'Wake a giant that learns from you.'], ['friend', 1, 0, 'guardian', 11, 'Gentle teacher', 'It learns from you twice as fast.'], ['giant', 2, 0, 'friend', 18, 'Still growing', 'It grows far larger, and impresses people more.'], ['star', 1, 2, 'guardian', 15, 'Star catcher', 'Catch falling stars, and choose where they go.'], ['starfall', 2, 2, 'star', 28]],
  tempest: [['twister', 0, 1, null, 12], ['eye', 1, 0, 'twister', 13, 'Eye of the storm', 'Your storms never hurt your own followers.'], ['season', 2, 0, 'eye', 18, 'Master of seasons', 'Towns that follow you never suffer drought.'], ['chain', 1, 2, 'twister', 15, 'Chain lightning', 'Your bolts leap on to two more places.'], ['tempest', 2, 2, 'chain', 26]],
  eden: [['eden', 0, 1, null, 14], ['evergreen', 1, 0, 'eden', 14, 'Evergreen', 'Eden lasts twice as long.'], ['paradise', 2, 0, 'evergreen', 20, 'Paradise', 'People who live in Eden come to believe.'], ['honey', 1, 2, 'eden', 14, 'Milk and honey', 'Your followers eat a third less.'], ['gates', 2, 2, 'honey', 18, 'Open gates', 'People leave other towns for yours.']],
  quake: [['quake', 0, 1, null, 14], ['spare', 1, 0, 'quake', 13, 'Spared houses', 'Your quakes pass over your own followers.'], ['seams', 2, 0, 'spare', 15, 'Rich seams', 'A quake throws up 20 wood and stone.'], ['mountain', 1, 2, 'quake', 15], ['valley', 2, 2, 'mountain', 18]],
  deluge: [['flood', 0, 1, null, 14], ['ark', 1, 0, 'flood', 13, 'The ark', 'Your followers and their homes ride out any flood.'], ['silt', 2, 0, 'ark', 15, 'Good silt', 'Flooded fields give far more for six months.'], ['part', 1, 2, 'flood', 15], ['drown', 2, 2, 'part', 22, 'Drowned armies', 'A flood can swallow an army on the road.']],
  rebirth: [['dawn', 0, 1, null, 16], ['again', 1, 0, 'dawn', 14, 'Open tombs', 'Second Dawn raises up to eight.'], ['phoenix', 2, 0, 'again', 22, 'Second chance', 'One follower in three who should die gets up again.'], ['farewell', 1, 2, 'dawn', 11, 'Good death', 'A follower\'s family believes more deeply after the funeral.'], ['ancestors', 2, 2, 'farewell', 18, 'Ancestors', 'Your dead go on paying essence.']],
  prophecy: [['omen', 0, 1, null, 16], ['prophet', 1, 0, 'omen', 16, 'Many voices', 'You may name three more prophets.'], ['martyr', 2, 0, 'prophet', 16, 'Martyrs', 'When your priest or prophet dies, a whole town is moved.'], ['foresee', 1, 2, 'omen', 11, 'Foresight', 'Prayers wait half as long again for your answer.'], ['oracle', 2, 2, 'foresee', 18, 'Oracles', 'Each of your holy places gives insight every month.']],
  conquest: [['army', 0, 1, null, 14, 'Send the army', 'March your soldiers on another town.', 'ask'], ['armoury', 1, 0, 'army', 14, 'Sacred armoury', 'A town can keep ten of your soldiers, not six.'], ['siege', 2, 0, 'armoury', 18, 'Siege craft', 'Your armies hit harder, and walls do not stop them.'], ['crusade', 1, 2, 'army', 15, 'Crusades', 'Ask a ruler to go to war.', 'ask'], ['conquer', 2, 2, 'crusade', 20, 'Conquered hearts', 'A town your army takes begins to believe.']],
  temples: [['temple', 0, 1, null, 12, 'Temples', 'A wider reach and steadier faith.', 'ask'], ['sanct', 1, 0, 'temple', 13, 'Sanctuary', 'Your holy places cannot be damaged.'], ['pilgrims', 2, 0, 'sanct', 17, 'Pilgrims', 'People come from other towns to see your temples.'], ['grand', 1, 2, 'temple', 20, 'Grand temples', 'A reach across a third of the planet.', 'ask'], ['wonder', 2, 2, 'grand', 32, 'Wonder', 'A colossus. The greatest thing mortals can build.', 'ask']],
  empire: [['union', 0, 1, null, 14, 'Kingmaker', 'Crown a follower of yours in any town, and join two such realms into one.', 'ask'], ['heirs', 1, 0, 'union', 14, 'Chosen heirs', 'Where you are the official god, every new ruler follows you.'], ['lawgiver', 2, 0, 'heirs', 16, 'Lawgiver', 'Rulers will hear you again after two months, not five.'], ['roads', 1, 2, 'union', 13, 'Royal roads', 'Traders from your towns carry your name.'], ['emperor', 2, 2, 'roads', 24, 'One crown', 'A realm can hold any number of towns.']],
};
export const TOME: Leaf[] = Object.entries(PAGES).flatMap(([book, rows]) => rows.map(([id, x, y, needs, cost, name, line, ask]) => { const m = name ? null : MIRACLES[id as MiracleId]; return { id, book, x, y, needs, cost, name: name ?? m!.name, line: line ?? m!.line, miracle: m ? m.id : undefined, ask: !!ask }; }));
export const LEAF: Record<string, Leaf> = Object.fromEntries(TOME.map((q) => [q.id, q]));
export const leavesOf = (book: string) => TOME.filter((q) => q.book === book);
/** Opening a tome always gives its first page. */
export const firstOf = (book: string) => TOME.find((q) => q.book === book)!;

export const knows = (sim: Sim, id: string, g = YOU) => sim.s.gods[g].pages.includes(id);
/** How far a blessing holds in a town: the share of its people who follow a god that knows it. */
export function boon(sim: Sim, t: Town, id: string) { let n = 0; for (const g of sim.s.gods) if (t.share[g.id] > 0 && g.pages.includes(id)) n += t.share[g.id]; return n; }
export const readIn = (sim: Sim, book: string, g = YOU) => leavesOf(book).filter((q) => knows(sim, q.id, g)).length;

/** Tomes a god may hold. Losing followers never closes one. */
export function slots(sim: Sim, g = YOU) { const q = sim.s.gods[g]; return Math.max(q.books.length, q.floor ?? 0, RENOWN.filter((n) => renown(sim, g) >= n).length); }
export type Shelf = 'held' | 'locked' | 'full' | 'free';
export function shelf(sim: Sim, id: string, g = YOU): Shelf { const q = sim.s.gods[g], from = BOOK[id].from; if (q.books.includes(id)) return 'held'; if (from && readIn(sim, from, g) < GATE) return 'locked'; return q.books.length < slots(sim, g) ? 'free' : 'full'; }
export function openBook(sim: Sim, id: string, g = YOU): boolean {
  if (!BOOK[id] || shelf(sim, id, g) !== 'free') return false; const q = sim.s.gods[g], first = firstOf(id).id; q.books.push(id); if (!q.pages.includes(first)) q.pages.push(first);
  sim.tell(`${q.name} opens the tome of ${BOOK[id].name}.`, g === YOU ? 'you' : 'rival', null, true); sim.emit({ e: 'opened', god: g, id }); return true;
}
/** Once, early on, a tome of which you know only the first page may be put back. */
export function returnable(sim: Sim, id: string): boolean { const q = sim.s.gods[YOU]; return !sim.s.swapped && q.books.length > 1 && q.books.length < 4 && q.books.includes(id) && readIn(sim, id) === 1; }
export function giveBack(sim: Sim, id: string): boolean { if (!returnable(sim, id)) return false; const q = sim.s.gods[YOU]; q.books = q.books.filter((b) => b !== id); q.pages = q.pages.filter((p) => LEAF[p].book !== id); sim.s.swapped = true; sim.tell(`${q.name} closes the tome of ${BOOK[id].name}, and gives it back.`, 'you', null, true); return true; }
/** The more you know, the harder the next page is to learn, up to half as hard again. */
export const price = (sim: Sim, id: string, g = YOU) => Math.round(LEAF[id].cost * (1 + Math.min(0.7, 0.035 * Math.max(0, sim.s.gods[g].pages.length - 1))));
export type Standing = 'known' | 'shut' | 'far' | 'poor' | 'open';
export function standing(sim: Sim, id: string, g = YOU): Standing {
  const q = LEAF[id], god = sim.s.gods[g]; if (god.pages.includes(id)) return 'known'; if (!god.books.includes(q.book)) return 'shut'; if (q.needs && !god.pages.includes(q.needs)) return 'far';
  return god.insight >= price(sim, id, g) ? 'open' : 'poor';
}
export function learn(sim: Sim, id: string, g = YOU): boolean {
  if (!LEAF[id] || standing(sim, id, g) !== 'open') return false; const god = sim.s.gods[g]; god.insight -= price(sim, id, g); god.pages.push(id);
  if (g === YOU) { sim.tell(`${god.name} learns ${LEAF[id].name}.`, 'you'); sim.emit({ e: 'learnt', id }); } return true;
}
/** Can your hand lift this yet? */
export const lifts = (sim: Sim, kind: BodyKind) => knows(sim, kind === 'person' ? 'touch' : kind === 'meteor' ? 'star' : 'grip');
