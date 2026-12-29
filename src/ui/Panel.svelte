<script lang="ts">
  import { ui } from '../state.svelte';
  import { install } from '../install';
  import type { Game } from '../game';
  import Icon from './Icon.svelte';
  import { START, WAYS_ON } from '../sim/goals';
  import { START_OF } from '../sim/starts';
  import { VERSION, VERSION_DATE, canCheck } from '../version';
  let looked = $state('');
  import Tabs from './Tabs.svelte';
  import Tome from './Tome.svelte';
  import Faith from './Faith.svelte';
  import Soul from './Soul.svelte';
  import Legend from './Legend.svelte';
  import Prayers from './Prayers.svelte';
  import { modal } from './modal';
  import { LEGACY } from '../sim/legacy';
  let { game }: { game: Game } = $props();
  const godName = (g: number) => (g < 0 ? 'no god' : g === 0 ? 'you' : ui.gods[g]?.name);
  const wins: Record<string, [string, string]> = { universal: ['Universal faith', 'Every town has raised holy ground to you.'], supreme: ['Supreme', 'Two of every three people alive follow you.'], guardian: ['Keeper of the living', 'Two hundred people live, fed and unafraid of tomorrow.'], crowns: ['God of kings', 'Every ruler on the planet kneels to you.'] };
  const names = { chronicle: 'The story so far', settings: 'Settings', help: 'How to be a god', goals: 'Goals', realms: 'Realms', tome: 'Tomes', soul: 'Your nature', faith: 'Your faith', legend: 'Your legend', prayers: 'Who is asking' };
  const help = [['Travel', 'Drag the land, or W A S D'], ['Look around', 'Scroll to zoom. Right-drag or Q and E to turn'], ['Look closer', 'Click a person, a town or the Guardian'], ['Help', 'Look for golden sparks. Click the person, then choose how'], ['Talk', 'Click a person, then Talk to them. It is free'], ['Pick up', 'Press and hold a person, tree, rock or cart'], ['Throw', 'Let go while moving'], ['Miracles', 'Keys 1 to 8, or Z for all of them, then click'], ['Rain, growth, healing', 'Hold to pour and move your hand. Right-click puts it away'], ['Chapters', 'Every two years there is a feast, and a good place to stop'], ['Time', 'Space to pause. Comma and full stop for speed'], ['Get around', 'Tab goes to the next person you can help. M shows the whole world. Backspace goes back'], ['Pages', 'T tomes, O prayers, Y faith, N nature, R realms, L goals, C story'], ['Visit', 'P your prophets, G the Guardian'], ['Views', 'F faith map, B borders, H hide everything']];
</script>
{#if ui.goal}
  <div class="veil"><div class="slab win" role="dialog" aria-modal="true" aria-label="Your legend" {@attach modal}><h1>{LEGACY[ui.goal]?.name ?? wins[ui.goal]?.[0]}</h1><p>{LEGACY[ui.goal]?.won ?? wins[ui.goal]?.[1]}</p>{#if LEGACY[ui.goal]}<p class="star"><Icon name="lit" size={30} />{ui.lit ? 'A star is lit. A new way to begin' : 'Its star is already lit'}: {START_OF[ui.goal].name.toLowerCase()}</p>{/if}<button class="btn main" onclick={() => (ui.goal = '')}>Keep watching over them</button></div></div>
{:else if ui.panel === 'tome'}
  <Tome {game} />
{:else if ui.panel}
  <div class="veil" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) ui.panel = ''; }}>
    <div class={['slab box', 'wide']} role="dialog" aria-modal="true" aria-label={names[ui.panel]} {@attach modal}>
      <button class="close" aria-label="Close" onclick={() => (ui.panel = '')}><Icon name="x" size={24} /></button><Tabs {game} /><h1>{names[ui.panel]}</h1>
      {#if ui.panel === 'chronicle'}
        <ol>{#each ui.chronicle as c (c.i)}<li class={[(c.big) && 'big']}><button onclick={() => game.goEntry(c.i)}><span>{c.text}</span><small>{c.when}</small></button></li>{:else}<li>Nothing worth writing down yet.</li>{/each}</ol>
      {:else if ui.panel === 'goals'}
        {#if ui.chapter}<section class="chap"><div><h2>Chapter {ui.chapter.n}</h2><p>{ui.chapter.left ? `The feast is in ${ui.chapter.left} ${ui.chapter.left === 1 ? 'month' : 'months'}` : 'The feast is near'}. {ui.chapter.vow ? `Your vow: ${ui.chapter.vow.toLowerCase()}` : ui.chapter.vows ? 'No vow. You are just playing' : 'Your first goals lead the way'}</p></div>{#if ui.chapter.vows}<button class="btn" onclick={() => game.vows()}>{ui.chapter.vow ? 'Change vow' : 'See the vows'}</button>{/if}
          {#if ui.chapter.gifts.length}<ul>{#each ui.chapter.gifts as g (g.id)}<li title={g.line}><Icon name={g.icon} size={22} /><span><b>{g.name}</b>{g.line}</span></li>{/each}</ul>{/if}</section>{/if}
        <p class="soft">{ui.mayWay ? 'Track up to two sets of goals, and swap them any time. Play however you like: every goal counts, tracked or not.' : `First steps: ${game.sim.s.steps?.length ?? 0} of ${START.length} done. Win one follower to see more.`}</p>
        <div class="ways">{#each WAYS_ON as w}{@const n = ui.ways.find((q) => q.id === w.id)?.done ?? 0}{@const on = ui.follow.includes(w.id)}<article class={[on && 'on']}><h2><Icon name={w.icon} size={26} />{w.name}</h2><p>{w.line}</p><ul>{#each w.goals as g}<li class={[(game.sim.s.steps?.includes(g.id) && ui.date) && 'done']}>{g.title}</li>{/each}</ul><p class="soft">{n} of {w.goals.length} done. Tomes: {w.tomes}</p><button class={['btn', on && 'main']} aria-pressed={on} disabled={!ui.mayWay} onclick={() => game.setWay(w.id)}>{on ? 'Tracking. Stop' : 'Track'}</button></article>{/each}</div>
      {:else if ui.panel === 'legend'}
        <Legend />
      {:else if ui.panel === 'prayers'}
        <Prayers {game} />
      {:else if ui.panel === 'realms'}
        <div class="realms">{#each ui.realms as r (r.id)}<article style:--c={r.color}>
          <h2>{r.name}</h2><p class="lead"><b>{Math.round(r.share * 100)}%</b> follow you</p>
          <p>{r.crowned ? 'Ruled' : 'Led'} by {r.ruler}, who follows {godName(r.rulerGod)}</p>
          {#if r.towns.length > 1}<p class="soft">{r.towns.join(', ')}</p>{/if}
          {#if r.faith >= 0}<p class={[r.faith === 0 && 'up']}>Official god: {r.faith === 0 ? 'you' : ui.gods[r.faith].name}</p>{/if}{#if r.ban.length}<p class="dn">Forbids prayer to {r.ban.join(', ')}</p>{/if}
          {#if r.friends}<p class="soft">Friendly with {r.friends}</p>{/if}{#if r.foes}<p class="dn">Hostile to {r.foes}</p>{/if}
          <button class="btn" onclick={() => { ui.panel = ''; game.selectTown(r.at); game.fly(game.sim.planet.sites[r.at].c, 24); }}>Visit</button>
        </article>{/each}</div>
        <div class="foot"><button class="btn" onclick={() => { ui.panel = ''; if (ui.overlay !== 2) game.toggleOverlay(2); }}>Show borders on the land</button></div>
      {:else if ui.panel === 'faith'}
        <Faith {game} />
      {:else if ui.panel === 'soul'}
        <Soul {game} />
      {:else if ui.panel === 'help'}
        <dl>{#each help as [a, b]}<dt>{a}</dt><dd>{b}</dd>{/each}</dl>
      {:else}
        {#each [['music', 'Music'], ['sfx', 'Effects'], ['air', 'Wind and rain'], ['shake', 'Camera shake']] as [k, n]}<label class="set"><span>{n}</span><input type="range" min="0" max="1" step="0.05" bind:value={ui.opts[k as 'music']} oninput={() => game.applyOptions()} /></label>{/each}
        {#each [['big', 'Larger text'], ['clear', 'High contrast, with patterns for each god']] as [k, n]}<label class="set"><span>{n}</span><input type="checkbox" bind:checked={ui.opts[k as 'big']} onchange={() => game.applyOptions()} /></label>{/each}
        <label class="set"><span>Fewer flashes, no shake</span><input type="checkbox" bind:checked={ui.opts.calm} onchange={() => game.applyOptions()} /></label>
        <div class="set"><span>Picture{ui.opts.quality < 0 ? `, now ${['fast', 'good', 'best'][ui.picture]}` : ''}</span><div class="seg">{#each [[-1, 'Auto'], [0, 'Fast'], [1, 'Good'], [2, 'Best']] as [v, n]}<button class={[(ui.opts.quality === v) && 'on']} aria-pressed={ui.opts.quality === v} onclick={() => { ui.opts.quality = v as number; game.applyOptions(); }}>{n}</button>{/each}</div></div>
        <div class="foot"><button class="btn" onclick={() => (ui.panel = 'help')}>Controls</button><button class="btn" onclick={async () => { if (await game.save()) game.toast('Saved', 'good'); }}>Save now</button><button class="btn" onclick={() => game.download()}>Keep a copy as a file</button>{#if ui.install}<button class="btn" onclick={install}>Install the game</button>{/if}<button class="btn" onclick={() => game.toTitle()}>Main menu</button></div>{#if ui.installHow}<p class="how" role="status">{ui.installHow}</p>{/if}
        <div class="ver"><span>Version {VERSION}{VERSION_DATE ? `, ${VERSION_DATE}` : ''}</span>{#if canCheck()}<button class="btn" disabled={looked === 'Looking'} onclick={async () => { looked = 'Looking'; looked = await game.update(); }}>Look for a newer version</button>{/if}{#if looked}<span role="status">{looked}</span>{/if}</div>
      {/if}
    </div>
  </div>
{/if}
<style>
  .ways { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 12px 0 8px; } .ways article { padding: 14px 16px 18px; border-radius: 6px; background: #fff; display: flex; flex-direction: column; gap: 8px; } .ways .on { box-shadow: 0 0 0 3px var(--you); } .ways h2 { display: flex; gap: 9px; align-items: center; } .ways ul { list-style: none; padding: 0; } .ways li { padding: 3px 0; } .ways li::before { content: ''; display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 9px; box-shadow: inset 0 0 0 2px var(--soft); } .ways .done { color: var(--good); font-weight: 700; } .ways .done::before { background: var(--good); box-shadow: none; } .ways .btn { margin-top: auto; justify-self: stretch; } @media (max-width: 760px) { .ways { grid-template-columns: 1fr; } }
  .veil { position: fixed; inset: 0; background: #06161d94; display: grid; place-items: center; padding: 24px; animation: f .2s; z-index: 5; } @keyframes f { from { opacity: 0; } }
  .box { position: relative; width: min(600px, 100%); max-height: 90vh; overflow: auto; outline: 0; padding: 24px 34px 28px; } .box > :global(ol), .set, dl { max-width: 680px; } .close { position: absolute; z-index: 1; right: 12px; top: 12px; width: 44px; height: 44px; display: grid; place-items: center; } h1 { font-size: 36px; margin-bottom: 18px; }
  .wide { width: min(1040px, 100%); } .realms { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; } article { background: #fff; border-radius: 6px; border-left: 8px solid var(--c); padding: 14px 16px 16px; display: grid; gap: 5px; align-content: start; } article h2 { font-size: 23px; } .lead b { font-size: 24px; } article .btn { justify-self: start; margin-top: 8px; } .soft { color: var(--soft); } .how { margin-top: 12px; font-weight: 700; } h2 { font-size: 27px; } .up { color: var(--good); font-weight: 700; } .dn { color: var(--bad); }
  .ver { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--line); color: var(--soft); } .win .star { display: flex; gap: 10px; align-items: center; justify-content: center; font-weight: 700; } .win .star :global(path) { fill: #f0b63a; } .win .star :global(svg) { color: #b8860b; flex: none; }
  .win { padding: 42px 48px; text-align: center; max-width: 560px; } .win h1 { font-size: 50px; } .win p { font-size: 21px; margin-bottom: 26px; }
  ol { list-style: none; padding: 0; } li { border-top: 1px solid var(--line); } li button { width: 100%; text-align: left; padding: 11px 6px; display: flex; gap: 18px; justify-content: space-between; } li button:hover { background: #fff; } li.big span { font-weight: 700; } small { color: var(--soft); white-space: nowrap; font-size: 15px; }
  dl { display: grid; grid-template-columns: 124px 1fr; row-gap: 11px; } dt { font-weight: 700; }
  .set { display: flex; justify-content: space-between; align-items: center; min-height: 50px; gap: 20px; } input[type=range] { width: 260px; height: 30px; accent-color: var(--sea); } input[type=checkbox] { width: 26px; height: 26px; accent-color: var(--sea); } .seg { display: flex; } .seg button { padding: 9px 16px; min-height: 44px; background: var(--stone2); } .seg button:first-child { border-radius: 6px 0 0 6px; } .seg button:last-child { border-radius: 0 6px 6px 0; } .seg .on { background: var(--sea); color: #fff; } .foot { display: flex; gap: 10px; margin-top: 20px; flex-wrap: wrap; }
  @media (max-width: 760px) { input[type=range] { width: 150px; } .realms { grid-template-columns: 1fr; } }
  .chap { display: grid; grid-template-columns: 1fr auto; gap: 10px 20px; align-items: center; background: #fff; border-radius: 6px; padding: 14px 18px 16px; margin-bottom: 16px; } .chap ul { grid-column: 1 / -1; list-style: none; padding: 10px 0 0; margin: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px 18px; border-top: 1px solid var(--line); } .chap ul li { border: 0; padding: 0; display: flex; gap: 10px; font-size: 16px; line-height: 1.25; } .chap li b { display: block; } .chap li :global(svg) { flex: none; }
</style>
