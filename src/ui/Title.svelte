<script lang="ts">
  import { ui } from '../state.svelte';
  import { DOMAINS } from '../sim/data';
  import { BRANCHES, GIFTS, LEAF } from '../sim/tome';
  import type { Domain } from '../sim/types';
  import type { Game } from '../game';
  import { install } from '../install';
  import Icon from './Icon.svelte';
  let { game }: { game: Game } = $props();
  let making = $state(-1), name = $state(''), color = $state('#f0b63a'), domain = $state<Domain>('storm'), gift = $state('drizzle'), sure = $state(-1);
  const colors = [['#f0b63a', 'Gold'], ['#5b8def', 'Blue'], ['#b07be8', 'Violet'], ['#f08bb4', 'Rose'], ['#e8f1f2', 'White']];
  const doms: Domain[] = ['storm', 'nature', 'life', 'mind'], first: Record<Domain, string> = { storm: 'drizzle', nature: 'sprout', life: 'soothe', mind: 'whisper' };
  const fits: Record<string, string> = { drizzle: 'For whoever has a dry field', sprout: 'For whoever has nothing to eat', soothe: 'For whoever has a fever', whisper: 'For whoever is grieving', touch: 'For whoever is stranded' };
  const page = (d: Domain) => BRANCHES.find((b) => b.domain === d)!.name;
  function open(i: number) { game.audio.start(); making = i; sure = -1; }
  function start(e: Event) { e.preventDefault(); const i = making; making = -1; game.begin(i, { name: name.trim() || 'The Nameless', color, domain, gift }); }
</script>
<div class={['title', making >= 0 && 'making']}>
  {#if making < 0}
    <div class="front">
      <h1>Of Gods and Men</h1>
      <p>A small world that has never prayed. You have just arrived.</p>
      <div class="slots">
        {#each ui.slots as m, i}
          {#if m}
            <div class="slab slot">
              {#if sure === i}<b>Delete {m.name}?</b><span>This world cannot be brought back.</span><div class="acts"><button class="btn" onclick={() => (sure = -1)}>Keep</button><button class="btn bad" onclick={() => { sure = -1; void game.forget(i); }}>Delete</button></div>
              {:else}<b><i style:background={m.color}></i>{m.name}</b><span>{m.followers} of {m.pop} follow. {m.date}</span><div class="acts"><button class="btn main" onclick={() => game.resume(i)}>Continue</button><button class="btn" aria-label="Delete {m.name}" onclick={() => (sure = i)}><Icon name="bin" size={20} /></button></div>{/if}
            </div>
          {:else}
            <button class="slot empty" onclick={() => open(i)}><b>New god</b><span>Empty world {i + 1}</span></button>
          {/if}
        {/each}
      </div>
      {#if ui.install}<div class="inst"><button class="btn" onclick={install}>Install the game</button>{#if ui.installHow}<span role="status">{ui.installHow}</span>{/if}</div>{/if}
    </div>
  {:else}
    <form class="slab make" onsubmit={start}>
      <div class="who">
        <input bind:value={name} maxlength="16" placeholder="Your name" aria-label="Your name" />
        <div class="cols" role="radiogroup" aria-label="Your colour">{#each colors as [c, n]}<button class={[(color === c) && 'on']} type="button" role="radio" aria-checked={color === c} aria-label={n} style:--c={c} onclick={() => (color = c)}></button>{/each}</div>
      </div>
      <h2>What are you?</h2>
      <div class="doms" role="radiogroup" aria-label="Your nature">
        {#each doms as k}<button class={[(domain === k) && 'on']} type="button" role="radio" aria-checked={domain === k} onclick={() => { domain = k; gift = first[k]; game.audio.play('arm'); }}><b>{DOMAINS[k].name}</b><span>{page(k)} pages cost a third less</span></button>{/each}
      </div>
      <h2>Your one gift</h2>
      <div class="gifts" role="radiogroup" aria-label="Your one gift">
        {#each GIFTS as k}<button class={[(gift === k) && 'on']} type="button" role="radio" aria-checked={gift === k} onclick={() => { gift = k; game.audio.play('click'); }}><Icon name={k} size={38} /><b>{LEAF[k].name}</b><span>{fits[k]}</span></button>{/each}
      </div>
      <div class="end"><button type="button" class="btn" onclick={() => (making = -1)}>Back</button><button class="btn main">Begin</button></div>
    </form>
  {/if}
</div>
<style>
  .title { position: fixed; inset: 0; display: flex; align-items: center; pointer-events: none; padding: 5vw; background: linear-gradient(90deg, #06161dcc, #06161d00 62%); }
  .title.making { justify-content: center; background: #06161d8c; padding: 20px; }
  .title :is(.slots, .inst, .make) { pointer-events: auto; }
  .front { color: #fff; } h1 { font-size: clamp(46px, 7vw, 104px); max-width: 6.2em; line-height: .98; text-wrap: balance; } .front p { font-size: 22px; margin: 20px 0 30px; }
  .slots { display: grid; grid-template-columns: repeat(3, 214px); gap: 12px; } .slot { min-height: 142px; padding: 16px 16px 18px; border-radius: 6px; display: flex; flex-direction: column; gap: 5px; text-align: left; color: var(--ink); } .slot b { font: 400 25px/1.1 var(--head); display: flex; align-items: center; gap: 9px; } .slot i { width: 14px; height: 14px; border-radius: 50%; box-shadow: 0 0 0 1px #8a9d9e; flex: none; } .slot span { color: var(--soft); font-size: 16px; }
  .empty { background: #0b232bb8; color: #fff; border: 2px solid #ffffff4d; justify-content: center; } .empty span { color: #c5d6d8; } .empty:hover { background: #123742; border-color: #fff; }
  .acts { display: flex; gap: 8px; margin-top: auto; } .acts .main { flex: 1; } .acts .btn { padding-inline: 14px; } .bad { color: var(--bad); }
  .inst { margin-top: 18px; display: flex; gap: 16px; align-items: center; font-size: 18px; } .inst .btn { color: var(--ink); }
  .make { width: min(1000px, 100%); max-height: 96vh; overflow: auto; padding: 28px 34px 26px; } h2 { font-size: 26px; margin: 20px 0 10px; }
  .who { display: flex; gap: 26px; align-items: center; flex-wrap: wrap; } input { font: 400 24px var(--head); padding: 10px 14px; border: 2px solid var(--line); border-radius: 6px; background: #fff; color: var(--ink); width: 300px; max-width: 100%; } input::placeholder { color: #5f777e; }
  .cols { display: flex; gap: 6px; } .cols button { width: 44px; height: 44px; border-radius: 50%; background: radial-gradient(circle, var(--c) 0 13px, #8a9d9e 13.500px 14px, transparent 14.500px); border: 3px solid transparent; } .cols .on { border-color: var(--ink); }
  .doms, .gifts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; } .gifts { grid-template-columns: repeat(5, 1fr); } .doms button, .gifts button { display: flex; flex-direction: column; align-items: flex-start; text-align: left; gap: 5px; padding: 13px 14px 15px; border-radius: 6px; border: 2px solid var(--line); background: #fff; } .doms button:hover, .gifts button:hover { border-color: var(--sea); } .doms .on, .gifts .on { background: var(--ink); color: #fff; border-color: var(--ink); } .doms b, .gifts b { font: 400 22px/1.1 var(--head); } .doms span, .gifts span { font-size: 16px; line-height: 1.25; color: var(--soft); } .on span { color: #b9d3d6; }
  .end { display: flex; gap: 12px; justify-content: flex-end; margin-top: 22px; } .end .main { padding-inline: 44px; }
  @media (max-width: 760px) { .slots { grid-template-columns: 1fr; } .slot { min-height: 0; } .front p { margin: 12px 0 18px; } .doms, .gifts { grid-template-columns: 1fr 1fr; } .make { padding: 18px; } }
</style>
