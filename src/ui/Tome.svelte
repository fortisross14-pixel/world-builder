<script lang="ts">
  import { ui } from '../state.svelte';
  import { MIRACLES } from '../sim/data';
  import { BRANCHES, LEAF, TOME, price, standing } from '../sim/tome';
  import type { Game } from '../game';
  import Icon from './Icon.svelte';
  let { game }: { game: Game } = $props();
  let pick = $state(''), over = $state('');
  // Reading `ui` here is what makes the page redraw when something is learnt or earned.
  const now = $derived.by(() => { void ui.insight; void ui.tome.length; return Object.fromEntries(TOME.map((l) => [l.id, { st: standing(game.sim, l.id), cost: price(game.sim, l.id) }])); });
  const cols = BRANCHES.filter((b) => b.id !== 'word').map((b) => ({ ...b, leaves: TOME.filter((l) => l.branch === b.id) })), words = TOME.filter((l) => l.branch === 'word');
  const best = $derived(TOME.find((l) => now[l.id].st === 'open')?.id ?? ui.tome[ui.tome.length - 1]);
  const leaf = $derived(LEAF[over || pick || best]), at = $derived(now[leaf.id]);
  const why = $derived(at.st === 'known' ? 'Known' : at.st === 'closed' ? `Closed by ${LEAF[leaf.not!].name}` : at.st === 'far' ? `Needs ${LEAF[leaf.needs!].name} first` : at.st === 'poor' ? `Needs ${Math.ceil(at.cost - ui.insight)} more insight` : '');
</script>
<div class="veil" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) ui.panel = ''; }}>
  <div class="slab tome" role="dialog" aria-label="The Tome" style:--you={ui.gods[0]?.color}>
    <header><h1>The Tome</h1><p><b>{ui.insight}</b> insight</p><small>Earned by helping people, finding places and being worshipped</small><button class="close" aria-label="Close" onclick={() => (ui.panel = '')}><Icon name="x" size={24} /></button></header>
    <div class="cols">
      {#each cols as c}
        <section><h2 class={[(c.domain === ui.domain) && 'own']}>{c.name}</h2>
          {#each c.leaves as l}<button class={['leaf', now[l.id].st, leaf.id === l.id && 'at']} onclick={() => (pick = l.id)} onpointerenter={(e) => { if (e.pointerType === 'mouse') over = l.id; }} onpointerleave={() => (over = '')}><Icon name={l.id} size={30} /><span>{l.name}</span>{#if now[l.id].st !== 'known'}<small>{now[l.id].cost}</small>{/if}</button>{/each}
        </section>
      {/each}
    </div>
    <div class="words"><h2>Word</h2>{#each [0, 2, 4, 6] as i}<div class="pair">{#each words.slice(i, i + 2) as l}<button class={['leaf', now[l.id].st, leaf.id === l.id && 'at']} onclick={() => (pick = l.id)} onpointerenter={(e) => { if (e.pointerType === 'mouse') over = l.id; }} onpointerleave={() => (over = '')}><span>{l.name}</span>{#if now[l.id].st !== 'known'}<small>{now[l.id].cost}</small>{/if}</button>{/each}</div>{/each}</div>
    <footer>
      <div class="big"><Icon name={leaf.branch === 'word' ? 'word' : leaf.id} size={46} /></div>
      <div class="what"><h3>{leaf.name}</h3><p>{leaf.line}{#if leaf.miracle}{' '}<span>{MIRACLES[leaf.miracle].cost} essence each time.</span>{/if}</p>{#if leaf.but}<p class="but">{leaf.but}</p>{/if}</div>
      {#if at.st === 'open'}<button class="btn main go" onclick={() => { const id = leaf.id; game.learn(id); pick = ''; }}>Learn for {at.cost}</button>{:else}<p class="why">{why}</p>{/if}
    </footer>
  </div>
</div>
<style>
  .veil { position: fixed; inset: 0; background: #06161d94; display: grid; place-items: center; padding: 16px; z-index: 5; animation: f .2s; } @keyframes f { from { opacity: 0; } }
  .tome { position: relative; width: min(1180px, 100%); max-height: 96vh; overflow: auto; padding: 22px 28px 24px; }
  header { display: flex; align-items: baseline; gap: 20px; margin-bottom: 14px; padding-right: 50px; } h1 { font-size: 36px; } header p { font-size: 19px; } header b { font-size: 34px; } header small { color: var(--soft); font-size: 16px; } .close { position: absolute; right: 14px; top: 14px; width: 44px; height: 44px; display: grid; place-items: center; }
  .cols { display: grid; grid-template-columns: repeat(7, 1fr); gap: 10px; } section { display: flex; flex-direction: column; gap: 14px; } h2 { font-size: 21px; text-align: center; margin-bottom: -2px; } .own { color: var(--sea); text-decoration: underline; text-underline-offset: 5px; text-decoration-thickness: 2px; }
  .leaf { position: relative; border-radius: 6px; border: 2px solid var(--line); background: #fff; padding: 8px 4px 7px; min-height: 70px; display: grid; justify-items: center; align-content: center; gap: 1px; font-weight: 700; line-height: 1.1; font-size: 16px; } section .leaf + .leaf::before { content: ''; position: absolute; left: 50%; top: -16px; width: 2px; height: 14px; background: var(--line); }
  .leaf small { position: absolute; right: 7px; top: 5px; font-size: 15px; color: var(--soft); font-weight: 400; } .leaf:hover, .leaf.at { border-color: var(--ink); } .known { background: var(--ink); color: #fff; border-color: var(--ink); } section .known + .leaf::before { background: var(--ink); } .open { border-color: var(--sea); box-shadow: 0 0 0 2px var(--sea); } .open small { color: var(--sea); font-weight: 700; } .far, .closed { background: transparent; color: #5d747b; } .closed { text-decoration: line-through; } .known.at { outline: 3px solid var(--you); }
  .words { display: grid; grid-template-columns: auto repeat(4, 1fr); gap: 14px; align-items: center; margin-top: 16px; border-top: 1px solid var(--line); padding-top: 14px; } .words h2 { margin: 0; } .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; } .pair .leaf { min-height: 56px; padding: 6px 20px 6px 8px; justify-items: start; text-align: left; font-size: 15px; }
  footer { display: grid; grid-template-columns: auto 1fr auto; gap: 18px; align-items: center; margin-top: 16px; padding: 14px 18px; background: var(--stone2); border-radius: 6px; min-height: 104px; } h3 { font-size: 25px; } .what p { font-size: 18px; } .what span { color: var(--soft); } .but { color: var(--bad); } .go { font-size: 20px; padding: 12px 28px 15px; } .why { font-weight: 700; color: var(--soft); max-width: 220px; text-align: right; }
  @media (max-width: 1000px) { .cols { grid-template-columns: repeat(7, 104px); overflow-x: auto; padding: 4px; } .words { grid-template-columns: 1fr 1fr; } .words h2 { grid-column: 1 / -1; text-align: left; } header { flex-wrap: wrap; gap: 4px 14px; } footer { grid-template-columns: 1fr; position: sticky; bottom: -24px; } .big { display: none; } .why { text-align: left; } .tome { padding: 16px; } }
</style>
