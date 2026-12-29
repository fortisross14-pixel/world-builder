<script lang="ts">
  import { ui } from '../state.svelte';
  import type { Game } from '../game';
  let { game }: { game: Game } = $props();
  const towns = $derived([...ui.prayers].sort((a, b) => +b.urgent - +a.urgent || a.left - b.left));
</script>
{#if ui.dispute}<h2>Your own people</h2><div class="list"><button class="can" onclick={() => game.argue()}><b>{ui.dispute.title}</b><span>{ui.dispute.name} is arguing about you</span><span class="tell">Hear both sides</span></button></div>{/if}
<h2>Whole towns</h2>
<div class="list">{#each towns as p (p.id)}<button class={[p.urgent && 'urgent']} onclick={() => { ui.panel = ''; game.goPrayer(p.id); }}><b>{p.title} in {p.town}</b><span>{p.tip}</span>{#if p.warn}<span class="warn">{p.warn}</span>{/if}<span class="bar"><i style:width="{p.left * 100}%"></i></span></button>{:else}<p>No town is asking just now</p>{/each}</div>
<h2>People</h2>
<div class="list">{#each ui.people as p (p.id)}<button class={[p.can && 'can']} onclick={() => { ui.panel = ''; game.goNeed(p.id); }}><b>{p.what}</b><span>{p.name} in {p.town}{p.heard ? ', praying to you' : ''}</span><span class="tell">{p.can ? 'You can help' : 'Needs another power'}</span></button>{:else}<p>Nobody you know of is in trouble</p>{/each}</div>
<style>
  .warn { color: var(--ink); } h2 { font-size: 24px; margin: 6px 0 10px; } .list { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; margin-bottom: 20px; } button { text-align: left; background: #fff; border-radius: 6px; padding: 11px 14px 13px; display: grid; gap: 3px; align-content: start; border-left: 6px solid var(--line); } button:hover { box-shadow: 0 0 0 2px var(--sea); } b { font-size: 18px; } span { font-size: 16px; color: var(--soft); } .can { border-color: var(--you); } .can .tell { color: var(--good); font-weight: 700; } .urgent { border-color: var(--bad); } .urgent b { color: var(--bad); } .bar { margin-top: 5px; } p { color: var(--soft); }
  @media (max-width: 900px) { .list { grid-template-columns: 1fr 1fr; } }
</style>
