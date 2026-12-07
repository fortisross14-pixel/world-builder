<script lang="ts">
  import { provinceById, traitAt, type TraitKind } from '../core/political';
  import { groupShares, roundShares, sharesAt } from '../core/shares';
  import { STYLES } from '../gen/names';
  import { app, blendSelected, clearMadeUpMinorities, createTrait, removeMinorityKey, removeTraitKey, session, setMinority, setTrait, setYear, suggestTraitName } from '../state.svelte';
  import Icon from './Icon.svelte';

  /** Who lives in some provinces: the main culture or religion from the current year on, and the minorities beside it. */
  let { kind, ids, onclose }: { kind: TraitKind; ids: number[]; onclose: () => void } = $props();

  let creating = $state(false);
  let adding = $state(false);
  let addPct = $state(10);
  let draft = $state('');
  let style = $state(STYLES[0].id);
  /** Years the change takes to spread (0 = at once). */
  let span = $state(0);
  /** Percent of the people who keep the old culture / religion when the main one changes. */
  let keep = $state(0);
  /** Slider positions while a finger is still on them. */
  let live = $state<Record<number, number>>({});

  const word = $derived(kind === 'culture' ? 'culture' : 'religion');
  const data = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    if (!w) return null;
    const set = new Set(ids);
    const count = new Map<number, number>();
    const mine = new Map<number | undefined, number>();
    const chosen = w.provinces.filter((p) => set.has(p.id));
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
    const raw = single ? sharesAt(single, kind, year).map((s) => ({ id: s.id, pct: s.pct, main: s.main })) : groupShares(w, chosen, kind, year).list.map((s, i) => ({ id: s.id, pct: s.pct, main: i === 0 }));
    const mix = roundShares(raw)
      .filter((s) => s.main || s.show > 0)
      .map((s) => ({ ...s, name: s.id === null ? 'No religion' : (names.get(s.id)?.name ?? '?'), color: s.id === null ? '#ddd' : (names.get(s.id)?.color ?? '#ddd') }));
    const figures = single
      ? single.minorities
          .filter((m) => m.kind === kind)
          .flatMap((m) => m.share.map((k) => ({ id: m.id, y: k.y, v: k.v, name: names.get(m.id)?.name ?? '?', color: names.get(m.id)?.color })))
          .sort((a, b) => a.y - b.y || a.name.localeCompare(b.name))
      : [];
    const madeUp = chosen.reduce((n, p) => n + p.minorities.filter((m) => m.kind === kind && m.share.every((k) => k.o === 'g')).length, 0);
    const main = mine.size === 1 ? [...mine.keys()][0] : -1;
    return { list, current: main, history, single, mix, figures, madeUp, localStyle: w.cultures.find((c) => c.id === (single ? traitAt(single, 'culture', year) : undefined))?.style };
  });
  const maxSpan = $derived((session.world?.meta.years[1] ?? 0) - app.year);
  const speeds = $derived([0, 50, 100, 200].filter((s) => s === 0 || s <= maxSpan));
  const all = $derived(ids.length === 1 ? '' : ` in all ${ids.length}`);

  function choose(id: number | null) {
    setTrait(kind, ids, id, span, keep);
    onclose();
  }
  function startCreate() {
    style = data?.localStyle ?? session.world?.cultures[0]?.style ?? STYLES[0].id;
    draft = suggestTraitName(kind, style);
    creating = true;
  }
  function create() {
    const id = createTrait(kind, draft, kind === 'culture' ? style : undefined);
    if (adding) setMinority(kind, ids, id, addPct);
    else setTrait(kind, ids, id, span, keep);
    if (adding) {
      adding = false;
      creating = false;
    } else onclose();
  }
  function addMinority(id: number) {
    setMinority(kind, ids, id, addPct);
    adding = false;
  }
  function slide(id: number, v: number) {
    delete live[id];
    setMinority(kind, ids, id, v);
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
        <button class="btn primary grow" onclick={create}>{adding ? `Create as a ${addPct}% minority` : `Create and set from ${app.year}`}</button>
        <button class="btn ghost" onclick={() => (creating = false)}>Back</button>
      </div>
    {:else if adding}
      <div class="label">New minority{all} from {app.year}</div>
      <div class="row wrap">
        {#each [5, 10, 20, 30] as n}
          <button class="chip" class:on={addPct === n} onclick={() => (addPct = n)}>{n}%</button>
        {/each}
      </div>
      <div class="picklist">
        <button class="item strong" onclick={startCreate}><Icon name="plus" size={18} /> New {word}</button>
        {#each data.list.filter((t) => t.id !== data!.current) as t (t.id)}
          <button class="item" onclick={() => addMinority(t.id)}>
            <span class="dot" style="background:{t.color}"></span>
            <span class="grow">{t.name}</span>
            <span class="muted small">{addPct}%</span>
          </button>
        {/each}
      </div>
      <button class="btn ghost" onclick={() => (adding = false)}>Back</button>
    {:else}
      <div class="label">{ids.length === 1 ? 'Mix' : `Mix of all ${ids.length}`} in {app.year}</div>
      {#if data.mix.length}
        <div class="bar" aria-hidden="true">
          {#each data.mix as s (s.id)}<span style="flex:{Math.max(s.pct, 1.5)};background:{s.color}"></span>{/each}
        </div>
        <div class="mix">
          {#each data.mix as s (s.id)}
            <div class="mrow">
              <span class="dot" style="background:{s.color}"></span>
              <span class="grow tl clip">{s.name}</span>
              {#if data.single && !s.main && s.id !== null}
                <input
                  type="range"
                  min="0"
                  max="50"
                  step="1"
                  value={live[s.id] ?? s.show}
                  aria-label={`${s.name} percent`}
                  oninput={(e) => (live[s.id!] = +e.currentTarget.value)}
                  onchange={(e) => slide(s.id!, +e.currentTarget.value)}
                />
              {/if}
              <strong class="pct">{s.id !== null && live[s.id] !== undefined ? live[s.id] : s.show}%</strong>
            </div>
          {/each}
        </div>
      {:else}
        <div class="line">No religion here yet.</div>
      {/if}
      <div class="row wrap">
        <button class="btn small grow" onclick={() => (adding = true)}><Icon name="plus" size={16} /> Minority</button>
        <button class="btn small grow" onclick={() => blendSelected(kind, ids)}>Mix with neighbours</button>
        {#if data.madeUp}
          <button class="btn small ghost" onclick={() => clearMadeUpMinorities(kind, ids)}>Clear made-up ({data.madeUp})</button>
        {/if}
      </div>

      <div class="label sep">Main {word} from {app.year}</div>
      {#if ids.length > 2 && speeds.length > 1}
        <div class="row wrap">
          {#each speeds as s}
            <button class="chip" class:on={span === s} onclick={() => (span = s)}>{s === 0 ? 'At once' : `Spreads over ${s} yrs`}</button>
          {/each}
        </div>
      {/if}
      <div class="row wrap">
        {#each [0, 10, 25, 40] as n}
          <button class="chip" class:on={keep === n} onclick={() => (keep = n)}>{n === 0 ? 'Old one goes' : `${n}% stay`}</button>
        {/each}
      </div>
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
      {#if data.figures.length}
        <div class="label">Minority figures</div>
        <div class="hist">
          {#each data.figures as h (h.id + ':' + h.y)}
            <div class="hrow">
              <button class="grow row" onclick={() => setYear(h.y)}>
                <strong class="yr">{h.y}</strong>
                <span class="dot" style="background:{h.color ?? '#eee'}"></span>
                <span class="grow tl clip">{h.name}</span>
                <strong class="pct">{Math.round(h.v)}%</strong>
              </button>
              <button class="btn ghost small" onclick={() => removeMinorityKey(data!.single!.id, kind, h.id, h.y)} aria-label={`Remove the ${h.name} figure of ${h.y}`}><Icon name="close" size={16} /></button>
            </div>
          {/each}
        </div>
        <div class="line">Between two figures the share moves in a straight line.</div>
      {/if}
      <button class="btn ghost" onclick={onclose}>Done</button>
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
  .sep {
    margin-top: 6px;
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }
  .bar {
    display: flex;
    height: 14px;
    border-radius: 7px;
    overflow: hidden;
    border: 1px solid var(--line);
  }
  .mix {
    display: flex;
    flex-direction: column;
  }
  .mrow {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
  }
  .mrow input[type='range'] {
    flex: 1.4;
    min-width: 90px;
    height: 32px;
    accent-color: var(--accent);
  }
  .pct {
    min-width: 42px;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }
  .clip {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
