<script lang="ts">
  import { ui } from '../state.svelte';
  import type { Game } from '../game';
  import Icon from './Icon.svelte';
  import { modal } from './modal';
  let { game }: { game: Game } = $props();
  const e = $derived(ui.events[0]); let pick = $state('');
  const at = $derived(e?.picks?.find((p) => p.id === pick));
  function go(id = '') { pick = ''; game.answer(id); }
</script>
{#if e}
  {#key e.key}<div class="veil">
    <div class={['slab event', e.tone, e.picks && 'wide']} role="dialog" aria-modal="true" aria-label={e.title} {@attach modal}>
      <div class="badge"><Icon name={e.icon} size={52} /></div>
      <h1>{e.title}</h1><p class="text">{e.text}</p>
      {#if e.rows}<dl class="rows">{#each e.rows as [name, was, now]}<div><dt>{name}</dt><dd><span>{was} to</span><b class={[now > was && 'up', now < was && 'dn']}>{now}</b></dd></div>{/each}</dl>{/if}
      {#if e.gain && e.rows}<p class="gain">{e.gain}</p>{/if}
      {#if e.ask}<h2>{e.ask}</h2>{/if}
      {#if e.picks}
        <div class="picks" style:--n={e.picks.length > 4 || e.picks.length === 3 ? 3 : 2}>{#each e.picks as p (p.id)}<button class={[pick === p.id && 'on']} aria-pressed={pick === p.id} disabled={!!p.no} onclick={() => { pick = p.id; game.audio.play('click'); }}><Icon name={p.icon} size={30} /><span><b>{p.name}</b><small>{p.line}</small></span></button>{/each}</div>
      {/if}
      {#if e.gain && !e.rows}<p class="gain">{e.gain}</p>{/if}
      {#if e.next}<p class="next"><span>{e.key.startsWith('vows') || e.key === 'recap' ? 'On the horizon' : 'Next'}</span>{e.next}</p>{/if}
      <div class="do">
        {#if e.rest}<button class="btn rest" onclick={() => { pick = ''; e.rest!(); }}>Stop here for today</button>{/if}
        {#if e.picks}{#if e.later}<button class="btn" onclick={() => go()}>{e.later}</button>{/if}<button class="btn main" disabled={!at} onclick={() => go(pick)}>{at ? (e.verb ? `${e.verb} ${at.name.replace(/^The /, 'the ').toLowerCase()}` : at.name) : 'Choose one'}</button>
        {:else}{#if e.action}<button class="btn" onclick={() => go()}>Close</button><button class="btn main" onclick={() => go('go')}>{e.action}</button>{:else}<button class="btn main" onclick={() => go()}>Continue</button>{/if}{/if}
      </div>
    </div>
  </div>{/key}
{/if}
<style>
  .veil { position: fixed; inset: 0; z-index: 7; display: grid; place-items: center; padding: 20px; background: radial-gradient(#06161d59, #06161dc4); animation: f .35s; } @keyframes f { from { opacity: 0; } }
  .event { outline: 0; position: relative; width: 500px; max-width: 100%; max-height: calc(100vh - 90px); padding: 56px 34px 28px; text-align: center; display: flex; flex-direction: column; gap: 14px; animation: r .4s cubic-bezier(.2, 1.3, .4, 1); } .wide { width: 760px; } @keyframes r { from { transform: translateY(26px) scale(.96); } }
  .badge { position: absolute; left: 50%; top: -42px; width: 84px; height: 84px; margin-left: -42px; border-radius: 50%; display: grid; place-items: center; background: var(--you); box-shadow: 0 0 0 6px var(--stone), 0 8px 20px #06141a66; } .bad .badge { background: var(--bad); color: #fff; }
  h1 { font-size: 34px; } .text { font-size: 19px; text-wrap: balance; } .gain { font-weight: 700; font-size: 19px; color: var(--sea); } .next { padding: 10px 14px 12px; background: var(--stone2); border-radius: 6px; font-weight: 700; } .next span { color: var(--soft); font-weight: 400; margin-right: 9px; }
  .do { display: flex; gap: 10px; justify-content: center; } .rest { margin-right: auto; }
  .rows { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; margin: 0; background: var(--stone2); border-radius: 6px; padding: 11px 8px 13px; } dt { color: var(--soft); font-size: 16px; } dd { margin: 0; font: 30px/1.1 var(--head); } dd span { color: var(--soft); font-size: 21px; margin-right: 10px; } dd b { font-weight: 400; } .up { color: var(--good); } .dn { color: var(--bad); } h2 { font-size: 22px; margin-top: 4px; } .do .main { min-width: 210px; }
  .picks { display: grid; grid-template-columns: repeat(var(--n), 1fr); gap: 8px; text-align: left; overflow: auto; padding: 3px; } .picks button { display: flex; gap: 11px; align-items: flex-start; padding: 12px 13px 14px; border-radius: 6px; background: #fff; box-shadow: 0 0 0 1px var(--line); text-align: left; } .picks button :global(svg) { flex: none; } .picks button:disabled { opacity: .62; } .picks button:hover:not(:disabled) { box-shadow: 0 0 0 2px var(--sea); } .picks .on { background: var(--ink); color: #fff; box-shadow: none; } .picks b { display: block; font-size: 18px; } .picks small { font-size: 16px; color: var(--soft); line-height: 1.25; display: block; } .picks .on small { color: #cfe0e2; }
  @media (max-width: 760px) { .picks { grid-template-columns: 1fr; } }
</style>
