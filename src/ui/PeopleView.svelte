<script lang="ts">
  import { PERSON_KINDS, type PersonKind, type TargetRef } from '../core/model';
  import { kindInfo, kindOf, livingAt, peopleOf, personLabel } from '../core/people';
  import { addNotables, addPerson, app, bulkPeople, clearMadeUpNotables, select, session, suggestNotable } from '../state.svelte';
  import Icon from './Icon.svelte';

  /** The people worth remembering of a country, province or city (rulers have their own list). */
  let { target, onclose }: { target: TargetRef; onclose: () => void } = $props();
  let adding = $state(false);
  let draft = $state({ name: '', title: '', kind: 'artist' as PersonKind, born: '' as number | string });
  let perCentury = $state(2);

  const kinds = PERSON_KINDS.filter((k) => k.id !== 'ruler');

  const d = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    if (!w) return null;
    const list = peopleOf(w, target, year)
      .map((p) => ({ p, kind: kindInfo(kindOf(w, p)), now: (p.born !== undefined || p.died !== undefined) && livingAt(p, year) }))
      .filter((x) => x.kind.id !== 'ruler');
    return {
      list,
      alive: list.filter((x) => x.now).length,
      generated: list.filter((x) => x.p.o === 'g').length,
      all: w.countries.map((c) => c.id),
      range: w.meta.years,
    };
  });

  function startAdd() {
    draft = { ...suggestNotable(draft.kind, target), kind: draft.kind, born: app.year - 30 };
    adding = true;
  }
  function setKind(k: PersonKind) {
    draft.kind = k;
    draft.title = suggestNotable(k, target).title;
  }
  function add() {
    const id = addPerson({ name: draft.name, title: draft.title, kind: draft.kind, born: typeof draft.born === 'number' && Number.isFinite(draft.born) ? draft.born : undefined, home: target });
    adding = false;
    if (id >= 0) select({ type: 'person', id });
  }
</script>

{#if d}
  <div class="subview">
    <button class="backlink" onclick={onclose}><Icon name="back" size={18} /> People</button>

    {#if adding}
      <div class="xcard form">
        <div class="label">New person, alive in {app.year}</div>
        <div class="row wrap">
          {#each kinds as k}
            <button class="chip" class:on={draft.kind === k.id} onclick={() => setKind(k.id)}>{k.icon} {k.label}</button>
          {/each}
        </div>
        <div class="row">
          <input class="field" bind:value={draft.name} maxlength="50" aria-label="Person name" />
          <button class="btn" onclick={() => (draft.name = suggestNotable(draft.kind, target).name)} aria-label="Random name">🎲</button>
        </div>
        <div class="grid2">
          <label><span class="label">Known as</span><input class="field" bind:value={draft.title} maxlength="24" placeholder="Poet, General…" aria-label="Title" /></label>
          <label><span class="label">Born (optional)</span><input class="field" type="number" bind:value={draft.born} aria-label="Born" /></label>
        </div>
        <div class="row">
          <button class="btn primary grow" onclick={add}>Save</button>
          <button class="btn ghost" onclick={() => (adding = false)}>Cancel</button>
        </div>
      </div>
    {:else}
      <div class="xcard">
        <span class="label">Alive in {app.year}</span>
        <span class="big">{d.alive} {d.alive === 1 ? 'person' : 'people'}</span>
        <span class="sub">{d.list.length ? `${d.list.length} written in all` : 'nobody written yet'}</span>
      </div>

      <button class="btn primary" onclick={startAdd}><Icon name="plus" size={18} /> New person in {app.year}</button>
      {#if target.type === 'country'}
        <div class="xcard">
          <div class="label">Make some up, per hundred years</div>
          <div class="row wrap">
            {#each [1, 2, 4] as n}
              <button class="chip" class:on={perCentury === n} onclick={() => (perCentury = n)}>{n}</button>
            {/each}
            <button class="btn small grow" onclick={() => addNotables([target.id], perCentury, d!.range[0], d!.range[1])}><Icon name="dice" size={16} /> Make up</button>
          </div>
          {#if d.all.length > 1}<button class="btn ghost small" onclick={() => addNotables(d!.all, perCentury, d!.range[0], d!.range[1])}>…for every country</button>{/if}
        </div>
      {:else}
        <button class="btn" onclick={() => bulkPeople([{}], [], [target], app.year, app.year)}><Icon name="dice" size={18} /> Make one up, alive in {app.year}</button>
      {/if}

      {#if d.list.length}
        <div class="xcard">
          <div class="label">Everyone, oldest first</div>
          <div class="rowlist">
            {#each d.list as x (x.p.id)}
              <div class="r" class:now={x.now}>
                <button class="go" onclick={() => select({ type: 'person', id: x.p.id })}>
                  <span class="yr">{x.p.born ?? '?'}–{x.p.died ?? ''}</span>
                  <span class="t">{x.kind.icon} {personLabel(x.p)}</span>
                </button>
              </div>
            {/each}
          </div>
        </div>
        {#if d.generated && target.type === 'country'}<button class="btn ghost danger" onclick={() => clearMadeUpNotables([target.id])}>Clear {d.generated} made-up {d.generated === 1 ? 'person' : 'people'}</button>{/if}
      {/if}
    {/if}
  </div>
{/if}

<style>
  .form {
    gap: 8px;
  }
  .chip {
    min-height: 36px;
    font-size: 13px;
    padding: 0 10px;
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
  .yr {
    min-width: 76px;
  }
</style>
