<script lang="ts">
  import { tick } from 'svelte';
  import { entriesFor, type Entry, type EntryKind } from '../core/chronicle';
  import type { TargetRef } from '../core/model';
  import { app, getChronicle, jumpTo, nameOfTarget, select, setYear } from '../state.svelte';
  import Icon from './Icon.svelte';

  /** The story so far, as a list you can read through. `scope` narrows it to one place. */
  let { scope, onclose }: { scope?: TargetRef; onclose: () => void } = $props();

  type Filter = 'all' | EntryKind;
  let filter = $state<Filter>('all');
  let list = $state<HTMLDivElement>();
  const filters: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'event', label: 'Events' },
    { id: 'war', label: 'Wars' },
    { id: 'people', label: 'People' },
    { id: 'border', label: 'Borders' },
    { id: 'city', label: 'Cities' },
    { id: 'faith', label: 'Faith & culture' },
    { id: 'name', label: 'Names' },
  ];

  const all = $derived.by(() => {
    app.rev;
    const e = getChronicle();
    return scope ? entriesFor(e, scope) : e;
  });
  const counts = $derived.by(() => {
    const c = new Map<string, number>();
    for (const e of all) c.set(e.kind, (c.get(e.kind) ?? 0) + 1);
    return c;
  });
  const rows = $derived(filter === 'all' ? all : all.filter((e) => e.kind === filter));
  /** The first entry after the year on screen: the list opens there, with "now" marked. */
  const nowAt = $derived(rows.findIndex((e) => e.year > app.year));
  const title = $derived(scope ? `History of ${nameOfTarget(scope)}` : 'Chronicle');

  $effect(() => {
    filter;
    tick().then(() => list?.querySelector('.now')?.scrollIntoView({ block: 'center' }));
  });

  function open(e: Entry) {
    if (e.open) jumpTo(e.open, e.year);
    else {
      setYear(e.year);
      select(null);
    }
    onclose();
  }
  function addEvent() {
    if (scope) select(scope);
    app.sheet = { kind: 'event' };
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="dialog sheet">
    <div class="head">
      <h2>{title}</h2>
      <button class="btn ghost" onclick={onclose} aria-label="Close"><Icon name="close" /></button>
    </div>
    <div class="row wrap filters">
      {#each filters as f}
        {#if f.id === 'all' || counts.get(f.id)}
          <button class="chip" class:on={filter === f.id} onclick={() => (filter = f.id)}>{f.label}<small>{f.id === 'all' ? all.length : counts.get(f.id)}</small></button>
        {/if}
      {/each}
    </div>

    <div class="list" bind:this={list}>
      {#each rows as e, i (i)}
        {#if i === nowAt}<div class="now"><span>You are in {app.year}</span></div>{/if}
        <button class="entry" class:past={e.year <= app.year} onclick={() => open(e)}>
          <span class="yr num">{e.year}{#if e.end !== undefined}<small>–{e.end}</small>{/if}</span>
          <span class="ic">{e.icon}</span>
          <span class="grow txt">
            <strong>{e.title}</strong>
            {#if e.line}<span class="muted">{e.line}</span>{/if}
          </span>
        </button>
      {/each}
      {#if nowAt < 0 && rows.length}<div class="now"><span>You are in {app.year}</span></div>{/if}
      {#if !rows.length}
        <div class="empty">
          <strong>Nothing written yet</strong>
          <span class="muted">Add an event, move a border or found a city, and it shows up here.</span>
        </div>
      {/if}
    </div>

    <div class="row foot">
      {#if scope}<button class="btn" onclick={() => (app.sheet = { kind: 'chronicle' })}>Whole world</button>{/if}
      <div class="grow"></div>
      <button class="btn primary" onclick={addEvent}><Icon name="plus" size={18} /> Event in {app.year}</button>
    </div>
  </div>
</div>

<style>
  .sheet {
    width: 620px;
    padding: 16px 16px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-height: min(86vh, 760px);
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .filters .chip {
    min-height: 36px;
    font-size: 13px;
  }
  .filters small {
    margin-left: 6px;
    opacity: 0.65;
  }
  .list {
    flex: 1;
    min-height: 160px;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: #fff;
  }
  .entry {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    width: 100%;
    min-height: 52px;
    padding: 9px 12px;
    text-align: left;
    border-bottom: 1px solid var(--line);
    opacity: 0.62;
  }
  .entry.past {
    opacity: 1;
  }
  .yr {
    width: 58px;
    flex: none;
    font-weight: 700;
    font-family: var(--serif);
    font-size: 16px;
    line-height: 1.25;
  }
  .yr small {
    display: block;
    font-weight: 500;
    font-size: 12px;
    color: var(--muted);
  }
  .ic {
    width: 24px;
    flex: none;
    text-align: center;
    font-size: 17px;
    line-height: 1.2;
  }
  .txt {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }
  .txt strong {
    font-size: 15px;
    line-height: 1.25;
  }
  .txt .muted {
    font-size: 13px;
    line-height: 1.3;
  }
  .now {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 12px;
    background: #e6f0f3;
    color: var(--accent);
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    border-bottom: 1px solid var(--line);
  }
  .empty {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 28px 18px;
    text-align: center;
  }
  @media (max-width: 640px) {
    .sheet {
      padding: 12px;
      max-height: 88vh;
    }
    .yr {
      width: 50px;
    }
  }
</style>
