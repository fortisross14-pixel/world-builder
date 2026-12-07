<script lang="ts">
  import { effectYears, eventsOn, factor, peopleAt } from '../core/effects';
  import { eventKind, type WorldEvent } from '../core/model';
  import { provincesOf } from '../core/political';
  import { countrySeries, peopleSeries, sampleYears } from '../core/series';
  import { app, clearGenerated, popHolder, removePopulationKey, select, selectedProvinceIds, session, setPopulation, setTotalPopulation, setYear, type PopType } from '../state.svelte';
  import Chart, { type Dot } from './Chart.svelte';
  import { compact, fmt, trend } from './format';
  import Icon from './Icon.svelte';
  import { parseAmount } from '../gen/bulk';

  /** `settlementId`: that city. `countryId`: follow that country's changing territory. Otherwise: the selected provinces. */
  let { countryId, settlementId, onclose }: { countryId?: number; settlementId?: number; onclose: () => void } = $props();
  const of: PopType = $derived(settlementId !== undefined ? 'settlement' : 'province');

  let editing = $state(false);
  let draft = $state('');
  let showAll = $state(false);
  /** Is the figure being typed the real count (events included) or the plain trend under the events? */
  let afterEvents = $state(true);

  const data = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    if (!w) return null;
    const ids = settlementId !== undefined ? [settlementId] : selectedProvinceIds();
    const provinces = ids.map((id) => popHolder(of, id)).filter((p) => !!p);
    const single = countryId === undefined && provinces.length === 1 ? provinces[0] : null;
    // Events that bend these numbers (for a country: those reaching the land it holds this year).
    const seen = new Set<number>();
    const events: WorldEvent[] = [];
    for (const p of countryId !== undefined ? provincesOf(w, countryId, year) : provinces) for (const e of eventsOn(w, p)) if (!seen.has(e.id) && seen.add(e.id)) events.push(e);
    events.sort((a, b) => a.year - b.year);
    const keyYears = provinces.flatMap((p) => p.population.map((k) => k.y));
    const years = sampleYears(w.meta.years, [...keyYears, ...effectYears(events)], single ? 90 : 70);
    const pts = countryId !== undefined ? countrySeries(w, countryId, sampleYears(w.meta.years, effectYears(events), 110)) : peopleSeries(w, provinces, years);
    const trendPts = events.length && countryId === undefined ? peopleSeries(w, provinces, years, true) : [];
    const at = (y: number) => {
      let sum = 0,
        any = false;
      for (const p of provinces) {
        const v = peopleAt(w, p, y);
        if (v !== undefined) {
          sum += v;
          any = true;
        }
      }
      return any ? sum : undefined;
    };
    const now = at(year);
    const known = provinces.filter((p) => p.population.length).length;
    return {
      ids,
      provinces,
      single,
      pts,
      now,
      trend: trend(now, year - 100 >= w.meta.years[0] ? at(year - 100) : undefined, 100),
      dots: single ? single.population.map((k) => ({ y: k.y, v: peopleAt(w, single, k.y) ?? k.v, o: k.o })) : [],
      trendPts,
      events: events.map((e) => ({ id: e.id, year: e.year, icon: eventKind(e.type).icon, title: e.title, pct: e.pct })),
      /** How much events change this place in the current year (1 = not at all). */
      bend: single ? factor(eventsOn(w, single), year) : 1,
      keyHere: single?.population.find((k) => k.y === year),
      generated: provinces.reduce((n, p) => n + p.population.filter((k) => k.o === 'g').length, 0),
      known,
      range: w.meta.years,
    };
  });

  function startEdit() {
    draft = data?.now !== undefined ? String(Math.round(data.now)) : '';
    afterEvents = true;
    editing = true;
  }
  function save() {
    const v = parseAmount(draft.replace(/,/g, ''));
    if (v === undefined || v < 0 || !data) return;
    if (data.single) setPopulation(data.single.id, app.year, v, of, afterEvents && Math.abs(data.bend - 1) > 0.001);
    else setTotalPopulation(data.ids, v);
    editing = false;
  }
  function onDot(d: Dot) {
    setYear(d.y);
    startEdit();
  }
</script>

{#if data}
  <div class="pop">
    <button class="back" onclick={onclose}><Icon name="back" size={18} /> Population</button>

    <div class="card">
      <div class="label">{data.single ? 'People' : `People in ${data.ids.length} provinces`} in {app.year}</div>
      <div class="headline">{data.now !== undefined ? fmt(data.now) : 'Not set'}</div>
      <div class="line">{data.trend || (data.now === undefined ? 'Set a figure, or fill between two years' : `${data.known} of ${data.ids.length} with figures`)}</div>
      <Chart
        lines={[
          { pts: data.trendPts, color: '#a79f8d', dashed: true, width: 1.5 },
          { pts: data.pts, color: 'var(--accent)' },
        ]}
        dots={data.dots}
        marks={data.events.map((e) => e.year)}
        year={app.year}
        range={data.range}
        ontap={setYear}
        ondot={data.single ? onDot : undefined}
      />
      {#if data.single || data.trendPts.length}
        <div class="legend">
          {#if data.single}<span><i class="m"></i> typed by you</span><span><i class="g"></i> generated</span>{/if}
          {#if data.trendPts.length}<span><b class="dash"></b> without events</span>{/if}
        </div>
      {/if}
    </div>

    {#if editing}
      <div class="card">
        <div class="label">{data.single ? 'People' : 'Total people'} in {app.year}</div>
        <div class="row">
          <!-- svelte-ignore a11y_autofocus -->
          <input class="field" inputmode="decimal" bind:value={draft} autofocus placeholder="e.g. 40000 or 1.2m" onkeydown={(e) => e.key === 'Enter' && save()} aria-label="Population" />
          <button class="btn primary" onclick={save}>Save</button>
        </div>
        {#if data.single && Math.abs(data.bend - 1) > 0.001}
          <div class="row wrap">
            <button class="chip" class:on={afterEvents} onclick={() => (afterEvents = true)}>The real count</button>
            <button class="chip" class:on={!afterEvents} onclick={() => (afterEvents = false)}>Before events</button>
          </div>
          <div class="line">
            {afterEvents ? `Counted after this year's events (${data.bend > 1 ? '+' : '−'}${Math.abs(Math.round((data.bend - 1) * 100))}%)` : `Events then change it by ${data.bend > 1 ? '+' : '−'}${Math.abs(Math.round((data.bend - 1) * 100))}%`}
          </div>
        {/if}
        <div class="row">
          {#if data.single && data.keyHere}
            <button
              class="btn ghost danger small"
              onclick={() => {
                removePopulationKey(data!.single!.id, app.year, of);
                editing = false;
              }}>Remove this figure</button
            >
          {/if}
          <div class="grow"></div>
          <button class="btn ghost small" onclick={() => (editing = false)}>Cancel</button>
        </div>
        {#if !data.single}<div class="line">Shared between the provinces by their current sizes, or by land if unknown.</div>{/if}
      </div>
    {:else}
      <div class="row wrap">
        <button class="btn primary grow" onclick={startEdit} disabled={data.ids.length === 0}>{data.single ? 'Set figure' : 'Set total'} for {app.year}</button>
        <button class="btn grow" onclick={() => (app.sheet = { kind: 'fill', ids: data!.ids, of })} disabled={data.ids.length === 0}>Fill between…</button>
      </div>
    {/if}

    {#if data.single && data.single.population.length}
      <div class="card">
        <button class="fold" onclick={() => (showAll = !showAll)}>
          <span class="label">All figures ({data.single.population.length})</span>
          <Icon name={showAll ? 'up' : 'down'} size={18} />
        </button>
        {#if showAll}
          {#each data.single.population as k (k.y)}
            <div class="hist">
              <button class="grow row" onclick={() => setYear(k.y)}>
                <strong class="yr">{k.y}</strong>
                <span class="grow tl">{fmt(k.v)}</span>
                <span class="tag" class:gen={k.o !== 'm'}>{k.o === 'm' ? (k.basis === 'actual' ? 'real count' : 'typed') : 'generated'}</span>
              </button>
              <button class="btn ghost small" onclick={() => removePopulationKey(data!.single!.id, k.y, of)} aria-label={`Remove the figure for ${k.y}`}><Icon name="close" size={16} /></button>
            </div>
          {/each}
        {/if}
      </div>
    {/if}

    {#if data.events.length}
      <div class="card">
        <div class="label">Events that move these numbers</div>
        {#each data.events.slice(0, 6) as e (e.id)}
          <button class="evrow" onclick={() => select({ type: 'event', id: e.id })}>
            <strong class="yr">{e.year}</strong><span class="ic">{e.icon}</span><span class="grow tl clip">{e.title}</span><span class="pct" class:up={e.pct > 0}>{e.pct > 0 ? '+' : '−'}{Math.abs(e.pct)}%</span>
          </button>
        {/each}
        {#if data.events.length > 6}<div class="line">and {data.events.length - 6} more in the chronicle</div>{/if}
      </div>
    {/if}

    {#if data.generated > 0}
      <button class="btn ghost small" onclick={() => clearGenerated(data!.ids, of)}>Clear {compact(data.generated)} generated figure{data.generated === 1 ? '' : 's'}</button>
    {/if}
  </div>
{/if}

<style>
  .pop {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-weight: 700;
    color: var(--accent);
    min-height: 36px;
    align-self: flex-start;
  }
  .card {
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .headline {
    font-family: var(--serif);
    font-size: 26px;
    font-weight: 600;
    line-height: 1.1;
    font-variant-numeric: tabular-nums;
  }
  .line {
    font-size: 13px;
    color: var(--muted);
  }
  .legend {
    display: flex;
    gap: 14px;
    font-size: 11px;
    color: var(--muted);
  }
  .legend i {
    display: inline-block;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    margin-right: 4px;
    border: 1.5px solid var(--accent);
    vertical-align: -1px;
  }
  .legend i.m {
    background: var(--accent);
  }
  .legend b.dash {
    display: inline-block;
    width: 16px;
    border-top: 2px dashed #a79f8d;
    margin-right: 4px;
    vertical-align: 3px;
  }
  .evrow {
    display: flex;
    align-items: center;
    gap: 6px;
    min-height: 38px;
    width: 100%;
    font-size: 14px;
  }
  .ic {
    width: 22px;
    text-align: center;
  }
  .clip {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .pct {
    font-weight: 700;
    color: var(--danger);
    font-variant-numeric: tabular-nums;
  }
  .pct.up {
    color: #2f7d4f;
  }
  .chip {
    min-height: 36px;
    font-size: 13px;
  }
  .fold {
    display: flex;
    justify-content: space-between;
    align-items: center;
    min-height: 32px;
    width: 100%;
  }
  .hist {
    display: flex;
    align-items: center;
    min-height: 40px;
  }
  .yr {
    min-width: 50px;
    text-align: left;
    font-variant-numeric: tabular-nums;
  }
  .tl {
    text-align: left;
    font-variant-numeric: tabular-nums;
  }
  .tag {
    font-size: 11px;
    font-weight: 700;
    color: var(--accent);
  }
  .tag.gen {
    color: var(--muted);
    font-weight: 500;
  }
</style>
