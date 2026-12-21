import { it } from 'vitest';
import { soak } from './soak';
it('a god of healing plays eight years without breaking anything', () => soak(13, 'healing'), 120000);
it('a god of crown plays eight years without breaking anything', () => soak(14, 'crown'), 120000);
