import type { Ask, Verdict } from './sim/requests';
import type { CrisisKind, Domain, MiracleId } from './sim/types';
import { DEFAULTS, type Options } from './save';

export interface PersonView { kind: 'person'; id: number; name: string; line: string; god: number; faith: number[]; fear: number; traits: { name: string; line: string }[]; health: number; happy: number; sick: boolean; family: string; log: { when: string; text: string }[]; doing: string; following: boolean }
export interface TownView { kind: 'town'; id: number; name: string; line: string; pop: number; share: number[]; happy: number; food: number; foodK: number; materials: number; moisture: number; flowing: boolean; hungry: boolean; archon: { id: number; name: string; god: number } | null; asks: { ask: Ask; v: Verdict }[]; trouble: string[]; holy: { god: number; name: string; rising: number }[]; others: { id: number; name: string; share: number }[]; blessed: string[] }
export interface BeastView { kind: 'guardian'; name: string; doing: string; nature: number; last: string; wants: { name: string; k: number; good: number }[] }
export interface Prayer { id: number; kind: CrisisKind; title: string; tip: string; town: string; who: string; text: string; left: number; urgent: boolean; mine: boolean }

/** What the interface shows. The game writes here a few times a second. */
export const ui = $state({
  screen: 'loading' as 'loading' | 'title' | 'play', error: '', canContinue: false,
  speed: 1, essence: 0, max: 100, income: 0, level: 1, levelName: '', levelK: 0, followers: 0, pop: 0, shares: [0, 0, 0] as number[],
  gods: [] as { name: string; title: string; color: string }[], domain: 'nature' as Domain, date: '', align: 0,
  powers: [] as { id: MiracleId; name: string; line: string; cost: number; ok: boolean }[], armed: null as MiracleId | null, aim: '' as string,
  prayers: [] as Prayer[], sel: null as PersonView | TownView | BeastView | null, sendFrom: false,
  toasts: [] as { id: number; text: string; tone: string }[], hint: '', offer: [] as string[], chooseSecond: false, levelUp: 0, goal: '',
  panel: '' as '' | 'chronicle' | 'settings' | 'help' | 'goals', chronicle: [] as { when: string; text: string; kind: string; big: boolean; i: number }[], goals: [] as { id: string; name: string; line: string; k: number; done: boolean }[],
  overlay: false, guardian: false, guardianName: '', holding: '' as string, opts: { ...DEFAULTS } as Options, saved: true, hideHud: false,
});
