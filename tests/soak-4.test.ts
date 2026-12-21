import { it } from 'vitest';
import { soak } from './soak';
it('a god of might plays eight years without breaking anything', () => soak(17, 'might'), 120000);
it('a god of war plays eight years without breaking anything', () => soak(18, 'war'), 120000);
