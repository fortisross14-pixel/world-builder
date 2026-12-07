<script lang="ts">
  import type { LabelKind } from '../core/model';
  import { app, deleteLabel, editLabel, select, session, suggestLabel } from '../state.svelte';
  import Icon from './Icon.svelte';

  let { id }: { id: number } = $props();
  let draft = $state('');
  let dirty = $state(false);

  const kinds: { id: LabelKind; label: string }[] = [
    { id: 'sea', label: 'Sea' },
    { id: 'lake', label: 'Lake' },
    { id: 'mountains', label: 'Mountains' },
    { id: 'forest', label: 'Forest' },
    { id: 'desert', label: 'Desert' },
    { id: 'swamp', label: 'Marsh' },
    { id: 'plain', label: 'Plain' },
    { id: 'other', label: 'Other' },
  ];
  const sizes: { id: 1 | 2 | 3; label: string }[] = [
    { id: 1, label: 'Small' },
    { id: 2, label: 'Medium' },
    { id: 3, label: 'Large' },
  ];

  const l = $derived.by(() => {
    app.rev;
    // A fresh copy each time: the stored object is changed in place, and the panel must notice.
    const found = session.world?.labels.find((x) => x.id === id);
    return found ? { ...found } : null;
  });
  $effect(() => {
    if (l && !dirty) draft = l.text;
  });

  function save() {
    if (l && draft.trim() && draft.trim() !== l.text) editLabel(id, { text: draft });
    dirty = false;
  }
</script>

{#if l}
  <div class="pb">
    <div class="head">
      <div class="grow">
        <div class="crumbs"><span class="label">Name on the map</span></div>
        <div class="title"><h2>{l.text}</h2></div>
      </div>
      <button class="btn ghost" onclick={() => select(null)} aria-label="Close"><Icon name="close" /></button>
    </div>
    <div class="body">
      <div class="editor">
        <div class="row">
          <input class="field" bind:value={draft} maxlength="40" aria-label="Name" oninput={() => (dirty = true)} onkeydown={(e) => e.key === 'Enter' && save()} />
          <button
            class="btn"
            onclick={() => {
              draft = suggestLabel(id);
              dirty = true;
            }}
            aria-label="Random name"><Icon name="dice" /></button
          >
        </div>
        {#if dirty && draft.trim() && draft.trim() !== l.text}
          <button class="btn primary" onclick={save}>Save name</button>
        {/if}
      </div>

      <div class="card">
        <div class="label">It names a</div>
        <div class="row wrap chips">
          {#each kinds as k}
            <button class="chip" class:on={l.kind === k.id} onclick={() => editLabel(id, { kind: k.id })}>{k.label}</button>
          {/each}
        </div>
      </div>

      <div class="card">
        <div class="label">Size</div>
        <div class="row chips">
          {#each sizes as s}
            <button class="chip grow" class:on={l.size === s.id} onclick={() => editLabel(id, { size: s.id })}>{s.label}</button>
          {/each}
        </div>
        <div class="line">Small names appear as you zoom in.</div>
      </div>

      <button class="btn" onclick={() => (app.movingLabel = id)}><Icon name="move" size={18} /> Move on the map</button>
      <button class="btn ghost danger" onclick={() => deleteLabel(id)}><Icon name="trash" size={18} /> Remove</button>
    </div>
  </div>
{/if}

<style>
  .chips {
    margin-top: 4px;
  }
  .chip {
    min-height: 38px;
    font-size: 13px;
    justify-content: center;
  }
</style>
