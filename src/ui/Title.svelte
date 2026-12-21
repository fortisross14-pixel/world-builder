<script lang="ts">
  import { ui } from '../state.svelte';
  import { DOMAINS, MIRACLES } from '../sim/data';
  import type { Domain } from '../sim/types';
  import type { Game } from '../game';
  import Icon from './Icon.svelte';
  let { game }: { game: Game } = $props();
  let making = $state(false), name = $state(''), color = $state('#f0b63a'), domain = $state<Domain>('nature'), sure = $state(false);
  const colors = [['#f0b63a', 'Gold'], ['#5b8def', 'Blue'], ['#b07be8', 'Violet'], ['#f08bb4', 'Rose'], ['#e8f1f2', 'White']];
  const keys = Object.keys(DOMAINS) as Domain[];
  function start(e: Event) { e.preventDefault(); if (ui.canContinue && !sure) { sure = true; return; } game.begin({ name: name.trim() || 'The Nameless', color, domain }); }
</script>
<div class={['title', making && 'making']}>
  {#if !making}
    <div class="front">
      <h1>Of Gods and Men</h1>
      <p>Five towns, three gods. Make them believe in you.</p>
      <div class="row">
        {#if ui.canContinue}<button class="btn main big" onclick={() => game.resume()}>Continue</button>{/if}
        <button class={['btn big', (!ui.canContinue) && 'main']} onclick={() => { game.audio.start(); making = true; }}>New god</button>
      </div>
    </div>
  {:else}
    <form class="slab make" onsubmit={start}>
      <h2>Who will they pray to?</h2>
      <div class="who">
        <input bind:value={name} maxlength="16" placeholder="Your name" aria-label="Your name" />
        <div class="cols" role="radiogroup" aria-label="Your colour">{#each colors as [c, n]}<button class={[(color === c) && 'on']} type="button" role="radio" aria-checked={color === c} aria-label={n} style:--c={c} onclick={() => (color = c)}></button>{/each}</div>
      </div>
      <div class="doms" role="radiogroup" aria-label="Your domain">
        {#each keys as k}
          <button class={[(domain === k) && 'on']} type="button" role="radio" aria-checked={domain === k} onclick={() => { domain = k; game.audio.play('arm'); }}>
            <Icon name={DOMAINS[k].powers[0]} size={40} /><b>{DOMAINS[k].name}</b><span>{DOMAINS[k].line}</span><em>{MIRACLES[DOMAINS[k].powers[0]].name}, then {MIRACLES[DOMAINS[k].powers[1]].name}</em>
          </button>
        {/each}
      </div>
      <div class="row end">{#if sure}<span>This replaces your saved world.</span>{/if}<button type="button" class="btn" onclick={() => { making = false; sure = false; }}>Back</button><button class="btn main">{sure ? 'Replace it and begin' : 'Begin'}</button></div>
    </form>
  {/if}
</div>
<style>
  .title { position: fixed; inset: 0; display: flex; align-items: center; pointer-events: none; padding: 5vw; background: linear-gradient(90deg, #06161dcc, #06161d00 62%); }
  .title.making { justify-content: center; background: #06161d8c; }
  .title :is(.row, .make) { pointer-events: auto; }
  .front { color: #fff; } h1 { font-size: clamp(46px, 7.4vw, 112px); max-width: 6.2em; line-height: .98; text-wrap: balance; } .front p { font-size: 22px; margin: 22px 0 30px; }
  .row { display: flex; gap: 12px; align-items: center; } .end { justify-content: flex-end; margin-top: 22px; } .end span { margin-right: auto; color: var(--bad); font-weight: 700; } .big { font-size: 21px; padding: 12px 30px 16px; }
  .make { width: min(980px, 100%); max-height: 92vh; overflow: auto; padding: 32px 34px 28px; } h2 { font-size: 36px; }
  .who { display: flex; gap: 26px; align-items: center; margin: 20px 0 24px; flex-wrap: wrap; } input { font: 400 24px var(--head); padding: 10px 14px; border: 2px solid var(--line); border-radius: 6px; background: #fff; color: var(--ink); width: 300px; max-width: 100%; } input::placeholder { color: #6d858c; }
  .cols { display: flex; gap: 6px; } .cols button { width: 44px; height: 44px; border-radius: 50%; background: radial-gradient(circle, var(--c) 0 13px, #8a9d9e 13.500px 14px, transparent 14.500px); border: 3px solid transparent; } .cols .on { border-color: var(--ink); }
  .doms { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; } .doms button { display: flex; flex-direction: column; align-items: flex-start; text-align: left; gap: 7px; padding: 18px 16px; border-radius: 6px; border: 2px solid var(--line); background: #fff; min-height: 216px; } .doms button:hover { border-color: var(--sea); } .doms .on { background: var(--ink); color: #fff; border-color: var(--ink); } .doms b { font: 400 25px var(--head); } .doms em { font-style: normal; margin-top: auto; font-size: 16px; color: var(--soft); } .doms .on em { color: #b9d3d6; }
  @media (max-width: 760px) { .doms { grid-template-columns: 1fr 1fr; } .doms button { min-height: 150px; } .make { padding: 20px; } }
</style>
