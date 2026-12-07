<script lang="ts">
  import { eventKind, PERSON_KINDS, type EventType, type PersonKind } from '../core/model';
  import { ageAt, countryNameAt, countryOfPerson, eventsOfPerson, kindInfo, kindOf, personById, personLabel, primeOf, reignsOf, reignsOfPerson } from '../core/people';
  import { evalStep } from '../core/timeline';
  import { app, deletePerson, editPerson, jumpTo, nameOfTarget, select, session, setYear, suggestHouse, suggestSummary } from '../state.svelte';
  import Icon from './Icon.svelte';

  let { id }: { id: number } = $props();
  let mode = $state<null | 'edit' | 'delete'>(null);
  let draft = $state({ name: '', title: '', house: '', born: '' as number | string, died: '' as number | string, summary: '', kind: 'other' as PersonKind });

  /** The kind of event each kind of person is most often part of. */
  const EVENT_FOR: Record<PersonKind, EventType> = { ruler: 'person', general: 'battle', prophet: 'religion', scholar: 'person', artist: 'person', explorer: 'migration', merchant: 'boom', builder: 'construction', rebel: 'rebellion', other: 'person' };

  const d = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    const p = w && personById(w, id);
    if (!w || !p) return null;
    const reigns = reignsOfPerson(w, id).map((r) => {
      const c = w.countries.find((x) => x.id === r.country)!;
      // Who held the throne before and after: a way to walk along the line of rulers.
      const line = reignsOf(c);
      const i = line.findIndex((q) => q.person === id && q.from === r.from);
      const near = (k: number) => {
        const q = personById(w, line[k]?.person);
        return q ? { id: q.id, name: q.name, year: line[k].from } : undefined;
      };
      return { ...r, name: evalStep(c.name, Math.max(r.from, c.lifespan.from)) ?? '', color: c.color, before: near(i - 1), after: near(i + 1) };
    });
    const age = ageAt(p, year);
    const dead = p.died !== undefined && year > p.died;
    const prime = primeOf(p, year);
    const kind = kindOf(w, p);
    const cid = p.home && p.home.type !== 'country' ? countryOfPerson(w, p, year) : undefined;
    const land = w.countries.find((c) => c.id === cid);
    return {
      p,
      kind,
      info: kindInfo(kind),
      prime,
      home: p.home ? { ref: p.home, name: nameOfTarget(p.home, prime), line: p.home.type === 'country' ? 'their country' : land ? `in ${countryNameAt(land, prime)}` : p.home.type === 'settlement' ? 'a city' : 'a province' } : null,
      events: eventsOfPerson(w, id).map((e) => ({ id: e.id, year: e.year, title: e.title, icon: eventKind(e.type).icon })),
      reigns,
      first: reigns[0],
      lived: p.born === undefined && p.died === undefined ? 'Not set' : `${p.born ?? '?'} – ${p.died ?? ''}`,
      age: p.born === undefined ? 'tap to set' : year < p.born ? `born in ${p.born - year} yr${p.born - year === 1 ? '' : 's'}` : dead ? `died aged ${age}` : `aged ${age} in ${year}`,
    };
  });

  function startEdit() {
    if (!d) return;
    draft = { name: d.p.name, title: d.p.title, house: d.p.house, born: d.p.born ?? '', died: d.p.died ?? '', summary: d.p.summary, kind: d.kind };
    mode = 'edit';
  }
  const num = (v: number | string) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  function save() {
    editPerson(id, { name: draft.name, title: draft.title, house: draft.house, summary: draft.summary, born: num(draft.born), died: num(draft.died), kind: draft.kind });
    mode = null;
  }
  function newEvent() {
    if (!d) return;
    app.sheet = { kind: 'event', preset: { type: EVENT_FOR[d.kind], targets: d.home ? [d.home.ref] : d.first ? [{ type: 'country', id: d.first.country }] : [], people: [id] } };
  }
</script>

{#if d}
  <div class="pb">
    <div class="head">
      <div class="grow">
        <div class="crumbs">
          <span class="label">{d.info.icon} {d.kind === 'other' ? 'Person' : d.info.label}</span>
          {#if d.p.house}<span class="label house">{d.p.house}</span>{/if}
        </div>
        <button class="title" onclick={startEdit}>
          <h2>{personLabel(d.p)}</h2>
          <Icon name="edit" size={18} />
        </button>
      </div>
      <button class="btn ghost" onclick={() => select(null)} aria-label="Close"><Icon name="close" /></button>
    </div>
    <div class="body">
      {#if mode === 'edit'}
        <div class="editor">
          <div class="row wrap">
            {#each PERSON_KINDS as k}
              <button class="chip" class:on={draft.kind === k.id} onclick={() => (draft.kind = k.id)}>{k.icon} {k.label}</button>
            {/each}
          </div>
          <label><span class="label">Name</span><input class="field" bind:value={draft.name} maxlength="50" aria-label="Name" /></label>
          <div class="grid2">
            <label><span class="label">Title</span><input class="field" bind:value={draft.title} maxlength="24" placeholder="King, Consul…" aria-label="Title" /></label>
            <label>
              <span class="label">House</span>
              <div class="row">
                <input class="field" bind:value={draft.house} maxlength="40" placeholder="none" aria-label="House" />
                {#if d.first}<button class="btn" onclick={() => (draft.house = suggestHouse(d!.first.country))} aria-label="Random house">🎲</button>{/if}
              </div>
            </label>
          </div>
          <div class="grid2">
            <label><span class="label">Born</span><input class="field" type="number" bind:value={draft.born} placeholder="unknown" aria-label="Born" /></label>
            <label><span class="label">Died</span><input class="field" type="number" bind:value={draft.died} placeholder="unknown" aria-label="Died" /></label>
          </div>
          <label>
            <span class="label">In one line (optional)</span>
            <div class="row">
              <input class="field" bind:value={draft.summary} maxlength="120" placeholder="What are they remembered for?" aria-label="Summary" />
              {#if draft.kind !== 'ruler' && draft.kind !== 'other'}<button class="btn" onclick={() => (draft.summary = suggestSummary(id))} aria-label="Random line">🎲</button>{/if}
            </div>
          </label>
          <div class="row">
            <button class="btn primary grow" onclick={save}>Save</button>
            <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
          </div>
        </div>
      {:else}
        {#if d.p.summary}<div class="summary">{d.p.summary}</div>{/if}
        <button class="card tap" onclick={startEdit}>
          <div class="label">Lived</div>
          <div class="headline num">{d.lived}</div>
          <div class="line">{d.age}</div>
        </button>

        <div class="card">
          <div class="label">Lived in</div>
          {#if d.home}
            <button class="headline link" onclick={() => jumpTo(d!.home!.ref, d!.prime)}><span class="clip">{d.home.name}</span></button>
            <div class="line">{d.home.line}</div>
          {:else}
            <div class="line">Not set. Choose a city, or a province by tapping its land.</div>
          {/if}
          <div class="row walk">
            <button class="btn small grow" onclick={() => (app.homing = id)}>{d.home ? 'Change on the map' : 'Choose on the map'}</button>
            {#if d.home}<button class="btn small ghost" onclick={() => editPerson(id, { home: null })}>Clear</button>{/if}
          </div>
        </div>

        <div class="card">
          <div class="label">Took part in</div>
          {#each d.events as e (e.id)}
            <button class="evrow" onclick={() => jumpTo({ type: 'event', id: e.id }, e.year)}>
              <strong class="yr">{e.year}</strong><span>{e.icon}</span><span class="grow clip tl">{e.title}</span>
            </button>
          {/each}
          {#if !d.events.length}<div class="line">No events yet.</div>{/if}
          <button class="btn small wide" onclick={newEvent}><Icon name="plus" size={16} /> Event with them in {app.year}</button>
        </div>

        {#each d.reigns as r (r.country + ':' + r.from)}
          <div class="card">
            <div class="label">Ruled</div>
            <button class="headline link" onclick={() => jumpTo({ type: 'country', id: r.country }, r.from)}><span class="dot big" style="background:{r.color}"></span>{r.name}</button>
            <div class="line">{r.from}{r.to === undefined ? ' onwards' : r.to !== r.from ? ` – ${r.to} · ${r.to - r.from + 1} years` : ''}</div>
            <div class="row walk">
              <button
                class="btn small grow"
                disabled={!r.before}
                onclick={() => {
                  setYear(r.before!.year);
                  select({ type: 'person', id: r.before!.id });
                }}><Icon name="back" size={16} /><span class="clip">{r.before?.name ?? 'First known'}</span></button
              >
              <button
                class="btn small grow"
                disabled={!r.after}
                onclick={() => {
                  setYear(r.after!.year);
                  select({ type: 'person', id: r.after!.id });
                }}><span class="clip">{r.after?.name ?? 'Last known'}</span><Icon name="chevron" size={16} /></button
              >
            </div>
          </div>
        {/each}

        {#if mode === 'delete'}
          <div class="row">
            <button class="btn grow" onclick={() => (mode = null)}>Keep</button>
            <button class="btn danger grow" onclick={() => deletePerson(id)}>Delete</button>
          </div>
        {:else}
          <button class="btn ghost danger" onclick={() => (mode = 'delete')}><Icon name="trash" size={18} /> Delete</button>
        {/if}
      {/if}
    </div>
  </div>
{/if}

<style>
  .house {
    color: var(--accent);
  }
  .summary {
    font-family: var(--serif);
    font-size: 16px;
    line-height: 1.35;
    padding: 2px 4px;
  }
  .link {
    color: var(--accent);
  }
  .chip {
    min-height: 34px;
    font-size: 13px;
    padding: 0 10px;
  }
  .evrow {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    width: 100%;
  }
  .yr {
    min-width: 42px;
    text-align: left;
    font-variant-numeric: tabular-nums;
  }
  .tl {
    text-align: left;
  }
  .wide {
    margin-top: 6px;
  }
  .walk {
    margin-top: 8px;
  }
  .walk .btn {
    min-width: 0;
  }
  .clip {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
</style>
