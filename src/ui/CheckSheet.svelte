<script lang="ts">
  import { checkWorld, type Issue } from '../core/check';
  import { app, applyFix, jumpTo, session, setYear } from '../state.svelte';
  import Icon from './Icon.svelte';

  /** Reads the whole world and lists what contradicts itself. */
  let { onclose }: { onclose: () => void } = $props();

  type Filter = 'all' | 'problem' | 'look';
  let filter = $state<Filter>('all');

  const all = $derived.by(() => {
    app.rev;
    return session.world ? checkWorld(session.world) : [];
  });
  const problems = $derived(all.filter((i) => i.level === 'problem').length);
  const rows = $derived(filter === 'all' ? all : all.filter((i) => i.level === filter));

  function open(i: Issue) {
    if (i.open) jumpTo(i.open, i.year);
    else if (i.year !== undefined) setYear(i.year);
    onclose();
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="dialog sheet">
    <div class="head">
      <div>
        <h2>Check the world</h2>
        <div class="muted sub">
          {#if !all.length}Nothing contradicts itself{:else}{problems} contradiction{problems === 1 ? '' : 's'} · {all.length - problems} worth a look{/if}
        </div>
      </div>
      <button class="btn ghost" onclick={onclose} aria-label="Close"><Icon name="close" /></button>
    </div>
    {#if all.length}
      <div class="row wrap filters">
        <button class="chip" class:on={filter === 'all'} onclick={() => (filter = 'all')}>All<small>{all.length}</small></button>
        {#if problems}<button class="chip" class:on={filter === 'problem'} onclick={() => (filter = 'problem')}>Contradictions<small>{problems}</small></button>{/if}
        {#if all.length - problems}<button class="chip" class:on={filter === 'look'} onclick={() => (filter = 'look')}>Worth a look<small>{all.length - problems}</small></button>{/if}
      </div>
    {/if}

    <div class="list">
      {#each rows as i, n (n)}
        <div class="entry">
          <button class="main" onclick={() => open(i)}>
            <span class="ic">{i.level === 'problem' ? '⚠️' : '👀'}</span>
            <span class="grow txt">
              <strong>{i.title}</strong>
              <span class="muted">{i.line}</span>
            </span>
          </button>
          {#if i.fix}
            <button class="btn small fix" onclick={() => applyFix(i.fix!.do)}>{i.fix.label}</button>
          {/if}
        </div>
      {/each}
      {#if !rows.length}
        <div class="empty">
          <span class="big">✓</span>
          <strong>All in order</strong>
          <span class="muted">Dates, borders, rulers and wars agree with each other.</span>
        </div>
      {/if}
    </div>
    {#if rows.length}<div class="muted hint">Tap a line to go there. The button repairs it for you.</div>{/if}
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
    align-items: flex-start;
  }
  .sub {
    font-size: 13px;
    margin-top: 2px;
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
    align-items: center;
    gap: 6px;
    border-bottom: 1px solid var(--line);
    padding-right: 8px;
  }
  .main {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    flex: 1;
    min-width: 0;
    min-height: 54px;
    padding: 9px 4px 9px 12px;
    text-align: left;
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
  .fix {
    flex: none;
    white-space: nowrap;
    color: var(--accent);
    font-weight: 700;
  }
  .empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    padding: 34px 18px;
    text-align: center;
  }
  .big {
    font-size: 34px;
    color: #2f7d4f;
    line-height: 1;
  }
  .hint {
    font-size: 12px;
    text-align: center;
  }
  @media (max-width: 640px) {
    .sheet {
      padding: 12px;
      max-height: 88vh;
    }
  }
</style>
