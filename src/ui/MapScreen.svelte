<script lang="ts">
  import { onMount } from 'svelte';
  import { DENSITY_COLORS, DENSITY_STEPS, MapRenderer, type MapMode } from '../render/renderer';
  import {
    addLabel,
    addToSelection,
    app,
    autoCountries,
    borderAt,
    borderEnd,
    borderStart,
    brushAt,
    brushEnd,
    brushStart,
    clearMadeUpLabels,
    madeUpLabels,
    moveLabel,
    nameFeatures,
    restoreRivers,
    riverAt,
    riverEnd,
    riversHidden,
    riverStart,
    closeWorld,
    createProvincesOnNewLand,
    editPerson,
    moveSettlement,
    placeSettlement,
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
  import { settlementById } from '../core/political';
  import { evalStep } from '../core/timeline';
  import BulkAdd from './BulkAdd.svelte';
  import SearchSheet from './SearchSheet.svelte';
  import EventSheet from './EventSheet.svelte';
  import Chronicle from './Chronicle.svelte';
  import WarSheet from './WarSheet.svelte';
  import CheckSheet from './CheckSheet.svelte';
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
  let modeMenu = $state(false);
  let drawMenu = $state(false);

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
    { id: 'culture', label: 'Culture' },
    { id: 'religion', label: 'Religion' },
  ];
  /** The key for the culture / religion views: what is on the map this year, biggest first. */
  const traitKey = $derived.by(() => {
    app.rev;
    app.year;
    if (app.mode !== 'culture' && app.mode !== 'religion') return null;
    const list = session.renderer?.traits ?? [];
    return { kind: app.mode, top: list.slice(0, 7), more: Math.max(0, list.length - 7) };
  });
  const movingName = $derived.by(() => {
    app.rev;
    const s = session.world && app.moving !== null ? settlementById(session.world, app.moving) : undefined;
    return s ? (evalStep(s.name, app.year) ?? '') : null;
  });
  const homingName = $derived.by(() => {
    app.rev;
    return app.homing !== null ? (session.world?.people.find((p) => p.id === app.homing)?.name ?? null) : null;
  });
  const movingLabelName = $derived.by(() => {
    app.rev;
    return app.movingLabel !== null ? (session.world?.labels.find((l) => l.id === app.movingLabel)?.text ?? null) : null;
  });
  const hiddenRivers = $derived.by(() => {
    app.rev;
    return riversHidden();
  });
  const madeUp = $derived.by(() => {
    app.rev;
    return madeUpLabels();
  });
  /** Tools that change the terrain with a round brush. */
  const isBrush = (t: Tool) => t === 'land' || t === 'sea';
  /** Tools where one finger draws a stroke instead of moving the map. */
  const isStroke = (t: Tool) => isBrush(t) || t === 'border' || t === 'river';
  const isDraw = (t: Tool) => isStroke(t) || t === 'label';

  const tools: { id: Tool; icon: string; label: string }[] = [
    { id: 'select', icon: 'select', label: 'Select' },
    { id: 'multi', icon: 'multi', label: 'Many' },
    { id: 'city', icon: 'city', label: 'City' },
  ];
  const drawTools: { id: Tool; icon: string; label: string }[] = [
    { id: 'land', icon: 'land', label: 'Land' },
    { id: 'sea', icon: 'sea', label: 'Sea' },
    { id: 'border', icon: 'border', label: 'Borders' },
    { id: 'river', icon: 'river', label: 'River' },
    { id: 'label', icon: 'label', label: 'Name' },
  ];
  const drawing = $derived(drawTools.find((t) => t.id === app.tool));

  $effect(() => {
    app.rev;
    const r = session.renderer;
    const on = app.tool === 'river';
    if (r && r.riverFocus !== on) {
      r.riverFocus = on;
      r.requestDraw();
    }
  });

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
    const size = isBrush(app.tool) ? app.brushSize : app.tool === 'border' ? app.borderSize : app.tool === 'river' && app.riverErase ? ERASE_REACH / r.view.k : 0;
    if (p && size) {
      const [wx, wy] = r.toWorld(p.x, p.y);
      r.brush = { x: wx, y: wy, r: size };
    } else r.brush = null;
    r.requestDraw();
  }

  /** How near (in screen pixels) a river must be to the finger to be rubbed out. */
  const ERASE_REACH = 16;
  let strokeX = 0;
  let strokeY = 0;

  /** One finger went down with a drawing tool. False = nothing to draw from here (the finger moves the map instead). */
  function strokeStart(p: { x: number; y: number }): boolean {
    const r = session.renderer!;
    const [wx, wy] = r.toWorld(p.x, p.y);
    strokeX = wx;
    strokeY = wy;
    if (app.tool === 'border') return borderStart(wx, wy);
    if (app.tool === 'river') return riverStart(wx, wy);
    brushStart();
    return true;
  }
  function strokeAt(p: { x: number; y: number }) {
    const r = session.renderer!;
    const [wx, wy] = r.toWorld(p.x, p.y);
    if (app.tool === 'border') {
      // A fast finger skips ahead: fill in the points between, so the painted band has no gaps.
      const step = Math.max(3, app.borderSize * 0.6);
      const n = Math.min(40, Math.ceil(Math.hypot(wx - strokeX, wy - strokeY) / step));
      for (let i = 1; i <= Math.max(1, n); i++) borderAt(strokeX + ((wx - strokeX) * i) / Math.max(1, n), strokeY + ((wy - strokeY) * i) / Math.max(1, n));
    } else if (app.tool === 'river') riverAt(wx, wy, ERASE_REACH / r.view.k);
    else brushAt(wx, wy);
    strokeX = wx;
    strokeY = wy;
  }
  function strokeEnd() {
    if (app.tool === 'border') borderEnd();
    else if (app.tool === 'river') riverEnd();
    else brushEnd();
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
    modeMenu = false;
    drawMenu = false;
    if (pointers.size === 1) {
      const waiting = app.moving !== null || app.placing !== null || app.movingLabel !== null || app.homing !== null;
      gesture = waiting || !isStroke(app.tool) ? (app.tool === 'multi' && !waiting ? 'lasso' : 'pan') : 'brush';
      lassoPts = [];
      moved = false;
      downAt = performance.now();
      downX = p.x;
      downY = p.y;
      if (gesture === 'brush') {
        if (strokeStart(p)) setBrushCursor(p);
        else gesture = 'pan';
      }
    } else if (pointers.size === 2) {
      if (gesture === 'brush') {
        strokeEnd();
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
      strokeAt(p);
      setBrushCursor(p);
    }
  }

  function onUp(e: PointerEvent) {
    const r = session.renderer;
    const p = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (!r || !p) return;
    if (gesture === 'brush') {
      if (!moved) for (let i = 0; i < (isBrush(app.tool) ? 3 : 1); i++) strokeAt(p);
      strokeEnd();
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
    if (app.moving !== null) {
      const [wx, wy] = r.toWorld(x, y);
      if (moveSettlement(app.moving, wx, wy)) app.moving = null;
      return;
    }
    if (app.movingLabel !== null) {
      const [wx, wy] = r.toWorld(x, y);
      moveLabel(app.movingLabel, wx, wy);
      app.movingLabel = null;
      return;
    }
    if (app.tool === 'label') {
      // Tap a name to open it, or empty map to write a new one there.
      const at = r.pickLabel(x, y);
      if (at >= 0) select({ type: 'label', id: at });
      else {
        const [wx, wy] = r.toWorld(x, y);
        addLabel(wx, wy);
      }
      return keepVisible(x, y);
    }
    if (app.homing !== null) {
      // Somebody's home is being chosen: the tapped city, or the province under the finger.
      const at = r.pickSettlement(x, y);
      const prov = at >= 0 ? -1 : r.pick(x, y);
      if (at < 0 && prov < 0) return;
      editPerson(app.homing, { home: at >= 0 ? { type: 'settlement', id: at } : { type: 'province', id: prov } });
      app.homing = null;
      return;
    }
    if (app.placing) {
      // A battle is being placed: the tapped city or province becomes where it was fought.
      const at = r.pickSettlement(x, y);
      const prov = at >= 0 ? -1 : r.pick(x, y);
      if (at < 0 && prov < 0) return;
      const war = app.placing.war;
      app.placing = null;
      app.sheet = { kind: 'event', preset: { type: 'battle', war, targets: [at >= 0 ? { type: 'settlement', id: at } : { type: 'province', id: prov }] } };
      return;
    }
    const eid = app.tool === 'select' || app.tool === 'multi' ? r.pickPin(x, y) : -1;
    if (eid >= 0) {
      select({ type: 'event', id: eid });
      return keepVisible(x, y);
    }
    const sid = r.pickSettlement(x, y);
    if (sid >= 0) {
      select({ type: 'settlement', id: sid });
      return keepVisible(x, y);
    }
    if (app.tool === 'city') {
      const [wx, wy] = r.toWorld(x, y);
      placeSettlement(wx, wy);
      return;
    }
    const lid = app.tool === 'select' ? r.pickLabel(x, y, 2) : -1;
    if (lid >= 0) {
      select({ type: 'label', id: lid });
      return keepVisible(x, y);
    }
    const pid = r.pick(x, y);
    if (pid < 0) return select(null);
    const sel = app.selection;
    const owner = r.owners.get(pid);
    // Tapping the selected province again steps up to its country.
    if (sel?.type === 'province' && sel.id === pid && owner !== undefined) select({ type: 'country', id: owner });
    else select({ type: 'province', id: pid });
    keepVisible(x, y);
  }

  /** The panel covers the right edge (wide screens) or the lower half (tall screens): slide the map so the tapped place stays in view. */
  function keepVisible(x: number, y: number) {
    const r = session.renderer!;
    const wide = window.innerWidth > 900 && window.innerWidth > window.innerHeight;
    if (wide) {
      const limit = canvas.clientWidth - 400;
      if (x > limit) r.panBy(limit - 40 - x, 0);
    } else {
      const limit = canvas.clientHeight * 0.52 - 60;
      if (y > limit - 30) r.panBy(0, limit - 90 - y);
    }
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    session.renderer?.zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0016));
  }

  function chooseTool(t: Tool) {
    app.tool = t;
    app.moving = null;
    app.movingLabel = null;
    app.newProvince = false;
    app.riverErase = false;
    drawMenu = false;
    if (isDraw(t) || (t === 'select' && app.selection?.type === 'label')) select(null);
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
    <button class="btn ghost ic" onclick={() => (app.sheet = { kind: 'search' })} aria-label="Search"><Icon name="search" /></button>
    <button class="btn ghost ic" onclick={() => (app.sheet = { kind: 'chronicle' })} aria-label="Chronicle"><Icon name="book" /></button>
    <button class="btn ghost ic" disabled={!app.canUndo} onclick={undo} aria-label="Undo"><Icon name="undo" /></button>
    <button class="btn ghost ic" disabled={!app.canRedo} onclick={redo} aria-label="Redo"><Icon name="redo" /></button>
    <div class="seg" role="group" aria-label="Map mode">
      {#each modes as m}
        <button class:on={app.mode === m.id} onclick={() => setMode(m.id)}>{m.label}</button>
      {/each}
    </div>
    <button class="btn modetoggle" onclick={() => ((modeMenu = !modeMenu), (menuOpen = false))} aria-label="Choose map view" aria-expanded={modeMenu}>
      <Icon name="layers" size={18} />
      {modes.find((m) => m.id === app.mode)?.label}
    </button>
    <button class="btn ghost ic" onclick={() => (menuOpen = !menuOpen)} aria-label="More"><Icon name="more" /></button>
  </div>

  {#if modeMenu}
    <div class="menu modes">
      {#each modes as m}
        <button
          class="btn ghost"
          class:on={app.mode === m.id}
          onclick={() => {
            setMode(m.id);
            modeMenu = false;
          }}>{m.label}</button
        >
      {/each}
    </div>
  {/if}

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
          app.sheet = { kind: 'check' };
          menuOpen = false;
        }}>Check the world…</button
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
    <button class="tool" class:on={!!drawing} onclick={() => (drawMenu = !drawMenu)} aria-label="Draw" aria-expanded={drawMenu}>
      <Icon name={drawing?.icon ?? 'brush'} />
      <span>{drawing?.label ?? 'Draw'}</span>
    </button>
    <button class="tool add" onclick={() => (app.sheet = { kind: 'event' })} aria-label="Add an event">
      <Icon name="flag" />
      <span>Event</span>
    </button>
    <button class="tool add" onclick={() => (app.sheet = { kind: 'bulk', tab: 'provinces' })} aria-label="Add many at once">
      <Icon name="addmany" />
      <span>Add</span>
    </button>
  </div>

  {#if drawMenu}
    <div class="drawmenu" role="menu" aria-label="Drawing tools">
      {#each drawTools as t}
        <button class="tool" class:on={app.tool === t.id} onclick={() => chooseTool(t.id)} aria-label={t.label} role="menuitem">
          <Icon name={t.icon} />
          <span>{t.label}</span>
        </button>
      {/each}
    </div>
  {/if}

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

  {#if traitKey}
    <div class="legend traits" aria-label={traitKey.kind === 'culture' ? 'Cultures' : 'Religions'}>
      <span class="label">{traitKey.kind === 'culture' ? 'Cultures' : 'Religions'} in {app.year}</span>
      {#each traitKey.top as t (t.id)}
        <button class="trait" onclick={() => select({ type: traitKey!.kind, id: t.id })}>
          <span class="dot" style="background:{t.color}"></span><span class="tn">{t.name}</span>
        </button>
      {/each}
      {#if traitKey.more}<span class="muted more">+{traitKey.more} smaller</span>{/if}
      {#if !traitKey.top.length}<span class="muted more">None yet. Select provinces, then set one.</span>{/if}
    </div>
  {/if}

  {#if app.movingLabel !== null && movingLabelName !== null}
    <div class="brushbar hintbar">
      <span>Tap the new place for <strong>{movingLabelName}</strong></span>
      <button class="btn small" onclick={() => (app.movingLabel = null)}>Cancel</button>
    </div>
  {:else if app.homing !== null && homingName !== null}
    <div class="brushbar hintbar">
      <span>Tap the city or province where <strong>{homingName}</strong> lived</span>
      <button class="btn small" onclick={() => (app.homing = null)}>Cancel</button>
    </div>
  {:else if app.placing}
    <div class="brushbar hintbar">
      <span>Tap where the battle of <strong>{app.year}</strong> was fought</span>
      <button class="btn small" onclick={() => (app.placing = null)}>Cancel</button>
    </div>
  {:else if app.moving !== null && movingName !== null}
    <div class="brushbar hintbar">
      <span>Tap the new place for <strong>{movingName}</strong></span>
      <button class="btn small" onclick={() => (app.moving = null)}>Cancel</button>
    </div>
  {:else if app.tool === 'city'}
    <div class="brushbar hintbar">
      <span>Tap the map to found a city in <strong>{app.year}</strong></span>
      <button class="btn small" onclick={() => chooseTool('select')}>Done</button>
    </div>
  {/if}

  {#if isBrush(app.tool)}
    <div class="brushbar">
      <span class="label">Brush</span>
      <input type="range" min="14" max="130" step="1" bind:value={app.brushSize} aria-label="Brush size" />
      <button class="btn small" onclick={() => chooseTool('select')}>Done</button>
    </div>
  {:else if app.tool === 'border'}
    <div class="brushbar drawbar">
      <div class="hint">{app.newProvince ? 'Paint the land of the new province' : 'Drag out of a province to make it grow'}</div>
      <div class="ctl">
        <input type="range" min="5" max="70" step="1" bind:value={app.borderSize} aria-label="Brush size" />
        <button class="btn small" class:armed={app.newProvince} onclick={() => (app.newProvince = !app.newProvince)} aria-pressed={app.newProvince}><Icon name="plus" size={16} /> New</button>
        <button class="btn small" onclick={() => chooseTool('select')}>Done</button>
      </div>
    </div>
  {:else if app.tool === 'river'}
    <div class="brushbar drawbar">
      <div class="hint">{app.riverErase ? 'Tap or rub a river to remove it' : 'Drag from the source down to the sea'}</div>
      <div class="ctl">
        <div class="mini" role="group" aria-label="River tool">
          <button class:on={!app.riverErase} onclick={() => (app.riverErase = false)}>Draw</button>
          <button class:on={app.riverErase} onclick={() => (app.riverErase = true)}>Erase</button>
        </div>
        {#if hiddenRivers}<button class="btn small" onclick={restoreRivers}>Restore {hiddenRivers}</button>{/if}
        <div class="grow"></div>
        <button class="btn small" onclick={() => chooseTool('select')}>Done</button>
      </div>
    </div>
  {:else if app.tool === 'label' && app.movingLabel === null}
    <div class="brushbar drawbar">
      <div class="hint">Tap the map to write a name there</div>
      <div class="ctl">
        <button class="btn small" onclick={nameFeatures}><Icon name="dice" size={16} /> Name the map</button>
        {#if madeUp}<button class="btn small" onclick={clearMadeUpLabels}>Clear {madeUp}</button>{/if}
        <div class="grow"></div>
        <button class="btn small" onclick={() => chooseTool('select')}>Done</button>
      </div>
    </div>
  {/if}

  {#if freeLand > 2 && !painting}
    <div class="notice">
      <span><strong>New land</strong> has no provinces yet</span>
      <button class="btn primary small" onclick={createProvincesOnNewLand}>Create provinces</button>
    </div>
  {/if}

  {#if !isStroke(app.tool)}<EntityPanel />{/if}

  {#if app.sheet?.kind === 'fill'}
    <FillSheet ids={app.sheet.ids} of={app.sheet.of} onclose={() => (app.sheet = null)} />
  {:else if app.sheet?.kind === 'bulk'}
    <BulkAdd tab={app.sheet.tab} onclose={() => (app.sheet = null)} />
  {:else if app.sheet?.kind === 'search'}
    <SearchSheet onclose={() => (app.sheet = null)} />
  {:else if app.sheet?.kind === 'event'}
    {#key app.sheet.id}<EventSheet id={app.sheet.id} preset={app.sheet.preset} onclose={() => (app.sheet = null)} />{/key}
  {:else if app.sheet?.kind === 'war'}
    {#key app.sheet.id}<WarSheet id={app.sheet.id} attackers={app.sheet.attackers} onclose={() => (app.sheet = null)} />{/key}
  {:else if app.sheet?.kind === 'check'}
    <CheckSheet onclose={() => (app.sheet = null)} />
  {:else if app.sheet?.kind === 'chronicle'}
    {#key app.sheet.scope?.type + ':' + app.sheet.scope?.id}<Chronicle scope={app.sheet.scope} onclose={() => (app.sheet = null)} />{/key}
  {/if}
  <TimeBar />

  {#if app.toast}
    <div class="toast" class:low={isDraw(app.tool) || app.tool === 'city' || app.moving !== null || app.movingLabel !== null || app.homing !== null || !!app.placing} role="status">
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
  .menu.modes {
    right: 56px;
    min-width: 160px;
  }
  .menu.modes .on {
    background: var(--accent);
    color: #fff;
  }
  .legend.traits {
    display: flex;
    flex-direction: column;
    gap: 0;
    max-width: 230px;
  }
  .trait {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 30px;
    font-size: 13px;
    font-weight: 600;
    text-align: left;
  }
  .tn {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .more {
    font-size: 12px;
    padding: 4px 0 2px;
  }
  .hintbar {
    width: auto;
    max-width: calc(100vw - 96px);
    font-size: 14px;
    padding: 4px 6px 4px 14px;
    min-height: 46px;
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
  .tool.add:not(:last-child) {
    border-radius: 0;
  }
  .tool.add + .tool.add {
    border-top: 0;
    margin-top: 0;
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
  .drawbar {
    flex-direction: column;
    align-items: stretch;
    gap: 2px;
    padding: 7px 8px 6px 12px;
    width: min(330px, calc(100vw - 96px));
  }
  .drawbar .hint {
    font-size: 13px;
    font-weight: 600;
    color: var(--muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .drawbar .ctl {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .drawbar input[type='range'] {
    flex: 1;
    min-width: 60px;
  }
  .drawbar .btn {
    flex: none;
    white-space: nowrap;
    gap: 4px;
  }
  .armed {
    background: var(--accent);
    color: #fff;
    border-color: var(--accent-2);
  }
  .mini {
    display: flex;
    border: 1px solid var(--line);
    border-radius: 10px;
    overflow: hidden;
    flex: none;
  }
  .mini button {
    min-height: 36px;
    padding: 0 12px;
    font-weight: 600;
    font-size: 14px;
    background: var(--paper-2);
  }
  .mini button.on {
    background: var(--accent);
    color: #fff;
  }
  .drawmenu {
    position: absolute;
    left: 78px;
    top: calc(70px + var(--safe-t) + 3 * 58px);
    display: flex;
    gap: 4px;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 16px;
    padding: 6px;
    box-shadow: var(--shadow);
    z-index: 12;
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
  @media (max-width: 940px) {
    .seg {
      display: none;
    }
    .modetoggle {
      display: inline-flex;
    }
  }
  @media (max-width: 640px), (max-height: 700px) {
    /* Small screens: a shorter tool rail that slides under an open panel instead of covering it. */
    .rail {
      gap: 3px;
      padding: 4px;
      z-index: 7;
    }
    .tool {
      height: 45px;
      font-size: 9px;
    }
    .drawmenu {
      top: calc(70px + var(--safe-t) + 3 * 48px);
      padding: 4px;
      gap: 2px;
    }
  }
  @media (max-width: 480px) {
    /* Phones: the top bar holds eight buttons, so each gives up a little width. */
    .topbar {
      padding-left: 3px;
      padding-right: 3px;
      gap: 0;
    }
    .ic {
      width: 37px;
    }
    .worldname {
      padding: 2px 4px;
    }
    .modetoggle {
      padding: 0 10px;
    }
  }
  @media (max-width: 760px) {
    /* Narrow screens: a message must not sit on top of the tool bar it belongs to. */
    .toast.low {
      top: calc(146px + var(--safe-t));
    }
  }
  @media (max-width: 640px) {
    .worldname span {
      display: none;
    }
    .worldname strong {
      font-size: 15px;
    }
  }
</style>
