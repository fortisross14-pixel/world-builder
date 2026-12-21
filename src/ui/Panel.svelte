<script lang="ts">
  import { ui } from '../state.svelte';
  import { DOMAINS, MIRACLES, TEACHINGS, UNLOCKS, LEVELS } from '../sim/data';
  import type { Domain } from '../sim/types';
  import type { Game } from '../game';
  import Icon from './Icon.svelte';
  let { game }: { game: Game } = $props();
  const doms = $derived((Object.keys(DOMAINS) as Domain[]).filter((d) => d !== ui.domain));
  const names = { chronicle: 'Chronicle', settings: 'Settings', help: 'How to be a god', goals: 'Ways to win' };
  const help = [['Travel', 'Drag the land, or W A S D'], ['Look around', 'Scroll to zoom. Right-drag or Q and E to turn'], ['Look closer', 'Click a person, a town or the Guardian'], ['Pick up', 'Press and hold a person, tree, rock or cart'], ['Throw', 'Let go while moving'], ['Miracles', 'Keys 1 to 9, then click. Shift keeps it ready'], ['Time', 'Space to pause. Comma and full stop for speed'], ['Views', 'F faith map, C chronicle, H hide everything']];
</script>
{#if ui.levelUp && !ui.offer.length && !ui.chooseSecond}
  <div class="rise" role="status"><h1>{LEVELS[ui.levelUp - 1].name}</h1><p>{UNLOCKS[ui.levelUp - 1]}</p></div>
{/if}
{#if ui.goal}
  <div class="veil"><div class="slab win"><h1>{ui.goal === 'universal' ? 'Universal faith' : ui.goal === 'supreme' ? 'Supreme' : 'Keeper of the living'}</h1><p>{ui.goal === 'universal' ? 'Every town has raised holy ground to you.' : ui.goal === 'supreme' ? 'Two of every three people alive follow you.' : 'Two hundred people live, fed and unafraid of tomorrow.'}</p><button class="btn main" onclick={() => (ui.goal = '')}>Keep watching over them</button></div></div>
{:else if ui.offer.length}
  <div class="veil"><div class="choose"><h1>What will your priests teach?</h1><div class="cards">{#each ui.offer as k}<button class="slab" onclick={() => game.teach(k)}><h2>{TEACHINGS[k].name}</h2><p class="up">{TEACHINGS[k].gives}</p><p class="dn">{TEACHINGS[k].costs}</p></button>{/each}</div></div></div>
{:else if ui.chooseSecond}
  <div class="veil"><div class="choose"><h1>Take a second domain</h1><div class="cards">{#each doms as d}<button class="slab" onclick={() => game.chooseDomain(d)}><Icon name={DOMAINS[d].powers[0]} size={44} /><h2>{DOMAINS[d].name}</h2><p>{MIRACLES[DOMAINS[d].powers[0]].name}: {MIRACLES[DOMAINS[d].powers[0]].line}</p></button>{/each}</div></div></div>
{:else if ui.panel}
  <div class="veil" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) ui.panel = ''; }}>
    <div class="slab box" role="dialog" aria-label={names[ui.panel]}>
      <button class="close" aria-label="Close" onclick={() => (ui.panel = '')}><Icon name="x" size={24} /></button><h1>{names[ui.panel]}</h1>
      {#if ui.panel === 'chronicle'}
        <ol>{#each ui.chronicle as c (c.i)}<li class={[(c.big) && 'big']}><button onclick={() => game.goEntry(c.i)}><span>{c.text}</span><small>{c.when}</small></button></li>{:else}<li>Nothing worth writing down yet.</li>{/each}</ol>
      {:else if ui.panel === 'goals'}
        {#each ui.goals as g}<div class="goal"><h2>{g.name}{g.done ? ', done' : ''}</h2><p>{g.line}</p><div class="bar"><i style:width="{Math.min(1, g.k) * 100}%"></i></div></div>{/each}
      {:else if ui.panel === 'help'}
        <dl>{#each help as [a, b]}<dt>{a}</dt><dd>{b}</dd>{/each}</dl>
      {:else}
        {#each [['music', 'Music'], ['sfx', 'Effects'], ['air', 'Wind and rain'], ['shake', 'Camera shake']] as [k, n]}<label class="set"><span>{n}</span><input type="range" min="0" max="1" step="0.05" bind:value={ui.opts[k as 'music']} oninput={() => game.applyOptions()} /></label>{/each}
        <label class="set"><span>Fewer flashes, no shake</span><input type="checkbox" bind:checked={ui.opts.calm} onchange={() => game.applyOptions()} /></label>
        <div class="set"><span>Picture</span><div class="seg">{#each [[-1, 'Auto'], [0, 'Fast'], [1, 'Good'], [2, 'Best']] as [v, n]}<button class={[(ui.opts.quality === v) && 'on']} aria-pressed={ui.opts.quality === v} onclick={() => { ui.opts.quality = v as number; game.applyOptions(); }}>{n}</button>{/each}</div></div>
        <div class="foot"><button class="btn" onclick={() => (ui.panel = 'help')}>Controls</button><button class="btn" onclick={() => { game.save(); game.toast(ui.saved ? 'Saved' : 'This browser will not let the game save', ui.saved ? 'good' : 'bad'); }}>Save now</button><button class="btn" onclick={() => game.toTitle()}>Main menu</button></div>
      {/if}
    </div>
  </div>
{/if}
<style>
  .veil { position: fixed; inset: 0; background: #06161d94; display: grid; place-items: center; padding: 24px; animation: f .2s; z-index: 5; } @keyframes f { from { opacity: 0; } }
  .box { position: relative; width: min(600px, 100%); max-height: 84vh; overflow: auto; padding: 30px 34px; } .close { position: absolute; right: 12px; top: 12px; width: 44px; height: 44px; display: grid; place-items: center; } h1 { font-size: 36px; margin-bottom: 18px; }
  .choose h1 { color: #fff; text-align: center; font-size: 46px; margin-bottom: 28px; } .cards { display: flex; gap: 18px; flex-wrap: wrap; justify-content: center; } .cards button { width: 290px; min-height: 210px; padding: 26px 24px; text-align: left; transition: transform .15s; display: flex; flex-direction: column; gap: 12px; font-size: 19px; } .cards button:hover { transform: translateY(-6px); } h2 { font-size: 27px; } .up { color: var(--good); font-weight: 700; } .dn { color: var(--bad); }
  .win { padding: 42px 48px; text-align: center; max-width: 560px; } .win h1 { font-size: 50px; } .win p { font-size: 21px; margin-bottom: 26px; }
  .rise { position: fixed; left: 0; right: 0; top: 21vh; text-align: center; color: #fff; pointer-events: none; text-shadow: 0 2px 18px #04141b, 0 1px 3px #04141b; animation: r 5.2s both; } .rise h1 { font-size: 76px; margin-bottom: 6px; } .rise p { font-size: 23px; } @keyframes r { 0% { opacity: 0; transform: translateY(20px); } 8%, 85% { opacity: 1; transform: none; } 100% { opacity: 0; } }
  ol { list-style: none; padding: 0; } li { border-top: 1px solid var(--line); } li button { width: 100%; text-align: left; padding: 11px 6px; display: flex; gap: 18px; justify-content: space-between; } li button:hover { background: #fff; } li.big span { font-weight: 700; } small { color: var(--soft); white-space: nowrap; font-size: 15px; }
  .goal { margin-bottom: 24px; } .goal p { margin: 5px 0 9px; } dl { display: grid; grid-template-columns: 124px 1fr; row-gap: 11px; } dt { font-weight: 700; }
  .set { display: flex; justify-content: space-between; align-items: center; min-height: 50px; gap: 20px; } input[type=range] { width: 260px; height: 30px; accent-color: var(--sea); } input[type=checkbox] { width: 26px; height: 26px; accent-color: var(--sea); } .seg { display: flex; } .seg button { padding: 9px 16px; min-height: 44px; background: var(--stone2); } .seg button:first-child { border-radius: 6px 0 0 6px; } .seg button:last-child { border-radius: 0 6px 6px 0; } .seg .on { background: var(--sea); color: #fff; } .foot { display: flex; gap: 10px; margin-top: 20px; flex-wrap: wrap; }
  @media (max-width: 760px) { input[type=range] { width: 150px; } .choose h1, .rise h1 { font-size: 34px; } .cards button { min-height: 0; width: 100%; padding: 16px 18px; } }
</style>
