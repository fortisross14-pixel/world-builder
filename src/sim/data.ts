import type { CrisisKind, Domain, MiracleId, TownKind, Trait } from './types';

export interface MiracleDef {
  id: MiracleId; name: string; domain: Domain | null; tier: 1 | 2; cost: number; r: number; dur: number;
  /** One short line for the tooltip. */
  line: string;
  /** Aim at a whole town rather than a spot. */
  town?: boolean;
}
export const MIRACLES: Record<MiracleId, MiracleDef> = {
  rain: { id: 'rain', name: 'Rain', domain: null, tier: 1, cost: 18, r: 7.5, dur: 8, line: 'Waters fields and puts out fire.' },
  heal: { id: 'heal', name: 'Heal', domain: null, tier: 1, cost: 20, r: 5.5, dur: 1.5, line: 'Cures everyone in the circle.' },
  bolt: { id: 'bolt', name: 'Bolt', domain: null, tier: 1, cost: 24, r: 1.6, dur: 0.4, line: 'Destroys what it hits. Splits rock to free a dry spring.' },
  bloom: { id: 'bloom', name: 'Bloom', domain: 'nature', tier: 1, cost: 22, r: 5, dur: 3, line: 'A forest and a harvest, all at once.' },
  eden: { id: 'eden', name: 'Eden', domain: 'nature', tier: 2, cost: 90, r: 12, dur: 4, line: 'Doubles a town\'s harvests for 8 months.', town: true },
  ward: { id: 'ward', name: 'Ward', domain: 'life', tier: 1, cost: 30, r: 9, dur: 3, line: 'Shields a town from harm for 5 months.', town: true },
  dawn: { id: 'dawn', name: 'Second Dawn', domain: 'life', tier: 2, cost: 100, r: 9, dur: 4, line: 'Raises up to five of a town\'s recent dead.', town: true },
  twister: { id: 'twister', name: 'Twister', domain: 'storm', tier: 1, cost: 30, r: 3, dur: 9, line: 'A funnel that follows your hand.' },
  tempest: { id: 'tempest', name: 'Tempest', domain: 'storm', tier: 2, cost: 85, r: 8, dur: 8, line: 'A field of lightning and rain.' },
  dream: { id: 'dream', name: 'Dream', domain: 'mind', tier: 1, cost: 22, r: 2.6, dur: 3, line: 'Moves a few minds deeply. Nobody else sees.' },
  omen: { id: 'omen', name: 'Omen', domain: 'mind', tier: 2, cost: 95, r: 6, dur: 5, line: 'Your sign burns in the sky and everyone looks up.' },
};
export const DOMAINS: Record<Domain, { name: string; line: string; powers: [MiracleId, MiracleId] }> = {
  nature: { name: 'Nature', line: 'Forests and harvests answer to you.', powers: ['bloom', 'eden'] },
  life: { name: 'Life', line: 'You shield the living and wake the dead.', powers: ['ward', 'dawn'] },
  storm: { name: 'Storm', line: 'Wind and lightning do as they are told.', powers: ['twister', 'tempest'] },
  mind: { name: 'Mind', line: 'You speak in dreams, and write on the sky.', powers: ['dream', 'omen'] },
};
export const LEVELS = [
  { at: 0, name: 'Rumour' }, { at: 90, name: 'Local legend' }, { at: 260, name: 'Cult' }, { at: 620, name: 'Faith' },
  { at: 1300, name: 'Great god' }, { at: 2600, name: 'Beyond gods' },
];
/** What each level brings, for the level-up card. */
export const UNLOCKS = ['', 'Towns will now build you temples.', 'Your Guardian wakes. Your second miracle is ready.', 'Choose a second domain. Grand temples unlock.', 'Your second domain is complete.', 'There is nothing above you now.'];

export const TEACHINGS: Record<string, { name: string; gives: string; costs: string }> = {
  word: { name: 'Spread the word', gives: 'Rumour is 60% stronger', costs: 'Faith fades a third faster' },
  keep: { name: 'Keep the faith', gives: 'Faith fades half as fast', costs: 'New hearts are 15% harder to win' },
  dread: { name: 'Tremble', gives: 'Fear lasts twice as long and pays more essence', costs: 'Kindness moves people 15% less' },
  fruitful: { name: 'Be fruitful', gives: 'Followers have far more children', costs: 'Their towns eat a tenth more' },
  build: { name: 'Build for the ages', gives: 'Holy places cost 40% less', costs: 'You hold 30 less essence' },
  altars: { name: 'Every altar is mine', gives: 'People who half believe pay essence too', costs: 'Faith at your altars settles lower' },
  mercy: { name: 'Mercy first', gives: 'Answered prayers move people half again as much', costs: 'Bolts and storms cost 60% more' },
  work: { name: 'Work is prayer', gives: 'Followers farm, forge and build a third faster', costs: 'Worship pays less essence' },
};

export const TOWNS: { name: string; kind: TownKind }[] = [
  { name: 'Lykaia', kind: 'farm' }, { name: 'Halia', kind: 'port' }, { name: 'Korinda', kind: 'smiths' },
  { name: 'Selenos', kind: 'scholars' }, { name: 'Tarsippe', kind: 'market' },
];
export const KIND_LABEL: Record<TownKind, string> = { farm: 'Farm town', port: 'Harbour town', smiths: 'Town of smiths', scholars: 'Town of scholars', market: 'Crossroads town' };

export const FIRST = ('Aldric Myra Iason Petra Doros Lyra Oskan Wrenna Mattias Ione Kleon Ada Hektor Nerissa Felix Iris Emil Sanna Rhea Leto Lucan Amara Darius Elpis Bram Zoe Idas Maren ' +
  'Pavlos Thea Omiros Kleio Anton Nadia Silas Rhoda Kyros Dalia Markos Phaedra Theon Imina Rolan Lena Hesper Juno Viktor Maia Cyrus Kallia Nikon Asha Brutus Hanna Ivo Selma Damon Orla Milo Kora').split(' ');
export const LAST = 'Argyros Halcyon Okean Lindos Marathe Kosta Varro Quillon Osiras Bronte Satyra Maro Haddas Pikros Rhodes Kastell Dunnos Ionides Strabo Falko Nairos Bellos Orten Vossos Kaias Thorne Vitrus'.split(' ');
export const TRAITS: Trait[] = ['devout', 'skeptic', 'timid', 'brave', 'loyal', 'curious', 'kind', 'restless'];
export const TRAIT_LINE: Record<Trait, string> = {
  devout: 'Faith comes easily', skeptic: 'Hard to impress', timid: 'Quick to fear', brave: 'Hard to frighten',
  loyal: 'Slow to change gods', curious: 'Easily moved by something new', kind: 'Shares good news', restless: 'Likely to move away',
};

export const RIVALS = [
  { name: 'Korvan', title: 'the Loud', color: '#e5484d', domain: 'storm' as Domain },
  { name: 'Ilune', title: 'the Patient', color: '#2fb8a6', domain: 'life' as Domain },
];

/** Prayers as people would text them. */
export const PRAYERS: Record<CrisisKind, { title: string; lines: string[]; tip: string }> = {
  drought: { title: 'Drought', tip: 'Rain ends it', lines: ['Forty days without rain. The barley is dying. Does anyone hear us?', 'We carry water to the fields by hand, and it is not enough. Please.'] },
  fire: { title: 'Fire', tip: 'Rain puts it out', lines: ['Fire! The buckets are empty. Help us!', 'It is spreading to the next house. Somebody do something!'] },
  sickness: { title: 'Sickness', tip: 'Heal the sick', lines: ['Half my street has the fever, and now the healer has it too.', 'My son can\'t get out of bed. No herb helps.'] },
  dry: { title: 'Dry spring', tip: 'A bolt splits the rock', lines: ['The rocks fell and choked the spring. We have two jars left.', 'No water has come down the aqueduct since dawn.'] },
  lost: { title: 'Lost child', tip: 'Find them and carry them home', lines: ['{c} followed a goat into the hills and never came back. Please look.', 'Has anyone seen {c}? They went out past the fields and it is getting late.'] },
  cart: { title: 'Stranded cart', tip: 'Lift it out and drop it in town', lines: ['The grain cart lost the road on its way to us, and the granary is empty.'] },
  meteor: { title: 'Falling star', tip: 'Catch it. Throw it away', lines: ['A star is falling. It grows larger while we watch.', 'The old men say it will strike us. They say nothing can be done.'] },
};
