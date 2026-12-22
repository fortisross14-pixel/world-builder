<script lang="ts">
  import { ui } from '../state.svelte';
  import Icon from './Icon.svelte';
  const l = $derived(ui.legend), top = $derived(Math.max(20, ...(l?.fame ?? []).map((f) => f.n)));
</script>
{#if l}
  <div class="cols" style:--you={ui.gods[0]?.color}>
    <section><h2><b>{l.renown}</b> renown</h2><p class="soft">{ui.nextSlot ? `Your next tome comes at ${ui.nextSlot}` : 'Seven tomes is all a god can hold'}. Your best is always kept.</p>
      {#each l.fame as f}<div class="row"><span>{f.name}<small>{f.line}</small></span><div class="bar"><i style:width="{(f.n / top) * 100}%"></i></div><b>{f.n}</b></div>{/each}</section>
    <section><h2>How your story can end</h2><p class="soft">Any of these, and you can play on after it.</p>
      <div class="ends">{#each l.ends as e (e.id)}<article class={[e.done && 'done']}><h3><Icon name={e.icon} size={24} />{e.name}{#if e.done}<em>Done</em>{/if}</h3><p>{e.line}</p><ul>{#each e.parts as p}<li class={[p.n >= p.of && 'met']}>{p.of === 1 ? p.name.charAt(0).toUpperCase() + p.name.slice(1) : p.name.startsWith('percent') ? `${p.n} of ${p.of}%${p.name.slice(7)}` : `${p.n} of ${p.of} ${p.name}`}</li>{/each}</ul></article>{/each}
        {#each ui.goals as g (g.id)}<article class={[g.done && 'done']}><h3>{g.name}{#if g.done}<em>Done</em>{/if}</h3><p>{g.line}</p><div class="bar"><i style:width="{Math.min(1, g.k) * 100}%"></i></div></article>{/each}</div></section>
  </div>
{/if}
<style>
  .cols { display: grid; grid-template-columns: 330px 1fr; gap: 34px; } h2 { font-size: 24px; } h2 b { font-size: 46px; font-weight: 400; margin-right: 4px; } section:last-child h2 { margin-top: 12px; } .soft { color: var(--soft); margin: 4px 0 14px; }
  .row { display: grid; grid-template-columns: 1fr 34px; gap: 2px 10px; align-items: end; padding: 9px 0; border-top: 1px solid var(--line); } .row small { display: block; color: var(--soft); font-size: 15px; line-height: 1.2; } .row .bar { grid-column: 1 / -1; grid-row: 2; } .row .bar i { background: var(--you); } .row > b { text-align: right; font-size: 21px; grid-row: 1; grid-column: 2; }
  .ends { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; } article { background: #fff; border-radius: 6px; padding: 12px 15px 14px; } h3 { font-size: 20px; display: flex; gap: 8px; align-items: center; } h3 em { font: 700 15px var(--body); margin-left: auto; color: var(--good); } p { font-size: 16px; } article p { color: var(--soft); } article .bar { margin-top: 8px; } .done { box-shadow: inset 5px 0 0 var(--good); }
  ul { list-style: none; padding: 0; margin-top: 7px; font-size: 16px; } li::before { content: ''; display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 8px; box-shadow: inset 0 0 0 2px var(--soft); } .met { color: var(--good); font-weight: 700; } .met::before { background: var(--good); box-shadow: none; }
  @media (max-width: 900px) { .cols, .ends { grid-template-columns: 1fr; } }
</style>
