<script lang="ts">
  import { entriesFor } from '../core/chronicle';
  import type { TargetRef } from '../core/model';
  import { app, getChronicle, jumpTo, select, setYear } from '../state.svelte';
  import Icon from './Icon.svelte';

  /** A place's story in a few lines: what happened last, what comes next, and a way to add to it. */
  let { target }: { target: TargetRef } = $props();

  const d = $derived.by(() => {
    app.rev;
    const all = entriesFor(getChronicle(), target);
    const next = all.findIndex((e) => e.year > app.year);
    const split = next < 0 ? all.length : next;
    return { total: all.length, near: [...all.slice(Math.max(0, split - 2), split), ...all.slice(split, split + 1)] };
  });
</script>

<div class="card">
  <div class="label">History</div>
  {#each d.near as e, i (i)}
    <button
      class="h"
      class:later={e.year > app.year}
      onclick={() => {
        if (e.open && (e.open.type === 'event' || e.open.type === 'war' || e.open.type === 'person')) jumpTo(e.open, e.year);
        else setYear(e.year);
      }}
    >
      <strong class="yr num">{e.year}</strong>
      <span class="ic">{e.icon}</span>
      <span class="grow t">{e.title}</span>
    </button>
  {/each}
  {#if !d.total}<div class="line">Nothing written yet</div>{/if}
  <div class="row acts">
    <button
      class="btn primary grow"
      onclick={() => {
        select(target);
        app.sheet = { kind: 'event' };
      }}><Icon name="plus" size={18} /> Event in {app.year}</button
    >
    {#if d.total > d.near.length}<button class="btn grow" onclick={() => (app.sheet = { kind: 'chronicle', scope: target })}>All {d.total}</button>{/if}
  </div>
</div>

<style>
  .card {
    background: #fff;
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .line {
    font-size: 13px;
    color: var(--muted);
  }
  .h:last-of-type {
    border-bottom: 0;
  }
  .h {
    display: flex;
    align-items: baseline;
    gap: 8px;
    width: 100%;
    min-height: 38px;
    padding: 4px 0;
    text-align: left;
    border-bottom: 1px solid var(--line);
  }
  .h.later {
    opacity: 0.6;
  }
  .yr {
    width: 44px;
    flex: none;
  }
  .ic {
    width: 20px;
    flex: none;
    text-align: center;
  }
  .t {
    font-size: 14px;
    line-height: 1.25;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .acts {
    margin-top: 8px;
  }
</style>
