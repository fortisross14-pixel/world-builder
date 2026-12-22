<script lang="ts">
  import { ui } from '../state.svelte';
  import type { Game } from '../game';
  let { game }: { game: Game } = $props();
  const f = $derived(ui.faith), me = $derived(f?.rows[0]), pc = (v: number) => `${Math.round(v * 100)}%`;
  const top = $derived(Math.max(1, ...(f?.why ?? []).map((w) => w.n)));
  const W = 960, H = 190, L = 40, B = 26;
  const past = $derived(f?.past ?? []), last = $derived(Math.max(1, past[past.length - 1]?.[0] ?? 1)), first = $derived(past[0]?.[0] ?? 0);
  const step = $derived.by(() => { const m = Math.max(10, ...past.flatMap((q) => q.slice(1, 4))); return [5, 10, 20, 50, 100, 200, 500].find((s) => m / s <= 4) ?? 1000; });
  const high = $derived(Math.ceil(Math.max(10, ...past.flatMap((q) => q.slice(1, 4))) / step) * step);
  const X = (m: number) => L + ((m - first) / Math.max(1, last - first)) * (W - L - 90), Y = (v: number) => 8 + (1 - v / high) * (H - B - 8);
  const years = $derived.by(() => { const n = (last - first) / 12, by = [1, 2, 5, 10, 20, 50].find((k) => n / k <= 9) ?? 100, out: number[] = []; for (let y = Math.ceil(first / 12 / by) * by; y * 12 <= last; y += by) out.push(y); return out; });
  // End names are pushed apart so two gods with equal followings can both be read.
  const ends = $derived.by(() => { const q = past[past.length - 1]; if (!q || !f) return []; const e = f.rows.map((r) => ({ r, y: Y(q[r.id + 1]) })).sort((a, b) => a.y - b.y); for (let i = 1; i < e.length; i++) e[i].y = Math.max(e[i].y, e[i - 1].y + 19); const over = e.length ? e[e.length - 1].y - (H - B) : 0; if (over > 0) e.forEach((k) => (k.y -= over)); return e; });
  let at = $state(-1); const now = $derived(past[at]);
  function move(e: PointerEvent) { const b = (e.currentTarget as SVGElement).getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W; let k = 0; past.forEach((q, i) => { if (Math.abs(X(q[0]) - x) < Math.abs(X(past[k][0]) - x)) k = i; }); at = k; }
</script>
{#if f && me}
<div class="head"><p><b>{me.people}</b> of {ui.pop} people follow you</p><p><b>{me.most}</b> of {f.towns.length + f.hidden} towns are mostly yours</p><p><b>{Math.round(me.firm)}%</b> how firmly they believe</p></div>
<h2>Towns</h2>
<table class="towns"><thead><tr><th>Town</th><th class="n">People</th><th class="n">Yours</th><th class="w">Who they follow</th><th class="n">Buildings</th></tr></thead><tbody>
  {#each f.towns as t (t.id)}<tr>
    <td><button onclick={() => { ui.panel = ''; game.selectTown(t.id); game.fly(game.sim.planet.sites[t.id].c, 24); }}>{t.name}</button>{#if t.share[0] > 0.5}<em>Converted</em>{/if}<small>{t.people}</small>{#if t.ruler}<small>Its leader is yours</small>{/if}</td>
    <td class="n">{t.pop}</td><td class="n"><b>{t.count[0]}</b> <small>{pc(t.share[0])}</small></td>
    <td class="w"><span class="stack" role="img" aria-label={f.rows.map((r) => `${r.name} ${t.count[r.id]}`).join(', ')} title={f.rows.map((r) => `${r.name} ${t.count[r.id]}`).join(', ') + `, no god ${t.pop - t.count.reduce((a, b) => a + b, 0)}`}>{#each f.rows as r (r.id)}{#if t.share[r.id] > 0}<i style:width={pc(t.share[r.id])} style:background={r.color}></i>{/if}{/each}</span></td>
    <td class="n">{t.buildings}</td></tr>{:else}<tr><td colspan="5">You have not found a town yet</td></tr>{/each}
</tbody></table>
<p class="key">{#each f.rows as r (r.id)}<span><i style:background={r.color}></i>{r.name}</span>{/each}<span><i class="no"></i>No god</span>{#if f.hidden}<span class="hid">{f.hidden} {f.hidden === 1 ? 'town' : 'towns'} still to find</span>{/if}</p>
<div class="two">
  <section><h2>Why they follow you</h2>{#each f.why as w (w.name)}<div class="why" title="{w.n} of {me.people} followers"><span>{w.name}</span><span class="track"><i style:width="{(w.n / top) * 100}%"></i><b>{w.n}</b></span></div>{:else}<p class="soft">Nobody follows you yet</p>{/each}</section>
  <section><h2>The faiths compared</h2><p class="mode">The other gods play {ui.mode ?? 'fair'}</p><table><thead><tr><th></th>{#each f.rows as r (r.id)}<th class="n"><i style:background={r.color}></i>{r.id ? r.name : 'You'}</th>{/each}</tr></thead><tbody>
    {#each [['Followers', 'people'], ['Towns mostly theirs', 'most'], ['Towns with a follower', 'present'], ['Holy places', 'holy'], ['Priests and prophets', 'clergy'], ['Realms with this faith', 'kings']] as [n, k]}{@const best = Math.max(...f.rows.map((r) => r[k as 'people']))}<tr><td>{n}</td>{#each f.rows as r (r.id)}<td class="n">{#if best && r[k as 'people'] === best}<b>{r[k as 'people']}</b>{:else}{r[k as 'people']}{/if}</td>{/each}</tr>{/each}
  </tbody></table><p class="soft">{f.none} {f.none === 1 ? 'person follows' : 'people follow'} no god{f.rows.length === 1 ? '. No other god has come yet' : ''}</p></section>
</div>
{#if past.length > 2}<h2>Followers over the years</h2>
<div class="hist"><svg viewBox="0 0 {W} {H}" role="img" aria-label="Followers of each god over time" onpointermove={move} onpointerleave={() => (at = -1)}>
  {#each Array.from({ length: Math.round(high / step) + 1 }, (_, i) => i * step) as v}<line x1={L} x2={W - 90} y1={Y(v)} y2={Y(v)} class="grid" /><text x={L - 8} y={Y(v) + 5} text-anchor="end">{v}</text>{/each}
  {#each years as y}<text x={X(y * 12)} y={H - 4} text-anchor="middle">{y ? `Year ${y + 1}` : 'Start'}</text>{/each}
  {#each f.rows as r (r.id)}<polyline points={past.map((q) => `${X(q[0]).toFixed(1)},${Y(q[r.id + 1]).toFixed(1)}`).join(' ')} class="under" /><polyline points={past.map((q) => `${X(q[0]).toFixed(1)},${Y(q[r.id + 1]).toFixed(1)}`).join(' ')} stroke={r.color} class="line" />{/each}
  {#each ends as e (e.r.id)}<text x={W - 80} y={e.y + 5} class="end">{e.r.id ? e.r.name : 'You'}</text>{/each}
  {#if now}<line x1={X(now[0])} x2={X(now[0])} y1="8" y2={H - B} class="cross" />{#each f.rows as r (r.id)}<circle cx={X(now[0])} cy={Y(now[r.id + 1])} r="5" fill={r.color} />{/each}{/if}
</svg>{#if now}<div class={['slab tip', X(now[0]) > W * 0.6 && 'flip']} style:left="{(X(now[0]) / W) * 100}%"><b>{game.when(now[0] * 20)}</b>{#each f.rows as r (r.id)}<span><i style:background={r.color}></i>{r.id ? r.name : 'You'} <b>{now[r.id + 1]}</b></span>{/each}<small>{now[4]} people, {now[5]} buildings</small></div>{/if}</div>{/if}
<div class="foot"><button class="btn" onclick={() => (ui.panel = 'goals')}>Ways to win</button><button class="btn" onclick={() => { ui.panel = ''; if (ui.overlay !== 1) game.toggleOverlay(1); }}>Show faith on the land</button></div>
{/if}
<style>
  .mode { margin: -4px 0 8px; color: var(--soft, #4d6468); font-size: 15px; }
  .head { display: flex; gap: 40px; flex-wrap: wrap; } .head p { color: var(--soft); } .head b { display: block; font: 400 44px/1 var(--head); color: var(--ink); } h2 { font-size: 25px; margin: 26px 0 8px; } .soft { color: var(--soft); margin-top: 8px; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; } th { text-align: left; font-weight: 400; color: var(--soft); padding: 4px 10px 4px 0; } td { padding: 8px 10px 8px 0; border-top: 1px solid var(--line); } .n { text-align: right; white-space: nowrap; } td small { color: var(--soft); font-size: 15px; } td.n small { display: inline-block; width: 40px; } .w { width: 38%; padding-left: 22px; }
  td button { font: 400 21px var(--head); text-decoration: underline; text-decoration-color: var(--line); text-underline-offset: 4px; } td button:hover { text-decoration-color: var(--ink); } em { font-style: normal; font-weight: 700; color: var(--good); margin-left: 10px; } td button ~ small { margin-left: 10px; }
  .stack { display: flex; gap: 2px; height: 14px; background: #c9d4cf; border-radius: 4px; overflow: hidden; } .stack i { box-shadow: inset 0 0 0 1px #12303a66; } .key { display: flex; gap: 20px; margin-top: 8px; flex-wrap: wrap; } .key i, th i, .tip i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 7px; box-shadow: inset 0 0 0 1px #12303a66; } .key .no { background: #c9d4cf; } .hid { margin-left: auto; color: var(--soft); }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 44px; } .why { display: grid; grid-template-columns: 190px 1fr; gap: 12px; padding: 5px 0; align-items: center; } .track { display: flex; align-items: center; gap: 8px; padding-right: 34px; } .track i { height: 18px; background: var(--sea); border-radius: 0 4px 4px 0; min-width: 3px; }
  .hist { position: relative; } svg { width: 100%; display: block; } text { font: 16px var(--body); fill: var(--soft); } .end { fill: var(--ink); font-weight: 700; } .grid { stroke: var(--line); } .cross { stroke: var(--soft); } polyline { fill: none; stroke-linejoin: round; stroke-linecap: round; } .line { stroke-width: 2.4; } .under { stroke: #12303a80; stroke-width: 4; } circle { stroke: var(--stone); stroke-width: 2; }
  .tip { position: absolute; top: 0; padding: 10px 14px 13px; display: grid; gap: 3px; pointer-events: none; margin-left: 14px; white-space: nowrap; background: #fff; } .flip { transform: translateX(calc(-100% - 28px)); } .tip small { color: var(--soft); font-size: 15px; } .foot { display: flex; gap: 10px; margin-top: 22px; }
  @media (max-width: 760px) { .two { grid-template-columns: 1fr; gap: 0; } .w { display: none; } .head { gap: 18px; } }
</style>
