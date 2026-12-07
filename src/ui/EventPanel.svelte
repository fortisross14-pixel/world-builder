<script lang="ts">
  import { eventKind } from '../core/model';
  import { kindInfo, kindOf, personById, personLabel } from '../core/people';
  import { warById } from '../core/wars';
  import { app, deleteEvent, nameOfTarget, select, session, setYear } from '../state.svelte';
  import Icon from './Icon.svelte';

  let { id }: { id: number } = $props();
  let confirmDelete = $state(false);

  const d = $derived.by(() => {
    app.rev;
    const year = app.year;
    const e = session.world?.events.find((x) => x.id === id);
    if (!e) return null;
    const end = e.end ?? e.year;
    const when = year < e.year ? `in ${e.year - year} year${e.year - year === 1 ? '' : 's'}` : year <= end ? 'happening now' : `${year - end} year${year - end === 1 ? '' : 's'} ago`;
    return {
      e,
      kind: eventKind(e.type),
      war: warById(session.world!, e.war),
      when,
      targets: e.targets.map((t) => ({ t, name: nameOfTarget(t, e.year) })),
      people: (e.people ?? []).map((pid) => personById(session.world!, pid)).filter((p) => !!p).map((p) => ({ id: p.id, label: personLabel(p), icon: kindInfo(kindOf(session.world!, p)).icon })),
      effect: e.pct ? `${e.pct > 0 ? '+' : '−'}${Math.abs(e.pct)}%` : 'None',
      effectLine: !e.pct ? 'the numbers stay as they are' : e.recovery > 0 ? `${e.pct < 0 ? 'recovers' : 'fades'} by ${end + e.recovery}` : 'for good',
    };
  });
</script>

{#if d}
  <div class="pb">
    <div class="head">
      <div class="grow">
        <div class="crumbs"><span class="label">{d.kind.icon} {d.kind.label}</span></div>
        <button class="title" onclick={() => (app.sheet = { kind: 'event', id })}>
          <h2>{d.e.title}</h2>
          <Icon name="edit" size={18} />
        </button>
      </div>
      <button class="btn ghost" onclick={() => select(null)} aria-label="Close"><Icon name="close" /></button>
    </div>
    <div class="body">
      {#if d.e.summary}<div class="summary">{d.e.summary}</div>{/if}
      <div class="two">
        <button class="card tap" onclick={() => setYear(d!.e.year)}>
          <div class="label">When</div>
          <div class="headline num">{d.e.year}{d.e.end !== undefined ? ` – ${d.e.end}` : ''}</div>
          <div class="line">{d.when}{app.year === d.e.year ? '' : ' · tap to go'}</div>
        </button>
        <div class="card">
          <div class="label">People</div>
          <div class="headline num" class:down={d.e.pct < 0} class:up={d.e.pct > 0}>{d.effect}</div>
          <div class="line">{d.effectLine}</div>
        </div>
      </div>
      <div class="card">
        <div class="label">Where</div>
        <div class="row wrap chips">
          {#each d.targets.slice(0, 12) as x (x.t.type + x.t.id)}
            <button class="chip" onclick={() => select(x.t)}>{x.name}</button>
          {/each}
          {#if d.targets.length > 12}<span class="chip">+{d.targets.length - 12} more</span>{/if}
          {#if !d.targets.length}<span class="line strong">The whole world</span>{/if}
        </div>
      </div>
      {#if d.people.length}
        <div class="card">
          <div class="label">People in it</div>
          <div class="row wrap chips">
            {#each d.people as p (p.id)}
              <button class="chip" onclick={() => select({ type: 'person', id: p.id })}>{p.icon} {p.label}</button>
            {/each}
          </div>
        </div>
      {/if}
      {#if d.war}
        <button class="card tap" onclick={() => select({ type: 'war', id: d!.war!.id })}>
          <div class="label">Part of</div>
          <div class="line strong">⚔️ {d.war.name}</div>
        </button>
      {/if}
      <button class="btn primary" onclick={() => (app.sheet = { kind: 'event', id })}><Icon name="edit" size={18} /> Change</button>
      {#if confirmDelete}
        <div class="row">
          <button class="btn grow" onclick={() => (confirmDelete = false)}>Keep</button>
          <button class="btn danger grow" onclick={() => deleteEvent(id)}>Delete</button>
        </div>
      {:else}
        <button class="btn ghost danger" onclick={() => (confirmDelete = true)}><Icon name="trash" size={18} /> Delete event</button>
      {/if}
    </div>
  </div>
{/if}

<style>
  .summary {
    font-family: var(--serif);
    font-size: 16px;
    line-height: 1.35;
    padding: 2px 4px;
  }
  .down {
    color: var(--danger);
  }
  .up {
    color: #2f7d4f;
  }
  .chips {
    margin-top: 4px;
  }
  .chip {
    min-height: 36px;
    font-size: 13px;
  }
  .line.strong {
    color: var(--ink);
    font-size: 14px;
  }
</style>
