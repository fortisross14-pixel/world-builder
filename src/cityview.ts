import { CHARTERS, LAWS, LAW, awe, grudge, law, lawRoom, noCharter, noIdol, noLaw } from './sim/city';
import { fame, renown } from './sim/renown';
import { LEGACIES, far } from './sim/legacy';
import { marks, soldiers } from './sim/requests';
import { odds } from './sim/realms';
import { CREED } from './sim/dispute';
import { LAST, LASTING, lamps, lasts, noStand, over } from './sim/standing';
import type { Sim } from './sim/sim';
import { YOU, type Town } from './sim/types';

export interface Pickable { id: string; name: string; icon: string; gives: string; costs: string; on: boolean; no: string }
export interface CityView { over: { id: string; name: string; line: string; holds: number }[]; lamps: number; lasting: Pickable[]; charter: string; charters: Pickable[]; laws: Pickable[]; room: number; awe: number; grudge: number; idol: string; creeds: { name: string; line: string }[]; hasIdol: boolean; foes: { id: number; name: string; word: string }[] }
/** Everything about how a town lives, in words. */
export function cityOf(S: Sim, t: Town): CityView {
  const men = soldiers(S, YOU, t).length;
  const now = over(S, t);
  return {
    over: now.map((q) => ({ id: q.id, name: LAST[q.id].name, line: LAST[q.id].line, holds: q.holds })), lamps: lamps(S, t), lasting: LASTING.filter((q) => !lasts(S, t, q.id)).map((q) => ({ id: q.id, name: q.name, icon: q.icon, gives: q.line, costs: `Ties up ${q.holds} essence`, on: false, no: noStand(S, t, q.id) })).sort((a, b) => +!!a.no - +!!b.no || +a.no.startsWith('Learn') - +b.no.startsWith('Learn')),
    charter: t.charter ?? '', charters: CHARTERS.map((c) => ({ id: c.id, name: c.name, icon: c.icon, gives: c.gives, costs: c.costs, on: t.charter === c.id, no: t.charter === c.id ? '' : noCharter(S, t, c.id) })),
    laws: LAWS.filter((l) => l.kind !== 'gate' || t.closed || law(t, l.id)).map((l) => ({ id: l.id, name: l.name, icon: l.icon, gives: l.gives, costs: l.costs, on: law(t, l.id), no: noLaw(S, t, l.id) })),
    room: lawRoom(S, t), awe: Math.round(awe(t)), grudge: Math.round(grudge(t)), idol: noIdol(S, t), creeds: (t.creeds ?? []).map((q) => ({ name: CREED[q].says, line: CREED[q].line })), hasIdol: t.buildings.some((b) => b.type === 'idol'),
    foes: men >= 4 ? marks(S, t).filter((o) => S.s.found.includes(o.id)).map((o) => ({ id: o.id, name: o.name, word: odds(S, t, o).word })) : [],
  };
}
export interface LegendView { renown: number; fame: { name: string; n: number; line: string }[]; ends: { id: string; name: string; icon: string; line: string; k: number; done: boolean; parts: { n: number; of: number; name: string }[] }[] }
export const legendOf = (S: Sim): LegendView => ({ renown: renown(S), fame: fame(S), ends: LEGACIES.map((l) => ({ id: l.id, name: l.name, icon: l.icon, line: l.line, k: far(S, l), done: S.s.goals.includes(l.id), parts: l.at(S).map(([n, of, name]) => ({ n, of, name })) })) });
export const lawName = (id: string) => LAW[id].name;
