<script lang="ts">
  import { traitAt, type TraitKind } from '../core/political';
  import { mulberry32 } from '../core/rng';
  import { sampleYears, traitSeries } from '../core/series';
  import { followersAt, sharesAt } from '../core/shares';
  import { makeName, STYLES } from '../gen/names';
  import { COLORS } from '../gen/world';
  import { app, deleteTrait, editTrait, select, session, setMode, setYear, suggestTraitName } from '../state.svelte';
  import Chart from './Chart.svelte';
  import { fmt, trend } from './format';
  import Icon from './Icon.svelte';

  /** Panel for one culture or one religion. */
  let { kind, id }: { kind: TraitKind; id: number } = $props();

  type Mode = null | 'name' | 'colour' | 'style';
  let mode = $state<Mode>(null);
  let draft = $state('');
  let confirmDelete = $state(false);
  let body = $state<HTMLElement>();
  $effect(() => {
    mode;
    if (body) body.scrollTop = 0;
  });

  const d = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    const r = session.renderer;
    if (!w) return null;
    const t = (kind === 'culture' ? w.cultures : w.religions).find((x) => x.id === id);
    if (!t) return null;
    const mine = w.provinces.filter((p) => traitAt(p, kind, year) === id);
    let land = 0;
    for (const p of mine) land += r?.topo.provinces.get(p.id)?.area ?? 0;
    // People are counted wherever they live: where this is the main one, and where it is a minority.
    const total = followersAt(w, kind, id, year);
    const known = total !== undefined;
    const people = total ?? 0;
    const minor = w.provinces.filter((p) => p.minorities.length && sharesAt(p, kind, year).some((s) => !s.main && s.id === id)).length;
    const pts = traitSeries(w, kind, id, sampleYears(w.meta.years, [], 80));
    const before = year - 100 >= w.meta.years[0] ? traitSeries(w, kind, id, [year - 100])[0]?.[1] : undefined;
    const style = kind === 'culture' ? (t as { style?: string }).style : undefined;
    const sample = mulberry32(id * 7919 + 13);
    return {
      t,
      ids: mine.map((p) => p.id),
      minor,
      land,
      people: known ? people : undefined,
      pts,
      trend: known ? trend(people, before, 100) : '',
      style,
      styleLabel: STYLES.find((s) => s.id === style)?.label,
      examples: style ? [makeName(sample, style), makeName(sample, style)].join(', ') : '',
      range: w.meta.years,
    };
  });
  const word = $derived(kind === 'culture' ? 'Culture' : 'Religion');

  function showProvinces() {
    if (!d?.ids.length) return;
    app.tool = 'multi';
    select({ type: 'provinces', ids: d.ids });
  }
</script>

{#if d}
  <div class="pb">
    <div class="head">
      <div class="grow">
        <div class="crumbs"><span class="label">{word}</span></div>
        <button
          class="title"
          onclick={() => {
            draft = d!.t.name;
            mode = 'name';
          }}
        >
          <span class="dot big" style="background:{d.t.color}"></span>
          <h2>{d.t.name}</h2>
          <Icon name="edit" size={18} />
        </button>
      </div>
      <button class="btn ghost" onclick={() => select(null)} aria-label="Close"><Icon name="close" /></button>
    </div>

    <div class="body" bind:this={body}>
      {#if mode === 'name'}
        <div class="editor">
          <div class="row">
            <input class="field" bind:value={draft} maxlength="40" aria-label="Name" />
            <button class="btn" onclick={() => (draft = suggestTraitName(kind, d!.style))} aria-label="Random name"><Icon name="dice" /></button>
          </div>
          <div class="row">
            <button
              class="btn primary grow"
              onclick={() => {
                editTrait(kind, id, { name: draft });
                mode = null;
              }}>Save name</button
            >
            <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
          </div>
        </div>
      {:else if mode === 'colour'}
        <div class="editor">
          <div class="label">Map colour</div>
          <div class="swatches">
            {#each COLORS as col}
              <button
                class="swatch"
                class:on={d.t.color === col}
                style="background:{col}"
                aria-label={`Colour ${col}`}
                onclick={() => {
                  editTrait(kind, id, { color: col });
                  mode = null;
                }}
              ></button>
            {/each}
          </div>
          <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
        </div>
      {:else if mode === 'style'}
        <div class="editor">
          <div class="label">New names in this culture sound</div>
          <div class="picklist">
            {#each STYLES as s}
              <button
                class="item"
                class:current={d.style === s.id}
                onclick={() => {
                  editTrait(kind, id, { style: s.id });
                  mode = null;
                }}>{s.label}</button
              >
            {/each}
          </div>
          <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
        </div>
      {:else}
        <div class="card">
          <div class="label">People in {app.year}</div>
          <div class="headline num">{d.people !== undefined ? fmt(d.people) : d.ids.length ? 'Not set' : 'None'}</div>
          <div class="line">main in {d.ids.length} province{d.ids.length === 1 ? '' : 's'}{d.minor ? ` · a minority in ${d.minor}` : ''}{d.trend ? ` · ${d.trend}` : ''}</div>
          {#if d.pts.length > 1}
            <Chart lines={[{ pts: d.pts, color: d.t.color }]} year={app.year} range={d.range} height={120} ontap={setYear} />
          {/if}
        </div>

        <div class="two">
          <button class="card tap" onclick={() => (mode = 'colour')}>
            <div class="label">Map colour</div>
            <div class="headline"><span class="dot big" style="background:{d.t.color}"></span></div>
            <div class="line">tap to change</div>
          </button>
          {#if kind === 'culture'}
            <button class="card tap" onclick={() => (mode = 'style')}>
              <div class="label">Names sound</div>
              <div class="headline small">{d.styleLabel}</div>
              <div class="line">like {d.examples}</div>
            </button>
          {:else}
            <button class="card tap" onclick={() => setMode('religion')}>
              <div class="label">On the map</div>
              <div class="headline small">Religion view</div>
              <div class="line">tap to show</div>
            </button>
          {/if}
        </div>

        <button class="btn" disabled={!d.ids.length} onclick={showProvinces}>Select its {d.ids.length || ''} province{d.ids.length === 1 ? '' : 's'} in {app.year}</button>

        {#if confirmDelete}
          <div class="row">
            <button class="btn grow" onclick={() => (confirmDelete = false)}>Keep</button>
            <button class="btn danger grow" onclick={() => deleteTrait(kind, id)}>Delete from all history</button>
          </div>
        {:else}
          <button class="btn ghost danger" onclick={() => (confirmDelete = true)}><Icon name="trash" size={18} /> Delete {word.toLowerCase()}</button>
        {/if}
      {/if}
    </div>
  </div>
{/if}

<style>
  .headline.small {
    font-size: 17px;
  }
</style>
