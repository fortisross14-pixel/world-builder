import type { CrisisKind, MiracleId, TownKind, Trait } from './types';

export interface MiracleDef {
  id: MiracleId; name: string; cost: number; r: number; dur: number;
  /** One short line for the tooltip. */
  line: string;
  /** So small that distance does not matter. */
  tiny?: boolean;
  /** Aim at a whole town rather than a spot. */
  town?: boolean;
}
export const MIRACLES: Record<MiracleId, MiracleDef> = {
  drizzle: { id: 'drizzle', name: 'Light rain', cost: 5, r: 2.3, dur: 5, line: 'A small cloud. Enough for one field.', tiny: true },
  sprout: { id: 'sprout', name: 'Sprout', cost: 6, r: 1.6, dur: 2, line: 'One fig tree, already in fruit.', tiny: true },
  soothe: { id: 'soothe', name: 'Soothe', cost: 6, r: 1.1, dur: 1.5, line: 'Takes the fever from one person.', tiny: true },
  whisper: { id: 'whisper', name: 'Whisper', cost: 5, r: 1.1, dur: 1.5, line: 'One person hears you, and wonders.', tiny: true },
  stones: { id: 'stones', name: 'Raise stone', cost: 24, r: 3, dur: 2, line: 'Cut stone out of bare ground. Fourteen wood and stone.' },
  clouds: { id: 'clouds', name: 'Clear skies', cost: 6, r: 3, dur: 2, line: 'Sends the clouds away. Rain, storms and mist all end.', tiny: true },
  settle: { id: 'settle', name: 'Promised land', cost: 60, r: 9, dur: 3, line: 'Point at open land. Ten of your followers go there and found a town.' },
  hush: { id: 'hush', name: 'Hush', cost: 48, r: 9, dur: 3, line: 'Every weapon in the circle is put down. Ends a war.' },
  rain: { id: 'rain', name: 'Rain', cost: 18, r: 7.5, dur: 8, line: 'Waters fields and puts out fire.' },
  heal: { id: 'heal', name: 'Heal', cost: 20, r: 5.5, dur: 1.5, line: 'Cures everyone in the circle.' },
  bolt: { id: 'bolt', name: 'Bolt', cost: 24, r: 1.6, dur: 0.4, line: 'Destroys what it hits. Aimed at the right trouble, it saves.' },
  bloom: { id: 'bloom', name: 'Bloom', cost: 22, r: 5, dur: 3, line: 'A forest and a harvest, all at once.' },
  eden: { id: 'eden', name: 'Eden', cost: 90, r: 12, dur: 4, line: 'Doubles a town\'s harvests for 8 months.', town: true },
  ward: { id: 'ward', name: 'Ward', cost: 30, r: 9, dur: 3, line: 'Shields a town from harm for 5 months.', town: true },
  dawn: { id: 'dawn', name: 'Second Dawn', cost: 100, r: 9, dur: 4, line: 'Raises up to five of a town\'s recent dead.', town: true },
  twister: { id: 'twister', name: 'Twister', cost: 30, r: 3, dur: 9, line: 'A funnel that follows your hand.' },
  tempest: { id: 'tempest', name: 'Tempest', cost: 85, r: 8, dur: 8, line: 'A field of lightning and rain.' },
  dream: { id: 'dream', name: 'Dream', cost: 22, r: 2.6, dur: 3, line: 'Moves a few minds deeply. Nobody else sees.' },
  omen: { id: 'omen', name: 'Omen', cost: 95, r: 6, dur: 5, line: 'Your sign burns in the sky and everyone looks up.' },
  cut: { id: 'cut', name: 'Small stone', cost: 5, r: 1.6, dur: 1.5, line: 'A few cut stones, where there were none.', tiny: true },
  catch: { id: 'catch', name: 'Water and fish', cost: 5, r: 1.6, dur: 1.5, line: 'A jar of cool water or a basket of fish, whichever they need.', tiny: true },
  courage: { id: 'courage', name: 'Courage', cost: 5, r: 1.1, dur: 1.5, line: 'One frightened person stands up straight.', tiny: true },
  sign: { id: 'sign', name: 'Small sign', cost: 5, r: 1.1, dur: 2, line: 'A light above one person, and nobody holding it.', tiny: true },
  counsel: { id: 'counsel', name: 'Counsel', cost: 5, r: 1.1, dur: 1.5, line: 'One person suddenly sees what is fair.', tiny: true },
  rampart: { id: 'rampart', name: 'Raise walls', cost: 46, r: 12, dur: 3, line: 'Walls around a town for a year. Attackers hit half as hard.', town: true },
  shoal: { id: 'shoal', name: 'Great shoal', cost: 20, r: 4, dur: 3, line: 'Fish leap ashore. Sixteen food for the nearest town.' },
  mist: { id: 'mist', name: 'Sea mist', cost: 44, r: 9, dur: 5, line: 'An army on the road loses its way and goes home.' },
  militia: { id: 'militia', name: 'Raise soldiers', cost: 26, r: 8, dur: 2, line: 'Three of a town\'s faithful take up spears.', town: true },
  rally: { id: 'rally', name: 'Rally', cost: 30, r: 7, dur: 3, line: 'Every follower of yours in a battle is healed.' },
  starfall: { id: 'starfall', name: 'Call a star', cost: 95, r: 4.6, dur: 5, line: 'A star falls where you point. Nothing there survives.' },
  quake: { id: 'quake', name: 'Earthquake', cost: 52, r: 9, dur: 3, line: 'Cracks buildings, and frees a blocked spring.' },
  mountain: { id: 'mountain', name: 'Raise land', cost: 50, r: 6, dur: 3, line: 'A new hill, for ever. Not near towns or roads.' },
  valley: { id: 'valley', name: 'Sink land', cost: 50, r: 6, dur: 3, line: 'The ground drops, and the sea may come in.' },
  flood: { id: 'flood', name: 'Flood', cost: 55, r: 10, dur: 6, line: 'Drowns fires and droughts, and breaks what it meets.' },
  part: { id: 'part', name: 'Part the waters', cost: 46, r: 6, dur: 3, line: 'Dry land where there was sea, for ever.' },
  prophet: { id: 'prophet', name: 'Name a prophet', cost: 48, r: 1.2, dur: 2, line: 'One follower speaks for you, wherever they walk.' },
};
export const LEVELS = [
  { at: 0, name: 'Rumour' }, { at: 90, name: 'Local legend' }, { at: 260, name: 'Cult' }, { at: 620, name: 'Faith' },
  { at: 1300, name: 'Great god' }, { at: 2600, name: 'Beyond gods' },
];
/** Shown under the new rank. */
export const UNLOCKS = ['', 'People tell each other about you.', 'They meet at night to say your name.', 'Children are born into it.', 'Kings swear by you.', 'There is nothing above you now.'];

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
  { name: 'Korvan', title: 'the Loud', color: '#e5484d' },
  { name: 'Ilune', title: 'the Patient', color: '#2fb8a6' },
];

/** Prayers as people would text them. */
export const PRAYERS: Record<CrisisKind, { title: string; lines: string[]; tip: string }> = {
  drought: { title: 'Drought', tip: 'Bring water, stone or good advice', lines: ['Forty days without rain. The barley is dying. Does anyone hear us?', 'We carry water to the fields by hand, and it is not enough. Please.'] },
  fire: { title: 'Fire', tip: 'Water, stone or courage', lines: ['Fire! The buckets are empty. Help us!', 'It is spreading to the next house. Somebody do something!'] },
  sickness: { title: 'Sickness', tip: 'Heal, cool or feed the sick', lines: ['Half my street has the fever, and now the healer has it too.', 'My son can\'t get out of bed. No herb helps.'] },
  dry: { title: 'Dry spring', tip: 'Split the rock, or bring water', lines: ['The rocks fell and choked the spring. We have two jars left.', 'No water has come down the aqueduct since dawn.'] },
  lost: { title: 'Lost child', tip: 'Carry them home, or show the way', lines: ['{c} followed a goat into the hills and never came back. Please look.', 'Has anyone seen {c}? They went out past the fields and it is getting late.'] },
  cart: { title: 'Stranded cart', tip: 'Carry it, guide it, or send food', lines: ['The grain cart lost the road on its way to us, and the granary is empty.'] },
  downpour: { title: 'Endless rain', tip: 'Clear the skies, or save the fields', lines: ['Twenty days of rain. The seed is floating out of the ground.', 'We prayed for rain once. Please, whoever you are, stop.'] },
  meteor: { title: 'Falling star', tip: 'Catch it, strike it or raise a wall', lines: ['A star is falling. It grows larger while we watch.', 'The old men say it will strike us. They say nothing can be done.'] },
};
