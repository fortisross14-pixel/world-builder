<script lang="ts">
  import { randomSeed } from '../core/rng';
  import { sampleYears, sumSeries } from '../core/series';
  import { evalNumber, type Timeline } from '../core/timeline';
  import { parseAmount } from '../gen/bulk';
  import { distribute, fillMany, type EndValue, type Shape } from '../gen/fill';
  import { app, applyPopulation, popHolder, session, shareWeights, type PopType } from '../state.svelte';
  import Chart from './Chart.svelte';
  import { fmt } from './format';

  let { ids, of = 'province', onclose }: { ids: number[]; of?: PopType; onclose: () => void } = $props();

  const w = session.world!;
  const provinces = ids.map((id) => popHolder(of, id)).filter((p) => !!p);
  const totalPopulation = (_: number[], y: number) => {
    let sum = 0,
      any = false;
    for (const p of provinces) {
      const v = evalNumber(p.population, y);
      if (v !== undefined) {
        sum += v;
        any = true;
      }
    }
    return any ? sum : undefined;
  };
  const single = provinces.length === 1;
  const range = w.meta.years;

  // Start from the known figures around the current year.
  const keyYears = [...new Set(provinces.flatMap((p) => p.population.map((k) => k.y)))].sort((a, b) => a - b);
  // The two known figures around the current year; if it sits on the last one, the stretch leading up to it.
  let before = [...keyYears].reverse().find((y) => y <= app.year);
  let after = keyYears.find((y) => y > (before ?? app.year));
  if (after === undefined && before !== undefined) {
    const earlier = [...keyYears].reverse().find((y) => y < before!);
    if (earlier !== undefined) {
      after = before;
      before = earlier;
    }
  }
  let from = $state(before ?? Math.min(app.year, (after ?? range[1]) - 1));
  let to = $state(after ?? range[1]);
  const valueAt = (y: number) => {
    const v = totalPopulation(ids, y);
    return v === undefined ? '' : String(Math.round(v));
  };
  let fromVal = $state(valueAt(from));
  let toVal = $state(valueAt(to));
  let shape = $state<Shape>('wander');
  let variation = $state(0.35);
  let together = $state(0.5);
  let seed = $state(randomSeed());
  let step = $state(pickStep(to - from));

  function pickStep(span: number) {
    return [100, 50, 25, 10, 5].find((s) => span / s >= 12) ?? 5;
  }

  const shapes: { id: Shape; label: string; line: string }[] = [
    { id: 'wander', label: 'Wander', line: 'Random ups and downs' },
    { id: 'boom', label: 'Boom & bust', line: 'Waves of growth and decline' },
    { id: 'growth', label: 'Steady growth', line: 'Same % each year' },
    { id: 'linear', label: 'Straight', line: 'Even steps' },
    { id: 'scurve', label: 'S-curve', line: 'Slow, fast, slow' },
  ];
  const random = $derived(shape === 'wander' || shape === 'boom');

  function yearChanged(which: 'from' | 'to') {
    if (which === 'from') fromVal = valueAt(from);
    else toVal = valueAt(to);
    if (Number.isFinite(from) && Number.isFinite(to)) step = pickStep(Math.abs(to - from));
  }

  const plan = $derived.by(() => {
    const a = Math.round(Math.min(from, to)),
      b = Math.round(Math.max(from, to));
    const fv = parseAmount(String(a === from ? fromVal : toVal).replace(/,/g, ''));
    const tv = parseAmount(String(a === from ? toVal : fromVal).replace(/,/g, ''));
    if (!Number.isFinite(a) || !Number.isFinite(b) || b - a < 2 || fv === undefined || tv === undefined || fv < 0 || tv < 0) return null;
    const timelines = new Map<number, Timeline<number>>(provinces.map((p) => [p.id, p.population]));
    const ends = new Map<number, EndValue>(ids.map((id) => [id, { id }]));
    const typed = (year: number, total: number, side: 'from' | 'to') => {
      const current = totalPopulation(ids, year);
      const allKnown = provinces.every((p) => evalNumber(p.population, year) !== undefined);
      if (allKnown && current !== undefined && Math.round(current) === total) return; // unchanged: keep each province's own figure
      const parts = single ? [total] : distribute(total, shareWeights(ids, year));
      ids.forEach((id, i) => (ends.get(id)![side] = parts[i]));
    };
    typed(a, fv, 'from');
    typed(b, tv, 'to');
    const out = fillMany(timelines, ends, { from: a, to: b, shape, step, variation, seed, together, run: seed }, single);
    const years = sampleYears(range, [a, b, ...[...out.values()].flatMap((tl) => tl.map((k) => k.y))], 60);
    const points = [...out.values()].reduce((n, tl) => n + tl.filter((k) => k.o === 'g' && k.y > a && k.y < b).length, 0);
    return { a, b, out, line: sumSeries([...out.values()], years), points, dots: single ? [...out.values()][0].map((k) => ({ y: k.y, v: k.v, o: k.o })) : [] };
  });

  const currentLine = sumSeries(provinces.map((p) => p.population), sampleYears(range, keyYears, 60));

  function accept() {
    if (!plan) return;
    applyPopulation('fill between', plan.out, `Filled ${plan.a}–${plan.b}${single ? '' : ` for ${plan.out.size} provinces`}`, of);
    onclose();
  }
</script>

<div class="backdrop">
  <div class="dialog sheet">
    <div class="head">
      <h2>Fill between two years</h2>
      <button class="btn ghost" onclick={onclose} aria-label="Close">✕</button>
    </div>
    <p class="muted sub">{single ? 'Population' : `Total population of ${ids.length} provinces`}. Figures you typed in between are kept.</p>

    <div class="ends">
      <label><span class="label">From year</span><input class="field" type="number" bind:value={from} oninput={() => yearChanged('from')} /></label>
      <label><span class="label">{single ? 'People' : 'Total people'}</span><input class="field" inputmode="decimal" bind:value={fromVal} placeholder="e.g. 2000" /></label>
      <label><span class="label">To year</span><input class="field" type="number" bind:value={to} oninput={() => yearChanged('to')} /></label>
      <label><span class="label">{single ? 'People' : 'Total people'}</span><input class="field" inputmode="decimal" bind:value={toVal} placeholder="e.g. 40000" /></label>
    </div>

    <div class="shapes">
      {#each shapes as s}
        <button class="shape" class:on={shape === s.id} onclick={() => (shape = s.id)}>
          <strong>{s.label}</strong>
          <span>{s.line}</span>
        </button>
      {/each}
    </div>

    {#if random}
      <div class="sliders">
        <label>
          <span class="label">How wild <b>{Math.round(variation * 100)}%</b></span>
          <input type="range" min="0.05" max="1" step="0.05" bind:value={variation} />
        </label>
        {#if !single}
          <label>
            <span class="label">Provinces move <b>{together > 0.66 ? 'together' : together < 0.33 ? 'on their own' : 'partly together'}</b></span>
            <input type="range" min="0" max="1" step="0.05" bind:value={together} />
          </label>
        {/if}
        <div>
          <span class="label">A figure every</span>
          <div class="row wrap">
            {#each [5, 10, 25, 50, 100] as s}
              <button class="chip" class:on={step === s} onclick={() => (step = s)}>{s} yrs</button>
            {/each}
          </div>
        </div>
      </div>
    {/if}

    <div class="preview">
      <Chart
        lines={[
          { pts: currentLine, color: '#a79f8d', dashed: true, width: 1.6 },
          { pts: plan?.line ?? [], color: 'var(--accent)' },
        ]}
        dots={plan?.dots ?? []}
        range={range}
        height={170}
      />
      {#if !plan}<div class="need">Type both years and both figures to see a preview</div>{/if}
    </div>

    <div class="row foot">
      {#if random}<button class="btn" onclick={() => (seed = randomSeed())}>🎲 Re-roll</button>{/if}
      <span class="muted grow">{plan ? (random ? `${fmt(plan.points)} generated figure${plan.points === 1 ? '' : 's'}` : 'A smooth line, no extra figures') : ''}</span>
      <button class="btn" onclick={onclose}>Cancel</button>
      <button class="btn primary" disabled={!plan} onclick={accept}>Accept</button>
    </div>
  </div>
</div>

<style>
  .sheet {
    width: 640px;
    padding: 18px 20px 20px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .sub {
    margin: -8px 0 0;
    font-size: 14px;
  }
  .ends {
    display: grid;
    grid-template-columns: 1fr 1.3fr 1fr 1.3fr;
    gap: 8px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .label b {
    color: var(--ink);
    text-transform: none;
    letter-spacing: 0;
  }
  .shapes {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
  }
  .shape {
    text-align: left;
    padding: 8px 10px;
    border-radius: 12px;
    border: 2px solid var(--line);
    background: #fff;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-height: 58px;
  }
  .shape.on {
    border-color: var(--accent);
    background: #e6f0f3;
  }
  .shape strong {
    font-size: 14px;
  }
  .shape span {
    font-size: 11px;
    color: var(--muted);
    line-height: 1.2;
  }
  .sliders {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 6px 16px;
    align-items: start;
  }
  .preview {
    position: relative;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 8px;
  }
  .need {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--muted);
    font-size: 14px;
    text-align: center;
    padding: 20px;
  }
  .foot {
    flex-wrap: wrap;
  }
  @media (max-width: 640px) {
    .ends {
      grid-template-columns: 1fr 1.3fr;
    }
    .shapes {
      grid-template-columns: 1fr 1fr;
    }
    .shape span {
      display: none;
    }
    .shape {
      min-height: 44px;
      justify-content: center;
    }
    .sheet {
      padding: 14px;
    }
  }
</style>
