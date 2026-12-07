<script lang="ts">
  import { onMount } from 'svelte';
  import { deleteWorld, listWorlds, loadWorld, saveWorld, type WorldCard } from '../store/db';
  import { downloadWorld, worldFromJson } from '../store/file';
  import { openWorld } from '../state.svelte';
  import NewWorld from './NewWorld.svelte';

  let cards = $state<WorldCard[]>([]);
  let loaded = $state(false);
  let showNew = $state(false);
  let menuFor = $state<string | null>(null);
  let confirmDelete = $state<WorldCard | null>(null);
  let error = $state('');
  let fileInput: HTMLInputElement;

  async function refresh() {
    try {
      cards = await listWorlds();
    } catch (e) {
      error = 'This browser is blocking local storage, so worlds cannot be saved here.';
    }
    loaded = true;
  }
  onMount(refresh);

  async function open(id: string) {
    const w = await loadWorld(id);
    if (w) openWorld(w);
  }

  async function exportWorld(id: string) {
    menuFor = null;
    const w = await loadWorld(id);
    if (w) downloadWorld(w);
  }

  async function duplicate(id: string) {
    menuFor = null;
    const w = await loadWorld(id);
    if (!w) return;
    const card = cards.find((c) => c.id === id);
    w.meta = { ...w.meta, id: `w${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`, name: `${w.meta.name} (copy)` };
    await saveWorld(w, card?.thumb);
    refresh();
  }

  async function reallyDelete() {
    if (!confirmDelete) return;
    await deleteWorld(confirmDelete.id);
    confirmDelete = null;
    refresh();
  }

  async function importFile(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      const w = worldFromJson(await file.text());
      w.meta.id = `w${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
      await saveWorld(w);
      openWorld(w);
    } catch (err) {
      error = err instanceof Error ? err.message : 'Could not read that file.';
    }
    fileInput.value = '';
  }

  const ago = (t: number) => {
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return `${m} min ago`;
    if (m < 60 * 24) return `${Math.round(m / 60)} h ago`;
    return `${Math.round(m / 1440)} d ago`;
  };
</script>

<div class="screen">
  <header>
    <div>
      <h1>World Builder</h1>
      <p class="muted">Write a world's history, one year at a time.</p>
    </div>
    <div class="row">
      <button class="btn" onclick={() => fileInput.click()}>Import</button>
      <button class="btn primary" onclick={() => (showNew = true)}>＋ New world</button>
    </div>
  </header>

  {#if error}
    <button class="error" onclick={() => (error = '')}>{error} ✕</button>
  {/if}

  <div class="grid">
    {#each cards as c (c.id)}
      <div class="card">
        <button class="open" onclick={() => open(c.id)} aria-label={`Open ${c.name}`}>
          {#if c.thumb}<img src={c.thumb} alt="" />{:else}<div class="nothumb"></div>{/if}
        </button>
        <div class="info">
          <button class="grow text" onclick={() => open(c.id)}>
            <strong>{c.name}</strong>
            <span class="muted">{c.provinces} provinces · {c.countries} countries · {ago(c.updated)}</span>
          </button>
          <button class="btn ghost small" aria-label="More" onclick={() => (menuFor = menuFor === c.id ? null : c.id)}>⋯</button>
        </div>
        {#if menuFor === c.id}
          <div class="menu">
            <button class="btn ghost" onclick={() => exportWorld(c.id)}>Export file</button>
            <button class="btn ghost" onclick={() => duplicate(c.id)}>Duplicate</button>
            <button
              class="btn ghost danger"
              onclick={() => {
                confirmDelete = c;
                menuFor = null;
              }}>Delete</button
            >
          </div>
        {/if}
      </div>
    {/each}
    {#if loaded}
      <button class="card new" onclick={() => (showNew = true)}>
        <span class="plus">＋</span>
        <strong>{cards.length ? 'New world' : 'Create your first world'}</strong>
        <span class="muted">Generate a map or paint your own</span>
      </button>
    {/if}
  </div>
  <input bind:this={fileInput} type="file" accept=".json,application/json" hidden onchange={importFile} />
</div>

{#if showNew}
  <NewWorld onclose={() => (showNew = false)} />
{/if}

{#if confirmDelete}
  <div class="backdrop">
    <div class="dialog confirm">
      <h2>Delete “{confirmDelete.name}”?</h2>
      <p class="muted">This cannot be undone.</p>
      <div class="row" style="justify-content:flex-end">
        <button class="btn" onclick={() => (confirmDelete = null)}>Keep</button>
        <button class="btn primary" style="background:var(--danger);border-color:var(--danger)" onclick={reallyDelete}>Delete</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .screen {
    height: 100%;
    overflow: auto;
    background: var(--paper);
    padding: calc(20px + var(--safe-t)) 24px 40px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
    max-width: 1100px;
    margin: 0 auto 20px;
  }
  h1 {
    font-size: 30px;
  }
  header p {
    margin: 2px 0 0;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: 18px;
    max-width: 1100px;
    margin: 0 auto;
  }
  .card {
    position: relative;
    background: #fff;
    border: 1px solid var(--line);
    border-radius: var(--radius);
    overflow: hidden;
    display: flex;
    flex-direction: column;
    text-align: left;
  }
  .open {
    display: block;
    width: 100%;
    aspect-ratio: 16 / 10;
    background: #3f6f96;
  }
  .open img,
  .nothumb {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  .info {
    display: flex;
    align-items: center;
    padding: 10px 8px 10px 14px;
    gap: 6px;
  }
  .text {
    display: flex;
    flex-direction: column;
    text-align: left;
    gap: 2px;
  }
  .text strong {
    font-family: var(--serif);
    font-size: 18px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .text span {
    font-size: 13px;
  }
  .menu {
    position: absolute;
    right: 8px;
    bottom: 56px;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    z-index: 2;
  }
  .new {
    min-height: 220px;
    align-items: center;
    justify-content: center;
    gap: 4px;
    border-style: dashed;
    border-width: 2px;
    background: var(--paper-2);
    text-align: center;
    padding: 16px;
  }
  .new strong {
    font-family: var(--serif);
    font-size: 18px;
  }
  .plus {
    font-size: 40px;
    line-height: 1;
    color: var(--accent);
  }
  .error {
    display: block;
    max-width: 1100px;
    margin: 0 auto 16px;
    width: 100%;
    text-align: left;
    padding: 12px 14px;
    border-radius: 12px;
    background: #f6dcd6;
    color: var(--danger);
  }
  .confirm {
    padding: 22px;
    width: 380px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .confirm p {
    margin: 0 0 8px;
  }
</style>
