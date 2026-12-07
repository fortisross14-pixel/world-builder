<script lang="ts">
  import { onMount } from 'svelte';
  import { DENSITY_COLORS, DENSITY_STEPS, MapRenderer, type MapMode } from '../render/renderer';
  import {
    addToSelection,
    app,
    autoCountries,
    brushAt,
    brushEnd,
    brushStart,
    closeWorld,
    createProvincesOnNewLand,
    redo,
    renameWorld,
    scheduleSave,
    select,
    selectAllProvinces,
    session,
    setMode,
    toggleProvince,
    undo,
    type Tool,
  } from '../state.svelte';
  import BulkAdd from './BulkAdd.svelte';
  import FillSheet from './FillSheet.svelte';
  import { downloadWorld } from '../store/file';
  import EntityPanel from './EntityPanel.svelte';
  import Icon from './Icon.svelte';
  import TimeBar from './TimeBar.svelte';

  let canvas: HTMLCanvasElement;
  let menuOpen = $state(false);
  let renaming = $state(false);
  let nameDraft = $state('');
  let askCountries = $state(false);
  let countryCount = $state(8);
  let painting = $state(false);

  const worldName = $derived.by(() => {
    app.rev;
    return session.world?.meta.name ?? '';
  });
  const freeLand = $derived.by(() => {
    app.rev;
    return session.renderer?.topo.unassignedLand ?? 0;
  });
  const hasProvinces = $derived.by(() => {
    app.rev;
    return (session.world?.provinces.length ?? 0) > 0;
  });

  const modes: { id: MapMode; label: string }[] = [
    { id: 'political', label: 'Political' },
    { id: 'terrain', label: 'Terrain' },
    { id: 'population', label: 'People' },
  ];
  const nextMode = () => setMode(modes[(modes.findIndex((m) => m.id === app.mode) + 1) % modes.length].id);
  const isBrush = (t: Tool) => t === 'land' || t === 'sea';

  const tools: { id: Tool; icon: string; label: string }[] = [
    { id: 'select', icon: 'select', label: 'Select' },
    { id: 'multi', icon: 'multi', label: 'Many' },
    { id: 'land', icon: 'land', label: 'Land' },
    { id: 'sea', icon: 'sea', label: 'Sea' },
  ];

  onMount(() => {
    const r = new MapRenderer(canvas, session.world!, session.mesh!, app.year, app.mode);
    r.inset = { top: 60, bottom: 84, left: window.innerWidth > 700 ? 64 : 0, right: 0 };
    session.renderer = r;
    let sized = false;
    const ro = new ResizeObserver(() => {
      r.resize();
      if (!sized) {
        sized = true;
        r.fit();
      }
    });
    ro.observe(canvas);
    app.rev++;
    scheduleSave(400); // stores the thumbnail for a new world
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', onKey);
    const onHide = () => scheduleSave(0);
    window.addEventListener('pagehide', onHide);
    return () => {
      ro.disconnect();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pagehide', onHide);
      r.destroy();
    };
  });

  // ---------- touch / mouse on the map ----------
  const pointers = new Map<number, { x: number; y: number }>();
  let gesture: 'none' | 'pan' | 'pinch' | 'brush' | 'lasso' = 'none';
  let lassoPts: number[] = [];
  let moved = false;
  let downAt = 0;
  let downX = 0;
  let downY = 0;
  let pinchDist = 0;
  let pinchX = 0;
  let pinchY = 0;
  let lastTapAt = 0;
  let lastTapX = 0;
  let lastTapY = 0;

  const pos = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  function setBrushCursor(p: { x: number; y: number } | null) {
    const r = session.renderer;
    if (!r) return;
    if (p && isBrush(app.tool)) {
      const [wx, wy] = r.toWorld(p.x, p.y);
      r.brush = { x: wx, y: wy, r: app.brushSize };
    } else r.brush = null;
    r.requestDraw();
  }

  function pinchState() {
    const [a, b] = [...pointers.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  function onDown(e: PointerEvent) {
    canvas.setPointerCapture(e.pointerId);
    const p = pos(e);
    pointers.set(e.pointerId, p);
    menuOpen = false;
    if (pointers.size === 1) {
      gesture = app.tool === 'select' ? 'pan' : app.tool === 'multi' ? 'lasso' : 'brush';
      lassoPts = [];
      moved = false;
      downAt = performance.now();
      downX = p.x;
      downY = p.y;
      if (gesture === 'brush') {
        brushStart();
        setBrushCursor(p);
      }
    } else if (pointers.size === 2) {
      if (gesture === 'brush') {
        brushEnd();
        painting = false;
        setBrushCursor(null);
      }
      if (session.renderer?.lasso) {
        session.renderer.lasso = null;
        session.renderer.requestDraw();
      }
      gesture = 'pinch';
      const s = pinchState();
      pinchDist = s.d;
      pinchX = s.x;
      pinchY = s.y;
    }
  }

  function onMove(e: PointerEvent) {
    const r = session.renderer;
    if (!r) return;
    const p = pos(e);
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === 'mouse') setBrushCursor(p);
      return;
    }
    pointers.set(e.pointerId, p);
    if (gesture === 'pinch' && pointers.size >= 2) {
      const s = pinchState();
      r.panBy(s.x - pinchX, s.y - pinchY);
      if (pinchDist > 0) r.zoomAt(s.x, s.y, s.d / pinchDist);
      pinchDist = s.d;
      pinchX = s.x;
      pinchY = s.y;
      return;
    }
    if (!moved && Math.hypot(p.x - downX, p.y - downY) > 7) moved = true;
    if (gesture === 'pan' && moved) r.panBy(p.x - prev.x, p.y - prev.y);
    else if (gesture === 'lasso' && moved) {
      lassoPts.push(...r.toWorld(p.x, p.y));
      r.lasso = lassoPts;
      r.requestDraw();
    } else if (gesture === 'brush') {
      painting = true;
      const [wx, wy] = r.toWorld(p.x, p.y);
      brushAt(wx, wy);
      setBrushCursor(p);
    }
  }

  function onUp(e: PointerEvent) {
    const r = session.renderer;
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!r || !p) return;
    if (gesture === 'brush') {
      if (!moved) {
        const [wx, wy] = r.toWorld(p.x, p.y);
        for (let i = 0; i < 3; i++) brushAt(wx, wy);
      }
      brushEnd();
      painting = false;
      if (e.pointerType !== 'mouse') setBrushCursor(null);
      gesture = 'none';
      return;
    }
    if (gesture === 'lasso') {
      if (moved && lassoPts.length >= 6) addToSelection(r.provincesInside(lassoPts));
      else if (!moved) {
        const pid = r.pick(p.x, p.y);
        if (pid >= 0) toggleProvince(pid);
      }
      r.lasso = null;
      r.requestDraw();
      gesture = 'none';
      return;
    }
    if (gesture === 'pan' && !moved && performance.now() - downAt < 450) tap(p.x, p.y);
    if (pointers.size === 0) gesture = 'none';
    else if (pointers.size === 1) {
      // One finger left after a pinch: keep panning without a jump or a stray tap.
      gesture = 'pan';
      moved = true;
    }
  }

  function tap(x: number, y: number) {
    const r = session.renderer!;
    const now = performance.now();
    if (now - lastTapAt < 320 && Math.hypot(x - lastTapX, y - lastTapY) < 30) {
      r.zoomAt(x, y, 1.8);
      lastTapAt = 0;
      return;
    }
    lastTapAt = now;
    lastTapX = x;
    lastTapY = y;
    const pid = r.pick(x, y);
    if (pid < 0) return select(null);
    const sel = app.selection;
    const owner = r.owners.get(pid);
    // Tapping the selected province again steps up to its country.
    if (sel?.type === 'province' && sel.id === pid && owner !== undefined) select({ type: 'country', id: owner });
    else select({ type: 'province', id: pid });
    // In the wide layout the panel covers the right edge: slide the map so the tapped place stays visible.
    const wide = window.innerWidth > 900 && window.innerWidth > window.innerHeight;
    const limit = canvas.clientWidth - 400;
    if (wide && x > limit) r.panBy(limit - 40 - x, 0);
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    session.renderer?.zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0016));
  }

  function chooseTool(t: Tool) {
    app.tool = t;
    if (isBrush(t)) select(null);
    setBrushCursor(null);
  }

  function commitName() {
    renameWorld(nameDraft);
    renaming = false;
  }
</script>

<div class="map">
  <canvas
    bind:this={canvas}
    onpointerdown={onDown}
    onpointermove={onMove}
    onpointerup={onUp}
    onpointercancel={onUp}
    onpointerleave={() => pointers.size === 0 && setBrushCursor(null)}
    onwheel={onWheel}
    oncontextmenu={(e) => e.preventDefault()}
  ></canvas>

  <div class="topbar">
    <button class="btn ghost ic" onclick={closeWorld} aria-label="Back to worlds"><Icon name="back" /></button>
    {#if renaming}
      <!-- svelte-ignore a11y_autofocus -->
      <input class="field name" bind:value={nameDraft} autofocus maxlength="60" onblur={commitName} onkeydown={(e) => e.key === 'Enter' && commitName()} />
    {:else}
      <button
        class="worldname"
        onclick={() => {
          nameDraft = worldName;
          renaming = true;
        }}
      >
        <strong>{worldName}</strong>
        <span class="muted">{app.saved ? 'Saved' : 'Saving…'}</span>
      </button>
    {/if}
    <div class="grow"></div>
    <button class="btn ghost ic" disabled={!app.canUndo} onclick={undo} aria-label="Undo"><Icon name="undo" /></button>
    <button class="btn ghost ic" disabled={!app.canRedo} onclick={redo} aria-label="Redo"><Icon name="redo" /></button>
    <div class="seg" role="group" aria-label="Map mode">
      {#each modes as m}
        <button class:on={app.mode === m.id} onclick={() => setMode(m.id)}>{m.label}</button>
      {/each}
    </div>
    <button class="btn modetoggle" onclick={nextMode} aria-label="Switch map mode">
      {modes.find((m) => m.id === app.mode)?.label}
    </button>
    <button class="btn ghost ic" onclick={() => (menuOpen = !menuOpen)} aria-label="More"><Icon name="more" /></button>
  </div>

  {#if menuOpen}
    <div class="menu">
      <button
        class="btn ghost"
        onclick={() => {
          session.renderer?.fit();
          menuOpen = false;
        }}>Fit map to screen</button
      >
      <button
        class="btn ghost"
        disabled={!hasProvinces}
        onclick={() => {
          selectAllProvinces();
          menuOpen = false;
        }}>Select all provinces</button
      >
      <button
        class="btn ghost"
        disabled={!hasProvinces}
        onclick={() => {
          askCountries = true;
          menuOpen = false;
        }}>Generate countries from {app.year}…</button
      >
      <button
        class="btn ghost"
        disabled={freeLand === 0}
        onclick={() => {
          createProvincesOnNewLand();
          menuOpen = false;
        }}>Split new land into provinces</button
      >
      <button
        class="btn ghost"
        onclick={() => {
          if (session.world) downloadWorld(session.world);
          menuOpen = false;
        }}>Export world file</button
      >
    </div>
  {/if}

  <div class="rail">
    {#each tools as t}
      <button class="tool" class:on={app.tool === t.id} onclick={() => chooseTool(t.id)} aria-label={t.label} aria-pressed={app.tool === t.id}>
        <Icon name={t.icon} />
        <span>{t.label}</span>
      </button>
    {/each}
    <button class="tool add" onclick={() => (app.sheet = { kind: 'bulk', tab: 'provinces' })} aria-label="Add many at once">
      <Icon name="addmany" />
      <span>Add</span>
    </button>
  </div>

  {#if app.mode === 'population'}
    <div class="legend" aria-label="People per square kilometre">
      <span class="label">People / km²</span>
      <div class="scale">
        {#each DENSITY_COLORS as c, i}
          <span><i style="background:{c}"></i>{i === 0 ? `<${DENSITY_STEPS[0]}` : i === DENSITY_STEPS.length ? `${DENSITY_STEPS[i - 1]}+` : DENSITY_STEPS[i - 1]}</span>
        {/each}
      </div>
    </div>
  {/if}

  {#if isBrush(app.tool)}
    <div class="brushbar">
      <span class="label">Brush</span>
      <input type="range" min="14" max="130" step="1" bind:value={app.brushSize} aria-label="Brush size" />
      <button class="btn small" onclick={() => chooseTool('select')}>Done</button>
    </div>
  {/if}

  {#if freeLand > 2 && !painting}
    <div class="notice">
      <span><strong>New land</strong> has no provinces yet</span>
      <button class="btn primary small" onclick={createProvincesOnNewLand}>Create provinces</button>
    </div>
  {/if}

  {#if !isBrush(app.tool)}<EntityPanel />{/if}

  {#if app.sheet?.kind === 'fill'}
    <FillSheet ids={app.sheet.ids} onclose={() => (app.sheet = null)} />
  {:else if app.sheet?.kind === 'bulk'}
    <BulkAdd tab={app.sheet.tab} onclose={() => (app.sheet = null)} />
  {/if}
  <TimeBar />

  {#if app.toast}
    <div class="toast" role="status">
      <span>{app.toast.text}</span>
      {#if app.toast.undo}
        <button
          onclick={() => {
            app.toast = null;
            undo();
          }}>Undo</button
        >
      {/if}
    </div>
  {/if}

  {#if askCountries}
    <div class="backdrop">
      <div class="dialog ask">
        <h2>Generate countries</h2>
        <p class="muted">They appear in {app.year}, on land nobody has owned yet.</p>
        <label>
          <span class="label">How many: <b>{countryCount}</b></span>
          <input type="range" min="1" max="40" step="1" bind:value={countryCount} />
        </label>
        <div class="row" style="justify-content:flex-end">
          <button class="btn" onclick={() => (askCountries = false)}>Cancel</button>
          <button
            class="btn primary"
            onclick={() => {
              askCountries = false;
              autoCountries(countryCount);
            }}>Generate</button
          >
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .map {
    position: fixed;
    inset: 0;
    overflow: hidden;
    background: #3f6f96;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    touch-action: none;
  }
  .topbar {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    padding: calc(6px + var(--safe-t)) 8px 6px;
    display: flex;
    align-items: center;
    gap: 2px;
    background: var(--paper);
    border-bottom: 1px solid var(--line);
    box-shadow: 0 4px 16px rgba(20, 30, 40, 0.18);
    z-index: 10;
  }
  .ic {
    padding: 0;
    width: 44px;
  }
  .worldname {
    display: flex;
    flex-direction: column;
    text-align: left;
    line-height: 1.15;
    min-width: 0;
    padding: 2px 8px;
    min-height: 44px;
    justify-content: center;
    flex-shrink: 1;
  }
  .worldname strong {
    font-family: var(--serif);
    font-size: 18px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .worldname span {
    font-size: 11px;
  }
  .name {
    max-width: 280px;
  }
  .seg {
    display: flex;
    border: 1px solid var(--line);
    border-radius: 12px;
    overflow: hidden;
    margin: 0 4px;
    flex: none;
  }
  .seg button {
    min-height: 42px;
    padding: 0 14px;
    font-weight: 600;
    font-size: 14px;
    background: var(--paper-2);
  }
  .seg button.on {
    background: var(--accent);
    color: #fff;
  }
  .menu {
    position: absolute;
    top: calc(58px + var(--safe-t));
    right: 8px;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 14px;
    box-shadow: var(--shadow);
    display: flex;
    flex-direction: column;
    align-items: stretch;
    z-index: 20;
    padding: 4px;
  }
  .menu .btn {
    justify-content: flex-start;
  }
  .rail {
    position: absolute;
    left: 10px;
    top: calc(70px + var(--safe-t));
    display: flex;
    flex-direction: column;
    gap: 6px;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 16px;
    padding: 6px;
    box-shadow: var(--shadow);
    z-index: 9;
  }
  .tool {
    width: 52px;
    height: 52px;
    border-radius: 12px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    font-size: 10px;
    font-weight: 700;
    color: var(--muted);
  }
  .tool.on {
    background: var(--accent);
    color: #fff;
  }
  .tool.add {
    color: var(--accent);
    border-top: 1px solid var(--line);
    border-radius: 0 0 12px 12px;
    margin-top: 2px;
  }
  .legend {
    position: absolute;
    left: 78px;
    bottom: calc(92px + var(--safe-b));
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 6px 10px 8px;
    box-shadow: var(--shadow);
    z-index: 7;
  }
  .legend .label {
    font-size: 10px;
  }
  .scale {
    display: flex;
    margin-top: 3px;
  }
  .scale span {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    font-size: 10px;
    color: var(--muted);
    width: 30px;
    font-variant-numeric: tabular-nums;
  }
  .scale i {
    display: block;
    width: 30px;
    height: 12px;
    border-top: 1px solid rgba(0, 0, 0, 0.25);
    border-bottom: 1px solid rgba(0, 0, 0, 0.25);
  }
  .brushbar {
    position: absolute;
    left: 78px;
    top: calc(70px + var(--safe-t));
    width: min(300px, calc(100vw - 96px));
    display: flex;
    align-items: center;
    gap: 10px;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 16px;
    padding: 4px 8px 4px 14px;
    box-shadow: var(--shadow);
    z-index: 9;
  }
  .notice {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    bottom: calc(92px + var(--safe-b));
    display: flex;
    align-items: center;
    gap: 12px;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 14px;
    padding: 8px 8px 8px 14px;
    box-shadow: var(--shadow);
    z-index: 9;
    font-size: 14px;
    max-width: calc(100vw - 20px);
    white-space: nowrap;
  }
  .toast {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    top: calc(68px + var(--safe-t));
    background: #26323d;
    color: #fff;
    border-radius: 12px;
    padding: 0 6px 0 16px;
    min-height: 44px;
    display: flex;
    align-items: center;
    gap: 10px;
    box-shadow: var(--shadow);
    z-index: 30;
    font-size: 14px;
    max-width: calc(100vw - 20px);
    white-space: nowrap;
  }
  .toast span {
    padding-right: 10px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .toast button {
    color: #ffd08a;
    font-weight: 700;
    min-height: 44px;
    padding: 0 12px;
  }
  .ask {
    padding: 22px;
    width: 400px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .ask p {
    margin: 0;
  }
  .ask b {
    color: var(--ink);
  }
  .modetoggle {
    display: none;
    padding: 0 12px;
    font-size: 14px;
  }
  @media (max-width: 640px) {
    .seg {
      display: none;
    }
    .modetoggle {
      display: inline-flex;
    }
    .worldname span {
      display: none;
    }
    .worldname strong {
      font-size: 15px;
    }
  }
</style>
