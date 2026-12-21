import { it } from 'vitest';
import { soak } from './soak';
it('a life god plays eight years without breaking anything', () => soak(12, 'life', 'soothe'), 120000);
