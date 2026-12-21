import { it } from 'vitest';
import { soak } from './soak';
it('a mind god plays eight years without breaking anything', () => soak(13, 'mind', 'whisper'), 120000);
