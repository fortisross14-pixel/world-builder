import { it } from 'vitest';
import { soak } from './soak';
it('a storm god plays eight years without breaking anything', () => soak(11, 'storm', 'drizzle'), 120000);
