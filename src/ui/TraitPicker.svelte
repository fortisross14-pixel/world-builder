<script lang="ts">
  import { provinceById, traitAt, type TraitKind } from '../core/political';
  import { STYLES } from '../gen/names';
  import { app, createTrait, removeTraitKey, session, setTrait, setYear, suggestTraitName } from '../state.svelte';
  import Icon from './Icon.svelte';

  /** Choose the culture or religion of some provinces from the current year on. */
  let { kind, ids, onclose }: { kind: TraitKind; ids: number[]; onclose: () => void } = $props();

  let creating = $state(false);
  let draft = $state('');
  let style = $state(STYLES[0].id);
  /** Years the change takes to spread (0 = at once). */
  let span = $state(0);

  const word = $derived(kind === 'culture' ? 'culture' : 'religion');
  const data = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    if (!w) return null;
    const set = new Set(ids);
    const count = new Map<number, number>();
    const mine = new Map<number | undefined, number>();
    for (const p of w.provinces) {
      const t = traitAt(p, kind, year);
      if (t !== undefined) count.set(t, (count.get(t) ?? 0) + 1);
      if (set.has(p.id)) mine.set(t, (mine.get(t) ?? 0) + 1);
    }
    const list = (kind === 'culture' ? w.cultures : w.religions).map((t) => ({ id: t.id, name: t.name, color: t.color, n: count.get(t.id) ?? 0 })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
    const single = ids.length === 1 ? provinceById(w, ids[0]) : undefined;
    const names = new Map(list.map((t) => [t.id, t]));
    const history = single
      ? (kind === 'culture' ? single.culture : single.religion).map((k) => ({ y: k.y, name: k.v === null ? 'No religion' : (names.get(k.v)?.name ?? '?'), color: k.v === null ? '#eee' : names.get(k.v)?.color }))
      : [];
    return { list, current: mine.size === 1 ? [...mine.keys()][0] : -1, history, single, localStyle: w.cultures.find((c) => c.id === (single ? traitAt(single, 'culture', year) : undefined))?.style };
  });
  const maxSpan = $derived((session.world?.meta.years[1] ?? 0) - app.year);
  const speeds = $derived([0, 50, 100, 200].filter((s) => s === 0 || s <= maxSpan));

  function choose(id: number | null) {
    setTrait(kind, ids, id, span);
    onclose();
  }
  function startCreate() {
    style = data?.localStyle ?? session.world?.cultures[0]?.style ?? STYLES[0].id;
    draft = suggestTraitName(kind, style);
    creating = true;
  }
  function create() {
    const id = createTrait(kind, draft, kind === 'culture' ? style : undefined);
    setTrait(kind, ids, id, span);
    onclose();
  }
</script>

{#if data}
  <div class="editor">
    {#if creating}
      <div class="label">New {word}</div>
      <div class="row">
        <input class="field" bind:value={draft} maxlength="40" aria-label="Name" />
        <button class="btn" onclick={() => (draft = suggestTraitName(kind, style))} aria-label="Random name"><Icon name="dice" /></button>
      </div>
      {#if kind === 'culture'}
        <label>
          <span class="label">Its names sound</span>
          <select class="field" bind:value={style}>
            {#each STYLES as s}<option value={s.id}>{s.label}</option>{/each}
          </select>
        </label>
      {/if}
      <div class="row">
        <button class="btn primary grow" onclick={create}>Create and set from {app.year}</button>
        <button class="btn ghost" onclick={() => (creating = false)}>Back</button>
      </div>
    {:else}
      <div class="label">{kind === 'culture' ? 'Culture' : 'Religion'} from {app.year}</div>
      {#if ids.length > 2 && speeds.length > 1}
        <div class="row wrap">
          {#each speeds as s}
            <button class="chip" class:on={span === s} onclick={() => (span = s)}>{s === 0 ? 'At once' : `Spreads over ${s} yrs`}</button>
          {/each}
        </div>
      {/if}
      <div class="picklist">
        <button class="item strong" onclick={startCreate}><Icon name="plus" size={18} /> New {word}</button>
        {#if kind === 'religion'}
          <button class="item" class:current={data.current === undefined} onclick={() => choose(null)}><span class="dot" style="background:#eee"></span> No religion</button>
        {/if}
        {#each data.list as t (t.id)}
          <button class="item" class:current={data.current === t.id} onclick={() => choose(t.id)}>
            <span class="dot" style="background:{t.color}"></span>
            <span class="grow">{t.name}</span>
            <span class="muted small">{t.n || ''}</span>
          </button>
        {/each}
      </div>
      {#if data.history.length > (kind === 'culture' ? 1 : 0)}
        <div class="label">Changes over time</div>
        <div class="hist">
          {#each data.history as h, i (h.y)}
            <div class="hrow">
              <button class="grow row" onclick={() => setYear(h.y)}>
                <strong class="yr">{h.y}</strong>
                <span class="dot" style="background:{h.color ?? '#eee'}"></span>
                <span class="grow tl">{h.name}</span>
              </button>
              {#if kind === 'religion' || i > 0}
                <button class="btn ghost small" onclick={() => removeTraitKey(kind, data!.single!.id, h.y)} aria-label={`Remove the change in ${h.y}`}><Icon name="close" size={16} /></button>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
      <button class="btn ghost" onclick={onclose}>Cancel</button>
    {/if}
  </div>
{/if}

<style>
  .editor {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .small {
    font-size: 12px;
  }
  .chip {
    min-height: 36px;
    font-size: 13px;
    padding: 0 12px;
  }
  .hist {
    display: flex;
    flex-direction: column;
  }
  .hrow {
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
</style>
