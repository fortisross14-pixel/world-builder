<script lang="ts">
  import { app } from '../state.svelte';
  import MapScreen from './MapScreen.svelte';
  import WorldsScreen from './WorldsScreen.svelte';
</script>

{#if app.screen === 'worlds'}
  <WorldsScreen />
{:else}
  <MapScreen />
{/if}
