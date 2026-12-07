<script lang="ts">
  import { buildEffectIndex, eventsOn, factor, pulse, trendAt } from '../core/effects';
  import { EVENT_KINDS, eventKind, type EventType, type PersonKind, type Province, type Settlement, type TargetRef, type WorldEvent } from '../core/model';
  import { kindInfo, kindOf, livingAt, personLabel } from '../core/people';
  import { ownerAt, provinceOfSettlement } from '../core/political';
  import { sideOf, warById, warsAt } from '../core/wars';
  import { addPerson, app, deleteEvent, nameOfTarget, saveEvent, scatter, select, selectionTargets, session, suggestEventTitle } from '../state.svelte';
  import Chart from './Chart.svelte';
  import { compact } from './format';

  /** Write a new event (for what is selected on the map), or change the event `id`. */
  let { id, preset, onclose }: { id?: number; preset?: { type: EventType; war?: number; targets: TargetRef[]; people?: number[] }; onclose: () => void } = $props();

  const w = session.world!;
  const existing = id === undefined ? undefined : w.events.find((e) => e.id === id);
  const range = w.meta.years;
  const picked = preset ? preset.targets : selectionTargets();
  const firstType = existing?.type ?? preset?.type ?? 'famine';

  let many = $state(false);
  let type = $state<EventType>(firstType);
  let targets = $state<TargetRef[]>(existing ? existing.targets.map((t) => ({ ...t })) : picked);
  let year = $state(existing?.year ?? app.year);
  let end = $state<number | string>(existing?.end ?? '');
  let title = $state(existing?.title ?? '');
  let titleMine = $state(!!existing);
  let summary = $state(existing?.summary ?? '');
  let pct = $state(existing?.pct ?? eventKind(firstType).pct);
  let recovery = $state(existing?.recovery ?? eventKind(firstType).recovery);
  /** A battle can belong to a war. undefined = not decided yet (the likely war is suggested), null = none. */
  let war = $state<number | null | undefined>(existing ? (existing.war ?? null) : preset?.war);
  let effectMine = $state(!!existing);
  // several at random
  let count = $state(5);
  let from = $state(app.year);
  let to = $state(Math.min(range[1], app.year + 300));
  let maxLength = $state(3);
  let confirmDelete = $state(false);
  /** The people who took part. */
  let people = $state<number[]>([...(existing?.people ?? preset?.people ?? [])]);
  let picking = $state(false);
  let query = $state('');

  /** The kind of person an event of each type usually brings forth. */
  const KIND_FOR: Partial<Record<EventType, PersonKind>> = { battle: 'general', religion: 'prophet', rebellion: 'rebel', construction: 'builder', boom: 'merchant', migration: 'explorer', treaty: 'scholar', person: 'artist' };
  /** New people typed here: they are only written into the world when the event is saved. */
  let fresh = $state<string[]>([]);
  const cast = $derived(people.map((pid) => w.people.find((p) => p.id === pid)).filter((p) => !!p).map((p) => ({ id: p.id, label: personLabel(p), icon: kindInfo(kindOf(w, p)).icon })));
  const found = $derived.by(() => {
    if (!picking) return [];
    const q = query.trim().toLowerCase();
    const at = Number.isFinite(year) ? year : app.year;
    return w.people
      .filter((p) => !people.includes(p.id) && (q ? personLabel(p).toLowerCase().includes(q) : livingAt(p, at) && (p.born !== undefined || p.died !== undefined)))
      .sort((a, b) => Number(livingAt(b, at)) - Number(livingAt(a, at)) || a.name.localeCompare(b.name))
      .slice(0, 8)
      .map((p) => ({ id: p.id, label: personLabel(p), icon: kindInfo(kindOf(w, p)).icon, years: `${p.born ?? '?'}–${p.died ?? ''}` }));
  });
  function addExisting(pid: number) {
    people = [...people, pid];
    picking = false;
    query = '';
  }
  /** A new person straight from the event: named as typed (or made up), alive in the event's year, living where it happened. */
  function addNew() {
    fresh = [...fresh, query.trim()];
    picking = false;
    query = '';
  }

  if (!existing) title = suggestEventTitle(type, targets, year);

  const kind = $derived(eventKind(type));

  /** Wars being fought that year, and the one this battle most likely belongs to: a war of whoever holds the place. */
  const wars = $derived.by(() => {
    if (type !== 'battle' || many || !Number.isFinite(year)) return { list: [], likely: undefined as number | undefined };
    const list = warsAt(w, year);
    const picked = warById(w, war ?? undefined);
    if (picked && !list.includes(picked)) list.push(picked);
    const holders = new Set<number>();
    for (const t of targets) {
      if (t.type === 'country') holders.add(t.id);
      else {
        const s = t.type === 'settlement' ? w.settlements.find((x) => x.id === t.id) : undefined;
        const p = t.type === 'province' ? w.provinces.find((x) => x.id === t.id) : s && provinceOfSettlement(w, s);
        const c = p && ownerAt(w, p, year);
        if (c) holders.add(c.id);
      }
    }
    return { list, likely: list.find((x) => [...holders].some((c) => sideOf(x, c)))?.id };
  });
  const warId = $derived(war === undefined ? wars.likely : (war ?? undefined));
  const endYear = $derived(typeof end === 'number' && Number.isFinite(end) && end > year ? end : undefined);

  function chooseType(t: EventType) {
    type = t;
    const k = eventKind(t);
    if (!effectMine) {
      pct = k.pct;
      recovery = k.recovery;
    }
    if (!titleMine) title = suggestEventTitle(t, targets, year);
  }
  function reroll() {
    title = suggestEventTitle(type, targets, year);
    titleMine = false;
  }
  function removeTarget(i: number) {
    targets = targets.filter((_, k) => k !== i);
    if (!titleMine) title = suggestEventTitle(type, targets, year);
  }

  const shown = $derived(targets.slice(0, 6));
  const canUseSelection = $derived(!!existing && picked.length > 0 && JSON.stringify(picked) !== JSON.stringify(targets));

  // What the effect does to the people it reaches: before and after, around the event.
  const preview = $derived.by(() => {
    if (many || !pct || !Number.isFinite(year)) return null;
    const draft: WorldEvent = { id: -1, type, title: '', summary: '', year, end: endYear, targets, pct, recovery, o: 'm' };
    const reach = buildEffectIndex(w, [draft]);
    const others = buildEffectIndex(w, w.events.filter((e) => e.id !== id));
    const holders: (Province | Settlement)[] = w.provinces.filter((p) => reach.province.has(p.id));
    for (const s of w.settlements) if (reach.settlement.has(s.id) && !reach.province.has(w.map.province[s.cell])) holders.push(s);
    const last = (endYear ?? year) + (recovery > 0 ? recovery : 40);
    const a = Math.max(range[0], year - 40),
      b = Math.min(range[1], last + 30);
    if (b - a < 2) return null;
    const before: [number, number][] = [],
      after: [number, number][] = [];
    let low = Infinity,
      high = -Infinity,
      start: number | undefined;
    const step = Math.max(1, Math.round((b - a) / 70));
    for (let y = a; y <= b; y += step) {
      let s0 = 0,
        s1 = 0,
        any = false;
      for (const h of holders) {
        const ev = eventsOn(w, h, others);
        const t = trendAt(h.population, ev, y);
        if (t === undefined) continue;
        any = true;
        const v = t * factor(ev, y);
        s0 += v;
        s1 += v * Math.max(0.01, 1 + pulse(draft, y));
      }
      if (!any) continue;
      before.push([y, s0]);
      after.push([y, s1]);
      if (y >= year) {
        start ??= s0;
        low = Math.min(low, s1);
        high = Math.max(high, s1);
      }
    }
    return { a, b, before, after, start, extreme: pct < 0 ? low : high, places: holders.length, empty: !before.length };
  });

  function save() {
    if (many) {
      scatter({ type, count, from, to, pct, recovery: pct ? recovery : 0, maxLength, targets });
      app.sheet = { kind: 'chronicle' };
      return;
    }
    const made = fresh.map((name) => addPerson({ name, title: '', kind: KIND_FOR[type] ?? 'other', born: year - 30, home: targets.length === 1 ? targets[0] : undefined }));
    const eid = saveEvent({ id, type, title, summary, year, end: endYear, targets, pct, recovery: pct ? recovery : 0, war: warId, people: [...people, ...made] });
    onclose();
    select({ type: 'event', id: eid });
  }
</script>

<div class="backdrop">
  <div class="dialog sheet">
    <div class="head">
      <h2>{existing ? 'Change event' : 'New event'}</h2>
      <button class="btn ghost" onclick={onclose} aria-label="Close">✕</button>
    </div>

    {#if !existing}
      <div class="seg" role="group">
        <button class:on={!many} onclick={() => (many = false)}>One event</button>
        <button class:on={many} onclick={() => (many = true)}>Several at random</button>
        {#if !preset}<button onclick={() => (app.sheet = { kind: 'war', attackers: targets.filter((t) => t.type === 'country').map((t) => t.id) })}>A war…</button>{/if}
      </div>
    {/if}

    <div class="kinds">
      {#each EVENT_KINDS as k}
        <button class="kind" class:on={type === k.id} onclick={() => chooseType(k.id)}><span>{k.icon}</span>{k.label}</button>
      {/each}
    </div>

    <div>
      <div class="label">{many ? 'Where they can strike' : 'Where'}</div>
      <div class="row wrap where">
        {#if targets.length === 0}
          <span class="chip world">{many ? 'Any province in the world' : 'The whole world'}</span>
        {:else}
          {#each shown as t, i (t.type + t.id)}
            <span class="chip">{nameOfTarget(t, year)}<button onclick={() => removeTarget(i)} aria-label={`Remove ${nameOfTarget(t, year)}`}>✕</button></span>
          {/each}
          {#if targets.length > shown.length}<span class="chip">+{targets.length - shown.length} more</span>{/if}
          {#if targets.length > 1}<button class="btn ghost small" onclick={() => (targets = [])}>Whole world instead</button>{/if}
        {/if}
        {#if canUseSelection}<button class="btn small" onclick={() => (targets = picked)}>Use what is selected ({picked.length})</button>{/if}
      </div>
      {#if !existing && targets.length === 0}<div class="hint muted">To aim it at a place, close this, select the place on the map, and tap Event again.</div>{/if}
    </div>

    {#if many}
      <div class="grid3">
        <label><span class="label">How many: <b>{count}</b></span><input type="range" min="2" max="30" step="1" bind:value={count} /></label>
        <label><span class="label">From year</span><input class="field" type="number" bind:value={from} /></label>
        <label><span class="label">To year</span><input class="field" type="number" bind:value={to} /></label>
      </div>
      <div>
        <span class="label">Each lasts</span>
        <div class="row wrap">
          {#each [0, 3, 5, 10] as l}
            <button class="chip" class:on={maxLength === l} onclick={() => (maxLength = l)}>{l === 0 ? 'One year' : `Up to ${l} yrs`}</button>
          {/each}
        </div>
      </div>
    {:else}
      <div class="grid3">
        <label><span class="label">Year</span><input class="field" type="number" bind:value={year} /></label>
        <label><span class="label">Lasts until (optional)</span><input class="field" type="number" bind:value={end} placeholder="one year" /></label>
        <div></div>
      </div>
      <label>
        <span class="label">Title</span>
        <div class="row">
          <input class="field" bind:value={title} oninput={() => (titleMine = true)} maxlength="60" aria-label="Title" />
          <button class="btn" onclick={reroll} aria-label="Another title">🎲</button>
        </div>
      </label>
      <label>
        <span class="label">In one line (optional)</span>
        <input class="field" bind:value={summary} maxlength="120" placeholder="What happened?" aria-label="Summary" />
      </label>
    {/if}

    {#if !many}
      <div>
        <span class="label">People in it</span>
        <div class="row wrap where">
          {#each cast as p (p.id)}
            <span class="chip">{p.icon} {p.label}<button onclick={() => (people = people.filter((x) => x !== p.id))} aria-label={`Remove ${p.label}`}>✕</button></span>
          {/each}
          {#each fresh as name, i}
            <span class="chip">{kindInfo(KIND_FOR[type] ?? 'other').icon} {name || 'Someone new'}<button onclick={() => (fresh = fresh.filter((_, k) => k !== i))} aria-label={`Remove ${name || 'the new person'}`}>✕</button></span>
          {/each}
          {#if !picking}<button class="chip add" onclick={() => (picking = true)}>＋ Person</button>{/if}
        </div>
        {#if picking}
          <div class="pick">
            <div class="row">
              <input class="field" bind:value={query} maxlength="50" placeholder="Find someone, or type a new name" aria-label="Find a person" />
              <button class="btn ghost" onclick={() => ((picking = false), (query = ''))} aria-label="Stop adding people">✕</button>
            </div>
            <div class="row wrap">
              {#each found as p (p.id)}
                <button class="chip" onclick={() => addExisting(p.id)}>{p.icon} {p.label} <small>{p.years}</small></button>
              {/each}
              <button class="chip add" onclick={addNew}>＋ {query.trim() ? `New: ${query.trim()}` : 'Make someone up'}</button>
            </div>
          </div>
        {/if}
      </div>
    {/if}

    {#if wars.list.length}
      <div>
        <span class="label">Part of a war</span>
        <div class="row wrap">
          {#each wars.list as x (x.id)}
            <button class="chip" class:on={warId === x.id} onclick={() => (war = x.id)}>{x.name}</button>
          {/each}
          <button class="chip" class:on={warId === undefined} onclick={() => (war = null)}>No war</button>
        </div>
      </div>
    {/if}

    <div>
      <span class="label">Effect on people: <b class:down={pct < 0} class:up={pct > 0}>{pct === 0 ? 'none' : `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`}</b>{many && pct ? ' each, some milder, some worse' : ''}</span>
      <input type="range" min="-90" max="100" step="5" bind:value={pct} oninput={() => (effectMine = true)} aria-label="Effect on people in percent" />
      {#if pct !== 0}
        <div class="row wrap">
          <span class="label">Back to normal</span>
          {#each [0, 10, 25, 50, 100] as r}
            <button
              class="chip"
              class:on={recovery === r}
              onclick={() => {
                recovery = r;
                effectMine = true;
              }}>{r === 0 ? 'Never' : `in ${r} yrs`}</button
            >
          {/each}
        </div>
      {/if}
    </div>

    {#if preview}
      <div class="preview">
        {#if preview.empty}
          <div class="need">These places have no population figures yet, so there is nothing to change.</div>
        {:else}
          <div class="pline">
            <strong>{compact(preview.start ?? 0)} → {compact(preview.extreme)}</strong>
            <span class="muted">people in {preview.places} place{preview.places === 1 ? '' : 's'}, at its {pct < 0 ? 'worst' : 'peak'}</span>
          </div>
          <Chart
            lines={[
              { pts: preview.before, color: '#a79f8d', dashed: true, width: 1.6 },
              { pts: preview.after, color: 'var(--accent)' },
            ]}
            marks={[year]}
            range={[preview.a, preview.b]}
            height={130}
          />
        {/if}
      </div>
    {/if}

    <div class="row foot">
      {#if existing}
        {#if confirmDelete}
          <button
            class="btn danger"
            onclick={() => {
              deleteEvent(existing.id);
              onclose();
            }}>Yes, delete</button
          >
        {:else}
          <button class="btn ghost danger" onclick={() => (confirmDelete = true)}>Delete</button>
        {/if}
      {/if}
      <div class="grow"></div>
      <button class="btn" onclick={onclose}>Cancel</button>
      <button class="btn primary" disabled={many ? !Number.isFinite(from) || !Number.isFinite(to) : !Number.isFinite(year)} onclick={save}>{existing ? 'Save' : many ? `Add ${count} events` : 'Add event'}</button>
    </div>
  </div>
</div>

<style>
  .sheet {
    width: 660px;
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
  .seg {
    display: flex;
    border: 1px solid var(--line);
    border-radius: 12px;
    overflow: hidden;
    align-self: flex-start;
  }
  .seg button {
    min-height: 42px;
    padding: 0 16px;
    font-weight: 600;
    background: var(--paper-2);
  }
  .seg button.on {
    background: var(--accent);
    color: #fff;
  }
  .kinds {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
    gap: 6px;
  }
  .kind {
    min-height: 42px;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: #fff;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 10px;
    font-size: 14px;
    font-weight: 600;
    text-align: left;
  }
  .kind.on {
    border-color: var(--accent);
    outline: 2px solid var(--accent);
    background: #e6f0f3;
  }
  .where {
    margin-top: 4px;
  }
  .chip {
    min-height: 36px;
    font-size: 13px;
    padding: 0 12px;
  }
  .chip button {
    margin: 0 -6px 0 2px;
    min-width: 28px;
    min-height: 32px;
    color: var(--muted);
  }
  .chip.world {
    background: var(--paper-2);
  }
  .chip.add {
    border-style: dashed;
    color: var(--accent);
    font-weight: 600;
  }
  .chip small {
    color: var(--muted);
    margin-left: 4px;
  }
  .pick {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 6px;
    padding: 8px;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: #fff;
  }
  .hint {
    font-size: 12.5px;
    margin-top: 4px;
  }
  .grid3 {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
    align-items: end;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .label b {
    color: var(--ink);
  }
  .label b.down {
    color: var(--danger);
  }
  .label b.up {
    color: #2f7d4f;
  }
  .preview {
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 8px 10px 4px;
  }
  .pline {
    display: flex;
    gap: 8px;
    align-items: baseline;
    flex-wrap: wrap;
    font-size: 13px;
  }
  .pline strong {
    font-family: var(--serif);
    font-size: 18px;
  }
  .need {
    font-size: 13px;
    color: var(--muted);
    padding: 10px 2px;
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
    .grid3 {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
