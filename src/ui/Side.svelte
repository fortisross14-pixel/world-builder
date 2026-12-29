<script lang="ts">
  import { ui } from '../state.svelte';
  import type { Game } from '../game';
  import Icon from './Icon.svelte';
  import Town from './Town.svelte';
  let { game }: { game: Game } = $props();
  let more = $state(false);
  const godName = (g: number) => (g < 0 ? 'No god' : g === 0 ? 'You' : (ui.gods[g]?.name.split(' ')[0] ?? ''));
</script>
{#if ui.sel}
  {@const s = ui.sel}
  <section class="slab side" aria-label={s.name}>
    <button class="close" aria-label="Close" onclick={() => game.close()}><Icon name="x" size={22} /></button>
    <h2>{s.name}</h2>
    {#if s.kind === 'town'}
      {#key s.id}<Town {game} {s} />{/key}
    {:else if s.kind === 'person'}
      <p class="sub">{s.line}. <button class="to" onclick={() => game.goTown(s.town.id)}>See {s.town.name}</button></p>
      {#if s.beside}{@const b = s.beside}<blockquote>{b.text}</blockquote><p class="tip">{b.name} next door needs help. <button class="to" onclick={() => game.goNeed(b.other)}>See {b.name}</button></p>{/if}
      {#if s.need}<blockquote>{s.need.text}</blockquote>
        {#if s.need.warn && !s.need.told}<p class="warn">{s.need.warn} {s.need.rain && s.need.ways.some((w) => w.hurts) ? 'Pour carefully, or choose another way.' : s.need.ways.some((w) => !w.hurts) ? 'Another way would suit them both.' : ''}</p>{/if}
        {#if s.need.told}<p class="tip can">They are doing what you said</p>
        {:else}
          {#if s.need.heard}<p class="tip can">They are praying to you</p>{/if}
          {#if s.need.ways.length}<h3>You could use</h3><div class="ways">{#each s.need.ways as w (w.id)}<button class="btn" disabled={!w.ok} onclick={() => game.help(w.id)}><Icon name={w.id} size={26} /><span>{w.name}{#if w.hurts}<em>Hurts next door</em>{/if}</span>{#if w.cost}<small>{w.cost}</small>{/if}</button>{/each}</div>{/if}
          {#if s.need.more.length}<p class="more">{s.need.ways.length ? 'Other tomes that help' : 'Tomes that help'}: {s.need.more.join(', ')}</p>{/if}
        {/if}{:else}<p class="doing">{s.doing}{s.sick ? ', sick with fever' : ''}</p>{/if}
      {#if s.reply}<p class="reply">“{s.reply}”</p>{/if}
      <button class={['btn ask', s.talk.ok && 'main']} disabled={!s.talk.ok} onclick={() => game.talk()}><span>{s.talk.label}</span>{#if !s.talk.ok}<small>{s.talk.why}</small>{/if}</button>
      {#if s.naming}<button class="btn ask" disabled={!s.naming.ok} onclick={() => game.nameApostle()}><span>Name them your prophet</span><small>{s.naming.ok ? 'They will obey you and carry your word' : s.naming.why}</small></button>{/if}
      {#if s.apostle}{@const a = s.apostle}
        <div class="two orders">{#each [['preach', 'Preach'], ['help', 'Help'], ['roam', 'Wander']] as [k, n]}<button class={['btn', a.do === k && 'on']} aria-pressed={a.do === k} onclick={() => game.send({ do: k as 'preach', town: a.town })}>{n}</button>{/each}</div>
        {#if a.do === 'roam'}<p class="sub">Goes wherever fewest believe, and moves on. {a.there ? 'Now' : 'On the way to'} {a.there ? 'in ' : ''}{a.towns.find((o) => o.id === a.town)?.name ?? 'a far town'}</p>{:else}<h3>{a.there ? 'Send them to' : 'On the road to'}</h3><div class="dest">{#each a.towns as o}<button class={['btn', a.town === o.id && 'on']} aria-pressed={a.town === o.id} onclick={() => game.send({ do: a.do, town: o.id })}>{o.name} <small>{Math.round(o.share * 100)}%</small></button>{/each}</div>{/if}
      {/if}
      {#if s.apostle}{@const a = s.apostle}
        <p class="sub won">{a.won} won over{a.saint ? '. Holy: gifts work twice as well' : ''}</p>
        {#each a.gifts as g}<p class="gift"><b>{g.name}.</b> {g.line}</p>{/each}
        {#if a.offers.length && !(a.gifts.length >= (a.saint ? 2 : 1))}<h3>Give them a gift</h3>{#each a.offers as o}<button class="btn ask" disabled={!o.ok} onclick={() => game.give(o.id)}><span>{o.name}</span><small>{o.line}. {o.why || '30 essence'}</small></button>{/each}{:else if !a.gifts.length}<p class="sub">Every advanced tome holds a gift for a prophet</p>{/if}
        {#if !a.saint}<button class="btn ask" disabled={!!a.unholy} onclick={() => game.sanctify()}><span>Name them holy</span><small>{a.unholy || '8 insight. Their gifts work twice as well'}</small></button>{/if}
      {/if}
      {#if s.god < 0 && Math.max(...s.faith) < 3}<p class="sub">Has never believed in anything</p>{:else}{#each s.faith as f, i}{#if f > 0 || i === 0}<div class="meter"><span>{godName(i)}</span><div class="bar"><i style:width="{Math.min(100, f)}%" style:background={ui.gods[i]?.color}></i></div></div>{/if}{/each}{/if}
      {#if s.fear > 5}<div class="meter"><span>Fear of you</span><div class="bar"><i style:width="{Math.min(100, s.fear)}%" style:background="#6b4a8c"></i></div></div>{/if}
      <ul class="traits">{#each s.traits as t}<li><b>{t.name}</b> {t.line}</li>{/each}</ul>
      <div class="two"><button class="btn" onclick={() => game.followToggle()}>{s.following ? 'Stop following' : 'Follow'}</button><button class="btn" onclick={() => (more = !more)} aria-expanded={more}>{more ? 'Less' : 'Their life'}</button></div>
      {#if more}{#if s.kin.length}<div class="links">{#each s.kin as k (k.id)}<button onclick={() => game.goPerson(k.id)}><b>{k.name}</b><small>{k.is}</small></button>{/each}</div>{/if}<ul class="log">{#each s.log as l}<li>{l.text}<small>{l.when}</small></li>{/each}</ul>{/if}
    {:else}
      <p class="sub">{s.doing}</p>
      <div class="nature"><span>Cruel</span><div><i style:left="{(s.nature + 1) * 50}%"></i></div><span>Kind</span></div>
      {#if s.last}<p class="doing">Just now: {s.last}</p>{/if}
      <div class="two"><button class="btn main" onclick={() => game.petBeast(true)}>Stroke</button><button class="btn" onclick={() => game.petBeast(false)}>Scold</button></div>
      <button class="link" onclick={() => (more = !more)}>{more ? 'Hide what it likes' : 'What does it like doing?'}</button>
      {#if more}{#each s.wants as w}<div class="meter"><span>{w.name}</span><div class="bar"><i style:width="{Math.min(1, w.k) * 100}%" style:background={w.good < 0 ? '#b3322f' : '#23714f'}></i></div></div>{/each}{/if}
    {/if}
  </section>
{/if}
<style>
  .side { position: fixed; right: 18px; top: 84px; width: 344px; max-height: calc(100vh - 236px); overflow: auto; padding: 20px 20px 22px; animation: in .2s ease-out; } @keyframes in { from { transform: translateX(24px); opacity: 0; } }
  .close { position: absolute; right: 6px; top: 6px; width: 44px; height: 44px; display: grid; place-items: center; } h2 { font-size: 30px; padding-right: 34px; } h3 { font-size: 19px; margin: 16px 0 8px; } .sub { color: var(--soft); margin: 4px 0 12px; }
  blockquote { font: 400 19px/1.35 var(--head); margin: 8px 0; } .tip { font-weight: 700; margin-bottom: 14px; color: var(--soft); } .tip.can { color: var(--good); } 
  .warn { margin: 4px 0 12px; padding: 9px 12px 11px; border-radius: 6px; background: #ffe9d6; } .ways em { display: block; font: 400 14px/1.1 var(--body); color: var(--bad); }
  .gift { margin: 6px 0; padding-left: 10px; border-left: 4px solid var(--you, #f0b63a); } .won { margin-top: 12px; } .doing { margin-bottom: 12px; font-weight: 700; }
  .ask { width: 100%; text-align: left; margin-bottom: 7px; padding-inline: 14px; } .ask span { display: block; } .ask small { font-weight: 400; font-size: 15px; } .ask:disabled { opacity: 1; color: var(--soft); } .dest { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; } .dest .btn { padding-inline: 8px; background: #fff; }
  .ways { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 10px; } .ways .btn { display: flex; align-items: center; gap: 7px; padding-inline: 9px; background: #fff; text-align: left; line-height: 1.1; } .ways small { margin-left: auto; font-weight: 400; color: var(--soft); } .more { color: var(--soft); margin-bottom: 14px; }
  .reply { font: 400 19px/1.3 var(--head); color: var(--sea); margin-bottom: 10px; } .ask.main:not(:disabled) { color: #fff; } .orders { margin: 4px 0 2px; grid-template-columns: repeat(3, 1fr) !important; } .dest .btn.on, .orders .on { background: var(--ink); color: #fff; }
  .to { color: var(--sea); font-weight: 700; text-decoration: underline; text-underline-offset: 3px; } .links { display: grid; gap: 5px; margin-bottom: 10px; } .links button { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; min-height: 40px; padding: 6px 11px 8px; background: #fff; border-radius: 5px; text-align: left; border-left: 5px solid var(--line); } .links button:hover { background: var(--stone2); } .links small { color: var(--soft); font-size: 15px; text-align: right; }
  .link { text-decoration: underline; text-underline-offset: 3px; min-height: 44px; text-align: left; color: var(--sea); font-weight: 700; }
  .meter { display: grid; grid-template-columns: 96px 1fr; gap: 10px; align-items: center; margin: 5px 0; } .traits, .log { list-style: none; padding: 0; margin: 12px 0; } .traits b { text-transform: capitalize; } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .two .btn { padding-inline: 6px; } .log li { padding: 7px 0; border-top: 1px solid var(--line); } .log small { display: block; color: var(--soft); font-size: 14px; }
  .nature { display: flex; align-items: center; gap: 10px; margin: 12px 0 16px; } .nature div { flex: 1; height: 8px; border-radius: 4px; background: linear-gradient(90deg, #b3322f, #c9d4cf 50%, #23714f); position: relative; } .nature i { position: absolute; top: -5px; width: 18px; height: 18px; margin-left: -9px; border-radius: 50%; background: var(--ink); border: 3px solid #fff; }
  @media (max-width: 760px) { .side { left: 8px; right: 8px; width: auto; top: auto; bottom: 104px; max-height: 44vh; } }
</style>
