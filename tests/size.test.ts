import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { bot } from './bot';
const zip = async (t: string) => (await new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()).byteLength;
it('a long game stays small on disk', async () => { const s = Sim.create({ seed: 21, name: 'Ode', color: '#fff', domain: 'storm' }), at = async () => { const j = s.save(); return [j.length, await zip(j)]; }; const a = await at(); bot(s, 60); const b = await at(); bot(s, 90); const c = await at(); console.log('bytes, squeezed', a, b, c, Object.entries(s.s).map(([k, v]) => [k, JSON.stringify(v)?.length ?? 0] as const).sort((x, y) => y[1] - x[1]).slice(0, 7).join(' | ')); expect(c[1]).toBeLessThan(160000); });
