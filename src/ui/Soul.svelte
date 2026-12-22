<script lang="ts">
  import { ui } from '../state.svelte';
  import { CORNERS, type Corner } from '../sim/soul';
  import type { Game } from '../game';
  let { game }: { game: Game } = $props();
  const spots: [Corner, number, number][] = [['judge', 25, 25], ['shepherd', 75, 25], ['tyrant', 25, 75], ['trickster', 75, 75]];
  const near = $derived((ui.soul.good >= 0 ? (ui.soul.warm >= 0 ? 'shepherd' : 'judge') : ui.soul.warm >= 0 ? 'trickster' : 'tyrant') as Corner);
  let pick = $state<Corner | null>(null), town = $state(-1);
  const seen = $derived(pick ?? near), host = $derived(ui.hosts.find((h) => h.id === town) ?? ui.hosts[0]);
  const lean = (d: { good: number; warm: number }) => [Math.abs(d.good) >= 0.5 ? (d.good > 0 ? 'good' : 'evil') : '', Math.abs(d.warm) >= 0.5 ? (d.warm > 0 ? 'friendly' : 'feared') : ''].filter(Boolean).join(', ');
</script>
<div class="cols" style:--you={ui.gods[0]?.color}>
  <div>
    <div class="chart">
      {#each spots as [c, x, y]}<button class={[seen === c && 'on', c]} style:left="{x - 25}%" style:top="{y - 25}%" onclick={() => (pick = c)} aria-pressed={seen === c}>{CORNERS[c].name.replace('The ', '')}</button>{/each}
      <b class="t">Good</b><b class="b">Evil</b><b class="l">Feared</b><b class="r">Friendly</b>
      <i style:left="{50 + ui.soul.warm * 0.47}%" style:top="{50 - ui.soul.good * 0.47}%"></i>
    </div>
  </div>
  <div>
    <h2>{ui.soul.name}</h2><p class="line">{ui.soul.line}</p>
    {#if ui.soul.gives.length}<ul>{#each ui.soul.gives as g}<li>{g}</li>{/each}</ul>{/if}
    <h3>What they have seen</h3>
    <ol>{#each ui.deeds.slice(0, 5) as d}<li><span>{d.why}{d.n > 1 ? `, ${d.n} times` : ''}</span><small>{lean(d)}</small></li>{:else}<li>Nothing yet</li>{/each}</ol>
  </div>
</div>
<h3>Rites of {CORNERS[seen].name.replace('The', 'the')}</h3>
{#if ui.hosts.length > 1}<div class="hosts">{#each ui.hosts as h}<button class={['btn', host?.id === h.id && 'on']} aria-pressed={host?.id === h.id} onclick={() => (town = h.id)}>{h.name}</button>{/each}</div>{/if}
<div class="rites">{#each ui.rites.filter((r) => r.corner === seen) as r (r.id)}<article><h4>{r.name}</h4><p>{r.line}</p><button class="btn main" disabled={!!r.no || !host} onclick={() => game.rite(r.id, host!.id)}>{r.no || `Hold it in ${host?.name}`}</button></article>{/each}</div>
<style>
  .cols { display: grid; grid-template-columns: 330px 1fr; gap: 40px; } .chart { position: relative; aspect-ratio: 1; margin: 26px 0; } .chart button { position: absolute; width: 50%; height: 50%; border: 1px solid #fff; font: 400 23px var(--head); color: var(--ink); } .chart .shepherd { background: #d3ead0; } .chart .judge { background: #cfdcec; } .chart .trickster { background: #efdfbc; } .chart .tyrant { background: #e9c4bd; } .chart .on { box-shadow: inset 0 0 0 4px var(--ink); }
  .chart i { position: absolute; width: 24px; height: 24px; margin: -12px; border-radius: 50%; background: var(--you); border: 4px solid var(--ink); box-shadow: 0 0 0 3px #fff; pointer-events: none; transition: left .4s, top .4s; } .chart b { position: absolute; } .t { left: 0; right: 0; top: -26px; text-align: center; } .b { left: 0; right: 0; bottom: -26px; text-align: center; } .l { left: 6px; top: calc(50% - 26px); } .r { right: 6px; top: calc(50% - 26px); }
  h2 { font-size: 32px; } .line { font-size: 20px; color: var(--soft); } ul { margin: 10px 0 0; padding-left: 20px; } h3 { font-size: 22px; margin: 18px 0 8px; } ol { list-style: none; padding: 0; } ol li { display: flex; justify-content: space-between; gap: 16px; padding: 7px 0; border-top: 1px solid var(--line); } small { color: var(--soft); font-size: 15px; white-space: nowrap; }
  .hosts { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px; } .hosts .on { background: var(--ink); color: #fff; } .rites { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } article { background: #fff; border-radius: 6px; padding: 14px 16px 16px; display: grid; gap: 6px; align-content: start; } h4 { font: 400 23px var(--head); margin: 0; } article .btn { margin-top: 6px; } article .btn:disabled { opacity: 1; background: var(--stone2); color: var(--soft); }
  @media (max-width: 760px) { .cols, .rites { grid-template-columns: 1fr; } }
</style>
