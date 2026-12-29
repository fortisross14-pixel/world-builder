<script lang="ts">
  import { ui, type TownView } from '../state.svelte';
  import type { Ask } from '../sim/requests';
  import { LEAF } from '../sim/tome';
  import type { Game } from '../game';
  import Icon from './Icon.svelte';
  import type { Pickable } from '../cityview';
  let { game, s }: { game: Game; s: TownView } = $props();
  let open = $state(''), name = $state('');
  const godName = (g: number) => (g < 0 ? 'No god' : g === 0 ? 'You' : (ui.gods[g]?.name.split(' ')[0] ?? ''));
  const mood = (h: number) => (h > 0.7 ? 'Joyful' : h > 0.5 ? 'Content' : h > 0.3 ? 'Uneasy' : 'Miserable');
  const tabs = [['life', 'Life'], ['faith', 'Faith'], ['works', 'Works'], ['rule', 'Rule']] as const;
  const of = (...l: Ask[]) => s.asks.filter((a) => l.includes(a.ask));
  const own = $derived(s.city.charters.find((c) => c.on)), live = $derived(s.city.laws.filter((l) => l.on));
  const toggle = (k: string) => (open = open === k ? '' : k);
</script>
{#snippet meter(label: string, v: number, color: string, word = '')}<div class="meter"><span>{label}</span><div class="bar" role="meter" aria-label={label} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(v)}><i style:width="{Math.min(100, v)}%" style:background={color}></i></div><b>{word || `${Math.round(v)}`}</b></div>{/snippet}
{#snippet asking(l: typeof s.asks)}
  {#each l as a (a.ask)}{@const no = a.v.why.find((w) => !w.ok)}
    {#if a.leaf}<button class="btn ask learn" onclick={() => game.toPage(a.leaf)}><span>{a.v.name}</span><small>Learn {LEAF[a.leaf].name} in the Tome</small></button>
    {:else}<button class={['btn ask', a.v.ok && a.ask !== 'close' && 'go']} disabled={!a.v.ok} aria-expanded={a.ask === 'mission' || a.ask === 'army' ? ui.sendFrom === a.ask : undefined} onclick={() => game.ask(s.id, a.ask)}><span>{a.v.name}</span>{#if no}<small>{no.text}</small>{/if}</button>{/if}
    {#if ui.sendFrom === a.ask && a.v.ok}<div class="dest">{#if a.ask === 'army'}{#each s.city.foes as o (o.id)}<button class="btn wide" onclick={() => game.ask(s.id, 'army', o.id)}>{o.name}<small>{o.word}</small></button>{:else}<p>You know of no town to march on</p>{/each}{:else}{#each s.others as o (o.id)}<button class="btn" onclick={() => game.ask(s.id, a.ask, o.id)}>{o.name} <small>{Math.round(o.share * 100)}%</small></button>{/each}{/if}</div>{/if}
  {/each}
{/snippet}
{#snippet choose(l: Pickable[], go: (id: string) => void)}<div class="opts">{#each l as c (c.id)}<button class={['opt', c.on && 'on']} aria-pressed={c.on} disabled={!!c.no} onclick={() => go(c.id)}><Icon name={c.icon} size={24} /><span><b>{c.name}</b><i>{c.gives}</i><em>{c.no || c.costs}</em></span></button>{/each}</div>{/snippet}

<p class="sub">{s.pop} {s.people}{own ? `. ${own.name}` : ''}{s.closed ? '. Gates closed' : ''}</p>
<div class="tabs" role="tablist">{#each tabs as [k, n]}<button role="tab" aria-selected={ui.tab === k} class={[ui.tab === k && 'on']} onclick={() => { ui.tab = k; game.audio.play('click'); }}>{n}{#if k === 'works' && s.site?.waiting}<u></u>{/if}</button>{/each}</div>

{#if ui.tab === 'life'}
  <p class="big"><b>{Math.round(s.share[0] * 100)}%</b> follow you</p>
  {#if s.trouble.length}<p class="trouble">{s.trouble.join('. ')}</p>{/if}
  {#if s.asking.length}<h3>Asking for help</h3><div class="links">{#each s.asking.slice(0, 5) as n (n.id)}<button class={[n.can && 'can']} onclick={() => game.goNeed(n.id)}><b>{n.what}</b><small>{n.name}{n.can ? ', you can help' : ''}</small></button>{/each}</div>{/if}
  <div class={['want', s.want.low && 'low', s.want.full && 'full']}><h3>They live for {s.want.name.toLowerCase()}</h3><div class="bar" role="meter" aria-label={s.want.name} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(s.want.k * 100)}><i style:width="{s.want.k * 100}%"></i></div><b>{s.want.state}</b><p>{s.want.full ? s.want.gift : s.want.ways}</p>{#if s.want.work}<p>{s.want.work}</p>{/if}</div>
  <div class="stats"><div><b>{s.food}</b>Food</div><div><b>{s.materials}</b>Wood, stone</div><div><b>{s.buildings}</b>Buildings</div><div><b>{mood(s.happy)}</b>Mood</div></div>
  {@render meter(s.craft.name, s.craft.k * 100, 'var(--sea)', s.craft.k < 1 ? 'Learning' : 'Complete')}
  {#if s.blessed.length}<p class="bless">{s.blessed.join(', ')}</p>{/if}
{:else if ui.tab === 'faith'}
  {#each s.share as v, i}{#if (v > 0 || i === 0) && ui.gods[i]}{@render meter(godName(i), v * 100, ui.gods[i].color, `${Math.round(v * 100)}%`)}{/if}{/each}
  {#if s.city.awe > 1}{@render meter('Fear of you', s.city.awe, '#6b4a8c')}{/if}
  {#if s.city.grudge > 1}{@render meter('Resentment', s.city.grudge, 'var(--bad)')}<p class="note">{s.city.grudge > 50 ? 'They may rise up. Kindness, food or the just law heals this' : 'Kindness, food and happiness heal this'}</p>{/if}
  {#if s.servants.length}<h3>Speaking for you</h3>{#each s.servants as m (m.id)}<button class="link" onclick={() => game.goPerson(m.id)}>{m.is} {m.name}</button>{/each}{/if}
  {#if ui.dispute?.town === s.id}<button class="btn ask go" onclick={() => game.argue()}><span>They disagree: {ui.dispute.title.toLowerCase()}</span><small>Hear both sides. {ui.dispute.left} {ui.dispute.left === 1 ? 'month' : 'months'} left</small></button>{/if}
  {#if s.city.creeds.length}<h3>What they believe</h3>{#each s.city.creeds as c}<p class="note"><b>{c.name}.</b> {c.line}</p>{/each}{/if}
  <h3>A miracle that never stops</h3>
  {#each s.city.over as q (q.id)}<div class="work"><span><b>{q.name}</b><small>{q.line}. Ties up {q.holds} essence</small></span><button class="btn" onclick={() => game.endLasting(s.id, q.id)}>End it</button></div>{/each}
  {#if s.city.over.length < s.city.lamps}<button class={['btn ask', s.city.lasting.some((q) => !q.no) && 'go']} aria-expanded={open === 'last'} onclick={() => toggle('last')}><span>{open === 'last' ? 'Hide them' : s.city.over.length ? 'Choose a second' : 'Choose one'}</span><small>It ties up essence until you end it</small></button>
    {#if open === 'last'}{@render choose(s.city.lasting, (id) => { game.lasting(s.id, id); open = ''; })}{/if}{/if}
  <h3>Ask of them</h3>{@render asking(of('festival', 'mission'))}
  {#if s.holy.length}<h3>Holy places</h3>{#each s.holy as h}<p class="holy"><i style:background={ui.gods[h.god]?.color}></i>{h.name}{h.rising < 1 ? `, ${Math.floor(h.rising * 100)}% built` : h.god ? `, for ${godName(h.god)}` : ''}</p>{/each}{/if}
{:else if ui.tab === 'works'}
  {#if s.site}{@const h = s.site}
    <h3 class="first">{h.title || `Your ${h.name.toLowerCase()}`}</h3>
    {#if h.waiting}<p>It is empty. Nothing works until a holy object is inside.</p><button class="btn ask go" onclick={() => game.chooseRelic(s.id)}>Choose a holy object</button>
    {:else if h.opening}<p>{s.name} is carrying the {h.relic.toLowerCase()} inside. It opens soon.</p>
    {:else}
      <p>{h.title ? `${h.name}. ` : ''}{h.shape ? `${h.shape}. ` : ''}{h.relic}: {h.gives.charAt(0).toLowerCase() + h.gives.slice(1)}.</p>
      <p class="note">{s.closed ? 'The gates are closed to pilgrims' : h.pilgrims < 0.1 ? 'No pilgrims yet' : `${h.pilgrims < 1 ? 'A pilgrim every few months' : `About ${Math.round(h.pilgrims)} pilgrim${Math.round(h.pilgrims) === 1 ? '' : 's'} a month`}. ${h.guests} different people so far`}</p>
      <h3>Wings, {h.has} of {h.room}</h3>
      {#each h.wings.filter((w) => w.k != null || w.wait != null) as w (w.id)}<div class="work"><span><b>{w.name}</b><small>{w.k != null ? `${Math.floor(w.k * 100)}% built` : `Number ${(w.wait ?? 0) + 1} in line`}</small></span><button class="btn" onclick={() => game.stopWing(s.id, w.id)}>Cancel</button></div>{/each}
      {#if h.has}<p class="have">{#each h.wings.filter((w) => w.have) as w, i (w.id)}<span title={w.line}>{i ? ', ' : ''}{w.name}</span>{/each}</p>{/if}
      {#if h.has + h.wings.filter((w) => w.k != null || w.wait != null).length >= h.room}<p class="note">There is no room for more{h.room < 6 ? ' until it grows' : ''}</p>{:else}<button class="btn ask" aria-expanded={open === 'wing'} onclick={() => toggle('wing')}>{open === 'wing' ? 'Hide the wings' : 'Add a wing'}</button>{/if}
      {#if open === 'wing'}<div class="opts">{#each h.wings.filter((w) => !w.have && w.k == null && w.wait == null) as w (w.id)}<button class="opt" disabled={!w.ok} onclick={() => game.addWing(s.id, w.id)}><span><b>{w.name}</b><i>{w.line}</i><em>{w.why || `${w.cost} essence, and ${w.cost} wood and stone`}</em></span></button>{/each}</div>{/if}
      <button class="btn ask" aria-expanded={open === 'name'} onclick={() => { name = h.title; toggle('name'); }}>{h.title ? 'Change its name' : 'Give it a name'}</button>
      {#if open === 'name'}<form class="name" onsubmit={(e) => { e.preventDefault(); game.title(s.id, name); open = ''; }}><input bind:value={name} maxlength="28" aria-label="Its name" placeholder="House of the First Rain" /><button class="btn go">Save</button></form>{/if}
    {/if}
  {/if}
  {#if of('build').length}<h3 class={[!s.site && 'first']}>Build</h3>{@render asking(of('build'))}{/if}
  {#if !s.city.hasIdol}<button class="btn ask" disabled={!!s.city.idol} onclick={() => game.idol(s.id)}><span>Watching statue</span><small>{s.city.idol || 'Fear of you never quite fades here'}</small></button>{:else}<p class="note">A watching statue stands here. Fear never quite fades</p>{/if}
{:else}
  <h3 class="first">What they are{own ? `: ${own.name.toLowerCase()}` : ''}</h3>
  {#if own}<p class="gift">{own.gives}. <span>{own.costs}</span></p>{/if}
  <button class={['btn ask', !own && s.city.charters.some((c) => !c.no) && 'go']} aria-expanded={open === 'charter'} onclick={() => toggle('charter')}><span>{own ? 'Change it' : 'Give them a charter'}</span>{#if !own && s.city.charters.every((c) => c.no)}<small>{s.city.charters[0].no}</small>{/if}</button>
  {#if open === 'charter'}{@render choose(s.city.charters.filter((c) => !c.on), (id) => { game.charter(s.id, id); open = ''; })}{/if}
  <h3>Your laws, {live.length} of {s.city.room}</h3>
  {#each live as l (l.id)}<div class="work"><span><b>{l.name}</b><small>{l.gives}</small></span><button class="btn" onclick={() => game.law(s.id, l.id)}>End it</button></div>{/each}
  <button class="btn ask" aria-expanded={open === 'law'} onclick={() => toggle('law')}>{open === 'law' ? 'Hide the laws' : 'Add a law'}</button>
  {#if open === 'law'}{@render choose(s.city.laws.filter((l) => !l.on), (id) => game.law(s.id, id))}{/if}
  <h3>Who rules</h3>
  {#if s.realm.crowned || s.realm.law.length}<p class="realm" style:--c={s.realm.color}>{s.realm.name}{#each s.realm.law as l}<small>{l}</small>{/each}</p>{/if}
  {#if s.archon}<button class="link" onclick={() => game.goPerson(s.archon!.id)}>{s.realm.crowned ? 'Ruler' : 'Archon'} {s.archon.name}, {s.archon.god === 0 ? 'follows you' : s.archon.god < 0 ? 'follows no god' : `follows ${godName(s.archon.god)}`}</button>{/if}
  {#each s.pleas as a}<button class="btn ask" disabled={!a.ok} onclick={() => game.plead(s.realm.id, a)}><span>{a.name}</span>{#if !a.ok}<small>{a.why}</small>{/if}</button>{/each}
  <h3>Gates and spears</h3>{#if s.soldiers}<p class="note">{s.soldiers} of your soldiers here</p>{/if}{@render asking(of('close', 'army', 'kingdom'))}
{/if}
<style>
  .sub { color: var(--soft); margin: 2px 0 10px; } h3 { font-size: 19px; margin: 18px 0 8px; } h3.first { margin-top: 0; } .big { margin: 0 0 6px; } .big b { font-size: 30px; } .note { color: var(--soft); font-size: 16px; margin-bottom: 8px; }
  .tabs { display: grid; grid-template-columns: repeat(4, 1fr); margin: 0 -20px 16px; padding: 0 12px; border-bottom: 1px solid var(--line); } .tabs button { position: relative; min-height: 44px; font-weight: 700; color: var(--soft); border-bottom: 4px solid transparent; } .tabs button:hover { color: var(--ink); } .tabs .on { color: var(--ink); border-color: var(--sea); } .tabs u { position: absolute; right: 8px; top: 9px; width: 9px; height: 9px; border-radius: 50%; background: var(--you); box-shadow: 0 0 0 1.5px var(--ink); }
  .meter { display: grid; grid-template-columns: 92px 1fr auto; gap: 10px; align-items: center; margin: 6px 0; font-size: 16px; } .meter b { min-width: 38px; text-align: right; }
  .trouble { color: var(--bad); font-weight: 700; } .bless { color: var(--good); font-weight: 700; margin-top: 10px; }
  .want { margin: 14px 0 4px; padding: 10px 0 12px; border-block: 1px solid var(--line); } .want h3 { margin: 0 0 8px; } .want b { display: block; margin-top: 6px; } .want p { color: var(--soft); font-size: 16px; } .want .bar i { background: #b8862b; } .want.low b { color: var(--bad); } .want.low .bar i { background: #b3322f; } .want.full b { color: var(--good); } .want.full .bar i { background: #23714f; }
  .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px; margin: 12px 0; font-size: 15px; color: var(--soft); } .stats b { display: block; font-size: 20px; color: var(--ink); }
  .links { display: grid; gap: 5px; margin-bottom: 10px; } .links button { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; min-height: 40px; padding: 6px 11px 8px; background: #fff; border-radius: 5px; text-align: left; border-left: 5px solid var(--line); } .links button:hover { background: var(--stone2); } .links .can { border-color: var(--you); } .links small { color: var(--soft); font-size: 15px; text-align: right; }
  .ask { width: 100%; text-align: left; margin-bottom: 7px; padding-inline: 14px; } .ask span { display: block; } .ask small { display: block; font-weight: 400; font-size: 15px; } .ask:disabled { opacity: 1; color: var(--soft); } .go { background: var(--sea); color: #fff; box-shadow: 0 -3px 0 #0f4c59 inset; } .go:hover { background: #1d7f93; } .learn { background: transparent; box-shadow: inset 0 0 0 2px var(--line); } .learn small { color: var(--sea); }
  .dest { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; } .dest .btn { padding-inline: 8px; background: #fff; } .dest .wide { grid-column: 1 / -1; display: flex; justify-content: space-between; align-items: baseline; padding-inline: 13px; } .dest small { font-weight: 400; } .dest p { grid-column: 1 / -1; color: var(--soft); }
  .opts { display: grid; gap: 6px; margin-bottom: 10px; } .opt { display: flex; gap: 10px; align-items: flex-start; padding: 9px 11px 11px; background: #fff; border-radius: 6px; text-align: left; } .opt :global(svg) { flex: none; margin-top: 2px; } .opt:hover:not(:disabled) { box-shadow: 0 0 0 2px var(--sea); } .opt b, .opt i, .opt em { display: block; font-style: normal; line-height: 1.25; } .opt i { font-size: 16px; } .opt em { font-size: 15px; color: var(--soft); } .opt:disabled { background: transparent; box-shadow: inset 0 0 0 1px var(--line); color: var(--soft); cursor: default; }
  .work { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 7px 8px 8px 12px; margin-bottom: 7px; background: #fff; border-radius: 6px; } .work small { display: block; color: var(--soft); font-size: 15px; line-height: 1.2; } .work .btn { flex: none; min-height: 40px; padding: 5px 11px 8px; } .have { margin-bottom: 9px; font-weight: 700; }
  .gift { margin: 0 0 9px; padding-left: 10px; border-left: 4px solid var(--you); } .gift span { color: var(--soft); } .realm { border-left: 6px solid var(--c); padding-left: 10px; margin: 0 0 6px; font-weight: 700; } .realm small { display: block; font-weight: 400; font-size: 16px; }
  .link { text-decoration: underline; text-underline-offset: 3px; min-height: 44px; text-align: left; color: var(--sea); font-weight: 700; } .holy { display: flex; align-items: center; gap: 8px; } .holy i { width: 12px; height: 12px; border-radius: 50%; box-shadow: inset 0 0 0 1px #12303a66; }
  .name { display: flex; gap: 6px; margin-bottom: 8px; } .name input { flex: 1; min-width: 0; min-height: 44px; font: inherit; color: inherit; padding: 6px 10px; border: 2px solid var(--line); border-radius: 6px; background: #fff; user-select: text; -webkit-user-select: text; } .name .btn { padding-inline: 12px; }
</style>
