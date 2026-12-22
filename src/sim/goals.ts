import { isSacred } from './layout';
import { awe } from './city';
import { holySites, seen, stage } from './holy';
import type { Sim } from './sim';
import { BOOK } from './tome';
import { MONTH, YOU, type Town } from './types';
import { apostles } from './voice';

/** One thing to aim for at a time. Early on they lead you by the hand; later you choose which way to go. */
export interface Goal { id: string; title: string; how: string; won: string; text: string; icon: string; insight: number; essence?: number; at: (sim: Sim) => [number, number] }
const mine = (sim: Sim) => sim.followers(YOU), god = (sim: Sim) => sim.s.gods[YOU], yes = (b: boolean): [number, number] => [b ? 1 : 0, 1];
const best = (sim: Sim) => Math.max(0, ...sim.s.towns.map((t) => t.share[YOU]));
const holy = (sim: Sim) => sim.s.towns.flatMap((t) => t.buildings.filter((b) => isSacred(b.type) && b.type !== 'cairn' && b.god === YOU));
const troops = (sim: Sim) => sim.s.mortals.filter((m) => m.job === 'soldier' && m.god === YOU).length;
const kept = (sim: Sim) => sim.s.realms.filter((r) => r.law.faith === YOU).reduce((n, r) => n + r.towns.length, 0);
const shut = (sim: Sim) => sim.s.towns.filter((t) => t.closed);
/** The one town all the goals of the walled garden are about: the closed one that has come furthest. */
const garden = (sim: Sim) => shut(sim).sort((a, b) => (b.craft ?? 0) + b.share[YOU] - (a.craft ?? 0) - a.share[YOU])[0] as Town | undefined;
/** And the same for a god of one great town, and for one who is feared. */
const jewel = (sim: Sim) => [...sim.s.towns].sort((a, b) => b.share[YOU] * b.pop + stage(b) * 10 + (b.charter ? 8 : 0) - a.share[YOU] * a.pop - stage(a) * 10 - (a.charter ? 8 : 0))[0];
const meek = (sim: Sim) => [...sim.s.towns].sort((a, b) => awe(b) + b.share[YOU] * 30 - awe(a) - a.share[YOU] * 30)[0];

export const START: Goal[] = [
  { id: 'find', icon: 'map', title: 'Find a town', how: 'Fly close to any town on the planet', won: 'You have found people', text: 'They have never heard of any god. Look for golden sparks: each one is somebody you could help.', insight: 1, at: (s) => yes(s.s.found.length > 0) },
  { id: 'convert', icon: 'people', title: 'Convert a person', how: 'Help somebody with golden sparks around them', won: 'Somebody believes in you', text: 'Your first follower. Followers give you essence every month, and essence pays for miracles.', insight: 2, at: (s) => yes(mine(s) > 0) },
  { id: 'prophet', icon: 'prophet', title: 'Name your first prophet', how: 'Click a follower, then name them your prophet', won: 'You have a prophet', text: 'Your prophet goes where you send them and speaks for you. Click them to choose a town.', insight: 1, at: (s) => yes(apostles(s).length > 0) },
  { id: 'page', icon: 'book', title: 'Learn something new', how: 'Open the Tome and spend insight on a page', won: 'You have grown', text: 'Every page is a new miracle or a lasting blessing. Insight comes from goals and from new ways of helping.', insight: 1, at: (s) => yes(god(s).pages.length > 1) },
  { id: 'six', icon: 'people', title: 'Gather six followers', how: 'Keep helping, and let your prophet speak', won: 'Six people pray to you', text: 'That is enough to hold a second tome. Choose well: a tome is for ever.', insight: 1, at: (s) => [Math.max(mine(s), god(s).peak >= 6 ? 6 : 0), 6] },
  { id: 'tome', icon: 'book', title: 'Open a second tome', how: 'Open the Tome and choose one more', won: 'A second tome is yours', text: 'You can now help with troubles you could not touch before.', insight: 2, at: (s) => [Math.min(2, god(s).books.length), 2] },
  { id: 'build', icon: 'shrine', title: 'Have a shrine built', how: 'Click the town where most people follow you, and ask for a shrine', won: 'The walls are up', text: 'It is only stone so far. Now decide what will be kept inside. Every holy object does something different.', insight: 1, at: (s) => yes(holy(s).some((b) => b.progress >= 1)) },
  { id: 'open', icon: 'temple', title: 'Open your shrine', how: 'Choose a holy object for it. The town will carry it inside', won: 'Your first shrine is open', text: 'Your reach is wider now, you can store more essence, and a priest will look after it.', insight: 3, essence: 10, at: (s) => yes(holy(s).some((b) => b.progress >= 1 && b.open !== false)) },
  { id: 'answer', icon: 'rain', title: 'Answer a town\'s prayer', how: 'Red and blue cards on the left are whole towns asking for help', won: 'A whole town was watching', text: 'Answering a town moves more hearts than anything else you can do.', insight: 2, at: (s) => yes((s.s.prayers ?? 0) > 0) },
  { id: 'city', icon: 'crown', title: 'Convert your first town', how: 'More than half of one town must follow you', won: 'A town is yours', text: 'You are its god now. It will build greater things for you, and its children grow up believing.', insight: 4, essence: 10, at: (s) => [best(s) > 0.5 ? 51 : Math.min(50, Math.floor(best(s) * 100)), 51] },
  { id: 'spread', icon: 'mission', title: 'Be known in three towns', how: 'Send prophets to towns that do not know you', won: 'Your name travels', text: 'People who have never met now say the same prayer.', insight: 3, at: (s) => [Math.min(3, s.s.towns.filter((t) => t.followers[YOU] >= 3).length), 3] },
  { id: 'deep', icon: 'omen', title: 'Open an advanced tome', how: 'Learn four pages of a basic tome, and its partner opens', won: 'You hold deeper power', text: 'An advanced tome also has a gift for your prophets. Click one of them to give it.', insight: 3, at: (s) => yes(god(s).books.some((b) => BOOK[b].from)) },
];
export interface Way { id: string; name: string; icon: string; line: string; tomes: string; goals: Goal[] }
/** Advisers, each with a different idea of what a god should be. They only point: listening to one changes nothing else, and every deed counts whoever asked for it. */
export const WAYS_ON: Way[] = [
  { id: 'pilgrims', name: 'The great temple', icon: 'grand', line: 'One holy place so great that the whole world walks to it.', tomes: 'Faith, Temples', goals: [
    { id: 'p1', icon: 'temple', title: 'Raise a temple', how: 'Learn Temples, then ask a town that follows you', won: 'A temple stands', text: 'It has room for four wings. Each one does something different.', insight: 4, at: (s) => yes(holy(s).some((b) => b.type !== 'shrine' && b.progress >= 1)) },
    { id: 'p2', icon: 'stones', title: 'Build three wings', how: 'Click the town and choose wings for its temple', won: 'It no longer looks like the others', text: 'People have started to talk about it on the road.', insight: 4, at: (s) => [Math.min(3, Math.max(0, ...holy(s).map((b) => b.parts?.length ?? 0))), 3] },
    { id: 'p3', icon: 'mission', title: 'Welcome 15 pilgrims', how: 'A gate, a pool and the Pilgrims page bring more of them', won: 'They come from everywhere', text: 'Each one brings essence, and most go home believing.', insight: 5, at: (s) => [Math.min(15, s.s.pilgrims ?? 0), 15] },
    { id: 'p4', icon: 'grand', title: 'Raise a grand temple', how: 'Learn Grand temples, and win six in ten people of the town', won: 'There is nothing like it on the planet', text: 'It has room for six wings. No two grand temples need look the same.', insight: 6, at: (s) => yes(holy(s).some((b) => (b.type === 'grand' || b.type === 'wonder') && b.progress >= 1)) },
    { id: 'p5', icon: 'wonder', title: 'Six wings, and 30 different pilgrims', how: 'All in one place. A prophet with the lantern helps', won: 'The heart of the world', text: 'Every road on the planet leads to your door.', insight: 12, essence: 40, at: (s) => [Math.max(0, ...holySites(s).map(({ t, b }) => Math.min(6, b.parts?.length ?? 0) + Math.min(30, seen(t)))), 36] },
  ] },
  { id: 'war', name: 'The holy war', icon: 'crusade', line: 'Soldiers who carry your name, until every town carries it too.', tomes: 'War, Conquest', goals: [
    { id: 'w1', icon: 'militia', title: 'Raise six soldiers', how: 'Learn Raise soldiers in the tome of War', won: 'They have sworn to you', text: 'Soldiers train in the town where you raised them. The tome of Conquest lets you send them out.', insight: 4, at: (s) => [Math.min(6, troops(s)), 6] },
    { id: 'w2', icon: 'bless', title: 'Raise twelve soldiers', how: 'A guard house or the Sacred armoury makes room for more', won: 'This is an army', text: 'A prophet with the sword of heaven makes them stronger still.', insight: 4, at: (s) => [Math.min(12, troops(s)), 12] },
    { id: 'w3', icon: 'crusade', title: 'Win a battle', how: 'Send an army from a town of yours, or defend one', won: 'The field is yours', text: 'The other towns have heard. Some of them are afraid.', insight: 5, at: (s) => yes((s.s.battles ?? 0) > 0) },
    { id: 'w4', icon: 'crown', title: 'Three towns under your law', how: 'In one realm or several. Take them, or win over their rulers', won: 'An empire of faith', text: 'Your law reaches further than your voice.', insight: 6, at: (s) => [Math.min(3, kept(s)), 3] },
    { id: 'w5', icon: 'union', title: 'Most of the world under your law', how: 'Four towns in every five, in one realm or several', won: 'One world, one god', text: 'There is hardly anybody left to fight.', insight: 12, essence: 40, at: (s) => { const n = Math.ceil(s.s.towns.length * 0.8); return [Math.min(n, kept(s)), n]; } },
  ] },
  { id: 'quiet', name: 'The walled garden', icon: 'rampart', line: 'One loyal town that needs nobody, and learns what nobody else knows.', tomes: 'Stone, Harvest, Faith', goals: [
    { id: 'q1', icon: 'rampart', title: 'Close the gates of a town', how: 'Six in ten people there must follow you, and it needs an open shrine', won: 'The gates are shut', text: 'Traders, pilgrims and settlers stay outside, and other gods are barely heard. Faith does not fade, and people have time to learn.', insight: 4, at: (s) => yes(shut(s).length > 0) },
    { id: 'q2', icon: 'people', title: 'Nine in ten follow you', how: 'Finish what you started inside the walls', won: 'They speak with one voice', text: 'There is hardly anybody left to convince.', insight: 4, at: (s) => [Math.min(90, Math.floor(100 * (garden(s)?.share[YOU] ?? 0))), 90] },
    { id: 'q3', icon: 'book', title: 'A learned town', how: 'Keep the gates closed and the people happy and fed', won: 'They read the stars for pleasure', text: 'They make a quarter more of everything, and defend themselves better.', insight: 5, at: (s) => [Math.min(2, garden(s) ? stage(garden(s)!) : 0), 2] },
    { id: 'q6', icon: 'hush', title: 'Three quiet years', how: 'Keep the gates closed for 36 months', won: 'The world has stopped knocking', text: 'Inside, nobody misses it.', insight: 5, at: (s) => [Math.min(36, Math.floor((s.s.t - (garden(s)?.shutAt ?? s.s.t)) / MONTH)), 36] },
    { id: 'q4', icon: 'bless', title: 'Hold out against an attack', how: 'Walls, soldiers and a Fortress charter help', won: 'They could not get in', text: 'The walls held, and so did the people behind them.', insight: 6, at: (s) => yes(shut(s).some((t) => (t.stood ?? 0) > 0)) },
    { id: 'q5', icon: 'eden', title: 'A golden age', how: 'Keep the town happy, fed and closed', won: 'The city of light', text: 'The rest of the world tells stories about it, and not all of them are believed.', insight: 12, essence: 40, at: (s) => [Math.min(3, garden(s) ? stage(garden(s)!) : 0), 3] },
  ] },
  { id: 'word', name: 'The living word', icon: 'prophet', line: 'No walls and no spears. Only people, and what they carry from town to town.', tomes: 'Mind, Prophecy', goals: [
    { id: 'v1', icon: 'prophet', title: 'Keep three prophets', how: 'You may name another for every 15 followers', won: 'Three voices, one message', text: 'Send each of them somewhere different.', insight: 4, at: (s) => [Math.min(3, apostles(s).length), 3] },
    { id: 'v2', icon: 'omen', title: 'Give a prophet a gift', how: 'Click a prophet. Every advanced tome holds one gift', won: 'They can do what others cannot', text: 'Wherever they stay, their gift works.', insight: 4, at: (s) => yes(apostles(s).some((m) => m.gifts?.length)) },
    { id: 'v3', icon: 'sign', title: 'Name a prophet holy', how: 'One who has won over eight people can be named holy', won: 'People touch the hem of their robe', text: 'Their gifts are twice as strong, and there is room for a second.', insight: 5, at: (s) => yes(apostles(s).some((m) => m.saint) || (s.s.saints ?? 0) > 0) },
    { id: 'v4', icon: 'mission', title: 'Ten followers in five towns', how: 'Keep your prophets moving', won: 'Every road knows your name', text: 'There is no town left that has not heard.', insight: 6, at: (s) => [Math.min(5, s.s.towns.filter((t) => t.followers[YOU] >= 10).length), 5] },
    { id: 'v5', icon: 'dawn', title: 'Three holy prophets', how: 'Give the newer ones time to win people over', won: 'The age of saints', text: 'Their names will be remembered longer than the names of kings.', insight: 12, essence: 40, at: (s) => [Math.min(3, apostles(s).filter((m) => m.saint).length), 3] },
  ] },
  { id: 'city', name: 'The great city', icon: 'crown', line: 'One town with open gates, and everything a town could want.', tomes: 'Harvest, Healing, Stone', goals: [
    { id: 'c1', icon: 'edict', title: 'Give a town a charter', how: 'Half of it must follow you, and it needs an open shrine', won: 'It knows what it wants to be', text: 'A charter changes how the whole town lives. You can choose another after two years.', insight: 4, at: (s) => yes(s.s.towns.some((t) => t.charter)) },
    { id: 'c2', icon: 'book', title: 'Give it two laws', how: 'Click the town, then Politics. Some laws need love, others fear', won: 'They live by your word', text: 'Every law has a price. Take one back whenever you like.', insight: 4, at: (s) => [Math.min(2, Math.max(0, ...s.s.towns.map((t) => t.laws?.length ?? 0))), 2] },
    { id: 'c3', icon: 'people', title: 'A town of 40 people', how: 'Food, homes and happiness bring children and settlers', won: 'You can hear it from the hills', text: 'Streets that were empty are full of voices.', insight: 5, at: (s) => [Math.min(40, Math.max(0, ...s.s.towns.filter((t) => t.share[YOU] > 0.5).map((t) => t.pop))), 40] },
    { id: 'c4', icon: 'academy', title: 'A learned town', how: 'An Academy charter and an open school are fastest', won: 'They argue about the stars', text: 'They make a quarter more of everything.', insight: 6, at: (s) => [jewel(s).share[YOU] > 0.5 ? Math.min(2, stage(jewel(s))) : 0, 2] },
    { id: 'c5', icon: 'eden', title: 'A golden age', how: 'Keep the town happy, fed and learning', won: 'The first city of the world', text: 'People walk for days, only to see it lit up at night.', insight: 12, essence: 40, at: (s) => [jewel(s).share[YOU] > 0.5 ? Math.min(3, stage(jewel(s))) : 0, 3] },
  ] },
  { id: 'dread', name: 'The feared god', icon: 'scales', line: 'They obey. It holds together. Nobody looks up.', tomes: 'Sky, Tempest, War', goals: [
    { id: 'd1', icon: 'bolt', title: 'Make a town fear you', how: 'Thunder does it. Nobody has to be hurt', won: 'They lower their eyes', text: 'Fear counts as faith, but it fades unless something keeps it alive.', insight: 4, at: (s) => [Math.min(20, Math.floor(awe(meek(s)))), 20] },
    { id: 'd2', icon: 'watch', title: 'Raise a watching statue', how: 'Click the town, then Works', won: 'It never blinks', text: 'Fear no longer fades away in this town.', insight: 4, at: (s) => yes(s.s.towns.some((t) => s.has(t, 'idol'))) },
    { id: 'd3', icon: 'grand', title: 'Rule by fear', how: 'Give a law of fear: tribute, works for the god, or the temple watch', won: 'They do as they are told', text: 'Watch their resentment. The just law heals it, if you are good.', insight: 5, at: (s) => yes(s.s.towns.some((t) => t.laws?.some((l) => ['tribute', 'labour', 'watch', 'just'].includes(l)))) },
    { id: 'd4', icon: 'hush', title: 'A year without unrest', how: 'Six in ten follow you, fear at 30 or more, and little resentment', won: 'It is very quiet here', text: 'Even other gods lower their voices.', insight: 6, at: (s) => [Math.min(12, Math.floor((s.s.t - Math.min(s.s.t, ...s.s.towns.map((t) => t.calm ?? s.s.t))) / MONTH)), 12] },
    { id: 'd5', icon: 'scales', title: 'Nobody disobeys', how: 'Eight in ten follow you in one town, with fear at 45', won: 'One look is enough', text: 'You have not raised your voice in years.', insight: 12, essence: 40, at: (s) => [Math.min(45, Math.floor(awe(meek(s)))) + Math.min(80, Math.floor(meek(s).share[YOU] * 100)), 125] },
  ] },
];
export const WAY = Object.fromEntries(WAYS_ON.map((w) => [w.id, w]));
const done = (sim: Sim, id: string) => (sim.s.steps ??= []).includes(id);
/** What to aim for now: the next first step, and the next goal of each adviser you listen to. */
export function goalsNow(sim: Sim): Goal[] { const first = START.find((g) => !done(sim, g.id)), rest = (sim.s.ways ?? []).map((w) => WAY[w]?.goals.find((g) => !done(sim, g.id))); return [first, ...rest].filter((g): g is Goal => !!g); }
export const goalNow = (sim: Sim): Goal | null => goalsNow(sim)[0] ?? null;
/** Advisers come as soon as somebody believes in you. */
export const mayChoose = (sim: Sim) => done(sim, 'convert');
export const LISTEN = 2;
/** Listen to an adviser, or stop. Two at a time; a third takes the place of the one you have heard longest. */
export function follow(sim: Sim, id: string): boolean {
  if (!WAY[id] || !mayChoose(sim)) return false; const ways = (sim.s.ways ??= []); if (ways.includes(id)) { sim.s.ways = ways.filter((w) => w !== id); return true; }
  sim.s.ways = [...ways, id].slice(-LISTEN); return true;
}
const met = (sim: Sim, g: Goal) => { const [a, b] = g.at(sim); return a >= b; };
export function stepGoals(sim: Sim) {
  const s = sim.s; if (s.t < (s.stepAt ?? 0)) return; // Everything counts whenever it happens, in any order and whoever asked for it. One at a time, so each can be enjoyed.
  const g = [...goalsNow(sim), ...START, ...WAYS_ON.flatMap((w) => w.goals)].find((q) => !done(sim, q.id) && met(sim, q)); if (!g) return; const chosen = goalsNow(sim).includes(g) || START.includes(g); s.steps!.push(g.id); s.stepAt = s.t + 7;
  sim.wisdom(g.insight, null, g.won); if (g.essence) god(sim).essence += g.essence; sim.tell(`${g.won}.`, 'you', null, true); sim.emit({ e: 'step', id: g.id, quiet: !chosen }); if (g.id === 'open' && !s.ways?.length) sim.emit({ e: 'crossroads' });
}
/** An older world starts wherever it already is. */
export function catchUp(sim: Sim) { const s = sim.s; if (!s.ways) s.ways = s.way ? [s.way] : []; if (s.steps) return; s.steps = []; for (const g of START) { const [a, b] = g.at(sim); if (a < b && g.id !== 'answer') break; s.steps.push(g.id); } }
export const GOAL: Record<string, Goal> = Object.fromEntries([...START, ...WAYS_ON.flatMap((w) => w.goals)].map((g) => [g.id, g]));
