<script lang="ts">
  import { provinceById } from '../core/political';
  import { evalStep } from '../core/timeline';
  import { parseBulk, type BulkItem } from '../gen/bulk';
  import { PERSON_KINDS, type PersonKind } from '../core/model';
  import { makeName, STYLES } from '../gen/names';
  import { personName } from '../gen/people';
  import { app, bulkCountries, bulkPeople, bulkProvinces, bulkSettlements, GOVERNMENTS, selectedProvinceIds, session } from '../state.svelte';
  import { compact } from './format';

  let { tab: startTab, onclose }: { tab: 'provinces' | 'countries' | 'cities' | 'people'; onclose: () => void } = $props();

  const w = session.world!;
  const selected = selectedProvinceIds();
  const freeLand = session.renderer?.topo.unassignedLand ?? 0;
  const firstCulture = selected.length ? evalStep(provinceById(w, selected[0])?.culture ?? [], app.year) : undefined;

  let tab = $state(startTab);
  let text = $state('');
  let cultureId = $state<number | undefined>(firstCulture ?? w.cultures[0]?.id);
  let area = $state<'free' | 'selected'>(selected.length && !freeLand ? 'selected' : 'free');
  let share = $state(selected.length > 0);
  let cityArea = $state<'selected' | 'any'>(selected.length ? 'selected' : 'any');
  let government = $state('Kingdom');
  // people
  let kinds = $state<PersonKind[]>([]);
  let peopleArea = $state<'selected' | 'any'>(selected.length ? 'selected' : 'any');
  let from = $state(app.year);
  let to = $state(app.year);
  function invent(taken: Set<string>): string {
    if (tab !== 'people') return makeName(session.rng, style, taken);
    let name = personName(session.rng, style);
    for (let i = 0; i < 12 && taken.has(name); i++) name = personName(session.rng, style);
    taken.add(name);
    return name;
  }
  function switchTab(t: typeof tab) {
    const swap = (t === 'people') !== (tab === 'people');
    tab = t;
    if (swap) rerollAll();
  }
  const toggleKind = (k: PersonKind) => (kinds = kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k]);
  /** Invented names by position; kept while typing so they don't flicker, replaced by the dice. */
  let invented = $state<string[]>([]);
  /** Names the user typed over an invented one. */
  let overrides = $state<Record<number, string>>({});
  let editIndex = $state<number | null>(null);

  const items = $derived(parseBulk(text));
  const style = $derived(w.cultures.find((c) => c.id === cultureId)?.style ?? STYLES[0].id);

  function existingNames(): Set<string> {
    const taken = new Set<string>();
    if (tab === 'people') {
      for (const p of w.people) taken.add(p.name);
      return taken;
    }
    if (tab === 'cities') for (const s of w.settlements) for (const k of s.name) taken.add(k.v);
    else for (const p of w.provinces) for (const k of p.name) taken.add(k.v);
    for (const c of w.countries) for (const k of c.name) taken.add(k.v);
    return taken;
  }

  // Keep one invented name ready for every position that needs one.
  $effect(() => {
    const need = items.length;
    if (invented.length >= need) return;
    const taken = existingNames();
    for (const n of invented) taken.add(n);
    for (const it of items) if (it.name) taken.add(it.name);
    const more: string[] = [];
    for (let i = invented.length; i < need; i++) more.push(invent(taken));
    invented = [...invented, ...more];
  });

  function rerollAll() {
    const taken = existingNames();
    for (const it of items) if (it.name) taken.add(it.name);
    invented = items.map(() => invent(taken));
    overrides = {};
  }
  function reroll(i: number) {
    const taken = existingNames();
    for (const n of invented) taken.add(n);
    const copy = invented.slice();
    copy[i] = invent(taken);
    invented = copy;
    const o = { ...overrides };
    delete o[i];
    overrides = o;
  }

  const chips = $derived(
    items.map((it, i) => ({
      name: it.name ?? overrides[i] ?? invented[i] ?? '…',
      generated: !it.name && overrides[i] === undefined,
      pop: it.pop,
    })),
  );
  const duplicates = $derived.by(() => {
    const seen = new Set<string>(),
      dup = new Set<string>();
    const taken = existingNames();
    for (const c of chips) {
      const k = c.name.toLowerCase();
      if (seen.has(k) || taken.has(c.name)) dup.add(c.name);
      seen.add(k);
    }
    return dup;
  });
  const named = $derived(items.filter((it) => it.name).length);
  const noun = $derived(tab === 'people' ? (chips.length === 1 ? 'person' : 'people') : tab === 'provinces' ? (chips.length === 1 ? 'province' : 'provinces') : tab === 'cities' ? (chips.length === 1 ? 'city' : 'cities') : chips.length === 1 ? 'country' : 'countries');
  const canPlace = $derived(tab === 'countries' || tab === 'people' || (tab === 'cities' ? (cityArea === 'selected' ? selected.length > 0 : w.provinces.length > 0) : area === 'free' ? freeLand > 0 : selected.length > 0));

  function confirm() {
    if (!chips.length) return;
    if (tab === 'people') {
      const a = Number.isFinite(from) ? from : app.year;
      bulkPeople(
        chips.map((c) => ({ name: c.name, made: c.generated })),
        kinds,
        peopleArea === 'selected' ? selected.map((id) => ({ type: 'province' as const, id })) : [],
        a,
        Number.isFinite(to) ? to : a,
      );
    } else if (tab === 'provinces') {
      const final: BulkItem[] = chips.map((c) => ({ name: c.name, pop: c.pop }));
      bulkProvinces(final, area === 'free' ? 'free' : selected, cultureId);
    } else if (tab === 'cities') {
      bulkSettlements(chips.map((c) => ({ name: c.name, pop: c.pop })), cityArea === 'selected' ? selected : null);
    } else {
      bulkCountries(chips.map((c) => c.name), government, share ? selected : []);
    }
    onclose();
  }
</script>

<div class="backdrop">
  <div class="dialog sheet">
    <div class="head">
      <h2>Add many at once</h2>
      <button class="btn ghost" onclick={onclose} aria-label="Close">✕</button>
    </div>

    <div class="seg" role="group">
      <button class:on={tab === 'provinces'} onclick={() => switchTab('provinces')}>Provinces</button>
      <button class:on={tab === 'countries'} onclick={() => switchTab('countries')}>Countries</button>
      <button class:on={tab === 'cities'} onclick={() => switchTab('cities')}>Cities</button>
      <button class:on={tab === 'people'} onclick={() => switchTab('people')}>People</button>
    </div>

    <div>
      <div class="label">Names, separated by commas</div>
      <!-- svelte-ignore a11y_autofocus -->
      <textarea class="field area" rows="2" bind:value={text} autofocus placeholder={tab === 'people' ? 'Averroes, Hypatia, Unnamed (*5)' : 'Madrid, Toledo, Rennes, Unnamed (*5)'} aria-label="Names"></textarea>
      <div class="hint muted">
        <code>Unnamed (*5)</code> or <code>*5</code> invents five names · <code>Port # (*3)</code> numbers them{#if tab !== 'countries' && tab !== 'people'}
          · <code>Toledo [2000@100, 40k@1000]</code> adds population by year{/if}
      </div>
    </div>

    {#if chips.length}
      <div class="chips">
        {#each chips as c, i}
          {#if editIndex === i}
            <!-- svelte-ignore a11y_autofocus -->
            <input
              class="field chipedit"
              autofocus
              value={c.name}
              onblur={(e) => {
                const v = e.currentTarget.value.trim();
                if (v) overrides = { ...overrides, [i]: v };
                editIndex = null;
              }}
              onkeydown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            />
          {:else if c.generated}
            <span class="chip gen" class:dup={duplicates.has(c.name)}>
              <button class="dice" onclick={() => reroll(i)} aria-label={`Another name instead of ${c.name}`}>🎲</button>
              <button class="nm" onclick={() => (editIndex = i)}>{c.name}</button>
            </span>
          {:else}
            <span class="chip" class:dup={duplicates.has(c.name)}>{c.name}{#if c.pop.length}<small>{c.pop.map(([v, y]) => `${compact(v)}@${y}`).join(' ')}</small>{/if}</span>
          {/if}
        {/each}
      </div>
      <div class="row wrap">
        <span class="muted grow summary"
          ><strong>{chips.length} {noun}</strong>: {named} named, {chips.length - named} invented{#if duplicates.size}
            · <span class="warn">{duplicates.size} name{duplicates.size === 1 ? '' : 's'} already used</span>{/if}</span
        >
        {#if chips.length > named}<button class="btn small" onclick={rerollAll}>🎲 Re-roll invented</button>{/if}
      </div>
    {/if}

    <div class="opts">
      <label>
        <span class="label">Name style</span>
        <select class="field" bind:value={cultureId} onchange={rerollAll}>
          {#each w.cultures as c}<option value={c.id}>{c.name} ({STYLES.find((s) => s.id === c.style)?.label ?? c.style})</option>{/each}
        </select>
      </label>
      {#if tab === 'countries'}
        <label>
          <span class="label">Government</span>
          <select class="field" bind:value={government}>
            {#each GOVERNMENTS as g}<option value={g}>{g}</option>{/each}
          </select>
        </label>
      {/if}
    </div>

    {#if tab === 'people'}
      <div>
        <div class="label">What they are (none chosen = a mix)</div>
        <div class="row wrap">
          {#each PERSON_KINDS.filter((k) => k.id !== 'ruler' && k.id !== 'other') as k}
            <button class="chip kindchip" class:on={kinds.includes(k.id)} onclick={() => toggleKind(k.id)}>{k.icon} {k.label}</button>
          {/each}
        </div>
      </div>
      <div class="opts">
        <label><span class="label">In their prime from year</span><input class="field" type="number" bind:value={from} /></label>
        <label><span class="label">to year</span><input class="field" type="number" bind:value={to} /></label>
      </div>
      <div>
        <div class="label">Where did they live?</div>
        <div class="places">
          <button class="place" class:on={peopleArea === 'selected'} disabled={!selected.length} onclick={() => (peopleArea = 'selected')}>
            <strong>In the selection</strong>
            <span>{selected.length ? `In the ${selected.length} selected province${selected.length === 1 ? '' : 's'}` : 'Select provinces on the map first'}</span>
          </button>
          <button class="place" class:on={peopleArea === 'any'} onclick={() => (peopleArea = 'any')}>
            <strong>Anywhere</strong>
            <span>In a city of any country standing in those years</span>
          </button>
        </div>
        <div class="hint muted">Each gets a lifetime and a line on what they are remembered for. You can change both.</div>
      </div>
    {:else if tab === 'provinces'}
      <div>
        <div class="label">Where do they go?</div>
        <div class="places">
          <button class="place" class:on={area === 'free'} disabled={!freeLand} onclick={() => (area = 'free')}>
            <strong>New land</strong>
            <span>{freeLand ? 'Split the land that has no provinces yet' : 'No land without provinces right now'}</span>
          </button>
          <button class="place" class:on={area === 'selected'} disabled={!selected.length} onclick={() => (area = 'selected')}>
            <strong>Replace selection</strong>
            <span>{selected.length ? `Re-split the ${selected.length} selected province${selected.length === 1 ? '' : 's'}; owners are kept` : 'Select provinces on the map first'}</span>
          </button>
        </div>
      </div>
    {:else if tab === 'cities'}
      <div>
        <div class="label">Where do they go?</div>
        <div class="places">
          <button class="place" class:on={cityArea === 'selected'} disabled={!selected.length} onclick={() => (cityArea = 'selected')}>
            <strong>In the selection</strong>
            <span>{selected.length ? `Good spots inside the ${selected.length} selected province${selected.length === 1 ? '' : 's'}` : 'Select provinces on the map first'}</span>
          </button>
          <button class="place" class:on={cityArea === 'any'} disabled={!w.provinces.length} onclick={() => (cityArea = 'any')}>
            <strong>Anywhere</strong>
            <span>Good spots across the whole map, by coasts and rivers</span>
          </button>
        </div>
        <div class="hint muted">Founded in {app.year}. You can move each one afterwards.</div>
      </div>
    {:else}
      <label class="check">
        <input type="checkbox" bind:checked={share} disabled={!selected.length} />
        <span>{selected.length ? `Share the ${selected.length} selected province${selected.length === 1 ? '' : 's'} between them, from ${app.year}` : `Created in ${app.year} without land (select provinces first to hand them out)`}</span>
      </label>
    {/if}

    <div class="row foot">
      <div class="grow"></div>
      <button class="btn" onclick={onclose}>Cancel</button>
      <button class="btn primary" disabled={!chips.length || !canPlace} onclick={confirm}>Add {chips.length || ''} {noun}</button>
    </div>
  </div>
</div>

<style>
  .sheet {
    width: 680px;
    padding: 18px 20px 20px;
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
  .seg {
    max-width: 100%;
  }
  .seg button {
    min-height: 42px;
    padding: 0 18px;
    font-weight: 600;
    background: var(--paper-2);
  }
  @media (max-width: 480px) {
    .seg button {
      padding: 0 9px;
      font-size: 14px;
      flex: 1;
    }
  }
  .seg button.on {
    background: var(--accent);
    color: #fff;
  }
  .label {
    margin-bottom: 5px;
    display: block;
  }
  .area {
    padding: 10px 12px;
    resize: vertical;
    min-height: 64px;
    font-size: 17px;
    line-height: 1.35;
  }
  .hint {
    font-size: 12px;
    margin-top: 5px;
    line-height: 1.5;
  }
  code {
    background: var(--paper-2);
    border-radius: 5px;
    padding: 1px 5px;
    font-size: 12px;
    color: var(--ink);
    white-space: nowrap;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    max-height: 30vh;
    overflow: auto;
    padding: 2px;
  }
  .chip small {
    color: var(--muted);
    font-weight: 500;
    margin-left: 4px;
  }
  .chip.gen {
    padding: 0;
    border-style: dashed;
    border-color: var(--accent);
    gap: 0;
  }
  .chip.dup {
    border-color: var(--warm);
    background: #fbeadf;
  }
  .dice {
    min-height: 40px;
    padding: 0 4px 0 10px;
  }
  .nm {
    min-height: 40px;
    padding: 0 12px 0 4px;
    font-weight: 600;
    color: var(--accent-2);
  }
  .chipedit {
    width: 150px;
    min-height: 40px;
    border-radius: 999px;
  }
  .summary {
    font-size: 14px;
  }
  .summary strong {
    color: var(--ink);
  }
  .warn {
    color: var(--warm);
    font-weight: 600;
  }
  .opts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  label {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }
  .places {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .place {
    text-align: left;
    padding: 10px 12px;
    border-radius: 12px;
    border: 2px solid var(--line);
    background: #fff;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-height: 64px;
  }
  .place.on {
    border-color: var(--accent);
    background: #e6f0f3;
  }
  .place:disabled {
    opacity: 0.5;
  }
  .place span {
    font-size: 12px;
    color: var(--muted);
    line-height: 1.25;
  }
  .check {
    flex-direction: row;
    align-items: center;
    gap: 10px;
    min-height: 44px;
    font-size: 14px;
  }
  .check input {
    width: 22px;
    height: 22px;
    flex: none;
  }
  @media (max-width: 640px) {
    .opts,
    .places {
      grid-template-columns: 1fr;
    }
    .sheet {
      padding: 14px;
    }
  }
</style>
