<script lang="ts">
  import { ageAt, personById, personLabel, reignsOf } from '../core/people';
  import { app, clearGeneratedRulers, endRule, fillRulers, removeReign, select, session, setRuler, suggestHouse, suggestPerson } from '../state.svelte';
  import Icon from './Icon.svelte';

  /** A country's rulers: who is on the throne this year, the whole line, and ways to add to it. */
  let { countryId, onclose }: { countryId: number; onclose: () => void } = $props();
  let adding = $state(false);
  let draft = $state({ name: '', title: '', house: '', born: '' as number | string });

  const d = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    const c = w?.countries.find((x) => x.id === countryId);
    if (!w || !c) return null;
    const line = reignsOf(c).map((r) => {
      const p = personById(w, r.person);
      return { ...r, label: p ? personLabel(p) : 'No ruler', p, now: r.from <= year && (r.to === undefined || r.to >= year) };
    });
    const now = line.find((r) => r.now);
    const age = now?.p ? ageAt(now.p, year) : undefined;
    return {
      line,
      now,
      nowLine: now?.p ? [`since ${now.from}`, age !== undefined ? `aged ${age}` : '', now.p.house].filter(Boolean).join(' · ') : line.length ? 'nobody on the throne this year' : 'no rulers written yet',
      generated: line.filter((r) => r.generated).length,
      others: w.countries.some((x) => x.id !== countryId),
      all: w.countries.map((x) => x.id),
    };
  });

  function startAdd() {
    const s = suggestPerson(countryId);
    draft = { ...s, born: app.year - 30 };
    adding = true;
  }
  function add() {
    setRuler(countryId, { name: draft.name, title: draft.title, house: draft.house, born: typeof draft.born === 'number' && Number.isFinite(draft.born) ? draft.born : undefined });
    adding = false;
  }
</script>

{#if d}
  <div class="subview">
    <button class="backlink" onclick={onclose}><Icon name="back" size={18} /> Rulers</button>

    {#if adding}
      <div class="xcard form">
        <div class="label">New ruler from {app.year}</div>
        <div class="row">
          <input class="field" bind:value={draft.name} maxlength="50" aria-label="Ruler name" />
          <button class="btn" onclick={() => (draft.name = suggestPerson(countryId).name)} aria-label="Random name">🎲</button>
        </div>
        <div class="grid2">
          <label><span class="label">Title</span><input class="field" bind:value={draft.title} maxlength="24" aria-label="Title" /></label>
          <label><span class="label">Born (optional)</span><input class="field" type="number" bind:value={draft.born} aria-label="Born" /></label>
        </div>
        <label>
          <span class="label">House (optional)</span>
          <div class="row">
            <input class="field" bind:value={draft.house} maxlength="40" placeholder="none" aria-label="House" />
            <button class="btn" onclick={() => (draft.house = suggestHouse(countryId))} aria-label="Random house">🎲</button>
          </div>
        </label>
        <div class="row">
          <button class="btn primary grow" onclick={add}>Save</button>
          <button class="btn ghost" onclick={() => (adding = false)}>Cancel</button>
        </div>
      </div>
    {:else}
      <button class="xcard" disabled={!d.now?.p} onclick={() => d!.now?.p && select({ type: 'person', id: d!.now.p.id })}>
        <span class="label">Ruler in {app.year}</span>
        <span class="big">{d.now?.p ? d.now.label : 'No ruler'}</span>
        <span class="sub">{d.nowLine}</span>
      </button>

      <button class="btn primary" onclick={startAdd}><Icon name="plus" size={18} /> New ruler from {app.year}</button>
      <button class="btn" onclick={() => fillRulers([countryId])}><Icon name="dice" size={18} /> Make up the missing rulers</button>
      {#if d.others}<button class="btn ghost" onclick={() => fillRulers(d!.all)}>…for every country</button>{/if}

      {#if d.line.length}
        <div class="xcard">
          <div class="label">The line of rulers</div>
          <div class="rowlist">
            {#each d.line as r (r.from)}
              <div class="r" class:now={r.now}>
                <button class="go" disabled={!r.p} onclick={() => r.p && select({ type: 'person', id: r.p.id })}>
                  <span class="yr">{r.from}{r.to !== undefined && r.to !== r.from ? `–${r.to}` : r.to === undefined ? '–' : ''}</span>
                  <span class="t" class:muted={!r.p}>{r.label}</span>
                </button>
                <button class="btn ghost small" onclick={() => removeReign(countryId, r.from)} aria-label={`Remove ${r.label}, ${r.from}`}><Icon name="close" size={16} /></button>
              </div>
            {/each}
          </div>
        </div>
        {#if d.now?.p}<button class="btn ghost" onclick={() => endRule(countryId)}>No ruler from {app.year}</button>{/if}
        {#if d.generated}<button class="btn ghost danger" onclick={() => clearGeneratedRulers(countryId)}>Clear {d.generated} made-up ruler{d.generated === 1 ? '' : 's'}</button>{/if}
      {/if}
    {/if}
  </div>
{/if}

<style>
  .form {
    gap: 8px;
  }
  .grid2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .grid2 .field {
    min-width: 0;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  button.xcard:disabled {
    opacity: 1;
  }
</style>
