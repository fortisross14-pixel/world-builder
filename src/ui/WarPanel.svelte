<script lang="ts">
  import { tick } from 'svelte';
  import { evalStep } from '../core/timeline';
  import { warActive, warById, warGains, warTally } from '../core/wars';
  import { app, deleteWar, drawCampaign, select, session, setYear, warLand } from '../state.svelte';
  import Icon from './Icon.svelte';

  let { id }: { id: number } = $props();
  let mode = $state<null | 'campaign' | 'delete'>(null);
  let winner = $state<'attackers' | 'defenders'>('attackers');
  let count = $state(3);
  let battles = $state(2);
  let body = $state<HTMLDivElement>();

  // The delete choices open at the very bottom: bring them into view.
  $effect(() => {
    if (mode === 'delete') tick().then(() => body && (body.scrollTop = body.scrollHeight));
  });

  const d = $derived.by(() => {
    app.rev;
    const year = app.year;
    const w = session.world;
    const x = w && warById(w, id);
    if (!w || !x) return null;
    const gains = warGains(w, id);
    const tally = warTally(gains);
    const side = (ids: number[]) =>
      ids.map((cid) => {
        const c = w.countries.find((q) => q.id === cid);
        return { id: cid, name: c ? (evalStep(c.name, Math.max(x.start, c.lifespan.from)) ?? '') : '?', color: c?.color ?? '#ccc', net: tally.get(cid) ?? 0 };
      });
    const attackers = side(x.attackers),
      defenders = side(x.defenders);
    const label = (s: typeof attackers) => (s.length > 1 ? `${s[0].name} +${s.length - 1}` : (s[0]?.name ?? '?'));
    const land = warLand(id);
    return {
      x,
      attackers,
      defenders,
      labels: { attackers: label(attackers), defenders: label(defenders) },
      land,
      gains: gains.length,
      drawn: gains.filter((g) => g.generated).length,
      battles: w.events.filter((e) => e.war === id).sort((a, b) => a.year - b.year),
      when: year < x.start ? `starts in ${x.start - year} yr${x.start - year === 1 ? '' : 's'}` : warActive(x, year) ? 'being fought now' : `ended ${year - x.end!} yr${year - x.end! === 1 ? '' : 's'} ago`,
      length: x.end === undefined ? 'no end set' : x.end === x.start ? 'one year' : `${x.end - x.start + 1} years`,
    };
  });
  const most = $derived(d ? Math.max(1, winner === 'attackers' ? d.land.defenders : d.land.attackers) : 1);

  function startCampaign() {
    if (!d) return;
    count = Math.max(1, Math.min(3, winner === 'attackers' ? d.land.defenders : d.land.attackers));
    mode = 'campaign';
  }
  function draw() {
    if (!d) return;
    const n = drawCampaign(id, winner, Math.min(count, most), battles);
    mode = null;
    // Show the outcome: jump to the war's last year.
    if (n) setYear(d.x.end ?? d.x.start + 4);
  }
  function addBattle() {
    if (!d) return;
    if (app.year < d.x.start) setYear(d.x.start);
    else if (d.x.end !== undefined && app.year > d.x.end) setYear(d.x.end);
    app.placing = { war: id };
  }
</script>

{#if d}
  <div class="pb">
    <div class="head">
      <div class="grow">
        <div class="crumbs"><span class="label">⚔️ War</span></div>
        <button class="title" onclick={() => (app.sheet = { kind: 'war', id })}>
          <h2>{d.x.name}</h2>
          <Icon name="edit" size={18} />
        </button>
      </div>
      <button class="btn ghost" onclick={() => select(null)} aria-label="Close"><Icon name="close" /></button>
    </div>
    <div class="body" bind:this={body}>
      {#if mode === 'campaign'}
        <div class="editor">
          <div class="label">Who wins</div>
          <div class="row wrap">
            {#each ['attackers', 'defenders'] as const as s}
              <button
                class="chip"
                class:on={winner === s}
                onclick={() => {
                  winner = s;
                  count = Math.min(count, Math.max(1, s === 'attackers' ? d!.land.defenders : d!.land.attackers));
                }}>{d.labels[s]}</button
              >
            {/each}
          </div>
          <label>
            <span class="label">Provinces taken: <b>{Math.min(count, most)}</b> of {most}</span>
            <input type="range" min="1" max={most} step="1" bind:value={count} aria-label="Provinces taken" />
          </label>
          <div class="label">Battles</div>
          <div class="row wrap">
            {#each [0, 1, 2, 3, 5] as b}
              <button class="chip" class:on={battles === b} onclick={() => (battles = b)}>{b === 0 ? 'None' : b}</button>
            {/each}
          </div>
          {#if d.drawn}<div class="line">Replaces the campaign drawn before</div>{/if}
          <div class="row">
            <button class="btn primary grow" onclick={draw}>Draw it</button>
            <button class="btn ghost" onclick={() => (mode = null)}>Cancel</button>
          </div>
        </div>
      {:else}
        {#if d.x.summary}<div class="summary">{d.x.summary}</div>{/if}
        <div class="two">
          <button class="card tap" onclick={() => setYear(d!.x.start)}>
            <div class="label">When</div>
            <div class="headline num">{d.x.start}{d.x.end === undefined ? ' –' : d.x.end !== d.x.start ? ` – ${d.x.end}` : ''}</div>
            <div class="line">{d.when}</div>
          </button>
          <div class="card">
            <div class="label">Land</div>
            <div class="headline num">{d.gains} province{d.gains === 1 ? '' : 's'}</div>
            <div class="line">changed hands</div>
          </div>
        </div>

        <div class="card">
          {#each [['Attackers', d.attackers], ['Defenders', d.defenders]] as const as [word, side]}
            <div class="label">{word}</div>
            <div class="row wrap chips">
              {#each side as c (c.id)}
                <button class="chip" onclick={() => select({ type: 'country', id: c.id })}>
                  <span class="dot" style="background:{c.color}"></span>{c.name}{#if c.net}<small class:up={c.net > 0} class:down={c.net < 0}>{c.net > 0 ? '+' : '−'}{Math.abs(c.net)}</small>{/if}
                </button>
              {/each}
            </div>
          {/each}
        </div>

        <button class="btn primary" onclick={startCampaign}>{d.drawn ? 'Draw the campaign again…' : 'Draw the campaign…'}</button>
        <div class="line hint">Land you take from the enemy by hand counts too.</div>

        <div class="card">
          <div class="label">Battles</div>
          <div class="rowlist">
            {#each d.battles as b (b.id)}
              <div class="r">
                <button class="go" onclick={() => select({ type: 'event', id: b.id })}><span class="yr">{b.year}</span><span class="t">{b.title}</span></button>
              </div>
            {/each}
          </div>
          <button class="btn wide" onclick={addBattle}><Icon name="plus" size={18} /> Battle: tap the place</button>
        </div>

        {#if mode === 'delete'}
          <div class="editor">
            <button class="btn danger" onclick={() => deleteWar(id, false)}>Delete the war{d.gains ? ', keep the borders' : ''}</button>
            {#if d.gains}<button class="btn danger" onclick={() => deleteWar(id, true)}>Delete and undo its conquests</button>{/if}
            <button class="btn" onclick={() => (mode = null)}>Keep</button>
          </div>
        {:else}
          <button class="btn ghost danger" onclick={() => (mode = 'delete')}><Icon name="trash" size={18} /> Delete war</button>
        {/if}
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
  .chips {
    margin: 4px 0 6px;
  }
  .chip {
    min-height: 36px;
    font-size: 13px;
  }
  .chip small {
    font-weight: 700;
  }
  .up {
    color: #2f7d4f;
  }
  .down {
    color: var(--danger);
  }
  .chip.on .up,
  .chip.on .down {
    color: inherit;
  }
  .hint {
    white-space: normal;
    padding: 0 4px;
    margin-top: -4px;
  }
  .wide {
    margin-top: 6px;
  }
  label {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .label b {
    color: var(--ink);
  }
</style>
