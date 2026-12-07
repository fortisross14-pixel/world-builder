<script lang="ts">
  const paths: Record<string, string> = {
    back: 'M15 5l-7 7 7 7',
    close: 'M6 6l12 12M18 6L6 18',
    undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
    redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3',
    more: 'M5 12h.01M12 12h.01M19 12h.01',
    select: 'M6 3l12 9-5.5 1.2L16 20l-2.6 1.2-3.4-6.6L6 18z',
    land: 'M3 19l6-11 4 6 2.5-3.5L21 19z',
    sea: 'M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0',
    play: 'M8 5l11 7-11 7z',
    pause: 'M8 5v14M16 5v14',
    prev: 'M18 6l-8 6 8 6zM7 6v12',
    next: 'M6 6l8 6-8 6zM17 6v12',
    minus: 'M6 12h12',
    plus: 'M12 6v12M6 12h12',
    edit: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',
    dice: 'M5 5h14v14H5zM9 9h.01M15 15h.01M15 9h.01M9 15h.01M12 12h.01',
    fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
    chevron: 'M9 6l6 6-6 6',
    down: 'M6 9l6 6 6-6',
    up: 'M6 15l6-6 6 6',
    trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
    multi: 'M12 4c5 0 9 2.600 9 6.2S17 16 12 16c-1.200 0-2.300-.1-3.300-.4L5 19l1-4.300C4.200 13.600 3 12 3 10.200 3 6.600 7 4 12 4z',
    addmany: 'M4 6h10M4 12h10M4 18h6M17 14v6M14 17h6',
    city: 'M3 20h18M5 20v-9l5-3v12M10 20V5l5 3v12M15 20v-8l4 2v6',
    search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',
    star: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z',
    move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
    layers: 'M12 4l9 5-9 5-9-5zM3 14l9 5 9-5',
    book: 'M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3zM5 17a3 3 0 013-3h11M9 8h6',
    flag: 'M6 21V4M6 4h11l-2 4 2 4H6',
    crown: 'M4 18h16M4 18L3 8l5 4 4-7 4 7 5-4-1 10',
    brush: 'M4 20c0-3 1.500-4.500 4-4.500L18.500 5a2.100 2.100 0 013 3L11 18.500C11 21 9 21 4 20z',
    border: 'M4 7l6-3 9 3-1 9-7 4-6-4zM10 4l2 8 6 4M12 12l-7 4',
    river: 'M9 3c5 3.500-4 6.500 1 10s-1.500 5 1 8M15 9c2 2.500-1.500 4 0 6',
    label: 'M5 8V5h14v3M12 5v14M9 19h6',
    check: 'M4 12.500l5 5L20 6.500',
    eraser: 'M8 20l-4-4L14 6l6 6-8 8zM11 9l6 6M8 20h12',
    swords: 'M5 4l10 10M5 4v3M5 4h3M19 4L9 14M19 4v3M19 4h-3M13 16l3 3M8 13l-3 3 3 3M16 13l3 3-3 3M11 16l-3 3',
  };
  let { name, size = 22 }: { name: string; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d={paths[name] ?? ''} />
</svg>

<style>
  svg {
    flex: none;
    display: block;
  }
</style>
