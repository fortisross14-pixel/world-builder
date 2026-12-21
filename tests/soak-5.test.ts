import { it } from 'vitest';
import { soak } from './soak';
it('a god of stone plays eight years without breaking anything', () => soak(19, 'stone'), 120000);
it('a god of faith plays eight years without breaking anything', () => soak(20, 'faith'), 120000);
