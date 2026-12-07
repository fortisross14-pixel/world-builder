<script lang="ts">
  import { compact } from './format';

  export interface Line {
    pts: [number, number][]; // [year, value]
    color: string;
    dashed?: boolean;
    width?: number;
  }
  export interface Dot {
    y: number;
    v: number;
    o: string; // 'm' typed by hand (solid), anything else generated (hollow)
  }

  let {
    lines,
    dots = [],
    marks = [],
    year,
    range,
    height = 150,
    ontap,
    ondot,
  }: {
    lines: Line[];
    dots?: Dot[];
    /** Years of events, drawn as thin upright lines. */
    marks?: number[];
    year?: number;
    range: [number, number];
    height?: number;
    ontap?: (year: number) => void;
    ondot?: (dot: Dot) => void;
  } = $props();

  let width = $state(320);
  const PAD = { l: 40, r: 10, t: 10, b: 20 };

  const max = $derived.by(() => {
    let m = 0;
    for (const l of lines) for (const p of l.pts) if (p[1] > m) m = p[1];
    for (const d of dots) if (d.v > m) m = d.v;
    if (m <= 0) return 10;
    const mag = Math.pow(10, Math.floor(Math.log10(m)));
    const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
    return (steps.find((s) => s * mag >= m * 1.02) ?? 10) * mag;
  });

  const X = (y: number) => PAD.l + ((y - range[0]) / Math.max(1, range[1] - range[0])) * (width - PAD.l - PAD.r);
  const Y = (v: number) => PAD.t + (1 - v / max) * (height - PAD.t - PAD.b);
  const path = (pts: [number, number][]) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)},${Y(p[1]).toFixed(1)}`).join('');
  const empty = $derived(lines.every((l) => l.pts.length === 0) && dots.length === 0);

  function tap(e: MouseEvent) {
    const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (ondot) {
      let best: Dot | null = null,
        bd = 22;
      for (const d of dots) {
        const dist = Math.hypot(X(d.y) - x, Y(d.v) - y);
        if (dist < bd) {
          bd = dist;
          best = d;
        }
      }
      if (best) return ondot(best);
    }
    const t = (x - PAD.l) / Math.max(1, width - PAD.l - PAD.r);
    ontap?.(Math.round(range[0] + Math.min(1, Math.max(0, t)) * (range[1] - range[0])));
  }
</script>

<div class="chart" bind:clientWidth={width}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <svg {width} {height} onclick={tap} role="img" aria-label="Chart over time">
    {#each [0, 0.5, 1] as f}
      <line x1={PAD.l} x2={width - PAD.r} y1={Y(max * f)} y2={Y(max * f)} class="grid" />
      <text x={PAD.l - 5} y={Y(max * f) + 4} text-anchor="end" class="axis">{compact(max * f)}</text>
    {/each}
    <text x={PAD.l} y={height - 4} class="axis">{range[0]}</text>
    <text x={width - PAD.r} y={height - 4} text-anchor="end" class="axis">{range[1]}</text>
    {#if year !== undefined && year >= range[0] && year <= range[1]}
      <line x1={X(year)} x2={X(year)} y1={PAD.t} y2={height - PAD.b} class="now" />
    {/if}
    {#each marks as m}
      {#if m >= range[0] && m <= range[1]}
        <line x1={X(m)} x2={X(m)} y1={PAD.t + 4} y2={height - PAD.b} class="mark" />
        <path d={`M${X(m)},${PAD.t - 2}l4,4l-4,4l-4,-4z`} class="markhead" />
      {/if}
    {/each}
    {#each lines as l}
      {#if l.pts.length > 1}
        <path d={path(l.pts)} fill="none" stroke={l.color} stroke-width={l.width ?? 2.2} stroke-dasharray={l.dashed ? '5 4' : undefined} stroke-linejoin="round" />
      {/if}
    {/each}
    {#each dots as d}
      {#if d.y >= range[0] && d.y <= range[1]}
        <circle cx={X(d.y)} cy={Y(d.v)} r={d.o === 'm' ? 5 : 3.6} class={d.o === 'm' ? 'manual' : 'gen'} />
      {/if}
    {/each}
    {#if empty}
      <text x={width / 2} y={height / 2} text-anchor="middle" class="axis">No figures yet</text>
    {/if}
  </svg>
</div>

<style>
  .chart {
    width: 100%;
  }
  svg {
    display: block;
    touch-action: manipulation;
  }
  .grid {
    stroke: var(--line);
    stroke-width: 1;
  }
  .axis {
    font-size: 10px;
    fill: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .now {
    stroke: var(--warm);
    stroke-width: 1.5;
    stroke-dasharray: 3 3;
  }
  .mark {
    stroke: #b0563a;
    stroke-width: 1.2;
    opacity: 0.55;
  }
  .markhead {
    fill: #b0563a;
  }
  .manual {
    fill: var(--accent);
    stroke: #fff;
    stroke-width: 2;
  }
  .gen {
    fill: #fff;
    stroke: var(--accent);
    stroke-width: 1.8;
  }
</style>
