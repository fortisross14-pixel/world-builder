<script lang="ts">
  import { alive } from '../core/model';
  import { ownersAt } from '../core/political';
  import { evalStep } from '../core/timeline';
  import { warById } from '../core/wars';
  import { app, saveWar, select, session, suggestWarName } from '../state.svelte';
  import Icon from './Icon.svelte';

  /** Start a war (with `attackers` already on one side), or change the war `id`. */
  let { id, attackers: first = [], onclose }: { id?: number; attackers?: number[]; onclose: () => void } = $props();

  const w = session.world!;
  const existing = warById(w, id);
  type Side = 'attackers' | 'defenders';

  let start = $state(existing?.start ?? app.year);
  let end = $state<number | string>(existing?.end ?? '');
  let attackers = $state<number[]>(existing ? [...existing.attackers] : [...first]);
  let defenders = $state<number[]>(existing ? [...existing.defenders] : []);
  let name = $state(existing?.name ?? '');
  let nameMine = $state(!!existing);
  let summary = $state(existing?.summary ?? '');
  let picking = $state<Side | null>(existing || first.length ? null : 'attackers');
  if (!existing && first.length) picking = 'defenders';

  const year = $derived(Number.isFinite(start) ? start : app.year);
  const nameOf = (cid: number) => {
    const c = w.countries.find((x) => x.id === cid);
    return c ? (evalStep(c.name, Math.max(year, c.lifespan.from)) ?? '') : '';
  };
  const colorOf = (cid: number) => w.countries.find((x) => x.id === cid)?.color ?? '#ccc';

  /** Who can still join: countries alive that year first, and those bordering the other side before the rest. */
  const options = $derived.by(() => {
    if (!picking) return [];
    const other = new Set(picking === 'attackers' ? defenders : attackers);
    const owners = ownersAt(w, year);
    const topo = session.renderer?.topo;
    const near = new Set<number>();
    if (topo) for (const [pid, cid] of owners) if (other.has(cid)) for (const q of topo.provinces.get(pid)?.neighbors ?? []) if (owners.has(q)) near.add(owners.get(q)!);
    return w.countries
      .filter((c) => !attackers.includes(c.id) && !defenders.includes(c.id))
      .map((c) => ({ id: c.id, name: nameOf(c.id), color: c.color, alive: alive(c.lifespan, year), near: near.has(c.id), from: c.lifespan.from }))
      .sort((a, b) => Number(b.alive) - Number(a.alive) || Number(b.near) - Number(a.near) || a.name.localeCompare(b.name));
  });

  function rename() {
    if (!nameMine && attackers.length && defenders.length) name = suggestWarName(attackers, defenders, year);
  }
  function add(cid: number) {
    if (picking === 'attackers') attackers = [...attackers, cid];
    else defenders = [...defenders, cid];
    picking = !attackers.length ? 'attackers' : !defenders.length ? 'defenders' : null;
    rename();
  }
  function remove(side: Side, cid: number) {
    if (side === 'attackers') attackers = attackers.filter((x) => x !== cid);
    else defenders = defenders.filter((x) => x !== cid);
    rename();
  }
  function reroll() {
    name = suggestWarName(attackers, defenders, year);
    nameMine = false;
  }
  const ready = $derived(attackers.length > 0 && defenders.length > 0 && Number.isFinite(start));

  function save() {
    const e = typeof end === 'number' && Number.isFinite(end) ? end : undefined;
    const wid = saveWar({ id, name, summary, start, end: e, attackers, defenders });
    onclose();
    select({ type: 'war', id: wid });
  }
</script>

<div class="backdrop">
  <div class="dialog sheet">
    <div class="head">
      <h2>{existing ? 'Change war' : 'New war'}</h2>
      <button class="btn ghost" onclick={onclose} aria-label="Close"><Icon name="close" /></button>
    </div>

    <div class="sides">
      {#each ['attackers', 'defenders'] as const as side}
        {@const list = side === 'attackers' ? attackers : defenders}
        <div class="side">
          <div class="label">{side === 'attackers' ? 'Attackers' : 'Defenders'}</div>
          {#each list as cid (cid)}
            <span class="chip"><span class="dot" style="background:{colorOf(cid)}"></span><span class="clip">{nameOf(cid)}</span><button onclick={() => remove(side, cid)} aria-label={`Remove ${nameOf(cid)}`}>✕</button></span>
          {/each}
          <button class="chip add" class:on={picking === side} onclick={() => (picking = picking === side ? null : side)}><Icon name="plus" size={16} /> {list.length ? 'Add' : 'Choose'}</button>
        </div>
      {/each}
    </div>

    {#if picking}
      <div class="picklist">
        {#each options as c (c.id)}
          <button class="item" onclick={() => add(c.id)}>
            <span class="dot" style="background:{c.color}"></span>
            <span class="grow">{c.name}</span>
            <span class="muted small">{!c.alive ? `from ${c.from}` : c.near ? 'neighbour' : ''}</span>
          </button>
        {/each}
        {#if !options.length}<div class="item muted">No other countries. Create one first.</div>{/if}
      </div>
    {/if}

    <div class="grid2">
      <label><span class="label">Starts</span><input class="field" type="number" bind:value={start} aria-label="Start year" /></label>
      <label><span class="label">Ends (optional)</span><input class="field" type="number" bind:value={end} placeholder="still going" aria-label="End year" /></label>
    </div>
    <label>
      <span class="label">Name</span>
      <div class="row">
        <input class="field" bind:value={name} oninput={() => (nameMine = true)} maxlength="60" placeholder={ready ? '' : 'Named once both sides are chosen'} aria-label="War name" />
        <button class="btn" onclick={reroll} disabled={!ready} aria-label="Another name">🎲</button>
      </div>
    </label>
    <label>
      <span class="label">In one line (optional)</span>
      <input class="field" bind:value={summary} maxlength="120" placeholder="What was it about?" aria-label="Summary" />
    </label>

    <div class="row foot">
      <div class="grow"></div>
      <button class="btn" onclick={onclose}>Cancel</button>
      <button class="btn primary" disabled={!ready} onclick={save}>{existing ? 'Save' : 'Start war'}</button>
    </div>
  </div>
</div>

<style>
  .sheet {
    width: 600px;
    padding: 18px 20px 0;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .sheet > :global(*) {
    flex-shrink: 0;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .sides {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  .side {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
    min-width: 0;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 10px;
  }
  .chip {
    min-height: 38px;
    font-size: 13px;
    padding: 0 10px;
    max-width: 100%;
  }
  .chip .clip {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .chip button {
    margin-right: -6px;
    min-width: 28px;
    min-height: 32px;
    color: var(--muted);
  }
  .chip.add {
    border-style: dashed;
    color: var(--accent);
  }
  .chip.add.on {
    color: #fff;
  }
  .picklist {
    max-height: 220px;
  }
  .small {
    font-size: 12px;
  }
  .grid2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .foot {
    position: sticky;
    bottom: 0;
    z-index: 2;
    margin: 0 -20px;
    padding: 10px 20px 14px;
    background: var(--paper);
    border-top: 1px solid var(--line);
  }
  @media (max-width: 640px) {
    .sheet {
      padding: 14px 14px 0;
    }
    .foot {
      margin: 0 -14px;
      padding: 10px 14px 12px;
    }
  }
</style>
