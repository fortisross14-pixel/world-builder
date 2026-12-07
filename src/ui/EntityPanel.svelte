<script lang="ts">
  import { alive, BIOME_NAMES, type Province } from '../core/model';
  import { groupShares, roundShares, sharesAt } from '../core/shares';
  import PeopleView from './PeopleView.svelte';
  import { capitalsAt, countryById, ownerAt, populationOf, provinceById, provincesOf, settlementsAt, traitAt, type TraitKind } from '../core/political';
  import { peopleAt } from '../core/effects';
  import { evalStep, indexAt } from '../core/timeline';
  import { fullCountryName } from '../gen/names';
  import { COLORS } from '../gen/world';
  import { addCityIn, app, canMerge, deleteCountry, editCountry, GOVERNMENTS, mergeSelected, removeOwnerKey, rename, renameMany, select, session, setYear, splitSelected, startBorders, suggestName } from '../state.svelte';
  import { area, compact, fmt, trend } from './format';
  import Icon from './Icon.svelte';
  import OwnerPicker from './OwnerPicker.svelte';
  import PopulationView from './PopulationView.svelte';
  import SettlementPanel from './SettlementPanel.svelte';
  import TraitPanel from './TraitPanel.svelte';
  import TraitPicker from './TraitPicker.svelte';
  import EventPanel from './EventPanel.svelte';
  import PersonPanel from './PersonPanel.svelte';
  import RulersView from './RulersView.svelte';
  import WarPanel from './WarPanel.svelte';
  import LabelPanel from './LabelPanel.svelte';
  import WarsView from './WarsView.svelte';
  import { ageAt, notableCount, personLabel, rulerAt } from '../core/people';
  import { enemiesAt, warsAt, warsOf } from '../core/wars';
  import HistoryCard from './HistoryCard.svelte';

  type Mode = null | 'name' | 'owner' | 'colour' | 'dates' | 'pop' | 'culture' | 'religion' | 'rulers' | 'wars' | 'people';
  let mode = $state<Mode>(null);
  let draft = $state('');
  let fromDraft = $state('');
  let toDraft = $state('');
  let collapsed = $state(false);
  let showProvinces = $state(false);
  let showCities = $state(false);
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
      showCities = false;
      confirmDelete = false;
      collapsed = false;
    }
  });

  // While something waits for a tap on the map to be moved there, the panel gets out of the way.
  let waited = false;
  $effect(() => {
    const waiting = app.moving !== null || app.movingLabel !== null || app.homing !== null;
    if (waiting) collapsed = true;
    else if (waited) collapsed = false; // and comes back once the tap is made
    waited = waiting;
  });

  let panel = $state<HTMLElement>();
  $effect(() => {
    mode;
    panel?.querySelectorAll('.body').forEach((b) => (b.scrollTop = 0));
  });

  const popCard = (now: number | undefined, before: number | undefined) => ({
    headline: now !== undefined ? fmt(now) : 'Not set',
    line: now !== undefined ? trend(now, before, 100) || 'tap for the chart' : 'tap to add figures',
  });

  /** Cities standing in some provinces this year, biggest first. */
  function citiesIn(ids: Set<number>, year: number) {
    const w = session.world!;
    return settlementsAt(w, year, ids)
      .map((s) => ({ id: s.id, name: evalStep(s.name, year) ?? '', pop: peopleAt(w, s, year) }))
      .sort((a, b) => (b.pop ?? -1) - (a.pop ?? -1) || a.name.localeCompare(b.name));
  }
  /** The largest culture / religion among the people of some provinces (minorities counted), its share, and how many others there are. */
  function mostly(provinces: Province[], kind: TraitKind, year: number) {
    const w = session.world!;
    const list = roundShares(groupShares(w, provinces, kind, year).list).filter((s) => s.id !== null && s.pct > 0);
    const def = (kind === 'culture' ? w.cultures : w.religions).find((x) => x.id === list[0]?.id);
    return { def, others: Math.max(0, list.length - 1), pct: list[0]?.show ?? 0 };
  }
  const traitLine = (m: { def?: unknown; others: number; pct: number }, none: string) => (!m.def ? none : m.others ? `${m.pct}% · ${m.others} other${m.others === 1 ? '' : 's'}` : m.pct >= 100 ? 'everyone' : `${m.pct}% of the people`);
  /** One province: the share of its main culture / religion, and how many minorities live beside it. */
  function mixLine(p: Province, kind: TraitKind, year: number) {
    const mix = sharesAt(p, kind, year);
    const n = mix.length - 1;
    return n > 0 ? `${Math.round(mix[0].pct)}% · ${n} minorit${n === 1 ? 'y' : 'ies'}` : 'tap for the mix';
  }
  const peopleCard = (n: { total: number; alive: number }, year: number) => ({ headline: n.total ? `${n.alive} alive in ${year}` : 'Nobody yet', line: n.total ? `${n.total} written in all` : 'generals, prophets, artists…' });

  const sub = $derived.by(() => {
    const sel = app.selection;
    return sel && sel.type !== 'province' && sel.type !== 'country' && sel.type !== 'provinces' ? sel : null;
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
    const religion = w.religions.find((c) => c.id === traitAt(p, 'religion', year));
    return {
      p,
      religion,
      cities: citiesIn(new Set([p.id]), year),
      name: evalStep(p.name, year) ?? '',
      renamed: p.name.length > 1,
      owner,
      ownerName: owner ? fullCountryName(evalStep(owner.name, year) ?? '', evalStep(owner.government, year) ?? '') : null,
      since: oi >= 0 ? Math.max(p.owner[oi].y, owner?.lifespan.from ?? p.owner[oi].y) : null,
      geo,
      culture,
      cultureLine: mixLine(p, 'culture', year),
      religionLine: mixLine(p, 'religion', year),
      people: peopleCard(notableCount(w, { type: 'province', id: p.id }, year), year),
      pop: popCard(peopleAt(w, p, year), year - 100 >= w.meta.years[0] ? peopleAt(w, p, year - 100) : undefined),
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
    const past = year - 100 >= w.meta.years[0] ? populationOf(w, provincesOf(w, c.id, year - 100), year - 100) : undefined;
    const cities = citiesIn(new Set(owned.map((p) => p.id)), year);
    let capital: (typeof cities)[number] | undefined;
    for (const [sid, cid] of capitalsAt(w, year)) if (cid === c.id) capital = cities.find((s) => s.id === sid);
    const ruler = rulerAt(w, c, year);
    const age = ruler ? ageAt(ruler.person, year) : undefined;
    const foes = enemiesAt(w, c.id, year).map((id) => evalStep(countryById(w, id)?.name ?? [], year) ?? '');
    const fought = warsOf(w, c.id).length;
    return {
      c,
      ruler: ruler ? { label: personLabel(ruler.person), line: [`since ${ruler.since}`, age !== undefined ? `aged ${age}` : ''].filter(Boolean).join(' · ') } : null,
      rulers: c.ruler.length,
      war: { now: warsAt(w, year).some((x) => x.attackers.includes(c.id) || x.defenders.includes(c.id)), line: foes.length ? `with ${foes.length > 2 ? `${foes[0]} +${foes.length - 1}` : foes.join(', ')}` : fought ? `${fought} war${fought === 1 ? '' : 's'} in all` : 'tap to start a war' },
      cities,
      capital,
      cultures: mostly(owned, 'culture', year),
      religions: mostly(owned, 'religion', year),
      name,
      gov,
      full: fullCountryName(name, gov),
      alive: alive(c.lifespan, year),
      provinces,
      total,
      culture: w.cultures.find((x) => x.id === c.culture),
      people: peopleCard(notableCount(w, { type: 'country', id: c.id }, year), year),
      pop: popCard(populationOf(w, owned, year), past),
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
      cultures: mostly(provinces, 'culture', year),
      religions: mostly(provinces, 'religion', year),
      cities: citiesIn(set, year).length,
      touching: canMerge(sel.ids),
      pop: popCard(populationOf(w, provinces, year), year - 100 >= w.meta.years[0] ? populationOf(w, provinces, year - 100) : undefined),
    };
  });

  function startRename(current: string) {
    draft = current;
    mode = 'name';
  }
  function commitRename(how: 'fix' | 'from') {
    const sel = app.selection;
    if (sel && (sel.type === 'province' || sel.type === 'country')) rename({ type: sel.type, id: sel.id }, draft, how);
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

{#if prov || country || many || sub}
  <aside class="panel" class:collapsed bind:this={panel}>
    <button class="grab" onclick={() => (collapsed = !collapsed)} aria-label={collapsed ? 'Expand panel' : 'Collapse panel'}><span></span></button>

    {#if sub?.type === 'settlement'}
      {#key sub.id}<SettlementPanel id={sub.id} />{/key}
    {:else if sub?.type === 'event'}
      {#key sub.id}<EventPanel id={sub.id} />{/key}
    {:else if sub?.type === 'war'}
      {#key sub.id}<WarPanel id={sub.id} />{/key}
    {:else if sub?.type === 'person'}
      {#key sub.id}<PersonPanel id={sub.id} />{/key}
    {:else if sub?.type === 'label'}
      {#key sub.id}<LabelPanel id={sub.id} />{/key}
    {:else if sub}
      {#key sub.type + sub.id}<TraitPanel kind={sub.type as TraitKind} id={sub.id} />{/key}
    {:else if prov}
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
        {:else if mode === 'culture' || mode === 'religion'}
          <TraitPicker kind={mode} ids={[prov.p.id]} onclose={() => (mode = null)} />
        {:else if mode === 'people'}
          <PeopleView target={{ type: 'province', id: prov.p.id }} onclose={() => (mode = null)} />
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
            <button class="card tap" onclick={() => (mode = 'culture')}>
              <div class="label">Culture</div>
              <div class="headline sm">{#if prov.culture}<span class="dot" style="background:{prov.culture.color}"></span>{/if}<span class="clip">{prov.culture?.name ?? '—'}</span></div>
              <div class="line">{prov.cultureLine}</div>
            </button>
            <button class="card tap" onclick={() => (mode = 'religion')}>
              <div class="label">Religion</div>
              <div class="headline sm">{#if prov.religion}<span class="dot" style="background:{prov.religion.color}"></span>{/if}<span class="clip">{prov.religion?.name ?? 'None'}</span></div>
              <div class="line">{prov.religionLine}</div>
            </button>
          </div>

          <div class="card">
            <div class="label">Cities in {app.year}</div>
            <div class="row wrap chips">
              {#each prov.cities as s (s.id)}
                <button class="chip" onclick={() => select({ type: 'settlement', id: s.id })}>{s.name}{#if s.pop !== undefined}<small>{compact(s.pop)}</small>{/if}</button>
              {/each}
              <button class="chip add" onclick={() => addCityIn(prov!.p.id)}><Icon name="plus" size={16} /> Add a city</button>
            </div>
          </div>

          <button class="card tap" onclick={() => (mode = 'people')}>
            <div class="label">People worth remembering</div>
            <div class="headline sm">{prov.people.headline}</div>
            <div class="line">{prov.people.line}</div>
          </button>

          <HistoryCard target={{ type: 'province', id: prov.p.id }} />

          <div class="card">
            <div class="label">Land</div>
            <div class="line strong">{BIOME_NAMES[prov.geo?.biome ?? 6]}{prov.geo ? ` · ${area(prov.geo.area)}` : ''}{prov.geo?.coastal ? ' · coastal' : ''}</div>
          </div>

          <div class="card">
            <div class="label">Shape</div>
            <div class="row wrap chips shape">
              <span class="line">Split in</span>
              {#each [2, 3, 4, 6] as n}
                <button class="chip" disabled={(prov.geo?.cells.length ?? 0) < n * 2} onclick={() => splitSelected(prov!.p.id, n)} aria-label={`Split in ${n}`}>{n}</button>
              {/each}
            </div>
            <button class="btn wide" onclick={startBorders}><Icon name="border" size={18} /> Redraw its borders</button>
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
        {:else if mode === 'rulers'}
          <RulersView countryId={country.c.id} onclose={() => (mode = null)} />
        {:else if mode === 'wars'}
          <WarsView countryId={country.c.id} onclose={() => (mode = null)} />
        {:else if mode === 'people'}
          <PeopleView target={{ type: 'country', id: country.c.id }} onclose={() => (mode = null)} />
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
            <button class="card tap" onclick={() => (mode = 'rulers')}>
              <div class="label">Ruler</div>
              <div class="headline sm"><span class="clip">{country.ruler?.label ?? 'None'}</span></div>
              <div class="line">{country.ruler?.line ?? (country.rulers ? 'nobody this year' : 'tap to add rulers')}</div>
            </button>
            <button class="card tap" onclick={() => (mode = 'wars')}>
              <div class="label">Wars</div>
              <div class="headline sm" class:atwar={country.war.now}>{country.war.now ? 'At war' : 'At peace'}</div>
              <div class="line">{country.war.line}</div>
            </button>
          </div>
          <div class="two">
            <button class="card tap" disabled={!country.cultures.def} onclick={() => select({ type: 'culture', id: country!.cultures.def!.id })}>
              <div class="label">Culture</div>
              <div class="headline sm">{#if country.cultures.def}<span class="dot" style="background:{country.cultures.def.color}"></span>{/if}<span class="clip">{country.cultures.def?.name ?? '—'}</span></div>
              <div class="line">{traitLine(country.cultures, 'no land this year')}</div>
            </button>
            <button class="card tap" disabled={!country.religions.def} onclick={() => select({ type: 'religion', id: country!.religions.def!.id })}>
              <div class="label">Religion</div>
              <div class="headline sm">{#if country.religions.def}<span class="dot" style="background:{country.religions.def.color}"></span>{/if}<span class="clip">{country.religions.def?.name ?? 'None'}</span></div>
              <div class="line">{traitLine(country.religions, 'none set')}</div>
            </button>
          </div>
          <button class="card tap" onclick={() => (mode = 'people')}>
            <div class="label">People worth remembering</div>
            <div class="headline sm">{country.people.headline}</div>
            <div class="line">{country.people.line}</div>
          </button>
          <div class="two">
            <button class="card tap" disabled={!country.capital} onclick={() => select({ type: 'settlement', id: country!.capital!.id })}>
              <div class="label">Capital</div>
              <div class="headline sm"><span class="clip">{country.capital?.name ?? 'None'}</span></div>
              <div class="line">{country.capital ? (country.capital.pop !== undefined ? `${compact(country.capital.pop)} people` : 'tap to open') : 'set one from a city'}</div>
            </button>
            <button class="card tap" onclick={() => (mode = 'colour')}>
              <div class="label">Map colour</div>
              <div class="headline"><span class="dot big" style="background:{country.c.color}"></span></div>
              <div class="line">tap to change</div>
            </button>
          </div>

          <HistoryCard target={{ type: 'country', id: country.c.id }} />

          {#if country.cities.length}
            <div class="card">
              <button class="fold" onclick={() => (showCities = !showCities)}>
                <span class="label">{country.cities.length} cit{country.cities.length === 1 ? 'y' : 'ies'} in {app.year}</span>
                <Icon name={showCities ? 'up' : 'down'} size={18} />
              </button>
              {#if showCities}
                <div class="row wrap chips">
                  {#each country.cities as s (s.id)}
                    <button class="chip" onclick={() => select({ type: 'settlement', id: s.id })}>{s.name}{#if s.pop !== undefined}<small>{compact(s.pop)}</small>{/if}</button>
                  {/each}
                </div>
              {/if}
            </div>
          {/if}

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
        {:else if mode === 'culture' || mode === 'religion'}
          <TraitPicker kind={mode} ids={many.ids} onclose={() => (mode = null)} />
        {:else}
          <div class="two">
            <button class="card tap" onclick={() => (mode = 'owner')}>
              <div class="label">Owner in {app.year}</div>
              <div class="headline sm"><span class="clip">{many.owners}</span></div>
              <div class="line">{area(many.total)}</div>
            </button>
            <button class="card tap" onclick={() => (mode = 'pop')}>
              <div class="label">People in {app.year}</div>
              <div class="headline num">{many.pop.headline}</div>
              <div class="line">{many.pop.line}</div>
            </button>
            <button class="card tap" onclick={() => (mode = 'culture')}>
              <div class="label">Culture</div>
              <div class="headline sm">{#if many.cultures.def}<span class="dot" style="background:{many.cultures.def.color}"></span>{/if}<span class="clip">{many.cultures.def?.name ?? '—'}</span></div>
              <div class="line">{traitLine(many.cultures, 'tap to set')}</div>
            </button>
            <button class="card tap" onclick={() => (mode = 'religion')}>
              <div class="label">Religion</div>
              <div class="headline sm">{#if many.religions.def}<span class="dot" style="background:{many.religions.def.color}"></span>{/if}<span class="clip">{many.religions.def?.name ?? 'None'}</span></div>
              <div class="line">{traitLine(many.religions, 'tap to set')}</div>
            </button>
          </div>
          <button class="btn primary" onclick={() => (mode = 'owner')}>Set owner from {app.year}</button>
          <button class="btn" onclick={() => (app.sheet = { kind: 'bulk', tab: 'countries' })}>Make countries from them…</button>
          <button class="btn" onclick={() => (app.sheet = { kind: 'bulk', tab: 'cities' })}>Add cities in them…{many.cities ? ` (${many.cities} now)` : ''}</button>
          <button class="btn" onclick={() => (app.sheet = { kind: 'bulk', tab: 'people' })}>Add people who lived in them…</button>
          <button class="btn" onclick={() => (app.sheet = { kind: 'bulk', tab: 'provinces' })}>Re-split into named provinces…</button>
          {#if many.count > 1}
            <button class="btn" disabled={!many.touching} onclick={() => mergeSelected(many!.ids)}>{many.touching ? 'Merge into one province' : 'Merge (they must all touch)'}</button>
          {/if}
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
  .body > :global(*) {
    flex-shrink: 0;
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
  .headline.sm {
    font-size: 17px;
  }
  .clip {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
  }
  .line.strong {
    color: var(--ink);
    font-size: 14px;
  }
  .chip small {
    font-weight: 500;
    color: var(--muted);
    font-size: 12px;
  }
  .chip.add {
    color: var(--accent);
    border-style: dashed;
  }
  .headline.num {
    font-variant-numeric: tabular-nums;
  }
  .line.center {
    text-align: center;
    white-space: normal;
  }
  .atwar {
    color: var(--danger);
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
  .shape {
    align-items: center;
    margin: 2px 0 8px;
  }
  .shape .chip {
    min-width: 44px;
    justify-content: center;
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
    .panel.collapsed .body,
    .panel.collapsed :global(.pb .body) {
      display: none;
    }
    .panel.collapsed .head,
    .panel.collapsed :global(.pb .head) {
      border-bottom: none;
    }
    .panel :global(.pb .head) {
      padding-top: 0;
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
