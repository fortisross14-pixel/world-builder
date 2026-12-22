<script lang="ts">
  import { ui } from '../state.svelte';
  import type { Game } from '../game';
  let { game }: { game: Game } = $props();
  const tabs = [['tome', 'Tomes'], ['prayers', 'Prayers'], ['faith', 'Faith'], ['soul', 'Nature'], ['realms', 'Realms'], ['goals', 'Goals'], ['legend', 'Legend'], ['chronicle', 'Story'], ['settings', 'Settings']] as const;
</script>
<nav aria-label="Pages">{#each tabs as [k, n]}<button class={[ui.panel === k && 'on']} aria-current={ui.panel === k ? 'page' : undefined} onclick={() => { if (ui.panel !== k) game.open(k); }}>{n}</button>{/each}</nav>
<style>
  nav { display: flex; gap: 2px; margin: 0 44px 18px -10px; overflow-x: auto; border-bottom: 1px solid var(--line); scrollbar-width: none; } button { min-height: 44px; padding: 4px 12px 8px; font-weight: 700; color: var(--soft); white-space: nowrap; border-bottom: 4px solid transparent; } button:hover { color: var(--ink); } .on { color: var(--ink); border-color: var(--sea); }
</style>
