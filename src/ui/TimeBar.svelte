<script lang="ts">
  import { changeYears } from '../core/political';
  import { app, session, setYear } from '../state.svelte';
  import Icon from './Icon.svelte';

  const years = $derived.by(() => {
    app.rev;
    return session.world?.meta.years ?? [0, 1];
  });
  const changes = $derived.by(() => {
    app.rev;
    return session.world ? changeYears(session.world) : [];
  });
  const ticks = $derived.by(() => {
    const [a, b] = years;
    const span = Math.max(1, b - a);
    const seen = new Set<number>();
    const out: number[] = [];
    for (const y of changes) {
      const pct = Math.round(((y - a) / span) * 400) / 4;
      if (pct < 0 || pct > 100 || seen.has(pct)) continue;
      seen.add(pct);
      out.push(pct);
    }
    return out;
  });

  let editing = $state(false);
  let draft = $state('');
  let playing = $state(false);
  let speed = $state(10);
  let timer: ReturnType<typeof setInterval> | undefined;

  function jump(dir: 1 | -1) {
    const y = app.year;
    const next = dir > 0 ? changes.find((c) => c > y) : [...changes].reverse().find((c) => c < y);
    setYear(next ?? (dir > 0 ? years[1] : years[0]));
  }

  function togglePlay() {
    playing = !playing;
    clearInterval(timer);
    if (!playing) return;
    if (app.year >= years[1]) setYear(years[0]);
    let carry = 0;
    timer = setInterval(() => {
      carry += speed / 20;
      const step = Math.floor(carry);
      if (step < 1) return;
      carry -= step;
      setYear(app.year + step);
      if (app.year >= years[1]) {
        playing = false;
        clearInterval(timer);
      }
    }, 50);
  }

  function cycleSpeed() {
    speed = speed === 10 ? 50 : speed === 50 ? 200 : 10;
  }

  function startEdit() {
    draft = String(app.year);
    editing = true;
  }
  function commit() {
    const v = parseInt(draft, 10);
    if (Number.isFinite(v)) setYear(v);
    editing = false;
  }

  $effect(() => () => clearInterval(timer));
</script>

<div class="timebar">
  <button class="btn ghost ic" onclick={togglePlay} aria-label={playing ? 'Pause' : 'Play history'}>
    <Icon name={playing ? 'pause' : 'play'} />
  </button>
  <button class="btn ghost speed" onclick={cycleSpeed} aria-label="Playback speed">{speed}<small>yr/s</small></button>

  {#if editing}
    <!-- svelte-ignore a11y_autofocus -->
    <input class="field yearedit" type="number" bind:value={draft} autofocus onblur={commit} onkeydown={(e) => e.key === 'Enter' && commit()} />
  {:else}
    <button class="year" onclick={startEdit} aria-label="Type a year">
      <span class="label">Year</span>
      <strong>{app.year}</strong>
    </button>
  {/if}

  <button class="btn ghost ic hide-s" onclick={() => jump(-1)} aria-label="Previous change"><Icon name="prev" /></button>
  <button class="btn ghost ic" onclick={() => setYear(app.year - 1)} aria-label="One year back"><Icon name="minus" /></button>

  <div class="track">
    <div class="ticks">
      {#each ticks as t}<i style="left:{t}%"></i>{/each}
    </div>
    <input type="range" min={years[0]} max={years[1]} step="1" value={app.year} oninput={(e) => setYear(+e.currentTarget.value)} aria-label="Year" />
    <div class="ends"><span>{years[0]}</span><span>{years[1]}</span></div>
  </div>

  <button class="btn ghost ic" onclick={() => setYear(app.year + 1)} aria-label="One year forward"><Icon name="plus" /></button>
  <button class="btn ghost ic hide-s" onclick={() => jump(1)} aria-label="Next change"><Icon name="next" /></button>
</div>

<style>
  .timebar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    padding: 6px 10px calc(6px + var(--safe-b));
    background: var(--paper);
    border-top: 1px solid var(--line);
    display: flex;
    align-items: center;
    gap: 2px;
    z-index: 10;
    box-shadow: 0 -4px 16px rgba(20, 30, 40, 0.18);
  }
  .ic {
    padding: 0;
    width: 44px;
  }
  .speed {
    padding: 0 6px;
    min-width: 50px;
    flex-direction: column;
    gap: 0;
    line-height: 1;
    font-size: 15px;
  }
  .speed small {
    font-size: 10px;
    color: var(--muted);
    font-weight: 600;
  }
  .year {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 84px;
    min-height: 48px;
    justify-content: center;
    border-radius: 12px;
    background: var(--paper-2);
    border: 1px solid var(--line);
    margin: 0 4px;
    line-height: 1.05;
  }
  .year strong {
    font-family: var(--serif);
    font-size: 24px;
    font-variant-numeric: tabular-nums;
  }
  .year .label {
    font-size: 9px;
  }
  .yearedit {
    width: 92px;
    margin: 0 4px;
    font-size: 20px;
    text-align: center;
  }
  .track {
    position: relative;
    flex: 1;
    min-width: 60px;
    margin: 0 6px;
  }
  .ticks {
    position: absolute;
    left: 14px;
    right: 14px;
    top: 4px;
    height: 10px;
    pointer-events: none;
  }
  .ticks i {
    position: absolute;
    top: 0;
    width: 2px;
    height: 9px;
    margin-left: -1px;
    background: var(--warm);
    border-radius: 1px;
    opacity: 0.8;
  }
  .ends {
    position: absolute;
    left: 2px;
    right: 2px;
    bottom: -3px;
    display: flex;
    justify-content: space-between;
    font-size: 10px;
    color: var(--muted);
    pointer-events: none;
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 640px) {
    .hide-s,
    .speed {
      display: none;
    }
    .year {
      min-width: 68px;
    }
    .year strong {
      font-size: 20px;
    }
  }
</style>
