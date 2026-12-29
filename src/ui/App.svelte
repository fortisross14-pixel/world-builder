<script lang="ts">
  import { onMount } from 'svelte';
  import { ui } from '../state.svelte';
  import { Game } from '../game';
  import Icon from './Icon.svelte';
  import Title from './Title.svelte';
  import Side from './Side.svelte';
  import Panel from './Panel.svelte';
  import { MIRACLES } from '../sim/data';
  import { PRACTICE } from '../sim/pour';
  import Event from './Event.svelte';
  let canvas: HTMLCanvasElement, labels: HTMLDivElement, game = $state.raw<Game | null>(null), tip = $state(''), list = $state(false);
  onMount(() => { setTimeout(() => { try { const g = new Game(canvas, labels); void g.boot().catch((e) => { console.error(e); ui.error = 'The game could not start.'; }); game = g; (window as unknown as { __game: Game }).__game = g; } catch (e) { console.error(e); ui.error = 'This browser could not start 3D graphics.'; } }, 30); });
  const prayers = $derived([...ui.prayers].sort((a, b) => +b.urgent - +a.urgent || a.left - b.left).slice(0, 2));
  const bar = $derived(ui.fav.map((id) => ui.powers.find((p) => p.id === id)).filter((p) => !!p));
  let look = $state(''); const seen = $derived(Math.max(0, ui.quests.findIndex((q) => q.id === look)));
  const shown = $derived(ui.powers.find((p) => p.id === (tip || ui.armed)));
</script>
<div class="stage"><canvas bind:this={canvas} aria-label="The world"></canvas></div>
<div class={['labels', ui.armed && ui.powers.some((p) => p.id === ui.armed && p.rate) && 'pouring']} bind:this={labels}></div>
{#if ui.error}<p class="slab err">Something went wrong. Reload the page to continue from your last save.<br /><small>{ui.error}</small></p>{/if}
{#if ui.screen === 'loading' && !ui.error}<p class="load">Of Gods and Men</p>{/if}
{#if game && ui.screen === 'title'}<Title {game} />{/if}
{#if game && ui.screen === 'play' && ui.practice}
  <div class="drill"><div class="slab top"><h2>Practice field</h2><p>Hold to pour. Move your hand to guide it. Let go to stop.</p><small>Nothing counts here. Scroll to come closer, use the arrow keys to travel, drag with the right button to turn.</small></div><button class="btn main" onclick={() => game!.leavePractice()}>Leave</button></div>
  <div class="drillbar"><p class="say">{MIRACLES[ui.armed!]?.line}</p><div class="slab powers">{#each PRACTICE as k, i}<button class={['pw', ui.armed === k && 'on']} aria-pressed={ui.armed === k} onclick={() => game!.arm(k)}><kbd>{i + 1}</kbd><Icon name={k} size={34} /><span>{MIRACLES[k].name}</span></button>{/each}</div></div>
  <div class="toasts" role="status">{#each ui.toasts as t (t.id)}<p class={t.tone}>{t.text}</p>{/each}</div>
{:else if game && ui.screen === 'play'}
  {#if !ui.hideHud}
    <header style:--you={ui.gods[0]?.color}>
      <button class="slab me" onclick={() => game!.open('faith')} aria-label="Your faith" title="Your faith (Y)">
        <span class="lv"><b>{ui.followers}</b> of {ui.pop} follow you</span>
        <span class="shares">{#each ui.shares as v, i}<i style:width="{v * 100}%" style:background={ui.gods[i]?.color}></i>{/each}</span>
        <span class="rank"><span>{ui.levelName}</span><span class="bar"><i style:width="{ui.levelK * 100}%"></i></span></span>
      </button>
      <button class="slab soul" onclick={() => game!.open('soul')} aria-label="What kind of god you are: {ui.soul.name}" title="Your nature (N)"><i style:left="{50 + ui.soul.warm * 0.42}%" style:top="{50 - ui.soul.good * 0.42}%"></i></button>
      {#if ui.hint}<p class="slab hint" role="status">{ui.hint}</p>{/if}
      <nav class="slab time" aria-label="Time">
        <span class="date">{ui.date}</span>
        <button class={[(ui.speed === 0) && 'on']} aria-label="Pause" title="Pause (Space)" onclick={() => game!.setSpeed(0)}><Icon name="pause" size={22} /></button>
        {#each [1, 3, 8] as s}<button class={[(ui.speed === s) && 'on']} aria-label="Speed {s}" onclick={() => game!.setSpeed(s)}>{s}×</button>{/each}
      </nav>
      <nav class="slab menu" aria-label="Menu">
        <button class={[(ui.overlay === 1) && 'on']} aria-pressed={ui.overlay === 1} title="Colour the land by faith (F)" onclick={() => game!.toggleOverlay(1)}><Icon name="map" size={22} /><span>Map</span></button>
        {#each [['faith', 'people', 'Faith', 'Y'], ['soul', 'scales', 'Nature', 'N'], ['realms', 'crown', 'Realms', 'R'], ['goals', 'laurel', 'Goals', 'L'], ['settings', 'gear', 'Menu', 'Esc']] as [k, i, n, key]}<button class={[ui.panel === k && 'on']} title="{n} ({key})" onclick={() => game!.open(k as 'faith')}><Icon name={i} size={22} /><span>{n}</span></button>{/each}
      </nav>
    </header>
    <aside aria-label="Prayers">
      {#each ui.quests as q, i (q.id)}{#if i === seen}<div class="slab quest"><h2><Icon name={q.icon} size={24} />{q.title}</h2><p>{q.how}</p>{#if q.n > 1}<div class="bar" role="meter" aria-label={q.title} aria-valuemin="0" aria-valuemax={q.n} aria-valuenow={q.k}><i style:width="{(q.k / q.n) * 100}%"></i></div><small>{q.k} of {q.n}</small>{/if}<button class="btn main" onclick={() => game!.showMe(q.id)}>Show me</button></div>
        {:else}<button class="slab also" onclick={() => (look = q.id)}><Icon name={q.icon} size={20} /><span>{q.title}</span>{#if q.n > 1}<b>{q.k} of {q.n}</b>{/if}</button>{/if}{/each}
      {#if !ui.quests.length && ui.mayWay}<div class="slab quest"><h2><Icon name="omen" size={24} />{ui.follow.length ? 'All tracked goals done' : 'Goals to track'}</h2><p>{ui.follow.length ? 'Track others, or just play' : 'Only if you want something to aim for'}</p><button class="btn main" onclick={() => game!.open('goals')}>Choose</button></div>{/if}
      {#if ui.war}<button class="slab prayer war" onclick={() => game!.goWar()}><b>{ui.war.text}</b><span>{ui.war.line}</span></button>{/if}
      {#each prayers as p (p.id)}
        <button class={['slab prayer', (p.urgent) && 'urgent']} onclick={() => game!.goPrayer(p.id)}><b>{p.title} in {p.town}</b><span>{p.tip}</span><span class="bar"><i style:width="{p.left * 100}%"></i></span></button>
      {/each}
      {#if ui.prayers.length > 2}<button class="slab also" onclick={() => game!.open('prayers')}><Icon name="bell" size={20} /><span>All {ui.prayers.length} prayers</span></button>{/if}
      <button class={['slab next', ui.canHelp > 0 && 'some']} title="Next person you can help (Tab)" onclick={() => game!.nextNeed()}><Icon name="people" size={24} /><span>{ui.canHelp ? `${ui.canHelp} ${ui.canHelp === 1 ? 'person' : 'people'} you can help` : 'Nobody you can help yet'}</span></button>
      <div class="slab places"><button class="fold" aria-expanded={list} onclick={() => (list = !list)}>Towns</button>
        <div class={['rows', list && 'shown']}>{#each ui.places.filter((t) => t.found) as t (t.id)}<button onclick={() => { list = false; game!.goTown(t.id); }}><i style:background={t.color || '#c9d4cf'}></i><span>{t.name}</span>{#if t.trouble}<em>Trouble</em>{:else if t.asks}<u aria-label="{t.asks} you can help">{t.asks}</u>{/if}<b>{Math.round(t.share * 100)}%</b></button>{/each}
        {#if ui.places.some((t) => !t.found)}<p>{ui.places.filter((t) => !t.found).length} still to find</p>{/if}</div>
      </div>
      <div class="slab view"><button title="The whole world (M)" onclick={() => game!.whole()}><Icon name="globe" size={22} /><span>{ui.wide && ui.canBack ? 'Zoom in' : 'Whole world'}</span></button><button disabled={!ui.canBack} title="Back to the last view (Backspace)" onclick={() => game!.back()}><Icon name="back" size={22} /><span>Back</span></button></div>
    </aside>
    <Side {game} />
    <footer style:--you={ui.gods[0]?.color}>
      {#if ui.tray}<div class="slab pop tray" role="dialog" aria-label="All your powers"><p>Pick one to use it. The star keeps it in the bar.</p><div>{#each ui.powers as p (p.id)}<div class={['cell', ui.armed === p.id && 'on', !p.ok && 'poor']}><button class="use" onclick={() => { game!.arm(p.id); ui.tray = false; }} onpointerenter={(e) => { if (e.pointerType === 'mouse') tip = p.id; }} onpointerleave={() => (tip = '')}><Icon name={p.id} size={28} /><span>{p.name}</span><small>{p.rate ? `${p.rate.toFixed(1)}/s` : p.cost}</small></button><button class={['star', ui.opts.fav.includes(p.id) && 'held']} aria-pressed={ui.opts.fav.includes(p.id)} aria-label="Keep {p.name} in the bar" onclick={() => game!.pinPower(p.id)}><Icon name="pin" size={17} /></button></div>{/each}</div></div>{/if}
      {#if ui.purse}<div class="slab pop purse" role="dialog" aria-label="Where essence comes from"><h2>Essence each month</h2>{#each ui.ledger as l}<p><span>{l.name}</span><b>{l.n > 0 ? '+' : ''}{l.n.toFixed(1)}</b></p>{/each}<p class="sum"><span>You can keep {ui.max}</span><b>+{ui.income.toFixed(1)}</b></p><small>Gifts from pilgrims and prayers can lift you half as high again, and holy places let you keep more.</small><h2>Insight</h2><p><span>From worship, each month</span><b>+{ui.devotion.toFixed(1)}</b></p>{#each ui.earned.slice(0, 3) as e}<p><span>{e.why}</span><b>+{e.n}</b></p>{/each}</div>{/if}
      <p class={['say', (ui.aim && !/^\d/.test(ui.aim)) && 'no']}>{#if ui.holding}{ui.holding}{:else if shown}<b>{shown.name}</b> {ui.armed && !tip ? ui.aim || shown.line : shown.line}{/if}</p>
      <div class="slab powers" onwheel={(e) => { e.currentTarget.scrollLeft += e.deltaY; }} style:--n={bar.length + (ui.powers.length > bar.length ? 1 : 0) + (ui.guardian ? 1 : 0) + (ui.apostles ? 1 : 0)}>
        <button class="ess" aria-expanded={ui.purse} title="Where it comes from" onclick={() => { ui.purse = !ui.purse; ui.tray = false; }}><span><b>{ui.essence}</b> / {ui.max}</span><small>Essence, +{ui.income < 9.5 ? ui.income.toFixed(1) : Math.round(ui.income)} a month</small><span class="bar"><i style:width="{Math.min(1, ui.essence / ui.max) * 100}%"></i></span></button>
        <button class={['pw tome', (ui.canLearn > 0 || ui.canOpen) && 'ready']} aria-label="The Tome, {ui.insight} insight" onclick={() => game!.open('tome')}><kbd>T</kbd><Icon name="book" size={34} /><span>Tome</span><small>{ui.insight} insight</small></button>
        {#each bar as p, i (p.id)}
          <button class={['pw', (ui.armed === p.id) && 'on', (!p.ok) && 'poor']} aria-pressed={ui.armed === p.id} aria-label="{p.name}, {p.rate ? `${p.rate.toFixed(1)} essence a second` : `${p.cost} essence`}" onclick={() => game!.arm(p.id)} onpointerenter={(e) => { if (e.pointerType === 'mouse') tip = p.id; }} onpointerleave={() => (tip = '')}>{#if i < 8}<kbd>{i + 1}</kbd>{/if}<Icon name={p.id} size={34} /><span>{p.name}</span><small>{p.rate ? `${p.rate.toFixed(1)}/s` : p.cost}</small></button>
        {/each}
        {#if ui.powers.length > bar.length}<button class={['pw', ui.tray && 'on']} aria-expanded={ui.tray} aria-label="All {ui.powers.length} powers" onclick={() => { ui.tray = !ui.tray; ui.purse = false; }}><kbd>Z</kbd><Icon name="grid" size={34} /><span>All</span><small>{ui.powers.length}</small></button>{/if}
        {#if ui.apostles}<button class="pw beast" aria-label="Visit your prophets" onclick={() => game!.goApostle()}><kbd>P</kbd><Icon name="prophet" size={34} /><span>{ui.apostles === 1 ? 'Prophet' : 'Prophets'}</span><small>{ui.apostles} of {ui.seats}</small></button>{/if}
        {#if ui.guardian}<button class="pw beast" aria-label="Visit {ui.guardianName}" onclick={() => game!.goGuardian()}><kbd>G</kbd><Icon name="beast" size={34} /><span>{ui.guardianName}</span><small>Visit</small></button>{/if}
      </div>
    </footer>
  {/if}
  <div class="toasts" role="status">{#each ui.toasts as t (t.id)}<p class={t.tone}>{t.text}</p>{/each}</div>
  <Panel {game} />
  <Event {game} />
{/if}
<style>
  .drill { position: fixed; top: 16px; left: 18px; right: 18px; display: flex; justify-content: space-between; align-items: flex-start; pointer-events: none; } .drill > * { pointer-events: auto; } .drill .top { max-width: 460px; padding: 14px 20px 17px; display: grid; gap: 5px; } .drill h2 { font-size: 26px; } .drill small { color: var(--soft); font-size: 15px; }
  .drillbar { position: fixed; left: 0; right: 0; bottom: 16px; display: grid; justify-items: center; gap: 8px; pointer-events: none; } .drillbar .powers { pointer-events: auto; } .drillbar .pw { min-width: 88px; }
  .load { position: fixed; inset: 0; display: grid; place-items: center; color: #fff; font: 40px var(--head); } .err { position: fixed; left: 50%; top: 40%; transform: translateX(-50%); padding: 24px; z-index: 9; }
  header { position: fixed; left: 18px; right: 18px; top: 16px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; pointer-events: none; } header > * { pointer-events: auto; }
  .me { padding: 12px 16px 15px; width: 252px; text-align: left; display: grid; gap: 8px; } .me b { font-size: 30px; line-height: 1; } .rank { display: grid; grid-template-columns: auto 1fr; gap: 10px; align-items: center; } .rank i { background: var(--you); } .me:hover, nav button:hover { background: #fff; }
  .menu { padding-inline: 6px; } .menu button { min-width: 58px; height: 50px; align-content: center; gap: 0; font-size: 15px; line-height: 1.1; padding: 0 5px; } .time button { height: 50px; }
  .soul { position: relative; width: 74px; height: 74px; flex: none; margin-right: auto; background: linear-gradient(var(--line), var(--line)) center / 100% 2px no-repeat, linear-gradient(var(--line), var(--line)) center / 2px 100% no-repeat, linear-gradient(#e7f3e6, #f1dcd8); } .soul i { position: absolute; width: 18px; height: 18px; margin: -9px; border-radius: 50%; background: var(--you); border: 3px solid var(--ink); transition: left .5s, top .5s; } .soul:hover { filter: brightness(1.05); }
  .hint { padding: 13px 22px 16px; font-size: 20px; font-weight: 700; pointer-events: none; text-align: center; max-width: 560px; text-wrap: balance; }
  nav { display: flex; align-items: center; padding: 4px 6px 7px 16px; } .date { min-width: 122px; } nav button { min-width: 42px; height: 44px; border-radius: 5px; display: grid; place-items: center; font-weight: 700; } nav .on { background: var(--ink); color: #fff; } nav .on:hover { background: var(--ink); }
  aside { position: fixed; left: 18px; top: 142px; max-height: calc(100vh - 160px); width: 252px; display: flex; flex-direction: column; gap: 9px; pointer-events: none; } aside > * { pointer-events: auto; flex: none; }
  .quest { padding: 13px 16px 16px; border-left: 5px solid var(--you); } .quest h2 { font-size: 22px; display: flex; gap: 9px; align-items: center; } .quest p { margin: 6px 0 10px; font-size: 16px; color: var(--soft); } .quest .bar { margin-bottom: 11px; } .quest .btn { width: 100%; min-height: 40px; padding: 5px 12px 8px; }
  .quest small { display: block; margin: -7px 0 9px; color: var(--soft); font-size: 15px; } .also { display: flex; align-items: center; gap: 9px; min-height: 44px; padding: 5px 14px 8px; font-weight: 700; text-align: left; } .also b { margin-left: auto; color: var(--soft); font-weight: 400; white-space: nowrap; } .also:hover { background: #fff; }
  .next { display: flex; align-items: center; gap: 10px; padding: 8px 14px 11px; font-weight: 700; text-align: left; color: var(--soft); min-height: 46px; } .some { color: var(--ink); box-shadow: 0 -3px 0 #cfd9d3 inset, 0 10px 28px #06141a59, 5px 0 0 var(--gold, #f0b63a) inset; } .next:hover { background: #fff; }
  .places { padding: 6px 6px 9px; flex: 0 1 auto; min-height: 60px; overflow: auto; } .fold { display: none; } .rows button { width: 100%; display: flex; align-items: center; gap: 9px; min-height: 36px; padding: 2px 9px 4px; border-radius: 4px; text-align: left; } .rows button:hover { background: #fff; } .rows i { width: 11px; height: 11px; border-radius: 50%; box-shadow: inset 0 0 0 1px #12303a66; } .rows b { margin-left: auto; min-width: 42px; text-align: right; } .rows em { font-style: normal; font-weight: 700; font-size: 15px; color: var(--bad); } .rows u { text-decoration: none; min-width: 21px; padding: 0 6px 2px; border-radius: 11px; background: #f0b63a; font-weight: 700; font-size: 15px; text-align: center; } .rows p { color: var(--soft); padding: 4px 9px 0; font-size: 16px; }
  .view { display: grid; grid-template-columns: 1.5fr 1fr; padding: 3px 5px 6px; } .view button { display: flex; align-items: center; justify-content: center; gap: 7px; min-height: 42px; font-weight: 700; border-radius: 4px; } .view button:hover:not(:disabled) { background: #fff; } .view button:disabled { opacity: .45; cursor: default; } .prayer { text-align: left; padding: 11px 16px 15px; display: grid; gap: 4px; animation: p .3s ease-out; } @keyframes p { from { transform: translateX(-30px); opacity: 0; } } .prayer:hover { background: #fff; } .prayer b { font-size: 18px; } .prayer .bar { margin-top: 5px; height: 6px; } .urgent b { color: var(--bad); } .urgent .bar i { background: var(--bad); }
  footer { position: fixed; left: 50%; bottom: 16px; transform: translateX(-50%); display: grid; justify-items: center; gap: 8px; pointer-events: none; width: max-content; max-width: calc(100vw - 16px); } .say { min-height: 26px; color: #fff; font-size: 19px; text-align: center; text-shadow: 0 1px 4px #04141b, 0 0 12px #04141b; } .say.no { color: #ffc9bd; }
  .powers { pointer-events: auto; display: flex; gap: 4px; padding: 8px 10px 11px; max-width: 100%; overflow-x: auto; } .ess:hover { background: #fff; } .ess .bar { display: block; } .pop { pointer-events: auto; max-height: calc(100vh - 230px); overflow: auto; padding: 14px 18px 18px; } .tray { width: min(780px, 94vw); } .tray > p { color: var(--soft); margin-bottom: 9px; } .tray > div { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; } .cell { display: flex; background: #fff; border-radius: 5px; } .cell .use { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 4px 0 6px 9px; font-weight: 700; text-align: left; line-height: 1.1; } .cell small { margin-left: auto; font-weight: 400; color: var(--soft); } .cell .star { width: 40px; display: grid; place-items: center; color: #9db1b3; } .cell .held { color: var(--ink); } .cell .held :global(svg) { fill: var(--you); } .cell:hover { box-shadow: 0 0 0 2px var(--sea); } .cell.poor .use { color: #6b8187; } .cell.on { background: var(--ink); color: #fff; } .purse { width: 370px; } .purse h2 { font-size: 21px; margin-bottom: 6px; } .purse p { display: flex; justify-content: space-between; gap: 14px; padding: 4px 0; } .purse .sum { border-top: 1px solid var(--line); font-weight: 700; } .purse small { display: block; color: var(--soft); font-size: 15px; margin-bottom: 14px; }
  .ess { text-align: left; border-radius: 5px; flex: none; width: 168px; padding: 8px 14px 0 8px; } .ess b { font-size: 30px; line-height: 1; } .ess small { display: block; margin: 3px 0 8px; color: var(--soft); font-size: 15px; } .ess i { background: var(--you); }
  .pw { position: relative; width: clamp(62px, calc((100vw - 330px) / var(--n)), 92px); padding: 9px 4px 6px; border-radius: 5px; display: grid; justify-items: center; gap: 1px; font-weight: 700; flex: none; line-height: 1.15; } .pw small { font-weight: 400; color: var(--soft); font-size: 15px; } .pw:hover { background: #fff; } .pw.on { background: var(--ink); color: #fff; } .pw.on small { color: #cfe0e2; } .pw.poor { color: #6b8187; } kbd { position: absolute; left: 7px; top: 4px; font: 14px var(--body); color: var(--soft); } .on kbd { color: #cfe0e2; } .beast { border-left: 1px solid var(--line); } .tome { width: 96px; border-right: 1px solid var(--line); border-radius: 5px 0 0 5px; } .ready { color: var(--sea); } .ready small { color: var(--sea); font-weight: 700; } .ready::after { content: ''; position: absolute; right: 26px; top: 6px; width: 11px; height: 11px; border-radius: 50%; background: var(--you); box-shadow: 0 0 0 2px #fff; animation: g 1.4s ease-in-out infinite alternate; } @keyframes g { to { transform: scale(1.4); } } .war b { color: var(--bad); }
  .toasts { position: fixed; left: 50%; bottom: 178px; transform: translateX(-50%); display: grid; gap: 6px; justify-items: center; pointer-events: none; } .toasts p { background: #0b232be0; color: #fff; padding: 8px 18px 10px; border-radius: 5px; animation: t .25s ease-out; text-align: center; } .toasts .good { color: #d3ffe0; } .toasts .bad { color: #ffd0c6; } @keyframes t { from { transform: translateY(12px); opacity: 0; } }
  @media (max-width: 1700px) { aside { max-height: calc(100vh - 300px); } }
  @media (max-width: 1340px) { .hint { position: fixed; bottom: 172px; left: 50%; transform: translateX(-50%); width: max-content; max-width: 90vw; } .date { display: none; } .soul { margin-right: auto; } }
  @media (max-width: 760px) { header { left: 8px; right: 8px; top: 8px; flex-wrap: wrap; gap: 6px; } .soul { width: 56px; height: 56px; margin: 0; } .me { width: calc(100% - 62px); padding: 8px 12px 11px; gap: 4px; } .rank { display: none; } nav { width: 100%; justify-content: space-between; padding: 2px 6px 5px; } .hint { position: static; transform: none; font-size: 17px; padding: 8px 12px 11px; width: 100%; } .time button, .menu button { height: 44px; } .menu button { min-width: 48px; } .time { width: auto; } nav.menu { width: 100%; } aside { left: 8px; right: 8px; width: auto; top: 216px; gap: 6px; align-items: flex-start; max-height: 50vh; } .next { padding: 4px 11px 7px; } .places { padding: 0; min-height: 44px; } .fold { display: block; min-height: 44px; padding: 4px 14px 8px; font-weight: 700; } .rows { display: none; padding: 0 6px 8px; min-width: 210px; } .rows.shown { display: block; } .view { display: flex; } .view button { padding: 0 10px; } .prayer { padding: 7px 12px 10px; width: 62%; } .prayer:nth-child(n+2):not(.war) { display: none; } .ess { width: 104px; flex: none; } .pw { width: 72px; } kbd { display: none; } footer { bottom: 8px; } }
</style>
