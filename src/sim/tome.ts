import { MIRACLES } from './data';
import type { Sim } from './sim';
import { YOU, type BodyKind, type Domain, type MiracleId } from './types';

/** Everything you can ever do is written in the Tome. Insight turns its pages. */
export type Branch = 'hand' | 'sky' | 'earth' | 'life' | 'mind' | 'altar' | 'crown' | 'word';
export interface Leaf {
  id: string; branch: Branch; name: string; line: string; cost: number; needs: string | null;
  miracle?: MiracleId;
  /** What it costs you besides Insight. */
  but?: string;
  /** Choosing this closes the other. */
  not?: string;
}
export const BRANCHES: { id: Branch; name: string; domain: Domain | null }[] = [
  { id: 'hand', name: 'Hand', domain: null }, { id: 'sky', name: 'Sky', domain: 'storm' }, { id: 'earth', name: 'Earth', domain: 'nature' }, { id: 'life', name: 'Life', domain: 'life' },
  { id: 'mind', name: 'Mind', domain: 'mind' }, { id: 'altar', name: 'Altar', domain: null }, { id: 'crown', name: 'Crown', domain: null }, { id: 'word', name: 'Word', domain: null },
];
const m = (branch: Branch, id: MiracleId, cost: number, needs: string | null): Leaf => ({ id, branch, name: MIRACLES[id].name, line: MIRACLES[id].line, cost, needs, miracle: id });
const l = (branch: Branch, id: string, name: string, cost: number, needs: string | null, line: string): Leaf => ({ id, branch, name, cost, needs, line });
const w = (id: string, not: string, name: string, cost: number, line: string, but: string): Leaf => ({ id, branch: 'word', name, cost, needs: null, line, but, not });
export const TOME: Leaf[] = [
  l('hand', 'touch', 'Light touch', 3, null, 'Lift one person, gently.'), l('hand', 'grip', 'Firm grip', 7, 'touch', 'Lift trees, rocks and carts. Towns build with them.'),
  l('hand', 'arm', 'Strong arm', 10, 'grip', 'Throw whatever you hold.'), l('hand', 'guardian', 'Guardian', 18, 'arm', 'Wake a giant that learns from you.'), l('hand', 'star', 'Star catcher', 22, 'guardian', 'Catch falling stars, and choose where they go.'),
  m('sky', 'drizzle', 3, null), m('sky', 'rain', 7, 'drizzle'), m('sky', 'bolt', 12, 'rain'), m('sky', 'twister', 18, 'bolt'), m('sky', 'tempest', 34, 'twister'),
  m('earth', 'sprout', 3, null), m('earth', 'stones', 7, 'sprout'), m('earth', 'bloom', 12, 'stones'), m('earth', 'eden', 32, 'bloom'),
  m('life', 'soothe', 3, null), m('life', 'heal', 8, 'soothe'), m('life', 'ward', 16, 'heal'), m('life', 'dawn', 34, 'ward'),
  m('mind', 'whisper', 3, null), m('mind', 'dream', 9, 'whisper'), m('mind', 'hush', 16, 'dream'), m('mind', 'omen', 32, 'hush'),
  l('altar', 'shrine', 'Shrines', 5, null, 'Ask a town that believes to build you a shrine.'), l('altar', 'festival', 'Festivals', 8, 'shrine', 'Ask a town for a feast in your name.'),
  l('altar', 'mission', 'Missionaries', 12, 'festival', 'Send the devoted to other towns.'), l('altar', 'temple', 'Temples', 16, 'mission', 'A wider reach and steadier faith.'), l('altar', 'grand', 'Grand temples', 32, 'temple', 'The greatest thing mortals can build.'),
  l('crown', 'court', 'Voice at court', 10, null, 'Rulers who believe will hear you on peace, treaties and grain.'), l('crown', 'edict', 'Edicts', 18, 'court', 'Ask a ruler to make your faith the law, or to forbid another.'), l('crown', 'crusade', 'Crusades', 26, 'edict', 'Ask a ruler to go to war.'),
  w('mercy', 'dread', 'Mercy first', 10, 'Answered prayers move people half again as much.', 'Bolts and storms cost 60% more.'), w('dread', 'mercy', 'Tremble', 10, 'Fear lasts twice as long and pays more essence.', 'Kindness moves people 15% less.'),
  w('word', 'keep', 'Spread the word', 15, 'Rumour is 60% stronger.', 'Faith fades a third faster.'), w('keep', 'word', 'Keep the faith', 15, 'Faith fades half as fast.', 'New hearts are 15% harder to win.'),
  w('fruitful', 'work', 'Be fruitful', 20, 'Followers have far more children.', 'Their towns eat a tenth more.'), w('work', 'fruitful', 'Work is prayer', 20, 'Followers farm, forge and build a third faster.', 'Worship pays less essence.'),
  w('build', 'altars', 'Build for the ages', 26, 'Holy places cost 40% less.', 'You hold 30 less essence.'), w('altars', 'build', 'Every altar is mine', 26, 'People who half believe pay essence too.', 'Faith at your altars settles lower.'),
];
export const LEAF: Record<string, Leaf> = Object.fromEntries(TOME.map((q) => [q.id, q]));
/** The five small gifts a new god may arrive with. */
export const GIFTS = ['drizzle', 'sprout', 'soothe', 'whisper', 'touch'];

/** Rivals are born knowing what they need; only you learn. */
export const knows = (sim: Sim, id: string, g = YOU) => g !== YOU || sim.s.tome.includes(id);
/** Your own domain comes a third cheaper. */
export function price(sim: Sim, id: string) { const q = LEAF[id], own = BRANCHES.find((b) => b.id === q.branch)!.domain === sim.s.gods[YOU].domain; return Math.max(2, Math.round(q.cost * (own ? 0.67 : 1))); }
export type Standing = 'known' | 'closed' | 'far' | 'poor' | 'open';
export function standing(sim: Sim, id: string): Standing {
  const q = LEAF[id]; if (knows(sim, id)) return 'known'; if (q.not && knows(sim, q.not)) return 'closed'; if (q.needs && !knows(sim, q.needs)) return 'far';
  return sim.s.insight >= price(sim, id) ? 'open' : 'poor';
}
export function learn(sim: Sim, id: string): boolean {
  if (!LEAF[id] || standing(sim, id) !== 'open') return false; const s = sim.s; s.insight -= price(sim, id); s.tome.push(id);
  if (LEAF[id].branch === 'word') s.gods[YOU].teachings.push(id); sim.tell(`${s.gods[YOU].name} learns ${LEAF[id].name}.`, 'you'); sim.emit({ e: 'learnt', id }); return true;
}
/** Can your hand lift this yet? */
export const lifts = (sim: Sim, kind: BodyKind) => knows(sim, kind === 'person' ? 'touch' : kind === 'meteor' ? 'star' : 'grip');
