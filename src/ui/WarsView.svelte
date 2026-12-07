<script lang="ts">
  import { evalStep } from '../core/timeline';
  import { sideOf, warActive, warsOf } from '../core/wars';
  import { app, select, session } from '../state.svelte';
  import Icon from './Icon.svelte';

  /** The wars of one country, and a way to start a new one. */
  let { countryId, onclose }: { countryId: number; onclose: () => void } = $props();

  const wars = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    if (!w) return [];
    return warsOf(w, countryId).map((x) => {
      const foes = (sideOf(x, countryId) === 'attackers' ? x.defenders : x.attackers).map((cid) => {
        const c = w.countries.find((q) => q.id === cid);
        return c ? (evalStep(c.name, Math.max(x.start, c.lifespan.from)) ?? '') : '?';
      });
      return { id: x.id, name: x.name, years: x.end === undefined ? `${x.start}–` : x.end === x.start ? `${x.start}` : `${x.start}–${x.end}`, now: warActive(x, year), foes: foes.length > 2 ? `${foes[0]} +${foes.length - 1}` : foes.join(', ') };
    });
  });
</script>

<div class="subview">
  <button class="backlink" onclick={onclose}><Icon name="back" size={18} /> Wars</button>
  <button class="btn primary" onclick={() => (app.sheet = { kind: 'war', attackers: [countryId] })}><Icon name="plus" size={18} /> War in {app.year}</button>
  <div class="xcard">
    <div class="label">{wars.length ? `${wars.length} war${wars.length === 1 ? '' : 's'}` : 'No wars yet'}</div>
    <div class="rowlist">
      {#each wars as x (x.id)}
        <div class="r" class:now={x.now}>
          <button class="go" onclick={() => select({ type: 'war', id: x.id })}>
            <span class="yr">{x.years}</span>
            <span class="t">{x.name}</span>
          </button>
        </div>
      {/each}
    </div>
  </div>
</div>
