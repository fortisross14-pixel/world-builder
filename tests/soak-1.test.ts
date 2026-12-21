import { it } from 'vitest';
import { soak } from './soak';
it('a god of sky plays eight years without breaking anything', () => soak(11, 'sky'), 120000);
it('a god of mind plays eight years without breaking anything', () => soak(12, 'mind'), 120000);
