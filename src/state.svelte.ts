import type { Ask, Verdict } from './sim/requests';
import type { CrisisKind, MiracleId } from './sim/types';
import { DEFAULTS, type Meta, type Options } from './save';
import type { Answer } from './sim/realms';

export interface PersonView { kind: 'person'; id: number; name: string; line: string; god: number; faith: number[]; fear: number; traits: { name: string; line: string }[]; health: number; happy: number; sick: boolean; family: string; log: { when: string; text: string }[]; doing: string; following: boolean; need: { kind: string; text: string; tip: string; can: boolean; told: boolean } | null; talk: { label: string; ok: boolean; why: string }; reply: string; naming: { ok: boolean; why: string } | null; apostle: { do: 'preach' | 'help'; town: number; there: boolean; towns: { id: number; name: string; share: number }[] } | null }
export interface TownView { kind: 'town'; id: number; name: string; line: string; pop: number; share: number[]; happy: number; food: number; foodK: number; materials: number; moisture: number; flowing: boolean; hungry: boolean; archon: { id: number; name: string; god: number } | null; asks: { ask: Ask; v: Verdict }[]; trouble: string[]; holy: { god: number; name: string; rising: number }[]; others: { id: number; name: string; share: number }[]; marks: number[]; soldiers: number; blessed: string[]; found: boolean; realm: { id: number; name: string; crowned: boolean; color: string; law: string[] }; rulerHere: boolean; pleas: Answer[] }
export interface BeastView { kind: 'guardian'; name: string; doing: string; nature: number; last: string; wants: { name: string; k: number; good: number }[] }
export interface RealmView { id: number; name: string; color: string; crowned: boolean; towns: string[]; at: number; ruler: string; rulerId: number; rulerGod: number; faith: number; ban: string[]; share: number; friends: string; foes: string }
export interface Prayer { id: number; kind: CrisisKind; title: string; tip: string; town: string; who: string; text: string; left: number; urgent: boolean; mine: boolean }

/** What the interface shows. The game writes here a few times a second. */
export const ui = $state({
  screen: 'loading' as 'loading' | 'title' | 'play', error: '', slots: [null, null, null] as (Meta | null)[], install: false, installHow: '',
  speed: 1, essence: 0, max: 100, income: 0, level: 1, levelName: '', levelK: 0, followers: 0, pop: 0, shares: [0, 0, 0] as number[],
  gods: [] as { name: string; title: string; color: string; books: string[] }[], date: '', align: 0,
  powers: [] as { id: MiracleId; name: string; line: string; cost: number; ok: boolean }[], armed: null as MiracleId | null, aim: '' as string,
  prayers: [] as Prayer[], sel: null as PersonView | TownView | BeastView | null, sendFrom: '' as '' | Ask,
  toasts: [] as { id: number; text: string; tone: string }[], hint: '', insight: 0, devotion: 0, earned: [] as { n: number; why: string }[], apostles: 0, seats: 0, books: [] as string[], pages: [] as string[], holds: 1, nextSlot: 0, canLearn: 0, canOpen: false, book: '', realms: [] as RealmView[], war: null as { text: string; line: string } | null, levelUp: 0, goal: '',
  panel: '' as '' | 'chronicle' | 'settings' | 'help' | 'goals' | 'tome' | 'realms', chronicle: [] as { when: string; text: string; kind: string; big: boolean; i: number }[], goals: [] as { id: string; name: string; line: string; k: number; done: boolean }[],
  overlay: 0 as 0 | 1 | 2, guardian: false, guardianName: '', holding: '' as string, opts: { ...DEFAULTS } as Options, saved: true, hideHud: false,
});
