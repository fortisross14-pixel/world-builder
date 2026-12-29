import type { Ask, Verdict } from './sim/requests';
import type { CrisisKind, MiracleId } from './sim/types';
import { DEFAULTS, type Meta, type Options } from './save';
import type { Answer } from './sim/realms';
import type { CityView, LegendView } from './cityview';

export interface PersonView { kind: 'person'; id: number; name: string; line: string; god: number; faith: number[]; fear: number; traits: { name: string; line: string }[]; health: number; happy: number; sick: boolean; family: string; town: { id: number; name: string }; kin: { id: number; name: string; is: string }[]; log: { when: string; text: string }[]; doing: string; following: boolean; need: { kind: string; text: string; ways: { id: string; name: string; cost: number; ok: boolean }[]; more: string[]; heard: boolean; told: boolean } | null; talk: { label: string; ok: boolean; why: string }; reply: string; naming: { ok: boolean; why: string } | null; apostle: { do: 'preach' | 'help' | 'roam'; town: number; there: boolean; towns: { id: number; name: string; share: number }[]; saint: boolean; unholy: string; won: number; gifts: { name: string; line: string }[]; offers: { id: string; name: string; line: string; ok: boolean; why: string }[] } | null }
export interface TownView { kind: 'town'; asking: { id: number; name: string; what: string; can: boolean }[]; servants: { id: number; name: string; is: string }[]; id: number; name: string; line: string; people: string; want: { name: string; k: number; state: string; gift: string; low: boolean; full: boolean; ways: string; work: string }; pop: number; share: number[]; happy: number; food: number; foodK: number; materials: number; buildings: number; moisture: number; flowing: boolean; hungry: boolean; archon: { id: number; name: string; god: number } | null; asks: { ask: Ask; v: Verdict; leaf: string }[]; city: CityView; trouble: string[]; holy: { god: number; name: string; rising: number }[]; others: { id: number; name: string; share: number }[]; marks: number[]; soldiers: number; blessed: string[]; found: boolean; realm: { id: number; name: string; crowned: boolean; color: string; law: string[] }; rulerHere: boolean; pleas: Answer[]; site: { name: string; title: string; shape: string; guests: number; line: number; relic: string; gives: string; waiting: boolean; opening: boolean; pilgrims: number; wings: { id: string; name: string; line: string; cost: number; ok: boolean; why: string; have: boolean; k?: number; wait?: number }[]; has: number; room: number } | null; craft: { name: string; k: number }; closed: boolean }
export interface Place { id: number; name: string; found: boolean; share: number; color: string; asks: number; trouble: boolean }
export interface BeastView { kind: 'guardian'; name: string; doing: string; nature: number; last: string; wants: { name: string; k: number; good: number }[] }
export interface RealmView { id: number; name: string; color: string; crowned: boolean; towns: string[]; at: number; ruler: string; rulerId: number; rulerGod: number; faith: number; ban: string[]; share: number; friends: string; foes: string }
export interface FaithTown { id: number; name: string; people: string; pop: number; share: number[]; count: number[]; buildings: number; ruler: boolean }
export interface FaithRow { id: number; name: string; color: string; people: number; most: number; present: number; holy: number; clergy: number; kings: number; firm: number }
export interface FaithView { towns: FaithTown[]; hidden: number; why: { name: string; n: number }[]; rows: FaithRow[]; none: number; past: number[][] }
export interface Prayer { id: number; kind: CrisisKind; title: string; tip: string; town: string; who: string; text: string; left: number; urgent: boolean; mine: boolean }

/** Something worth stopping for. */
export interface Happening { key: string; icon: string; title: string; text: string; tone: 'good' | 'bad'; gain?: string; next?: string; action?: string; act?: () => void; picks?: { id: string; name: string; line: string; icon: string }[]; verb?: string; later?: string; choose?: (id: string) => void; at?: [number, number, number]; dist?: number }
/** What the interface shows. The game writes here a few times a second. */
export const ui = $state({
  events: [] as Happening[], quests: [] as { id: string; icon: string; title: string; how: string; k: number; n: number; of: string }[], follow: [] as string[], legend: null as LegendView | null,
  tab: 'life' as 'life' | 'faith' | 'works' | 'rule', page: '', tray: false, purse: false, fav: [] as string[], ledger: [] as { name: string; n: number }[], renown: 0, mode: '', swap: [] as string[], picture: 2, mayWay: false, ways: [] as { id: string; done: number }[], priceK: 1,
  screen: 'loading' as 'loading' | 'title' | 'play', error: '', slots: [null, null, null] as (Meta | null)[], install: false, installHow: '',
  speed: 1, essence: 0, max: 100, income: 0, level: 1, levelName: '', levelK: 0, followers: 0, pop: 0, shares: [0, 0, 0] as number[],
  gods: [] as { name: string; title: string; color: string; books: string[] }[], date: '', align: 0,
  powers: [] as { id: MiracleId; name: string; line: string; cost: number; /** Essence a second, for miracles you hold open. */ rate: number; ok: boolean }[], armed: null as MiracleId | null, aim: '' as string,
  prayers: [] as Prayer[], sel: null as PersonView | TownView | BeastView | null, sendFrom: '' as '' | Ask,
  soul: { good: 0, warm: 0, name: '', line: '', gives: [] as string[] }, deeds: [] as { why: string; good: number; warm: number; n: number }[], rites: [] as { id: string; corner: string; name: string; line: string; no: string }[], hosts: [] as { id: number; name: string }[],
  faith: null as FaithView | null,
  toasts: [] as { id: number; text: string; tone: string }[], hint: '', insight: 0, devotion: 0, earned: [] as { n: number; why: string }[], apostles: 0, seats: 0, books: [] as string[], pages: [] as string[], holds: 1, nextSlot: 0, canLearn: 0, canOpen: false, book: '', realms: [] as RealmView[], war: null as { text: string; line: string } | null, levelUp: 0, goal: '',
  panel: '' as '' | 'chronicle' | 'settings' | 'help' | 'goals' | 'legend' | 'prayers' | 'tome' | 'realms' | 'soul' | 'faith', chronicle: [] as { when: string; text: string; kind: string; big: boolean; i: number }[], goals: [] as { id: string; name: string; line: string; k: number; done: boolean }[],
  places: [] as Place[], canHelp: 0, people: [] as { id: number; what: string; name: string; town: string; can: boolean; heard: boolean }[], wide: false, canBack: false,
  practice: false, overlay: 0 as 0 | 1 | 2, guardian: false, guardianName: '', holding: '' as string, opts: { ...DEFAULTS } as Options, saved: true, hideHud: false,
});
