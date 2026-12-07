<script lang="ts">
  import { alive } from '../core/model';
  import { provinceById } from '../core/political';
  import { evalStep } from '../core/timeline';
  import { enemiesAt } from '../core/wars';
  import { app, createCountry, GOVERNMENTS, session, setOwnerMany, suggestName } from '../state.svelte';
  import Icon from './Icon.svelte';

  let { ids, current, onclose }: { ids: number[]; current?: number; onclose: () => void } = $props();

  let creating = $state(false);
  let draft = $state('');
  let government = $state('Kingdom');

  const countries = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    if (!w) return [];
    // Countries at war with the present owner come first: taking land from an enemy is the usual reason.
    const foes = new Set(current === undefined ? [] : enemiesAt(w, current, year));
    return w.countries
      .map((c) => ({ id: c.id, name: evalStep(c.name, year) ?? '', color: c.color, alive: alive(c.lifespan, year), from: c.lifespan.from, foe: foes.has(c.id) }))
      .sort((a, b) => Number(b.foe) - Number(a.foe) || Number(b.alive) - Number(a.alive) || a.name.localeCompare(b.name));
  });
  const culture = $derived.by(() => {
    const w = session.world;
    const p = w && ids.length ? provinceById(w, ids[0]) : undefined;
    return p ? evalStep(p.culture, app.year) : undefined;
  });
  const what = $derived(ids.length === 1 ? 'it' : `${ids.length} provinces`);

  function choose(id: number | null) {
    setOwnerMany(ids, id);
    onclose();
  }
  function startCreate() {
    draft = suggestName(culture);
    creating = true;
  }
  function create() {
    createCountry(draft.trim() || suggestName(culture), government, ids);
    onclose();
  }
</script>

<div class="editor">
  {#if creating}
    <div class="label">New country, founded {app.year}</div>
    <div class="row">
      <input class="field" bind:value={draft} maxlength="40" aria-label="Country name" />
      <button class="btn" onclick={() => (draft = suggestName(culture))} aria-label="Random name"><Icon name="dice" /></button>
    </div>
    <select class="field" bind:value={government} aria-label="Government">
      {#each GOVERNMENTS as g}<option value={g}>{g}</option>{/each}
    </select>
    <div class="row">
      <button class="btn primary grow" onclick={create}>Create, owning {what}</button>
      <button class="btn ghost" onclick={() => (creating = false)}>Back</button>
    </div>
  {:else}
    <div class="label">Owner from {app.year}</div>
    <div class="list">
      <button class="item strong" onclick={startCreate}><Icon name="plus" size={18} /> New country</button>
      <button class="item" onclick={() => choose(null)}><span class="dot" style="background:#eee"></span> No owner</button>
      {#each countries as c (c.id)}
        <button class="item" class:current={current === c.id} onclick={() => choose(c.id)}>
          <span class="dot" style="background:{c.color}"></span>
          <span class="grow">{c.name}</span>
          {#if c.foe}<span class="small foe">at war</span>{:else if !c.alive}<span class="muted small">from {c.from}</span>{/if}
        </button>
      {/each}
    </div>
    <button class="btn ghost" onclick={onclose}>Cancel</button>
  {/if}
</div>

<style>
  .foe {
    color: var(--danger);
    font-weight: 700;
  }
  .editor {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .list {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: #fff;
    overflow: auto;
    max-height: 46vh;
  }
  .item {
    display: flex;
    align-items: center;
    gap: 10px;
    min-height: 46px;
    padding: 0 12px;
    text-align: left;
    border-bottom: 1px solid var(--paper-2);
    flex: none;
  }
  .item.strong {
    font-weight: 700;
    color: var(--accent);
  }
  .item.current {
    background: #e6f0f3;
    font-weight: 700;
  }
  .small {
    font-size: 12px;
  }
</style>
