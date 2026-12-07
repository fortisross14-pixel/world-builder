<script lang="ts">
  import type { Preset, StartKind } from '../core/model';
  import { randomSeed } from '../core/rng';
  import { createWorld, DEFAULT_GEN, PRESET_DEFAULTS, terrainOnly } from '../gen/world';
  import { drawPreview } from '../render/renderer';
  import { openWorld } from '../state.svelte';
  import { saveWorld } from '../store/db';

  let { onclose }: { onclose: () => void } = $props();

  let name = $state('New World');
  let start = $state<StartKind>('political');
  let preset = $state<Preset>('continent');
  let seed = $state(randomSeed());
  let landPct = $state(DEFAULT_GEN.landPct);
  let landmasses = $state(DEFAULT_GEN.landmasses);
  let roughness = $state(DEFAULT_GEN.roughness);
  let provinceSize = $state(DEFAULT_GEN.provinceSize);
  let detail = $state(DEFAULT_GEN.detail);
  let countries = $state(DEFAULT_GEN.countries);
  let yearFrom = $state(0);
  let yearTo = $state(1500);
  let startYear = $state(500);
  let busy = $state(false);
  let canvas = $state<HTMLCanvasElement>();

  const starts: { id: StartKind; title: string; line: string }[] = [
    { id: 'political', title: 'Land + countries', line: 'A map with countries at a year you choose' },
    { id: 'geography', title: 'Land only', line: 'Generated land and provinces, no countries' },
    { id: 'blank', title: 'Blank', line: 'Open sea. You paint the land' },
  ];
  const presets: { id: Preset; label: string }[] = [
    { id: 'continent', label: 'Continent' },
    { id: 'archipelago', label: 'Archipelago' },
    { id: 'supercontinent', label: 'Supercontinent' },
    { id: 'inlandsea', label: 'Inland sea' },
    { id: 'island', label: 'Island' },
  ];
  const sizes = [
    { v: 15, label: 'Small' },
    { v: 26, label: 'Medium' },
    { v: 44, label: 'Large' },
  ];
  const details = [
    { v: 5000, label: 'Light' },
    { v: 9000, label: 'Normal' },
    { v: 16000, label: 'Fine' },
  ];

  const provinceEstimate = $derived(Math.round((9000 * landPct) / provinceSize / 5) * 5);

  function choosePreset(p: Preset) {
    preset = p;
    const d = PRESET_DEFAULTS[p];
    if (d.landPct !== undefined) landPct = d.landPct;
    if (d.landmasses !== undefined) landmasses = d.landmasses;
  }

  const gen = () => ({ seed, preset, detail, landPct, landmasses, roughness, provinceSize, countries });

  // Live preview (coarse, so it is instant).
  $effect(() => {
    const opts = { ...gen(), detail: 2600 };
    const c = canvas;
    const kind = start;
    if (!c) return;
    const t = setTimeout(() => {
      if (kind === 'blank') {
        const g = c.getContext('2d')!;
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.fillStyle = '#3f6f96';
        g.fillRect(0, 0, c.width, c.height);
        return;
      }
      const { mesh, elevation, biome } = terrainOnly(opts);
      drawPreview(c, mesh, elevation, biome);
    }, 60);
    return () => clearTimeout(t);
  });

  function create() {
    busy = true;
    // Let the "Creating…" label paint before the heavy work.
    setTimeout(async () => {
      const lo = Math.min(yearFrom, yearTo);
      const hi = Math.max(yearFrom, yearTo, lo + 1);
      const sy = start === 'political' ? Math.min(hi, Math.max(lo, startYear)) : lo;
      const { world, mesh } = createWorld({ name: name.trim() || 'New World', start, years: [lo, hi], startYear: sy, gen: gen() });
      try {
        await saveWorld(world);
      } catch (e) {
        console.error(e);
      }
      openWorld(world, mesh);
    }, 30);
  }
</script>

<div class="backdrop">
  <div class="dialog sheet">
    <div class="head">
      <h2>New world</h2>
      <button class="btn ghost" onclick={onclose} aria-label="Close">✕</button>
    </div>

    <div class="cols">
      <div class="form">
        <div>
          <div class="label">Name</div>
          <input class="field" bind:value={name} maxlength="60" />
        </div>

        <div>
          <div class="label">Start with</div>
          <div class="starts">
            {#each starts as s}
              <button class="start" class:on={start === s.id} onclick={() => (start = s.id)}>
                <strong>{s.title}</strong>
                <span>{s.line}</span>
              </button>
            {/each}
          </div>
        </div>

        {#if start !== 'blank'}
          <div>
            <div class="label">Shape</div>
            <div class="row wrap">
              {#each presets as p}
                <button class="chip" class:on={preset === p.id} onclick={() => choosePreset(p.id)}>{p.label}</button>
              {/each}
            </div>
          </div>

          <div class="sliders">
            <label>
              <span class="label">Land <b>{Math.round(landPct * 100)}%</b></span>
              <input type="range" min="0.08" max="0.7" step="0.01" bind:value={landPct} />
            </label>
            <label>
              <span class="label">Landmasses <b>{landmasses}</b></span>
              <input type="range" min="1" max="14" step="1" bind:value={landmasses} />
            </label>
            <label>
              <span class="label">Ruggedness <b>{Math.round(roughness * 100)}%</b></span>
              <input type="range" min="0" max="1" step="0.05" bind:value={roughness} />
            </label>
          </div>
        {/if}

        <div class="pair">
          <div>
            <div class="label">Provinces {#if start !== 'blank'}<b>≈ {provinceEstimate}</b>{/if}</div>
            <div class="row">
              {#each sizes as s}
                <button class="chip" class:on={provinceSize === s.v} onclick={() => (provinceSize = s.v)}>{s.label}</button>
              {/each}
            </div>
          </div>
          <div>
            <div class="label">Map detail</div>
            <div class="row">
              {#each details as d}
                <button class="chip" class:on={detail === d.v} onclick={() => (detail = d.v)}>{d.label}</button>
              {/each}
            </div>
          </div>
        </div>

        <div class="pair">
          <div>
            <div class="label">History runs from</div>
            <div class="row">
              <input class="field num" type="number" bind:value={yearFrom} aria-label="First year" />
              <span class="muted">to</span>
              <input class="field num" type="number" bind:value={yearTo} aria-label="Last year" />
            </div>
          </div>
          {#if start === 'political'}
            <div>
              <div class="label">Countries as of year</div>
              <div class="row">
                <input class="field num" type="number" bind:value={startYear} aria-label="Year of the political map" />
              </div>
            </div>
          {/if}
        </div>

        {#if start === 'political'}
          <label>
            <span class="label">Countries <b>{countries}</b></span>
            <input type="range" min="2" max="40" step="1" bind:value={countries} />
          </label>
        {/if}
      </div>

      <div class="side">
        <div class="preview">
          <canvas bind:this={canvas} width="640" height="400"></canvas>
          {#if start === 'blank'}<div class="hint">Empty sea — paint land with your finger</div>{/if}
        </div>
        {#if start !== 'blank'}
          <div class="row">
            <span class="label">Seed</span>
            <input class="field num" type="number" bind:value={seed} aria-label="Seed" />
            <button class="btn" onclick={() => (seed = randomSeed())}>🎲 Another</button>
          </div>
        {/if}
        <button class="btn primary big" disabled={busy} onclick={create}>{busy ? 'Creating…' : 'Create world'}</button>
      </div>
    </div>
  </div>
</div>

<style>
  .sheet {
    width: 980px;
    padding: 18px 22px 22px;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 8px;
  }
  .cols {
    display: grid;
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    gap: 24px;
  }
  .form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .label {
    margin-bottom: 6px;
    display: block;
  }
  .label b {
    color: var(--ink);
    margin-left: 4px;
  }
  .starts {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .start {
    text-align: left;
    padding: 10px 12px;
    border-radius: 12px;
    border: 2px solid var(--line);
    background: #fff;
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-height: 76px;
  }
  .start.on {
    border-color: var(--accent);
    background: #e6f0f3;
  }
  .start span {
    font-size: 13px;
    color: var(--muted);
    line-height: 1.25;
  }
  .sliders {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }
  .num {
    width: 96px;
  }
  .side {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .preview {
    position: relative;
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid var(--line);
    background: #3f6f96;
    aspect-ratio: 16 / 10;
  }
  canvas {
    width: 100%;
    height: 100%;
    display: block;
  }
  .hint {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-weight: 600;
    text-align: center;
    padding: 12px;
  }
  .big {
    min-height: 54px;
    font-size: 17px;
    margin-top: auto;
  }
  @media (max-width: 820px) {
    .cols {
      grid-template-columns: 1fr;
    }
    .side {
      order: -1;
    }
    .starts,
    .sliders {
      grid-template-columns: 1fr;
    }
    .start {
      min-height: 0;
    }
    .pair {
      grid-template-columns: 1fr;
    }
    .sheet {
      padding: 14px;
    }
  }
</style>
