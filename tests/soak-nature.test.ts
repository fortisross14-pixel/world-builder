import { it } from 'vitest';
import { soak } from './soak';
it('a nature god plays eight years without breaking anything', () => soak(14, 'nature', 'touch'), 120000);
