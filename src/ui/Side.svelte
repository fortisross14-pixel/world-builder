<script lang="ts">
  import { ui } from '../state.svelte';
  import type { Game } from '../game';
  import Icon from './Icon.svelte';
  let { game }: { game: Game } = $props();
  let more = $state(false), wings = $state(false);
  const godName = (g: number) => (g < 0 ? 'No god' : g === 0 ? 'You' : (ui.gods[g]?.name.split(' ')[0] ?? ''));
  const mood = (h: number) => (h > 0.7 ? 'Joyful' : h > 0.5 ? 'Content' : h > 0.3 ? 'Uneasy' : 'Miserable');
</script>
{#if ui.sel}
  {@const s = ui.sel}
  <section class="slab side" aria-label={s.name}>
    <button class="close" aria-label="Close" onclick={() => game.close()}><Icon name="x" size={22} /></button>
    <h2>{s.name}</h2>
    {#if s.kind === 'town'}
      <p class="sub">{s.pop} {s.people}. {s.line}</p>
      {#if s.realm.crowned || s.realm.law.length}<p class="realm" style:--c={s.realm.color}>{s.realm.name}{#each s.realm.law as l}<small>{l}</small>{/each}</p>{/if}
      <div class="shares">{#each s.share as v, i}<i style:width="{v * 100}%" style:background={ui.gods[i]?.color}></i>{/each}</div>
      <p class="faith"><b>{Math.round(s.share[0] * 100)}%</b> follow you</p>
      {#if s.trouble.length}<p class="trouble">{s.trouble.join('. ')}</p>{/if}
      {#if s.site}{@const h = s.site}<div class="site"><h3>Your {h.name.toLowerCase()}</h3>
        {#if h.waiting}<p>It is empty. Nothing works until a holy object is inside.</p><button class="btn ask main" onclick={() => game.chooseRelic(s.id)}>Choose a holy object</button>
        {:else if h.opening}<p>{s.name} is carrying the {h.relic.toLowerCase()} inside. It opens soon.</p>
        {:else}<p><b>{h.relic}.</b> {h.gives}.</p><p>{s.closed ? 'The gates are closed to pilgrims' : h.pilgrims < 0.1 ? 'No pilgrims yet' : `About ${h.pilgrims < 1 ? 'one pilgrim every few months' : `${Math.round(h.pilgrims)} pilgrim${Math.round(h.pilgrims) === 1 ? '' : 's'} a month`}`}</p>
          <button class="link" aria-expanded={wings} onclick={() => (wings = !wings)}>{h.has} of {h.room} wings{wings ? '' : '. Add one'}</button>
          {#if wings}{#each h.wings.filter((w) => w.have) as w (w.id)}<p class="gift"><b>{w.name}.</b> {w.line}</p>{/each}{#each h.wings.filter((w) => !w.have) as w (w.id)}<button class="btn ask" disabled={!w.ok} onclick={() => game.addWing(s.id, w.id)}><span>{w.name}</span><small>{w.line}. {w.why || `${w.cost} essence, and ${w.cost} wood and stone`}</small></button>{/each}{/if}{/if}</div>{/if}
      {#if s.asking.length}<h3>Asking for help</h3><div class="links">{#each s.asking.slice(0, 5) as n (n.id)}<button class={[n.can && 'can']} onclick={() => game.goNeed(n.id)}><b>{n.what}</b><small>{n.name}{n.can ? ', you can help' : ''}</small></button>{/each}</div>{/if}
      {#each s.servants as m (m.id)}<button class="link" onclick={() => game.goPerson(m.id)}>{m.is} {m.name}</button>{/each}
      <div class={['want', s.want.low && 'low', s.want.full && 'full']}><h3>They live for {s.want.name.toLowerCase()}</h3><div class="bar" role="meter" aria-label={s.want.name} aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(s.want.k * 100)}><i style:width="{s.want.k * 100}%"></i><u></u></div><b>{s.want.state}</b><p>{s.want.full ? s.want.gift : s.want.ways}</p>{#if s.want.work}<p>{s.want.work}</p>{/if}</div>
      <div class="stats"><div><b>{s.food}</b>Food</div><div><b>{s.materials}</b>Wood, stone</div><div><b>{s.buildings}</b>Buildings</div><div><b>{mood(s.happy)}</b>Mood</div></div>
      <p class="men"><b>{s.craft.name}</b>{s.craft.k < 1 ? `, ${Math.round(s.craft.k * 100)}% to the next age` : ''}{s.closed ? '. Gates closed' : ''}</p>
      {#if s.soldiers}<p class="men"><b>{s.soldiers}</b> of your soldiers</p>{/if}
      {#if s.blessed.length}<p class="bless">{s.blessed.join(', ')}</p>{/if}
      {#if s.asks.length}<h3>Ask of them</h3>{/if}
      {#each s.asks as a}
        {@const no = a.v.why.find((w) => !w.ok)}
        <button class="btn ask" disabled={!a.v.ok} onclick={() => game.ask(s.id, a.ask)}><span>{a.v.name}</span>{#if no}<small>{no.text}</small>{/if}</button>
        {#if ui.sendFrom === a.ask && a.v.ok}<div class="dest">{#each s.others.filter((o) => a.ask !== 'army' || s.marks.includes(o.id)) as o}<button class="btn" onclick={() => game.ask(s.id, a.ask, o.id)}>{o.name} <small>{Math.round(o.share * 100)}%</small></button>{/each}</div>{/if}
      {/each}
      {#if s.archon}<button class="link" onclick={() => game.goPerson(s.archon!.id)}>{s.realm.crowned ? 'Ruler' : 'Archon'} {s.archon.name}, {s.archon.god === 0 ? 'follows you' : s.archon.god < 0 ? 'follows no god' : `follows ${godName(s.archon.god)}`}</button>{/if}
      {#each s.pleas as a}<button class="btn ask" disabled={!a.ok} onclick={() => game.plead(s.realm.id, a)}><span>{a.name}</span>{#if !a.ok}<small>{a.why}</small>{/if}</button>{/each}
      {#each s.holy as h}<p class="holy"><i style:background={ui.gods[h.god]?.color}></i>{h.name}{h.rising < 1 ? `, ${Math.floor(h.rising * 100)}% built` : ''}</p>{/each}
    {:else if s.kind === 'person'}
      <p class="sub">{s.line}. <button class="to" onclick={() => game.goTown(s.town.id)}>See {s.town.name}</button></p>
      {#if s.need}<blockquote>{s.need.text}</blockquote>
        {#if s.need.told}<p class="tip can">They are doing what you said</p>
        {:else}
          {#if s.need.heard}<p class="tip can">They are praying to you</p>{/if}
          {#if s.need.ways.length}<h3>You could use</h3><div class="ways">{#each s.need.ways as w (w.id)}<button class="btn" disabled={!w.ok} onclick={() => game.help(w.id)}><Icon name={w.id} size={26} /><span>{w.name}</span>{#if w.cost}<small>{w.cost}</small>{/if}</button>{/each}</div>{/if}
          {#if s.need.more.length}<p class="more">{s.need.ways.length ? 'Other tomes that help' : 'Tomes that help'}: {s.need.more.join(', ')}</p>{/if}
        {/if}{:else}<p class="doing">{s.doing}{s.sick ? ', sick with fever' : ''}</p>{/if}
      {#if s.reply}<p class="reply">“{s.reply}”</p>{/if}
      <button class={['btn ask', s.talk.ok && 'main']} disabled={!s.talk.ok} onclick={() => game.talk()}><span>{s.talk.label}</span>{#if !s.talk.ok}<small>{s.talk.why}</small>{/if}</button>
      {#if s.naming}<button class="btn ask" disabled={!s.naming.ok} onclick={() => game.nameApostle()}><span>Name them your prophet</span><small>{s.naming.ok ? 'They will obey you and carry your word' : s.naming.why}</small></button>{/if}
      {#if s.apostle}{@const a = s.apostle}
        <div class="two orders">{#each [['preach', 'Preach'], ['help', 'Help people']] as [k, n]}<button class={['btn', a.do === k && 'on']} aria-pressed={a.do === k} onclick={() => game.send({ do: k as 'preach', town: a.town })}>{n}</button>{/each}</div>
        <h3>{a.there ? 'Send them to' : 'On the road to'}</h3><div class="dest">{#each a.towns as o}<button class={['btn', a.town === o.id && 'on']} aria-pressed={a.town === o.id} onclick={() => game.send({ do: a.do, town: o.id })}>{o.name} <small>{Math.round(o.share * 100)}%</small></button>{/each}</div>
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
  .side { position: fixed; right: 18px; top: 84px; width: 324px; max-height: calc(100vh - 210px); overflow: auto; padding: 20px 20px 22px; animation: in .2s ease-out; } @keyframes in { from { transform: translateX(24px); opacity: 0; } }
  .close { position: absolute; right: 6px; top: 6px; width: 44px; height: 44px; display: grid; place-items: center; } h2 { font-size: 30px; padding-right: 34px; } h3 { font-size: 19px; margin: 16px 0 8px; } .sub { color: var(--soft); margin: 4px 0 12px; }
  blockquote { font: 400 19px/1.35 var(--head); margin: 8px 0; } .tip { font-weight: 700; margin-bottom: 14px; color: var(--soft); } .tip.can { color: var(--good); } .realm { border-left: 6px solid var(--c); padding-left: 10px; margin: 0 0 12px; font-weight: 700; } .realm small { display: block; font-weight: 400; font-size: 16px; }
  .want { margin: 12px 0 4px; padding: 10px 0 12px; border-block: 1px solid var(--line); } .want h3 { margin: 0 0 8px; } .want b { display: block; margin-top: 6px; } .want p { color: var(--soft); font-size: 16px; } .want .bar { position: relative; } .want .bar i { background: #b8862b; } .want .bar u { position: absolute; left: 66%; top: -3px; bottom: -3px; width: 2px; background: var(--ink); } .want.low b { color: var(--bad); } .want.low .bar i { background: #b3322f; } .want.full b { color: var(--good); } .want.full .bar i { background: #23714f; }
  .men { margin-top: 10px; } .site { margin: 12px 0 4px; padding: 0 0 8px; border-bottom: 1px solid var(--line); } .site p { margin-bottom: 7px; } .gift { margin: 6px 0; padding-left: 10px; border-left: 4px solid var(--you, #f0b63a); } .won { margin-top: 12px; } .faith { margin: 6px 0; } .faith b { font-size: 28px; } .trouble { color: var(--bad); font-weight: 700; } .bless { color: var(--good); font-weight: 700; margin-top: 10px; } .doing { margin-bottom: 12px; font-weight: 700; }
  .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px; margin-top: 12px; font-size: 15px; color: var(--soft); } .stats b { display: block; font-size: 20px; color: var(--ink); }
  .ask { width: 100%; text-align: left; margin-bottom: 7px; padding-inline: 14px; } .ask span { display: block; } .ask small { font-weight: 400; font-size: 15px; } .ask:disabled { opacity: 1; color: var(--soft); } .dest { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin-bottom: 8px; } .dest .btn { padding-inline: 8px; background: #fff; }
  .ways { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 10px; } .ways .btn { display: flex; align-items: center; gap: 7px; padding-inline: 9px; background: #fff; text-align: left; line-height: 1.1; } .ways small { margin-left: auto; font-weight: 400; color: var(--soft); } .more { color: var(--soft); margin-bottom: 14px; }
  .reply { font: 400 19px/1.3 var(--head); color: var(--sea); margin-bottom: 10px; } .ask.main:not(:disabled) { color: #fff; } .orders { margin: 4px 0 2px; } .dest .btn.on, .orders .on { background: var(--ink); color: #fff; }
  .to { color: var(--sea); font-weight: 700; text-decoration: underline; text-underline-offset: 3px; } .links { display: grid; gap: 5px; margin-bottom: 10px; } .links button { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; min-height: 40px; padding: 6px 11px 8px; background: #fff; border-radius: 5px; text-align: left; border-left: 5px solid var(--line); } .links button:hover { background: var(--stone2); } .links .can { border-color: var(--you, #f0b63a); } .links small { color: var(--soft); font-size: 15px; text-align: right; }
  .link { text-decoration: underline; text-underline-offset: 3px; min-height: 44px; text-align: left; color: var(--sea); font-weight: 700; } .holy { display: flex; align-items: center; gap: 8px; } .holy i { width: 12px; height: 12px; border-radius: 50%; }
  .meter { display: grid; grid-template-columns: 96px 1fr; gap: 10px; align-items: center; margin: 5px 0; } .traits, .log { list-style: none; padding: 0; margin: 12px 0; } .traits b { text-transform: capitalize; } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .two .btn { padding-inline: 6px; } .log li { padding: 7px 0; border-top: 1px solid var(--line); } .log small { display: block; color: var(--soft); font-size: 14px; }
  .nature { display: flex; align-items: center; gap: 10px; margin: 12px 0 16px; } .nature div { flex: 1; height: 8px; border-radius: 4px; background: linear-gradient(90deg, #b3322f, #c9d4cf 50%, #23714f); position: relative; } .nature i { position: absolute; top: -5px; width: 18px; height: 18px; margin-left: -9px; border-radius: 50%; background: var(--ink); border: 3px solid #fff; }
  @media (max-width: 760px) { .side { left: 8px; right: 8px; width: auto; top: auto; bottom: 104px; max-height: 44vh; } }
</style>
