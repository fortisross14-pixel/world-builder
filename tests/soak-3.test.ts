import { it } from 'vitest';
import { soak } from './soak';
it('a god of harvest plays eight years without breaking anything', () => soak(15, 'harvest'), 120000);
it('a god of sea plays eight years without breaking anything', () => soak(16, 'sea'), 120000);
