<script lang="ts">
  import { alive, settlementTier, TIER_NAMES } from '../core/model';
  import { capitalsAt, ownerAt, provinceOfSettlement, settlementById } from '../core/political';
  import { peopleAt } from '../core/effects';
  import { evalStep } from '../core/timeline';
  import { app, deleteSettlement, editSettlement, rename, select, session, setCapital, suggestName } from '../state.svelte';
  import { fmt, trend } from './format';
  import HistoryCard from './HistoryCard.svelte';
  import Icon from './Icon.svelte';
  import PopulationView from './PopulationView.svelte';
  import PeopleView from './PeopleView.svelte';
  import { notableCount } from '../core/people';

  let { id }: { id: number } = $props();

  type Mode = null | 'name' | 'dates' | 'pop' | 'people';
  let mode = $state<Mode>(null);
  let draft = $state('');
  let fromDraft = $state('');
  let toDraft = $state('');
  let confirmDelete = $state(false);
  let body = $state<HTMLElement>();
  $effect(() => {
    mode;
    if (body) body.scrollTop = 0;
  });

  const d = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    const s = w && settlementById(w, id);
    if (!w || !s) return null;
    const p = provinceOfSettlement(w, s);
    const owner = p ? ownerAt(w, p, year) : undefined;
    const pop = peopleAt(w, s, year);
    const provPop = p ? peopleAt(w, p, year) : undefined;
    const exists = alive(s.lifespan, year);
    const capitalOf = capitalsAt(w, year).get(s.id);
    const past = year - 100 >= Math.max(w.meta.years[0], s.lifespan.from) ? peopleAt(w, s, year - 100) : undefined;
    let line = pop === undefined ? 'tap to add figures' : trend(pop, past, 100) || 'tap for the chart';
    if (pop !== undefined && provPop) line = pop > provPop ? `more than all of ${evalStep(p!.name, year)}!` : `${Math.round((pop / provPop) * 100)}% of ${evalStep(p!.name, year)}`;
    return {
      s,
      name: evalStep(s.name, year) ?? '',
      kind: pop === undefined ? 'Settlement' : TIER_NAMES[settlementTier(pop)],
      exists,
      p,
      provName: p ? (evalStep(p.name, year) ?? '') : null,
      owner,
      ownerName: owner ? (evalStep(owner.name, year) ?? '') : null,
      culture: p ? evalStep(p.culture, year) : undefined,
      pop,
      warn: pop !== undefined && provPop !== undefined && pop > provPop,
      line,
      isCapital: capitalOf !== undefined,
      people: notableCount(w, { type: 'settlement', id }, year),
    };
  });

  function commitRename(how: 'fix' | 'from') {
    rename({ type: 'settlement', id }, draft, how);
    mode = null;
  }
  function startDates() {
    if (!d) return;
    fromDraft = String(d.s.lifespan.from);
    toDraft = d.s.lifespan.to === undefined ? '' : String(d.s.lifespan.to);
    mode = 'dates';
  }
  function commitDates() {
    const from = parseInt(fromDraft, 10);
    const to = toDraft.trim() === '' ? null : parseInt(toDraft, 10);
    editSettlement(id, { from: Number.isFinite(from) ? from : undefined, to: to === null || Number.isFinite(to) ? to : undefined });
    mode = null;
  }
</script>

{#if d}
  <div class="pb">
    <div class="head">
      <div class="grow">
        <div class="crumbs">
          <span class="label">{d.kind}</span>
          {#if d.p}
            <button class="crumb" onclick={() => select({ type: 'province', id: d!.p!.id })}>{d.provName}<Icon name="chevron" size={14} /></button>
          {/if}
          {#if d.owner}
            <button class="crumb" onclick={() => select({ type: 'country', id: d!.owner!.id })}>
              <span class="dot" style="background:{d.owner.color}"></span>{d.ownerName}<Icon name="chevron" size={14} />
            </button>
          {/if}
        </div>
        <button
          class="title"
          onclick={() => {
            draft = d!.name;
            mode = 'name';
          }}
        >
          <h2>{d.name}</h2>
          <Icon name="edit" size={18} />
        </button>
      </div>
      <button class="btn ghost" onclick={() => select(null)} aria-label="Close"><Icon name="close" /></button>
    </div>

    <div class="body" bind:this={body}>
      {#if mode === 'name'}
        <div class="editor">
          <div class="row">
            <input class="field" bind:value={draft} maxlength="40" aria-label="Name" />
            <button class="btn" onclick={() => (draft = suggestName(d!.culture))} aria-label="Random name"><Icon name="dice" /></button>
          </div>
          <div class="row wrap">
            <button class="btn primary grow" onclick={() => commitRename('fix')}>Save name</button>
            <button class="btn grow" onclick={() => commitRename('from')}>Renamed in {app.year}</button>
            <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
          </div>
        </div>
      {:else if mode === 'pop'}
        <PopulationView settlementId={id} onclose={() => (mode = null)} />
      {:else if mode === 'people'}
        <PeopleView target={{ type: 'settlement', id }} onclose={() => (mode = null)} />
      {:else if mode === 'dates'}
        <div class="editor">
          <div class="two">
            <label><span class="label">Founded</span><input class="field" type="number" bind:value={fromDraft} /></label>
            <label><span class="label">Abandoned (optional)</span><input class="field" type="number" bind:value={toDraft} placeholder="still lived in" /></label>
          </div>
          <div class="row">
            <button class="btn primary grow" onclick={commitDates}>Save</button>
            <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
          </div>
        </div>
      {:else}
        {#if d.exists}
          <button class="card tap" onclick={() => (mode = 'pop')}>
            <div class="label">People in {app.year}</div>
            <div class="headline num">{d.pop !== undefined ? fmt(d.pop) : 'Not set'}</div>
            <div class="line" class:warn={d.warn}>{d.line}</div>
          </button>
        {:else}
          <div class="card">
            <div class="label">In {app.year}</div>
            <div class="headline">{app.year < d.s.lifespan.from ? 'Not founded yet' : 'Abandoned'}</div>
            <div class="line">{app.year < d.s.lifespan.from ? `founded ${d.s.lifespan.from}` : `since ${d.s.lifespan.to}`}</div>
          </div>
        {/if}

        <div class="two">
          <button class="card tap" onclick={startDates}>
            <div class="label">Lifetime</div>
            <div class="headline">{d.s.lifespan.from} – {d.s.lifespan.to ?? ''}</div>
            <div class="line">{d.s.lifespan.to === undefined ? 'still lived in · edit' : 'edit dates'}</div>
          </button>
          {#if d.owner && d.exists}
            <button class="card tap" onclick={() => setCapital(id, !d!.isCapital)}>
              <div class="label">Capital</div>
              <div class="headline"><span class="star" class:on={d.isCapital}><Icon name="star" size={20} /></span>{d.isCapital ? 'Yes' : 'No'}</div>
              <div class="line">{d.isCapital ? `tap to end in ${app.year}` : `tap to make it one`}</div>
            </button>
          {:else}
            <div class="card">
              <div class="label">Capital</div>
              <div class="headline">—</div>
              <div class="line">{d.exists ? 'no country holds it' : 'not in this year'}</div>
            </div>
          {/if}
        </div>

        <button class="card tap" onclick={() => (mode = 'people')}>
          <div class="label">People worth remembering</div>
          <div class="headline sm">{d.people.total ? `${d.people.alive} alive in ${app.year}` : 'Nobody yet'}</div>
          <div class="line">{d.people.total ? `${d.people.total} written in all` : 'generals, prophets, artists…'}</div>
        </button>

        <HistoryCard target={{ type: 'settlement', id }} />

        <button class="btn" onclick={() => (app.moving = id)}><Icon name="move" size={18} /> Move on the map</button>

        {#if confirmDelete}
          <div class="row">
            <button class="btn grow" onclick={() => (confirmDelete = false)}>Keep</button>
            <button class="btn danger grow" onclick={() => deleteSettlement(id)}>Delete from all history</button>
          </div>
        {:else}
          <button class="btn ghost danger" onclick={() => (confirmDelete = true)}><Icon name="trash" size={18} /> Delete</button>
        {/if}
      {/if}
    </div>
  </div>
{/if}

<style>
  .warn {
    color: var(--danger);
    font-weight: 600;
  }
  .star {
    color: var(--line);
    display: inline-flex;
  }
  .star.on {
    color: #d9a400;
  }
  .star.on :global(svg) {
    fill: #ffd76a;
  }
</style>
