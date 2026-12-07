<script lang="ts">
  import { alive, BIOME_NAMES } from '../core/model';
  import { countryById, ownerAt, populationOf, provinceById, provincesOf } from '../core/political';
  import { evalNumber, evalStep, indexAt } from '../core/timeline';
  import { fullCountryName } from '../gen/names';
  import { COLORS } from '../gen/world';
  import { app, deleteCountry, editCountry, GOVERNMENTS, removeOwnerKey, rename, renameMany, select, session, setYear, suggestName } from '../state.svelte';
  import { area, fmt, trend } from './format';
  import Icon from './Icon.svelte';
  import OwnerPicker from './OwnerPicker.svelte';
  import PopulationView from './PopulationView.svelte';

  type Mode = null | 'name' | 'owner' | 'colour' | 'dates' | 'pop';
  let mode = $state<Mode>(null);
  let draft = $state('');
  let fromDraft = $state('');
  let toDraft = $state('');
  let collapsed = $state(false);
  let showProvinces = $state(false);
  let confirmDelete = $state(false);

  // Close editors when the selection changes (but stay in the population view while adding to a multi-selection).
  let lastKey = '';
  $effect(() => {
    const sel = app.selection;
    const k = !sel ? '' : sel.type === 'provinces' ? 'many' : `${sel.type}${sel.id}`;
    if (k !== lastKey) {
      lastKey = k;
      mode = null;
      showProvinces = false;
      confirmDelete = false;
      collapsed = false;
    }
  });

  const popCard = (now: number | undefined, before: number | undefined) => ({
    headline: now !== undefined ? fmt(now) : 'Not set',
    line: now !== undefined ? trend(now, before, 100) || 'tap for the chart' : 'tap to add figures',
  });

  const prov = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    const sel = app.selection;
    if (!w || !sel || sel.type !== 'province') return null;
    const p = provinceById(w, sel.id);
    if (!p) return null;
    const owner = ownerAt(w, p, year);
    const oi = indexAt(p.owner, year);
    const geo = session.renderer?.topo.provinces.get(p.id);
    const culture = w.cultures.find((c) => c.id === evalStep(p.culture, year));
    return {
      p,
      name: evalStep(p.name, year) ?? '',
      renamed: p.name.length > 1,
      owner,
      ownerName: owner ? fullCountryName(evalStep(owner.name, year) ?? '', evalStep(owner.government, year) ?? '') : null,
      since: oi >= 0 ? Math.max(p.owner[oi].y, owner?.lifespan.from ?? p.owner[oi].y) : null,
      geo,
      culture,
      pop: popCard(evalNumber(p.population, year), year - 100 >= w.meta.years[0] ? evalNumber(p.population, year - 100) : undefined),
      history: p.owner.map((k) => {
        const c = countryById(w, k.v);
        return { y: k.y, name: c ? (evalStep(c.name, k.y) ?? '') : 'No owner', color: c?.color };
      }),
    };
  });

  const country = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    const sel = app.selection;
    const r = session.renderer;
    if (!w || !sel || sel.type !== 'country') return null;
    const c = countryById(w, sel.id);
    if (!c) return null;
    const owned = provincesOf(w, c.id, year);
    const provinces = owned.map((p) => ({ id: p.id, name: evalStep(p.name, year) ?? '' })).sort((a, b) => a.name.localeCompare(b.name));
    let total = 0;
    if (r) for (const p of owned) total += r.topo.provinces.get(p.id)?.area ?? 0;
    const gov = evalStep(c.government, year) ?? '';
    const name = evalStep(c.name, year) ?? '';
    const past = year - 100 >= w.meta.years[0] ? populationOf(provincesOf(w, c.id, year - 100), year - 100) : undefined;
    return {
      c,
      name,
      gov,
      full: fullCountryName(name, gov),
      alive: alive(c.lifespan, year),
      provinces,
      total,
      culture: w.cultures.find((x) => x.id === c.culture),
      pop: popCard(populationOf(owned, year), past),
    };
  });

  const many = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    const sel = app.selection;
    const r = session.renderer;
    if (!w || !sel || sel.type !== 'provinces') return null;
    const set = new Set(sel.ids);
    const provinces = w.provinces.filter((p) => set.has(p.id));
    let total = 0;
    if (r) for (const p of provinces) total += r.topo.provinces.get(p.id)?.area ?? 0;
    const owners = new Set(provinces.map((p) => ownerAt(w, p, year)?.id ?? -1));
    const only = owners.size === 1 ? countryById(w, [...owners][0]) : undefined;
    return {
      ids: sel.ids,
      count: provinces.length,
      total,
      owners: owners.size === 1 ? (only ? (evalStep(only.name, year) ?? '') : 'No owner') : `${owners.size} different owners`,
      pop: popCard(populationOf(provinces, year), year - 100 >= w.meta.years[0] ? populationOf(provinces, year - 100) : undefined),
    };
  });

  function startRename(current: string) {
    draft = current;
    mode = 'name';
  }
  function commitRename(how: 'fix' | 'from') {
    const sel = app.selection;
    if (sel && sel.type !== 'provinces') rename(sel, draft, how);
    mode = null;
  }
  function startDates() {
    if (!country) return;
    fromDraft = String(country.c.lifespan.from);
    toDraft = country.c.lifespan.to === undefined ? '' : String(country.c.lifespan.to);
    mode = 'dates';
  }
  function commitDates() {
    if (!country) return;
    const from = parseInt(fromDraft, 10);
    const to = toDraft.trim() === '' ? null : parseInt(toDraft, 10);
    editCountry(country.c.id, { from: Number.isFinite(from) ? from : undefined, to: to === null || Number.isFinite(to) ? to : undefined });
    mode = null;
  }
  function selectProvincesOf(ids: number[]) {
    app.tool = 'multi';
    select({ type: 'provinces', ids });
  }
</script>

{#if prov || country || many}
  <aside class="panel" class:collapsed>
    <button class="grab" onclick={() => (collapsed = !collapsed)} aria-label={collapsed ? 'Expand panel' : 'Collapse panel'}><span></span></button>

    {#if prov}
      <div class="head">
        <div class="grow">
          <div class="crumbs">
            <span class="label">Province</span>
            {#if prov.owner}
              <button class="crumb" onclick={() => select({ type: 'country', id: prov!.owner!.id })}>
                <span class="dot" style="background:{prov.owner.color}"></span>{evalStep(prov.owner.name, app.year)}
                <Icon name="chevron" size={14} />
              </button>
            {/if}
          </div>
          <button class="title" onclick={() => startRename(prov!.name)}>
            <h2>{prov.name}</h2>
            <Icon name="edit" size={18} />
          </button>
        </div>
        <button class="btn ghost" onclick={() => select(null)} aria-label="Close"><Icon name="close" /></button>
      </div>

      <div class="body">
        {#if mode === 'name'}
          <div class="editor">
            <div class="row">
              <input class="field" bind:value={draft} maxlength="40" aria-label="Name" />
              <button class="btn" onclick={() => (draft = suggestName(prov!.culture?.id))} aria-label="Random name"><Icon name="dice" /></button>
            </div>
            <div class="row wrap">
              <button class="btn primary grow" onclick={() => commitRename('fix')}>Save name</button>
              <button class="btn grow" onclick={() => commitRename('from')}>Renamed in {app.year}</button>
              <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
            </div>
          </div>
        {:else if mode === 'owner'}
          <OwnerPicker ids={[prov.p.id]} current={prov.owner?.id} onclose={() => (mode = null)} />
        {:else if mode === 'pop'}
          <PopulationView onclose={() => (mode = null)} />
        {:else}
          <div class="card">
            <div class="label">Owner in {app.year}</div>
            {#if prov.owner}
              <button class="headline link" onclick={() => select({ type: 'country', id: prov!.owner!.id })}>
                <span class="dot big" style="background:{prov.owner.color}"></span>{prov.ownerName}
              </button>
              <div class="line">since {prov.since}</div>
            {:else}
              <div class="headline">No owner</div>
              <div class="line">Unclaimed land in {app.year}</div>
            {/if}
            <button class="btn primary wide" onclick={() => (mode = 'owner')}>Change owner from {app.year}</button>
          </div>

          <button class="card tap" onclick={() => (mode = 'pop')}>
            <div class="label">People in {app.year}</div>
            <div class="headline num">{prov.pop.headline}</div>
            <div class="line">{prov.pop.line}</div>
          </button>

          <div class="two">
            <div class="card">
              <div class="label">Land</div>
              <div class="headline">{BIOME_NAMES[prov.geo?.biome ?? 6]}</div>
              <div class="line">{prov.geo ? area(prov.geo.area) : ''}{prov.geo?.coastal ? ' · coastal' : ''}</div>
            </div>
            <div class="card">
              <div class="label">Culture</div>
              <div class="headline">{prov.culture?.name ?? '—'}</div>
              <div class="line">{prov.renamed ? `${prov.p.name.length} names over time` : 'in ' + app.year}</div>
            </div>
          </div>

          {#if prov.history.length}
            <div class="card">
              <div class="label">Owners over time</div>
              {#each prov.history as h (h.y)}
                <div class="hist">
                  <button class="grow row" onclick={() => setYear(h.y)}>
                    <strong class="yr">{h.y}</strong>
                    <span class="dot" style="background:{h.color ?? '#eee'}"></span>
                    <span class="grow tl">{h.name}</span>
                  </button>
                  <button class="btn ghost small" onclick={() => removeOwnerKey(prov!.p.id, h.y)} aria-label={`Remove the change in ${h.y}`}><Icon name="close" size={16} /></button>
                </div>
              {/each}
            </div>
          {/if}
        {/if}
      </div>
    {:else if country}
      <div class="head">
        <div class="grow">
          <div class="crumbs"><span class="label">Country</span></div>
          <button class="title" onclick={() => startRename(country!.name)}>
            <span class="dot big" style="background:{country.c.color}"></span>
            <h2>{country.full}</h2>
            <Icon name="edit" size={18} />
          </button>
        </div>
        <button class="btn ghost" onclick={() => select(null)} aria-label="Close"><Icon name="close" /></button>
      </div>

      <div class="body">
        {#if mode === 'name'}
          <div class="editor">
            <div class="row">
              <input class="field" bind:value={draft} maxlength="40" aria-label="Name" />
              <button class="btn" onclick={() => (draft = suggestName(country!.c.culture))} aria-label="Random name"><Icon name="dice" /></button>
            </div>
            <select class="field" value={country.gov} onchange={(e) => editCountry(country!.c.id, { government: e.currentTarget.value })} aria-label="Government">
              {#each GOVERNMENTS as g}<option value={g}>{g}</option>{/each}
            </select>
            <div class="row wrap">
              <button class="btn primary grow" onclick={() => commitRename('fix')}>Save name</button>
              <button class="btn grow" onclick={() => commitRename('from')}>Renamed in {app.year}</button>
              <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
            </div>
          </div>
        {:else if mode === 'pop'}
          <PopulationView countryId={country.c.id} onclose={() => (mode = null)} />
        {:else if mode === 'dates'}
          <div class="editor">
            <div class="two">
              <label><span class="label">Founded</span><input class="field" type="number" bind:value={fromDraft} /></label>
              <label><span class="label">Ended (optional)</span><input class="field" type="number" bind:value={toDraft} placeholder="still standing" /></label>
            </div>
            <div class="row">
              <button class="btn primary grow" onclick={commitDates}>Save</button>
              <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
            </div>
          </div>
        {:else if mode === 'colour'}
          <div class="editor">
            <div class="label">Map colour</div>
            <div class="swatches">
              {#each COLORS as col}
                <button
                  class="swatch"
                  class:on={country.c.color === col}
                  style="background:{col}"
                  aria-label={`Colour ${col}`}
                  onclick={() => {
                    editCountry(country!.c.id, { color: col });
                    mode = null;
                  }}
                ></button>
              {/each}
            </div>
            <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
          </div>
        {:else}
          <div class="two">
            <div class="card">
              <div class="label">In {app.year}</div>
              {#if country.alive}
                <div class="headline">{country.provinces.length} province{country.provinces.length === 1 ? '' : 's'}</div>
                <div class="line">{area(country.total)}</div>
              {:else}
                <div class="headline">Does not exist</div>
                <div class="line">{app.year < country.c.lifespan.from ? `founded ${country.c.lifespan.from}` : `ended ${country.c.lifespan.to}`}</div>
              {/if}
            </div>
            <button class="card tap" onclick={startDates}>
              <div class="label">Lifetime</div>
              <div class="headline">{country.c.lifespan.from} – {country.c.lifespan.to ?? ''}</div>
              <div class="line">{country.c.lifespan.to === undefined ? 'still standing · edit' : 'edit dates'}</div>
            </button>
          </div>
          <button class="card tap" onclick={() => (mode = 'pop')} disabled={!country.alive}>
            <div class="label">People in {app.year}</div>
            <div class="headline num">{country.alive ? country.pop.headline : '—'}</div>
            <div class="line">{country.alive ? country.pop.line : 'no land this year'}</div>
          </button>
          <div class="two">
            <div class="card">
              <div class="label">Culture</div>
              <div class="headline">{country.culture?.name ?? '—'}</div>
              <div class="line">{country.gov}</div>
            </div>
            <button class="card tap" onclick={() => (mode = 'colour')}>
              <div class="label">Map colour</div>
              <div class="headline"><span class="dot big" style="background:{country.c.color}"></span></div>
              <div class="line">tap to change</div>
            </button>
          </div>

          {#if country.provinces.length}
            <div class="card">
              <button class="fold" onclick={() => (showProvinces = !showProvinces)}>
                <span class="label">Provinces in {app.year}</span>
                <Icon name={showProvinces ? 'up' : 'down'} size={18} />
              </button>
              {#if showProvinces}
                <button class="btn small" style="align-self:flex-start;margin-top:6px" onclick={() => selectProvincesOf(country!.provinces.map((p) => p.id))}>Select all {country.provinces.length} on the map</button>
                <div class="row wrap chips">
                  {#each country.provinces as p (p.id)}
                    <button class="chip" onclick={() => select({ type: 'province', id: p.id })}>{p.name}</button>
                  {/each}
                </div>
              {/if}
            </div>
          {/if}

          {#if confirmDelete}
            <div class="row">
              <button class="btn grow" onclick={() => (confirmDelete = false)}>Keep</button>
              <button class="btn danger grow" onclick={() => deleteCountry(country!.c.id)}>Delete from all history</button>
            </div>
          {:else}
            <button class="btn ghost danger" onclick={() => (confirmDelete = true)}><Icon name="trash" size={18} /> Delete country</button>
          {/if}
        {/if}
      </div>
    {:else if many}
      <div class="head">
        <div class="grow">
          <div class="crumbs"><span class="label">Selection</span></div>
          <div class="title"><h2>{many.count} province{many.count === 1 ? '' : 's'}</h2></div>
        </div>
        <button class="btn ghost" onclick={() => select(null)} aria-label="Clear selection"><Icon name="close" /></button>
      </div>
      <div class="body">
        {#if mode === 'owner'}
          <OwnerPicker ids={many.ids} onclose={() => (mode = null)} />
        {:else if mode === 'pop'}
          <PopulationView onclose={() => (mode = null)} />
        {:else}
          <div class="two">
            <div class="card">
              <div class="label">Owner in {app.year}</div>
              <div class="headline">{many.owners}</div>
              <div class="line">{area(many.total)}</div>
            </div>
            <button class="card tap" onclick={() => (mode = 'pop')}>
              <div class="label">People in {app.year}</div>
              <div class="headline num">{many.pop.headline}</div>
              <div class="line">{many.pop.line}</div>
            </button>
          </div>
          <button class="btn primary" onclick={() => (mode = 'owner')}>Set owner from {app.year}</button>
          <button class="btn" onclick={() => (mode = 'pop')}>Population: set total or fill…</button>
          <button class="btn" onclick={() => (app.sheet = { kind: 'bulk', tab: 'countries' })}>Make countries from them…</button>
          <button class="btn" onclick={() => (app.sheet = { kind: 'bulk', tab: 'provinces' })}>Re-split into named provinces…</button>
          <button class="btn" onclick={() => renameMany(many!.ids)}><Icon name="dice" size={18} /> New names for all</button>
          <div class="line center">Tap provinces to add or remove them, or draw a loop around several.</div>
        {/if}
      </div>
    {/if}
  </aside>
{/if}

<style>
  .panel {
    position: absolute;
    top: calc(64px + var(--safe-t));
    right: 10px;
    bottom: calc(86px + var(--safe-b));
    width: 360px;
    background: var(--paper);
    border-radius: 16px;
    box-shadow: var(--shadow);
    border: 1px solid var(--line);
    display: flex;
    flex-direction: column;
    z-index: 8;
    overflow: hidden;
  }
  .grab {
    display: none;
  }
  .head {
    display: flex;
    align-items: flex-start;
    padding: 12px 6px 8px 16px;
    gap: 4px;
    border-bottom: 1px solid var(--line);
  }
  .crumbs {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 26px;
  }
  .crumb {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 13px;
    font-weight: 600;
    color: var(--accent);
    min-height: 30px;
  }
  .title {
    display: flex;
    align-items: center;
    gap: 8px;
    text-align: left;
    color: var(--ink);
    min-height: 40px;
    max-width: 100%;
  }
  .title h2 {
    font-size: 23px;
    line-height: 1.15;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .title :global(svg) {
    color: var(--muted);
  }
  .body {
    padding: 12px;
    overflow: auto;
    -webkit-overflow-scrolling: touch;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .card {
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 10px 12px;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .card.tap:active {
    background: var(--paper-2);
  }
  .headline {
    font-family: var(--serif);
    font-size: 20px;
    font-weight: 600;
    display: flex;
    align-items: center;
    gap: 8px;
    text-align: left;
    line-height: 1.2;
    min-height: 26px;
  }
  .headline.link {
    color: var(--accent-2);
  }
  .headline.num {
    font-variant-numeric: tabular-nums;
  }
  .line.center {
    text-align: center;
    white-space: normal;
  }
  .card:disabled {
    opacity: 0.6;
  }
  .line {
    font-size: 13px;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .wide {
    margin-top: 8px;
    width: 100%;
  }
  .two {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  .dot.big {
    width: 20px;
    height: 20px;
  }
  .editor {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .small {
    font-size: 12px;
  }
  .hist {
    display: flex;
    align-items: center;
    min-height: 40px;
  }
  .yr {
    min-width: 46px;
    text-align: left;
    font-variant-numeric: tabular-nums;
  }
  .tl {
    text-align: left;
  }
  .fold {
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 32px;
    width: 100%;
  }
  .chips {
    margin-top: 6px;
  }
  .swatches {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 8px;
  }
  .swatch {
    aspect-ratio: 1;
    border-radius: 10px;
    border: 2px solid rgba(0, 0, 0, 0.2);
    min-height: 40px;
  }
  .swatch.on {
    outline: 3px solid var(--ink);
    outline-offset: 2px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  /* Portrait tablets and phones: the panel becomes a bottom sheet. */
  @media (max-width: 900px), (orientation: portrait) {
    .panel {
      top: auto;
      left: 0;
      right: 0;
      bottom: calc(60px + var(--safe-b));
      width: auto;
      max-height: 48vh;
      border-radius: 18px 18px 0 0;
      border-bottom: none;
    }
    .panel.collapsed .body {
      display: none;
    }
    .panel.collapsed .head {
      border-bottom: none;
    }
    .grab {
      display: flex;
      justify-content: center;
      align-items: center;
      height: 22px;
      width: 100%;
    }
    .grab span {
      width: 44px;
      height: 5px;
      border-radius: 3px;
      background: var(--line);
    }
    .head {
      padding-top: 0;
    }
  }
</style>
