<script lang="ts">
  import { onMount } from 'svelte';
  import { ui } from '../state.svelte';
  import { Game } from '../game';
  import Icon from './Icon.svelte';
  import Title from './Title.svelte';
  import Side from './Side.svelte';
  import Panel from './Panel.svelte';
  let canvas: HTMLCanvasElement, labels: HTMLDivElement, game = $state.raw<Game | null>(null), tip = $state('');
  onMount(() => { setTimeout(() => { try { const g = new Game(canvas, labels); void g.boot().catch((e) => { console.error(e); ui.error = 'The game could not start.'; }); game = g; (window as unknown as { __game: Game }).__game = g; } catch (e) { console.error(e); ui.error = 'This browser could not start 3D graphics.'; } }, 30); });
  const prayers = $derived([...ui.prayers].sort((a, b) => +b.urgent - +a.urgent || a.left - b.left).slice(0, 3));
  const shown = $derived(ui.powers.find((p) => p.id === (tip || ui.armed)));
</script>
<div class="stage"><canvas bind:this={canvas} aria-label="The world"></canvas></div>
<div class="labels" bind:this={labels}></div>
{#if ui.error}<p class="slab err">Something went wrong. Reload the page to continue from your last save.<br /><small>{ui.error}</small></p>{/if}
{#if ui.screen === 'loading' && !ui.error}<p class="load">Of Gods and Men</p>{/if}
{#if game && ui.screen === 'title'}<Title {game} />{/if}
{#if game && ui.screen === 'play'}
  {#if !ui.hideHud}
    <header style:--you={ui.gods[0]?.color}>
      <button class="slab me" onclick={() => game!.open('faith')} aria-label="Your faith" title="Your faith (Y)">
        <span class="lv"><b>{ui.followers}</b> of {ui.pop} follow you</span>
        <span class="shares">{#each ui.shares as v, i}<i style:width="{v * 100}%" style:background={ui.gods[i]?.color}></i>{/each}</span>
        <span class="rank"><span>{ui.levelName}</span><span class="bar"><i style:width="{ui.levelK * 100}%"></i></span></span>
      </button>
      <button class="slab soul" onclick={() => game!.open('soul')} aria-label="What kind of god you are: {ui.soul.name}" title="Your nature (N)"><i style:left="{50 + ui.soul.warm * 0.42}%" style:top="{50 - ui.soul.good * 0.42}%"></i></button>
      {#if ui.hint}<p class="slab hint" role="status">{ui.hint}</p>{/if}
      <nav class="slab">
        <span class="date">{ui.date}</span>
        <button class={[(ui.speed === 0) && 'on']} aria-label="Pause" title="Pause (Space)" onclick={() => game!.setSpeed(0)}><Icon name="pause" size={22} /></button>
        {#each [1, 3, 8] as s}<button class={[(ui.speed === s) && 'on']} aria-label="Speed {s}" onclick={() => game!.setSpeed(s)}>{s}×</button>{/each}
        <button class={[(ui.overlay === 1) && 'on']} aria-label="Faith map" title="Faith map (F)" onclick={() => game!.toggleOverlay(1)}><Icon name="map" size={23} /></button>
        <button class={[(ui.overlay === 2) && 'on']} aria-label="Realms" title="Realms (R)" onclick={() => game!.open('realms')}><Icon name="crown" size={24} /></button>
        <button aria-label="Chronicle" title="Chronicle (C)" onclick={() => game!.open('chronicle')}><Icon name="book" size={23} /></button>
        <button aria-label="Settings" title="Settings (Esc)" onclick={() => (ui.panel = 'settings')}><Icon name="gear" size={23} /></button>
      </nav>
    </header>
    <aside aria-label="Prayers">
      {#if ui.war}<button class="slab prayer war" onclick={() => game!.goWar()}><b>{ui.war.text}</b><span>{ui.war.line}</span></button>{/if}
      {#each prayers as p (p.id)}
        <button class={['slab prayer', (p.urgent) && 'urgent']} onclick={() => game!.goPrayer(p.id)}><b>{p.title} in {p.town}</b><span>{p.tip}</span><span class="bar"><i style:width="{p.left * 100}%"></i></span></button>
      {/each}
    </aside>
    <Side {game} />
    <footer style:--you={ui.gods[0]?.color}>
      <p class={['say', (ui.aim && !/^\d/.test(ui.aim)) && 'no']}>{#if ui.holding}{ui.holding}{:else if shown}<b>{shown.name}</b> {ui.armed && !tip ? ui.aim || shown.line : shown.line}{/if}</p>
      <div class="slab powers" onwheel={(e) => { e.currentTarget.scrollLeft += e.deltaY; }} style:--n={ui.powers.length + (ui.guardian ? 1 : 0) + (ui.apostles ? 1 : 0)}>
        <div class="ess" title="Essence, from the faithful"><span><b>{ui.essence}</b> / {ui.max}</span><small>Essence, +{ui.income < 9.5 ? ui.income.toFixed(1) : Math.round(ui.income)} a month</small><div class="bar"><i style:width="{(ui.essence / ui.max) * 100}%"></i></div></div>
        <button class={['pw tome', (ui.canLearn > 0 || ui.canOpen) && 'ready']} aria-label="The Tome, {ui.insight} insight" onclick={() => game!.open('tome')}><kbd>T</kbd><Icon name="book" size={34} /><span>Tome</span><small>{ui.insight} insight</small></button>
        {#each ui.powers as p, i}
          <button class={['pw', (ui.armed === p.id) && 'on', (!p.ok) && 'poor']} aria-pressed={ui.armed === p.id} aria-label="{p.name}, {p.cost} essence" onclick={() => game!.arm(p.id)} onpointerenter={(e) => { if (e.pointerType === 'mouse') tip = p.id; }} onpointerleave={() => (tip = '')}>{#if i < 9}<kbd>{i + 1}</kbd>{/if}<Icon name={p.id} size={34} /><span>{p.name}</span><small>{p.cost}</small></button>
        {/each}
        {#if ui.apostles}<button class="pw beast" aria-label="Visit your apostles" onclick={() => game!.goApostle()}><kbd>P</kbd><Icon name="prophet" size={34} /><span>{ui.apostles === 1 ? 'Apostle' : 'Apostles'}</span><small>{ui.apostles} of {ui.seats}</small></button>{/if}
        {#if ui.guardian}<button class="pw beast" aria-label="Visit {ui.guardianName}" onclick={() => game!.goGuardian()}><kbd>G</kbd><Icon name="beast" size={34} /><span>{ui.guardianName}</span><small>Visit</small></button>{/if}
      </div>
    </footer>
  {/if}
  <div class="toasts" role="status">{#each ui.toasts as t (t.id)}<p class={t.tone}>{t.text}</p>{/each}</div>
  <Panel {game} />
{/if}
<style>
  .load { position: fixed; inset: 0; display: grid; place-items: center; color: #fff; font: 40px var(--head); } .err { position: fixed; left: 50%; top: 40%; transform: translateX(-50%); padding: 24px; z-index: 9; }
  header { position: fixed; left: 18px; right: 18px; top: 16px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; pointer-events: none; } header > * { pointer-events: auto; }
  .me { padding: 12px 16px 15px; width: 252px; text-align: left; display: grid; gap: 8px; } .me b { font-size: 30px; line-height: 1; } .rank { display: grid; grid-template-columns: auto 1fr; gap: 10px; align-items: center; } .rank i { background: var(--you); } .me:hover, nav button:hover { background: #fff; }
  .soul { position: relative; width: 74px; height: 74px; flex: none; margin-right: auto; background: linear-gradient(var(--line), var(--line)) center / 100% 2px no-repeat, linear-gradient(var(--line), var(--line)) center / 2px 100% no-repeat, linear-gradient(#e7f3e6, #f1dcd8); } .soul i { position: absolute; width: 18px; height: 18px; margin: -9px; border-radius: 50%; background: var(--you); border: 3px solid var(--ink); transition: left .5s, top .5s; } .soul:hover { filter: brightness(1.05); }
  .hint { padding: 13px 22px 16px; font-size: 20px; font-weight: 700; pointer-events: none; text-align: center; max-width: 560px; text-wrap: balance; }
  nav { display: flex; align-items: center; padding: 4px 6px 7px 16px; } .date { min-width: 122px; } nav button { min-width: 42px; height: 44px; border-radius: 5px; display: grid; place-items: center; font-weight: 700; } nav .on { background: var(--ink); color: #fff; } nav .on:hover { background: var(--ink); }
  aside { position: fixed; left: 18px; top: 142px; width: 252px; display: grid; gap: 9px; } .prayer { text-align: left; padding: 11px 16px 15px; display: grid; gap: 4px; animation: p .3s ease-out; } @keyframes p { from { transform: translateX(-30px); opacity: 0; } } .prayer:hover { background: #fff; } .prayer b { font-size: 18px; } .prayer .bar { margin-top: 5px; height: 6px; } .urgent b { color: var(--bad); } .urgent .bar i { background: var(--bad); }
  footer { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); display: grid; justify-items: center; gap: 8px; pointer-events: none; width: max-content; max-width: calc(100vw - 16px); } .say { min-height: 26px; color: #fff; font-size: 19px; text-align: center; text-shadow: 0 1px 4px #04141b, 0 0 12px #04141b; } .say.no { color: #ffc9bd; }
  .powers { pointer-events: auto; display: flex; gap: 4px; padding: 8px 10px 11px; max-width: 100%; overflow-x: auto; } .ess { flex: none; width: 168px; padding: 8px 14px 0 8px; } .ess b { font-size: 30px; line-height: 1; } .ess small { display: block; margin: 3px 0 8px; color: var(--soft); font-size: 15px; } .ess i { background: var(--you); }
  .pw { position: relative; width: clamp(62px, calc((100vw - 330px) / var(--n)), 92px); padding: 9px 4px 6px; border-radius: 5px; display: grid; justify-items: center; gap: 1px; font-weight: 700; flex: none; line-height: 1.15; } .pw small { font-weight: 400; color: var(--soft); font-size: 15px; } .pw:hover { background: #fff; } .pw.on { background: var(--ink); color: #fff; } .pw.on small { color: #cfe0e2; } .pw.poor { color: #6b8187; } kbd { position: absolute; left: 7px; top: 4px; font: 14px var(--body); color: var(--soft); } .on kbd { color: #cfe0e2; } .beast { border-left: 1px solid var(--line); } .tome { width: 96px; border-right: 1px solid var(--line); border-radius: 5px 0 0 5px; } .ready { color: var(--sea); } .ready small { color: var(--sea); font-weight: 700; } .ready::after { content: ''; position: absolute; right: 26px; top: 6px; width: 11px; height: 11px; border-radius: 50%; background: var(--you); box-shadow: 0 0 0 2px #fff; animation: g 1.4s ease-in-out infinite alternate; } @keyframes g { to { transform: scale(1.4); } } .war b { color: var(--bad); }
  .toasts { position: fixed; left: 50%; bottom: 178px; transform: translateX(-50%); display: grid; gap: 6px; justify-items: center; pointer-events: none; } .toasts p { background: #0b232be0; color: #fff; padding: 8px 18px 10px; border-radius: 5px; animation: t .25s ease-out; text-align: center; } .toasts .good { color: #d3ffe0; } .toasts .bad { color: #ffd0c6; } @keyframes t { from { transform: translateY(12px); opacity: 0; } }
  @media (max-width: 1080px) { .hint { position: fixed; bottom: 172px; left: 50%; transform: translateX(-50%); width: max-content; max-width: 90vw; } .date { display: none; } }
  @media (max-width: 760px) { header { left: 8px; right: 8px; top: 8px; flex-wrap: wrap; gap: 6px; } .soul { width: 56px; height: 56px; margin: 0; } .me { width: calc(100% - 62px); padding: 8px 12px 11px; gap: 4px; } .rank { display: none; } nav { width: 100%; justify-content: space-between; padding: 2px 6px 5px; } .hint { position: static; transform: none; font-size: 17px; padding: 8px 12px 11px; width: 100%; } aside { left: 8px; right: 8px; width: auto; top: 200px; pointer-events: none; } .prayer { pointer-events: auto; padding: 7px 12px 10px; width: 62%; } .prayer:nth-child(n+2):not(.war) { display: none; } .ess { width: 104px; flex: none; } .pw { width: 72px; } kbd { display: none; } footer { bottom: 8px; } }
</style>
