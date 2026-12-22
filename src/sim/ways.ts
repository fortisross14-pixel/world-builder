import type { CrisisKind, NeedKind } from './types';

/**
 * What really helps with each trouble, and nothing else: water puts out fire, stone does not.
 * Every trouble has two to five answers. Keys are the first page of each basic tome, plus a few others;
 * stronger miracles of the same kind stand in for the small one. The text ends a sentence that starts with a name.
 */
export const LIKE: Record<string, string> = { rain: 'drizzle', bloom: 'sprout', heal: 'soothe', dream: 'whisper', stones: 'cut', omen: 'sign' };
export const WAYS: Record<NeedKind, Record<string, string>> = {
  parched: { drizzle: 'has rain on a dry field', sprout: 'wakes to green shoots in a dry field', cut: 'finds a stone channel that brings water to the field' },
  thirst: { drizzle: 'drinks the rain out of cupped hands', catch: 'finds a jar of cool water in the sand', touch: 'is carried to the town square and drinks', whisper: 'walks to water, led by a voice' },
  bread: { sprout: 'finds figs growing by the door', catch: 'finds wet fish on the step', counsel: 'asks the neighbours at last, and they share' },
  ill: { soothe: 'rises from a fever', sprout: 'finds the right herb growing by the bed', touch: 'is carried to the healer in time' },
  grief: { whisper: 'is comforted by a voice', soothe: 'sleeps the whole night, for the first time in months', sign: 'sees a light in the second cup' },
  stray: { touch: 'is carried home through the air', whisper: 'walks home, led by a voice', sign: 'follows a light all the way home', soothe: 'stands up on a mended ankle, and walks home' },
  timber: { grip: 'has what it takes for a new roof', cut: 'finds cut stone for a new roof', sprout: 'cuts new beams from a tree that was not there', counsel: 'asks for help, and the whole street comes' },
  blaze: { drizzle: 'sees the rain fall on one roof only', catch: 'finds full jars standing in a row', touch: 'is lifted out of a burning house', courage: 'goes in and beats the fire out' },
  soaked: { clouds: 'sees the clouds open over one field', cut: 'finds a stone drain where the water stood' },
  wolves: { cut: 'sees a stone fall out of the sky and kill the wolf', bolt: 'sees lightning strike the wolf dead', courage: 'shouts, and the wolf runs', touch: 'is lifted clear of the wolf', grip: 'sees a rock crush the wolf' },
  afraid: { courage: 'is not afraid any more', sign: 'sees a light keep watch at the door', whisper: 'hears a voice, and stands firm' },
  asking: { sign: 'saw a light with nobody holding it', whisper: 'asked if anyone was there, and was answered', touch: 'was lifted off the ground, and laughed', bolt: 'asked for a sign, and will not ask again' },
  quarrel: { counsel: 'settles an old quarrel', whisper: 'hears what the other never dared to say', cut: 'finds the boundary stone back in its place' },
  goat: { whisper: 'finds the lost goat, just where a voice said', sign: 'follows a light, and there is the goat', touch: 'sees the goat from up in the air' },
  well: { cut: 'finds the well lined in stone, and full', catch: 'sees water rise in the ninth hole', bolt: 'sees lightning split the rock, and water come' },
  choice: { counsel: 'makes up their mind at last', whisper: 'asked the air what to do, and the air answered', sign: 'follows a light, and knows', courage: 'dares to choose' },
};
/** What you can do about a whole town's trouble, and how much of it one use settles. What works by itself, such as rain on fire, is not listed. */
export const TOWN_WAYS: Record<Exclude<CrisisKind, 'want'>, Record<string, number>> = {
  drought: { drizzle: 0.25, sprout: 0.2, bloom: 0.55 },
  fire: { catch: 0.35, courage: 0.35, militia: 1 },
  sickness: { sprout: 0.25, bloom: 0.5 },
  dry: { cut: 0.35, stones: 1, catch: 0.3 },
  lost: { whisper: 1, dream: 1, sign: 1 },
  cart: { counsel: 1, courage: 0.5, whisper: 0.5 },
  downpour: { clouds: 1, cut: 0.3, stones: 0.7 },
  meteor: { bolt: 0.5, ward: 1, tempest: 1 },
};
/** What each way looks like to the person it is offered to: a verb for the button. */
export const HOW: Record<string, string> = { touch: 'Carry them', drizzle: 'Rain', catch: 'Water or fish', sprout: 'Fig tree', cut: 'Cut stone', soothe: 'Soothe', whisper: 'Whisper', courage: 'Courage', sign: 'A sign', counsel: 'Counsel', bolt: 'Lightning', grip: 'Tree or rock', clouds: 'Clear skies' };
export const ofKind = (id: string) => LIKE[id] ?? id;
