<script lang="ts">
  import { alive, BIOME_NAMES } from '../core/model';
  import { countryById, ownerAt, provinceById } from '../core/political';
  import { evalStep, indexAt } from '../core/timeline';
  import { fullCountryName } from '../gen/names';
  import { COLORS } from '../gen/world';
  import { app, createCountry, deleteCountry, editCountry, GOVERNMENTS, removeOwnerKey, rename, select, session, setOwner, setYear, suggestName } from '../state.svelte';
  import Icon from './Icon.svelte';

  const KM2 = 4; // one map unit is 2 km
  const fmt = (n: number) => Math.round(n).toLocaleString('en-US');
  const area = (a: number) => {
    const km = a * KM2;
    return km >= 1e6 ? `${(km / 1e6).toFixed(2)} M km²` : `${fmt(Math.round(km / 100) * 100)} km²`;
  };

  type Mode = null | 'name' | 'owner' | 'newCountry' | 'colour' | 'dates';
  let mode = $state<Mode>(null);
  let draft = $state('');
  let government = $state('Kingdom');
  let fromDraft = $state('');
  let toDraft = $state('');
  let collapsed = $state(false);
  let showProvinces = $state(false);
  let confirmDelete = $state(false);

  // Close editors when the selection changes.
  let lastKey = '';
  $effect(() => {
    const k = app.selection ? `${app.selection.type}${app.selection.id}` : '';
    if (k !== lastKey) {
      lastKey = k;
      mode = null;
      showProvinces = false;
      confirmDelete = false;
      collapsed = false;
    }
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
    const provinces: { id: number; name: string }[] = [];
    let total = 0;
    if (r)
      for (const [pid, cid] of r.owners) {
        if (cid !== c.id) continue;
        const p = provinceById(w, pid);
        if (p) provinces.push({ id: pid, name: evalStep(p.name, year) ?? '' });
        total += r.topo.provinces.get(pid)?.area ?? 0;
      }
    provinces.sort((a, b) => a.name.localeCompare(b.name));
    const gov = evalStep(c.government, year) ?? '';
    const name = evalStep(c.name, year) ?? '';
    return { c, name, gov, full: fullCountryName(name, gov), alive: alive(c.lifespan, year), provinces, total, culture: w.cultures.find((x) => x.id === c.culture) };
  });

  const countries = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    if (!w) return [];
    return w.countries
      .map((c) => ({ id: c.id, name: evalStep(c.name, year) ?? '', color: c.color, alive: alive(c.lifespan, year), from: c.lifespan.from }))
      .sort((a, b) => Number(b.alive) - Number(a.alive) || a.name.localeCompare(b.name));
  });

  function startRename(current: string) {
    draft = current;
    mode = 'name';
  }
  function commitRename(how: 'fix' | 'from') {
    if (app.selection) rename(app.selection, draft, how);
    mode = null;
  }
  function startNewCountry() {
    draft = suggestName(prov?.culture?.id);
    government = 'Kingdom';
    mode = 'newCountry';
  }
  function commitNewCountry() {
    if (!prov) return;
    createCountry(draft.trim() || suggestName(prov.culture?.id), government, prov.p.id);
    mode = null;
  }
  function chooseOwner(id: number | null) {
    if (prov) setOwner(prov.p.id, id);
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
</script>

{#if prov || country}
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
          <div class="editor">
            <div class="label">Owner from {app.year}</div>
            <div class="list">
              <button class="item strong" onclick={startNewCountry}><Icon name="plus" size={18} /> New country</button>
              <button class="item" onclick={() => chooseOwner(null)}><span class="dot" style="background:#eee"></span> No owner</button>
              {#each countries as c (c.id)}
                <button class="item" class:current={prov.owner?.id === c.id} onclick={() => chooseOwner(c.id)}>
                  <span class="dot" style="background:{c.color}"></span>
                  <span class="grow">{c.name}</span>
                  {#if !c.alive}<span class="muted small">from {c.from}</span>{/if}
                </button>
              {/each}
            </div>
            <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
          </div>
        {:else if mode === 'newCountry'}
          <div class="editor">
            <div class="label">New country, founded {app.year}</div>
            <div class="row">
              <input class="field" bind:value={draft} maxlength="40" aria-label="Country name" />
              <button class="btn" onclick={() => (draft = suggestName(prov!.culture?.id))} aria-label="Random name"><Icon name="dice" /></button>
            </div>
            <select class="field" bind:value={government} aria-label="Government">
              {#each GOVERNMENTS as g}<option value={g}>{g}</option>{/each}
            </select>
            <div class="row">
              <button class="btn primary grow" onclick={commitNewCountry}>Create, owning {prov.name}</button>
              <button class="btn ghost" onclick={() => (mode = 'owner')}>Back</button>
            </div>
          </div>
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
