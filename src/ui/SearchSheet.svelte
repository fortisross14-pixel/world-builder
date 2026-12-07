<script lang="ts">
  import { alive } from '../core/model';
  import { countryById, provincesOf, settlementById } from '../core/political';
  import { searchWorld, type Hit } from '../core/search';
  import { app, focusOn, jumpTo, select, session, setMode, setYear, toast } from '../state.svelte';
  import Icon from './Icon.svelte';

  let { onclose }: { onclose: () => void } = $props();
  let query = $state('');

  const hits = $derived.by(() => {
    app.rev;
    return session.world ? searchWorld(session.world, query, app.year) : [];
  });
  const labels = { country: 'Country', province: 'Province', settlement: 'City', culture: 'Culture', religion: 'Religion', war: 'War', person: 'Person', label: 'On the map' };

  function colorOf(h: Hit): string | undefined {
    const w = session.world!;
    if (h.type === 'country') return countryById(w, h.id)?.color;
    if (h.type === 'culture') return w.cultures.find((c) => c.id === h.id)?.color;
    if (h.type === 'religion') return w.religions.find((c) => c.id === h.id)?.color;
    return undefined;
  }

  function go(h: Hit) {
    const w = session.world!;
    const r = session.renderer;
    if (h.type === 'war' || h.type === 'person' || h.type === 'label') {
      // Wars open in their first year; people where the year on screen finds them.
      jumpTo({ type: h.type, id: h.id }, h.type === 'war' ? w.wars.find((x) => x.id === h.id)?.start : undefined);
      return onclose();
    }
    // Things that do not exist in the current year: jump to when they began.
    const life = h.type === 'country' ? countryById(w, h.id)?.lifespan : h.type === 'settlement' ? settlementById(w, h.id)?.lifespan : undefined;
    if (life && !alive(life, app.year)) {
      setYear(life.from);
      toast(`Moved to ${life.from}, when ${h.name} began`);
    }
    app.tool = 'select';
    select({ type: h.type, id: h.id });
    if (r) {
      if (h.type === 'province') {
        const g = r.topo.provinces.get(h.id);
        if (g) focusOn(g.cx, g.cy, 2.4);
      } else if (h.type === 'settlement') {
        const s = settlementById(w, h.id);
        if (s) focusOn(s.x, s.y, 3);
      } else if (h.type === 'country') {
        let x = 0,
          y = 0,
          a = 0;
        for (const p of provincesOf(w, h.id, app.year)) {
          const g = r.topo.provinces.get(p.id);
          if (!g) continue;
          x += g.cx * g.area;
          y += g.cy * g.area;
          a += g.area;
        }
        if (a) focusOn(x / a, y / a, 1);
      } else setMode(h.type);
    }
    onclose();
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop top" onclick={(e) => e.target === e.currentTarget && onclose()}>
  <div class="dialog sheet">
    <div class="row">
      <Icon name="search" />
      <!-- svelte-ignore a11y_autofocus -->
      <input class="field" bind:value={query} autofocus placeholder="Find a country, province, city, person, war…" aria-label="Search" onkeydown={(e) => e.key === 'Enter' && hits[0] && go(hits[0])} />
      <button class="btn ghost" onclick={onclose} aria-label="Close"><Icon name="close" /></button>
    </div>
    {#if hits.length}
      <div class="picklist results">
        {#each hits as h (h.type + h.id)}
          <button class="item" onclick={() => go(h)}>
            {#if colorOf(h)}<span class="dot" style="background:{colorOf(h)}"></span>{:else}<span class="glyph"><Icon name={h.type === 'settlement' ? 'city' : h.type === 'war' ? 'swords' : h.type === 'person' ? 'crown' : h.type === 'label' ? 'label' : 'land'} size={16} /></span>{/if}
            <span class="grow name">{h.name}</span>
            <span class="muted small">{labels[h.type]}{h.note ? ` · ${h.note}` : ''}</span>
          </button>
        {/each}
      </div>
    {:else}
      <p class="muted hint">{query.trim() ? 'Nothing with that name.' : 'Old names work too: a city renamed in 900 is still found by its first name.'}</p>
    {/if}
  </div>
</div>

<style>
  .top {
    align-items: flex-start;
    padding-top: calc(64px + var(--safe-t));
  }
  .sheet {
    width: 560px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .results {
    max-height: min(56vh, 460px);
  }
  .name {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .small {
    font-size: 12px;
    white-space: nowrap;
  }
  .glyph {
    width: 14px;
    display: inline-flex;
    justify-content: center;
    color: var(--muted);
  }
  .hint {
    margin: 4px 6px 6px;
    font-size: 14px;
  }
</style>
