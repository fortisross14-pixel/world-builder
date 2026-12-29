<script lang="ts">
  import { ui } from '../state.svelte';
  import { BASIC, firstOf } from '../sim/tome';
  import type { Game } from '../game';
  import { install } from '../install';
  import { MODES } from '../sim/rivals';
  import Icon from './Icon.svelte';
  import { STARTS } from '../sim/starts';
  import { LEGACY } from '../sim/legacy';
  let { game }: { game: Game } = $props();
  let making = $state(-1), name = $state(''), color = $state('#f0b63a'), book = $state('sky'), sure = $state(-1), mode = $state<'calm' | 'fair' | 'hard'>('calm'), oops = $state(''), first = $state('');
  const lit = (id: string) => ui.sky.some((q) => q.ending === id);
  const colors = [['#f0b63a', 'Gold'], ['#5b8def', 'Blue'], ['#b07be8', 'Violet'], ['#f08bb4', 'Rose'], ['#e8f1f2', 'White']];
  const fits: Record<string, string> = { sky: 'for a dry field', harvest: 'for an empty pot', healing: 'for a fever', mind: 'for someone grieving', might: 'for someone stranded', stone: 'for a broken roof', sea: 'for an empty pot', war: 'for someone afraid', faith: 'for someone asking', crown: 'for a quarrel' };
  function open(i: number) { game.audio.start(); making = i; sure = -1; first = ''; }
  function start(e: Event) { e.preventDefault(); const i = making; making = -1; game.begin(i, { name: name.trim() || 'The Nameless', color, book, mode, start: first || undefined }); }
</script>
<div class={['title', making >= 0 && 'making']}>
  {#if making < 0}
    <div class="front">
      <h1>Of Gods and Men</h1>
      <p>A small world that has never prayed. You have just arrived.</p>
      <button class="btn try" onclick={() => game.practice()}><Icon name="drizzle" size={24} />Practice field</button>
      <div class="sky" aria-label="{ui.sky.length} of {STARTS.length} stars lit">{#each STARTS as q}<span class={[lit(q.id) && 'lit']} title={lit(q.id) ? `${LEGACY[q.id].name}. Lit by ${ui.sky.find((k) => k.ending === q.id)?.god}` : `${LEGACY[q.id].name}. ${LEGACY[q.id].line}`}><Icon name="lit" size={24} /></span>{/each}<p>{ui.sky.length ? `${ui.sky.length} of ${STARTS.length} stars lit` : 'Finish a story to light a star'}</p></div>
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
      {#if ui.slots.some((m) => !m)}<label class="load">Open a world from a file<input type="file" accept=".json,application/json" onchange={async (e) => { const t = e.currentTarget, f = t.files?.[0]; if (f) oops = await game.upload(ui.slots.findIndex((m) => !m), f); t.value = ''; }} /></label>{#if oops}<p class="oops" role="alert">{oops}</p>{/if}{/if}
      {#if ui.install}<div class="inst"><button class="btn" onclick={install}>Install the game</button>{#if ui.installHow}<span role="status">{ui.installHow}</span>{/if}</div>{/if}
    </div>
  {:else}
    <form class="slab make" onsubmit={start}>
      <div class="who">
        <input bind:value={name} maxlength="16" placeholder="Your name" aria-label="Your name" />
        <div class="cols" role="radiogroup" aria-label="Your colour">{#each colors as [c, n]}<button class={[(color === c) && 'on']} type="button" role="radio" aria-checked={color === c} aria-label={n} style:--c={c} onclick={() => (color = c)}></button>{/each}</div>
      </div>
      <h2>Choose your first tome</h2><p class="note">You begin with its first page. More tomes come as people follow you.</p>
      <div class="gifts" role="radiogroup" aria-label="Your first tome">
        {#each BASIC as b}<button class={[(book === b.id) && 'on']} type="button" role="radio" aria-checked={book === b.id} onclick={() => { book = b.id; game.audio.play('click'); }}><Icon name={b.icon} size={30} /><b>{b.name}</b><span>{firstOf(b.id).name}, {fits[b.id]}</span></button>{/each}
      </div>
      <h2>How it begins</h2><p class="note">{first ? STARTS.find((q) => q.id === first)!.line : ui.sky.length ? 'An empty world, where nobody has ever prayed.' : 'An empty world. Every kind of story you finish opens another beginning.'}</p>
      <div class="starts" role="radiogroup" aria-label="How it begins"><button class={[!first && 'on']} type="button" role="radio" aria-checked={!first} onclick={() => { first = ''; game.audio.play('click'); }}><b>Empty world</b></button>{#each STARTS as q}<button class={[first === q.id && 'on']} type="button" role="radio" aria-checked={first === q.id} disabled={!lit(q.id)} title={q.line} onclick={() => { first = q.id; game.audio.play('click'); }}><b>{q.name}</b>{#if !lit(q.id)}<span>Finish as {LEGACY[q.id].name.replace('The ', 'the ')}</span>{/if}</button>{/each}</div>
      <div class="mode"><h2>The other gods</h2><div role="radiogroup" aria-label="How hard the other gods try">{#each MODES as m}<button class={[mode === m.id && 'on']} type="button" role="radio" aria-checked={mode === m.id} onclick={() => { mode = m.id; game.audio.play('click'); }}>{m.name}</button>{/each}</div><p class="note">{MODES.find((m) => m.id === mode)!.line}</p></div>
      <div class="end"><button type="button" class="btn" onclick={() => (making = -1)}>Back</button><button class="btn main">Begin</button></div>
    </form>
  {/if}
</div>
<style>
  .title { position: fixed; inset: 0; display: flex; align-items: center; pointer-events: none; padding: 5vw; background: linear-gradient(90deg, #06161dcc, #06161d00 62%); }
  .title.making { justify-content: center; background: #06161d8c; padding: 20px; }
  .try { display: inline-flex; gap: 10px; align-items: center; margin-bottom: 18px; color: var(--ink); } .title :is(.slots, .try, .inst, .make, .load) { pointer-events: auto; }
  .front { color: #fff; } h1 { font-size: clamp(46px, 7vw, 104px); max-width: 6.2em; line-height: .98; text-wrap: balance; } .front p { font-size: 22px; margin: 20px 0 30px; }
  .slots { display: grid; grid-template-columns: repeat(3, 214px); gap: 12px; } .slot { min-height: 142px; padding: 16px 16px 18px; border-radius: 6px; display: flex; flex-direction: column; gap: 5px; text-align: left; color: var(--ink); } .slot b { font: 400 25px/1.1 var(--head); display: flex; align-items: center; gap: 9px; } .slot i { width: 14px; height: 14px; border-radius: 50%; box-shadow: 0 0 0 1px #8a9d9e; flex: none; } .slot span { color: var(--soft); font-size: 16px; }
  .empty { background: #0b232bb8; color: #fff; border: 2px solid #ffffff4d; justify-content: center; } .empty span { color: #c5d6d8; } .empty:hover { background: #123742; border-color: #fff; }
  .acts { display: flex; gap: 8px; margin-top: auto; } .acts .main { flex: 1; } .acts .btn { padding-inline: 14px; } .bad { color: var(--bad); }
  .inst { margin-top: 18px; display: flex; gap: 16px; align-items: center; font-size: 18px; } .inst .btn { color: var(--ink); }
  .make { width: min(1000px, 100%); max-height: 96vh; overflow: auto; padding: 22px 34px 6px; } h2 { font-size: 25px; margin: 13px 0 1px; } .note { color: var(--soft); margin-bottom: 8px; font-size: 17px; }
  .who { display: flex; gap: 26px; align-items: center; flex-wrap: wrap; } input { font: 400 24px var(--head); padding: 10px 14px; border: 2px solid var(--line); border-radius: 6px; background: #fff; color: var(--ink); width: 300px; max-width: 100%; } input::placeholder { color: #5f777e; }
  .cols { display: flex; gap: 6px; } .cols button { width: 44px; height: 44px; border-radius: 50%; background: radial-gradient(circle, var(--c) 0 13px, #8a9d9e 13.500px 14px, transparent 14.500px); border: 3px solid transparent; } .cols .on { border-color: var(--ink); }
  .gifts { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; } .gifts button { display: flex; flex-direction: column; align-items: flex-start; text-align: left; gap: 3px; padding: 9px 13px 11px; border-radius: 6px; border: 2px solid var(--line); background: #fff; } .gifts button:hover { border-color: var(--sea); } .gifts .on { background: var(--ink); color: #fff; border-color: var(--ink); } .gifts b { font: 400 22px/1.1 var(--head); } .gifts span { font-size: 16px; line-height: 1.25; color: var(--soft); } .on span { color: #b9d3d6; }
  .sky { display: flex; gap: 8px; align-items: center; margin: 0 0 18px; } .sky span { color: #ffffff52; pointer-events: auto; } .sky .lit :global(path) { fill: #ffd76a; } .sky .lit { color: #ffd76a; filter: drop-shadow(0 0 7px #ffd76acc); } .front .sky p { margin: 0 0 0 8px; font-size: 18px; }
  .starts { display: grid; grid-template-columns: repeat(7, 1fr); gap: 7px; } .starts button { min-height: 62px; padding: 8px 9px 10px; border-radius: 6px; border: 2px solid var(--line); background: #fff; text-align: left; line-height: 1.15; } .starts button:hover:enabled { border-color: var(--sea); } .starts b { display: block; font-size: 16px; } .starts span { font-size: 14px; color: var(--soft); } .starts :disabled { background: var(--stone2); } .starts :disabled b { color: var(--soft); } .starts .on { background: var(--ink); color: #fff; border-color: var(--ink); } @media (max-width: 900px) { .starts { grid-template-columns: repeat(3, 1fr); } }
  .end { display: flex; gap: 12px; justify-content: flex-end; margin-top: 8px; position: sticky; bottom: 0; padding: 12px 0; background: var(--stone); } .end .main { padding-inline: 44px; }
  @media (max-width: 760px) { .slots { grid-template-columns: 1fr; } .slot { min-height: 0; } .front p { margin: 12px 0 18px; } .gifts { grid-template-columns: 1fr 1fr; } .make { padding: 18px; } }
  .load { display: inline-flex; align-items: center; min-height: 44px; margin-top: 14px; font-weight: 700; text-decoration: underline; text-underline-offset: 4px; cursor: pointer; } .load input { position: absolute; width: 1px; height: 1px; opacity: 0; } .load:focus-within { outline: 3px solid var(--you); outline-offset: 2px; } .front .oops { margin: 4px 0; font-size: 18px; color: #ffc9bd; font-weight: 700; }
  .mode { display: grid; grid-template-columns: auto auto 1fr; gap: 6px 18px; align-items: center; margin-top: 16px; } .mode h2, .mode .note { margin: 0; } .mode div { display: flex; } .mode button { min-height: 44px; padding: 6px 18px 9px; font-weight: 700; background: var(--stone2); } .mode button:first-child { border-radius: 6px 0 0 6px; } .mode button:last-child { border-radius: 0 6px 6px 0; } .mode .on { background: var(--ink); color: #fff; }
</style>
