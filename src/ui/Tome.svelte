<script lang="ts">
  import { ui } from '../state.svelte';
  import { MIRACLES } from '../sim/data';
  import { BASIC, BOOK, BOOKS, GATE, LEAF, TOME, leavesOf, readIn, shelf, standing } from '../sim/tome';
  import { JOINS, MOST, joinCost, noJoin } from '../sim/standing';
  import type { Game } from '../game';
  import Icon from './Icon.svelte';
  import Tabs from './Tabs.svelte';
  import { modal } from './modal';
  let { game }: { game: Game } = $props();
  const cost = (l: { cost: number }) => Math.round(l.cost * ui.priceK);
  let pick = $state(ui.page), over = $state(''), sure = $state(false);
  ui.page = '';
  // Reading `ui` here is what makes the page redraw when something is learnt or earned.
  const st = $derived.by(() => { void ui.insight; void ui.pages.length; return Object.fromEntries(TOME.map((l) => [l.id, standing(game.sim, l.id)])); });
  const sh = $derived.by(() => { void ui.books.length; void ui.pages.length; void ui.holds; return Object.fromEntries(BOOKS.map((b) => [b.id, { st: shelf(game.sim, b.id), n: readIn(game.sim, b.id), of: leavesOf(b.id).length }])); });
  const next: Record<string, string> = Object.fromEntries(BOOKS.filter((b) => b.from).map((b) => [b.from!, b.id]));
  const book = $derived(BOOK[ui.book] ?? BOOK[ui.books[ui.books.length - 1]] ?? BOOKS[0]), leaves = $derived(leavesOf(book.id)), wide = $derived(Math.max(...leaves.map((l) => l.x)) + 1), held = $derived(sh[book.id].st === 'held');
  const leaf = $derived([over, pick].map((q) => LEAF[q]).find((l) => l?.book === book.id) ?? leaves.find((l) => st[l.id] === 'open') ?? leaves.find((l) => st[l.id] === 'poor') ?? leaves[0]);
  const why = $derived({ known: 'Known', shut: '', far: `Needs ${LEAF[leaf.needs ?? '']?.name ?? ''} first`, poor: `Needs ${Math.max(1, cost(leaf) - ui.insight)} more insight`, open: '' }[st[leaf.id]]);
  const shut = $derived(sh[book.id].st === 'locked' ? `Know ${GATE} pages of ${BOOK[book.from!].name} first. You know ${sh[book.from!].n}` : sh[book.id].st === 'full' ? (ui.nextSlot ? `Your next tome comes at ${ui.nextSlot} renown. You have ${ui.renown}` : 'Seven tomes is all a god can hold') : '');
  const kind = (id: string) => { const l = LEAF[id]; return l.miracle ? id : l.ask ? 'ask' : 'bless'; };
  const earn: [string, string][] = [['1 to 4', 'reach a goal'], ['1', 'help in a new way'], ['1', 'every fifth person'], ['2', 'answer a town'], ['1', 'find a town or ruins'], ['3', 'open a shrine']];
  let tie = $state('');
  const pairs = $derived.by(() => { void ui.insight; void ui.joined.length; void ui.pages.length; return JOINS.filter((q) => q.of.every((o) => ui.books.includes(o)) || ui.joined.includes(q.id)).map((q) => ({ ...q, no: noJoin(game.sim, q.id) })); }), cost2 = $derived.by(() => { void ui.joined.length; return joinCost(game.sim); });
  function turn(id: string) { ui.book = id; pick = ''; over = ''; sure = false; game.audio.play('click'); }
</script>
{#snippet cover(id: string)}
  {@const b = BOOK[id]}{@const s = sh[id]}
  <button class={['cover', s.st, book.id === id && 'at', b.from && 'adv']} aria-label="{b.name}, {s.st === 'held' ? `${s.n} of ${s.of} pages` : b.line}" aria-pressed={book.id === id} onclick={() => turn(id)}>
    <Icon name={b.icon} size={24} /><b>{b.name}</b>{#if s.st === 'held'}<small>{s.n} of {s.of}</small>{:else if s.st === 'locked'}<i><Icon name="lock" size={15} /></i>{/if}{#if s.st === 'held' && leavesOf(id).some((l) => st[l.id] === 'open')}<em></em>{/if}
  </button>
{/snippet}
<div class="veil" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) ui.panel = ''; }}>
  <div class="slab tome" role="dialog" aria-modal="true" aria-label="The Tomes" {@attach modal} style:--you={ui.gods[0]?.color}>
    <Tabs {game} />
    <header><h1>Tomes</h1><p><b>{ui.insight}</b> insight to spend</p>
      <p><b>{ui.books.length}</b> of {ui.holds} tomes held</p><button class="ren" onclick={() => game.open('legend')}>{ui.canOpen ? 'You may choose another tome' : ui.nextSlot ? `${ui.renown} of ${ui.nextSlot} renown for the next` : `${ui.renown} renown`}</button>{#if pairs.length}<button class="ren" onclick={() => document.getElementById('joined')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>{ui.canJoin ? 'You can join two pages' : `${ui.joined.length} of ${MOST} pages joined`}</button>{/if}
      <button class="close" aria-label="Close" onclick={() => (ui.panel = '')}><Icon name="x" size={24} /></button></header>
    <div class="earn"><b>Earn insight</b>{#each earn as [n, w]}<span><b>+{n}</b> {w}</span>{/each}<span><b>+{ui.devotion.toFixed(1)}</b> a month from worship</span>{#if ui.earned.length}<em>Last: {ui.earned[0].why}, +{ui.earned[0].n}</em>{/if}</div>
    <div class={['shelf', ui.canOpen && 'choose']}>{#each BASIC as b}<div>{@render cover(b.id)}{@render cover(next[b.id])}</div>{/each}</div>
    <div class="open">
      <div class="tree">
        <h2>{book.name}<small>{book.line}</small></h2>
        <div class="grid" style:--w={wide}>
          <svg viewBox="0 0 {wide * 100} 300" preserveAspectRatio="none" aria-hidden="true">{#each leaves as l}{#if l.needs}{@const f = LEAF[l.needs]}<path class={[st[l.id] === 'known' && 'lit']} d="M{f.x * 100 + 50} {f.y * 100 + 50} C{f.x * 100 + 100} {f.y * 100 + 50} {l.x * 100} {l.y * 100 + 50} {l.x * 100 + 50} {l.y * 100 + 50}" vector-effect="non-scaling-stroke" />{/if}{/each}</svg>
          {#each leaves as l}<button class={['leaf', held ? st[l.id] : 'shut', leaf.id === l.id && 'at']} style:grid-column={l.x + 1} style:grid-row={l.y + 1} onclick={() => (pick = l.id)} onpointerenter={(e) => { if (e.pointerType === 'mouse') over = l.id; }} onpointerleave={() => (over = '')}><Icon name={kind(l.id)} size={26} /><span>{l.name}</span>{#if st[l.id] !== 'known'}<small>{cost(l)}</small>{/if}</button>{/each}
        </div>
      </div>
      <aside>
        <div class="big"><Icon name={kind(leaf.id)} size={44} /><span>{leaf.miracle ? 'Miracle' : leaf.ask ? 'Request' : 'Lasting blessing'}</span></div>
        <h3>{leaf.name}</h3><p>{leaf.line}</p>{#if leaf.miracle}<p class="soft">{MIRACLES[leaf.miracle].cost} essence each time</p>{/if}
        <div class="do">
          {#if !held}
            {#if sh[book.id].st === 'free'}{#if sure}<p><b>Tomes are for ever.</b> Hold {book.name}?</p><div class="two"><button class="btn" onclick={() => (sure = false)}>Not yet</button><button class="btn main" onclick={() => { sure = false; game.openBook(book.id); }}>Yes</button></div>{:else}<button class="btn main go" onclick={() => (sure = true)}>Choose {book.name}</button>{/if}{:else}<p class="why">{shut}</p>{/if}
          {:else if st[leaf.id] === 'open'}<button class="btn main go" onclick={() => { const id = leaf.id; pick = ''; game.learn(id); }}>Learn for {cost(leaf)}</button>{:else}<p class="why">{why}</p>{/if}
          {#if held && ui.swap.includes(book.id)}<button class="back" onclick={() => game.returnBook(book.id)}>Give this tome back. You may do this once</button>{/if}
        </div>
      </aside>
    </div>
    <section class="join" id="joined"><h2>Joined pages<small>{ui.joined.length} of {MOST}. Where two of your tomes meet, and for ever</small></h2>
      <div>{#each pairs as q (q.id)}<button class={['pair', q.no === 'Joined' && 'have', !q.no && 'can']} disabled={!!q.no} onclick={() => { if (tie === q.id) { tie = ''; game.joinPages(q.id); } else tie = q.id; }}><small>{BOOK[q.of[0]].name} and {BOOK[q.of[1]].name}</small><b>{q.name}</b><span>{q.line}</span>{#if q.no !== 'Joined'}<em>{q.no || (tie === q.id ? 'Click again to join them for ever' : `Join for ${cost2} insight`)}</em>{/if}</button>{:else}<p class="soft">None of your tomes meet yet. These pairs do: {JOINS.filter((q) => q.of.some((o) => ui.books.includes(o))).map((q) => `${BOOK[q.of[0]].name} and ${BOOK[q.of[1]].name}`).join(', ') || 'only basic tomes'}</p>{/each}</div></section>
    {#if ui.gods.slice(1).some((g) => g.books.length)}<footer>{#each ui.gods.slice(1) as g}{#if g.books.length}<p><i style:background={g.color}></i><b>{g.name.split(' ')[0]}</b> holds {g.books.map((q) => BOOK[q].name).join(', ')}</p>{/if}{/each}</footer>{/if}
  </div>
</div>
<style>
  .veil { position: fixed; inset: 0; background: #06161d94; display: grid; place-items: center; padding: 16px; z-index: 5; animation: f .2s; } @keyframes f { from { opacity: 0; } }
  .tome { position: relative; width: min(1200px, 100%); max-height: 96vh; overflow: auto; padding: 20px 26px 22px; }
  header { display: flex; align-items: baseline; gap: 26px; margin-bottom: 12px; padding-right: 50px; } h1 { font-size: 36px; } header p { font-size: 18px; } header p b { font-size: 32px; } .ren { color: var(--sea); font-size: 17px; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; min-height: 44px; } .back { margin-top: 10px; min-height: 44px; text-decoration: underline; text-underline-offset: 3px; color: var(--soft); font-weight: 700; text-align: left; } .close { position: absolute; right: 14px; top: 14px; width: 44px; height: 44px; display: grid; place-items: center; }
  .earn { display: flex; flex-wrap: wrap; gap: 2px 14px; align-items: baseline; margin-bottom: 12px; padding: 7px 14px 9px; background: var(--stone2); border-radius: 6px; font-size: 15px; } .earn > b { font-size: 17px; } .earn span b { font-size: 18px; color: var(--sea); } .earn em { font-style: normal; color: var(--soft); margin-left: auto; }
  .shelf { display: grid; grid-template-columns: repeat(10, 1fr); gap: 7px; } .shelf div { display: grid; gap: 5px; }
  .cover { position: relative; min-height: 78px; border-radius: 5px; border: 2px solid var(--line); border-left-width: 7px; background: #fff; padding: 6px 3px 5px; display: grid; justify-items: center; align-content: center; line-height: 1.12; font-size: 16px; } .cover b { font-weight: 700; } .cover small { font-size: 14px; color: #c5d9dc; } .cover:hover { border-color: var(--sea); }
  .held { background: var(--ink); color: #fff; border-color: var(--ink); border-left-color: var(--you); } .held:hover { border-color: var(--ink); border-left-color: var(--you); } .locked, .full { background: transparent; color: #4f666e; } .choose .free { border-color: var(--sea); } .cover i { position: absolute; right: 5px; top: 5px; } .cover.at { outline: 3px solid var(--sea); outline-offset: 1px; } .cover em { position: absolute; right: 7px; top: 7px; width: 10px; height: 10px; border-radius: 50%; background: var(--you); }
  .open { display: grid; grid-template-columns: 1fr 292px; gap: 18px; margin-top: 14px; } .tree { background: var(--stone2); border-radius: 6px; padding: 14px 16px 16px; } h2 { font-size: 26px; display: flex; gap: 14px; align-items: baseline; margin-bottom: 8px; } h2 small { font: 17px var(--body); color: var(--soft); }
  .grid { position: relative; display: grid; grid-template-columns: repeat(var(--w), 1fr); grid-template-rows: repeat(3, 100px); } .grid svg { position: absolute; inset: 0; width: 100%; height: 100%; } path { fill: none; stroke: #9db1b3; stroke-width: 3; } path.lit { stroke: var(--ink); }
  .leaf { position: relative; margin: 7px 14px; max-width: 190px; width: calc(100% - 28px); justify-self: center; border-radius: 6px; border: 2px solid #9db1b3; background: #fff; display: grid; justify-items: center; align-content: center; gap: 2px; font-weight: 700; line-height: 1.1; font-size: 16px; } .leaf small { position: absolute; right: 7px; top: 5px; font-size: 15px; color: var(--soft); font-weight: 400; } .leaf:hover, .leaf.at { border-color: var(--ink); } .known { background: var(--ink); color: #fff; border-color: var(--ink); } .known.at { outline: 3px solid var(--you); } .leaf.open { margin-top: 7px; border-color: var(--sea); box-shadow: 0 0 0 2px var(--sea); grid-template-columns: none; } .leaf.open small { color: var(--sea); font-weight: 700; } .leaf.far, .leaf.shut { background: #eef1ec; color: #4f666e; }
  aside { display: flex; flex-direction: column; gap: 6px; padding: 8px 2px 4px; } .big { display: flex; align-items: center; gap: 12px; color: var(--soft); } h3 { font-size: 27px; } aside p { font-size: 18px; } .soft { color: var(--soft); } .do { margin-top: auto; } .go { width: 100%; font-size: 20px; padding: 12px 10px 15px; } .why { font-weight: 700; color: var(--soft); } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
  .join { margin-top: 14px; padding: 12px 16px 16px; background: var(--stone2); border-radius: 6px; } .join > div { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 8px; } .pair { display: grid; gap: 1px; align-content: start; text-align: left; padding: 9px 13px 11px; border-radius: 6px; background: #fff; border: 2px solid #9db1b3; line-height: 1.25; } .pair small, .pair em { font-style: normal; font-size: 15px; color: var(--soft); } .pair b { font-size: 18px; } .pair:disabled { background: #eef1ec; cursor: default; } .pair.can { border-color: var(--sea); box-shadow: 0 0 0 1px var(--sea); } .pair.can em { color: var(--sea); font-weight: 700; } .pair.have { background: var(--ink); color: #fff; border-color: var(--ink); } .pair.have small { color: #c5d9dc; } .join p { grid-column: 1 / -1; }
  footer { display: flex; flex-wrap: wrap; gap: 4px 30px; margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--line); } footer i { display: inline-block; width: 12px; height: 12px; border-radius: 50%; margin-right: 8px; }
  @media (max-width: 1000px) { .shelf { grid-template-columns: repeat(10, 92px); overflow-x: auto; padding: 4px; } .open { grid-template-columns: 1fr; } header { flex-wrap: wrap; gap: 2px 16px; } .tome { padding: 14px; } .tree { padding: 10px; } .leaf { margin: 5px 3px; width: calc(100% - 6px); font-size: 14px; } .leaf :global(svg) { width: 20px; } aside { position: sticky; bottom: -14px; background: var(--stone); padding: 10px 4px; } .big { display: none; } }
</style>
