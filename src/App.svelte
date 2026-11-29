<script lang="ts">
  import { cubicOut } from 'svelte/easing';
  import { prefersReducedMotion, Tween } from 'svelte/motion';
  import { untrack } from 'svelte';
  import BikeView from './components/BikeView.svelte';
  import FindPanel from './components/FindPanel.svelte';
  import MetricStrip from './components/MetricStrip.svelte';
  import MyBikePanel from './components/MyBikePanel.svelte';
  import RiderPanel from './components/RiderPanel.svelte';
  import ScoreCard from './components/ScoreCard.svelte';
  import TopBar from './components/TopBar.svelte';
  import { makePreviewMine, stopPreview } from './find.svelte';
  import { sameParams } from './lib/ladder';
  import { resolveSegments } from './model/body';
  import { forwardLayout } from './model/geometry';
  import { idealLayout } from './model/optimize';
  import { impossible } from './model/limits';
  import { evaluateFit, riderPose, type RiderPose } from './model/pose';
  import type { Components, FitParams, Frame, Layout, Segments } from './model/types';
  import type { Vec2 } from './model/vec';
  import { makeContext, poseWeights } from './model/riding';
  import { TOE_OVERLAP_FLAG } from './model/verdict';
  import { crankRefFor, fitCost, fitScore, partPenalty, scoreBreakdown } from './model/score';
  import { bandsFor } from './model/styles';
  import { event } from './lib/analytics';
  import { activeFrame, app, save, setupScore, styleOf, ui, type Tab } from './state.svelte';
  import { focus } from './lib/link.svelte';
  import { clearPeek } from './lib/peek.svelte';

  const segments = $derived(resolveSegments(app.body));
  /** What the pointer rests on, drawn in place of the committed choice. */
  const peekNow = $derived(ui.peek);
  const styleId = $derived(peekNow?.kind === 'style' ? peekNow.styleId : app.styleId);
  const style = $derived(styleOf(styleId));
  const targets = $derived(bandsFor(style, app.body.flexibility, app.body.height));
  const weights = $derived(poseWeights(app.hands ?? style.defaultHands));
  const effort = $derived(app.effort ?? style.defaultEffort);
  /** Your own bike; the drawing shows another one only while Find a bike has one on show. */
  const mine = $derived(activeFrame());
  const peekBike = $derived(app.tab === 'find' && peekNow?.kind === 'bike' ? peekNow : null);
  const peekSetup = $derived(app.tab === 'mybike' && peekNow?.kind === 'setup' ? peekNow : null);
  /** The bike drawn from Find a bike: the one pointed at, else the one kept on show. */
  const shownBike = $derived(peekBike ?? (app.tab === 'find' ? ui.preview : null));
  const previewing = $derived(!!shownBike);
  const frame = $derived(previewing ? shownBike!.frame : mine);
  /** The setup the settings change. */
  const yours = $derived(ui.editing === 'current' ? app.baseline : app.current);
  const viewParams = $derived(previewing ? shownBike!.row.result.params : peekSetup ? peekSetup.params : yours);

  const MOVE = 450;
  const ms = (n: number) => (prefersReducedMotion.current ? 0 : n);
  function move<T>(t: Tween<T>, to: T, duration = MOVE) {
    if (JSON.stringify(to) !== JSON.stringify(untrack(() => t.target))) t.set(to, { duration: ms(duration) });
  }
  const frameT = new Tween(untrack(() => $state.snapshot(frame) as Frame), { easing: cubicOut });
  $effect(() => move(frameT, $state.snapshot(frame) as Frame));
  const segT = new Tween(untrack(() => segments), { easing: cubicOut });
  $effect(() => move(segT, segments));
  const compT = new Tween(untrack(() => $state.snapshot(app.components) as Components), { easing: cubicOut });
  $effect(() => move(compT, $state.snapshot(app.components) as Components));
  const dFrame = $derived(frameT.current);
  const dSeg: Segments = $derived(segT.current);
  const dComp = $derived(compT.current);

  /** While a target is shown on Fit my bike, the current setup is drawn in outline behind it. */
  const otherShown = $derived(
    !previewing && app.tab === 'mybike'
      && (ui.editing === 'target' || !!peekSetup)
      && !sameParams($state.snapshot(app.baseline) as FitParams, (peekSetup ? peekSetup.params : $state.snapshot(app.current)) as FitParams)
      ? ($state.snapshot(app.baseline) as FitParams) : null,
  );
  const ctx = $derived(makeContext(dFrame, dComp, app.body.ankling, effort));
  const resultsLevel = $derived(app.detail.results);
  const otherSize = $derived(previewing ? shownBike!.other : null);
  const keptBike = $derived(
    peekBike && ui.preview && ui.preview.frame.id !== peekBike.frame.id && !peekBike.other ? ui.preview : null,
  );
  const ghostBike = $derived(
    otherSize
      ? {
          frame: otherSize.frame, params: otherSize.row.result.params, label: `size ${otherSize.size}`,
          layout: forwardLayout(otherSize.frame, app.components, otherSize.row.result.params),
        }
      : keptBike
        ? {
            frame: keptBike.frame, params: keptBike.row.result.params, label: keptBike.row.frameName,
            layout: forwardLayout(keptBike.frame, app.components, keptBike.row.result.params),
          }
      : otherShown
        ? {
            frame: dFrame, params: otherShown, label: 'current setup', partsOnly: true,
            layout: forwardLayout(dFrame, dComp, otherShown),
          }
        : null,
  );

  const shown = new Tween($state.snapshot(app.current), { duration: 450, easing: cubicOut });
  $effect(() => {
    const next = $state.snapshot(viewParams);
    const animate = untrack(() => ui.animate);
    shown.set(next, { duration: ms(animate ? MOVE : 0) });
    untrack(() => (ui.animate = false));
  });
  $effect(() => {
    if (!ui.animate) return;
    const t = setTimeout(() => (ui.animate = false), 50);
    return () => clearTimeout(t);
  });

  const crankRef = $derived(crankRefFor(style, app.body.inseam));
  const layout = $derived(forwardLayout(dFrame, dComp, shown.current));
  const evaluation = $derived(evaluateFit(dSeg, layout, ctx, targets));
  const baselineEval = $derived(
    otherShown ? evaluateFit(dSeg, forwardLayout(dFrame, dComp, otherShown), ctx, targets) : null,
  );
  const rawScore = $derived(
    previewing ? shownBike!.row.result.score : fitScore(fitCost(evaluation, targets, weights) + partPenalty(shown.current, crankRef)),
  );
  const scoreT = new Tween(untrack(() => rawScore));
  let wasPreviewing = false;
  $effect(() => {
    const p = previewing;
    scoreT.set(rawScore, { duration: ms(p || wasPreviewing ? 300 : 0) });
    wasPreviewing = p;
  });
  const score = $derived(Math.round(scoreT.current));
  const breakdown = $derived(previewing ? null : scoreBreakdown(evaluation, targets, weights, shown.current, crankRef));
  const ideal = $derived(
    style.position ?? idealLayout(
      segments, targets, weights, makeContext(null, app.components, app.body.ankling, effort),
      app.components, app.options.crankLengths, app.body.inseam,
    ),
  );
  const idealT = new Tween(untrack(() => ideal), { easing: cubicOut });
  $effect(() => move(idealT, ideal));

  const evalMine = (p: FitParams) => evaluateFit(
    segments, forwardLayout(mine, app.components, p),
    makeContext(mine, app.components, app.body.ankling, effort), targets, 36, false,
  );
  const whyImpossible = $derived((p: FitParams) => impossible(evalMine(p), p.saddleHeight - mine.seatTubeLength));
  const reaches = $derived((p: FitParams) => !evalMine(p).poses.some((x) => x.overextended));
  const contact = $derived(app.viewPose);
  const pi = $derived(contact === 'drops' ? 1 : 0);
  const shownTarget = $derived(
    pi === 0 ? targets[0] : { ...targets[1], bands: { ...targets[0].bands, ...targets[1].bands } },
  );

  const linked = $derived(focus());
  const focusCrank = $derived(
    linked === 'm:hip' ? evaluation.poses[pi].hipCrank
      : linked === 'm:kneeTop' ? evaluation.poses[pi].kneeTopCrank
        : linked === 'm:kops' || linked === 'r:toe' ? 0 : null,
  );
  const crankDeg = $derived(ui.playing ? ui.crank : (focusCrank ?? ui.manualCrank ?? evaluation.peakKneeCrank));
  const crankT = new Tween(untrack(() => crankDeg), { easing: cubicOut });
  $effect(() => {
    const from = untrack(() => crankT.current);
    const to = from + ((((crankDeg - from) % 360) + 540) % 360) - 180;
    crankT.set(to, { duration: ms(ui.playing || ui.dragging === 'crank' ? 0 : 300) });
  });
  const crankNow = $derived(((crankT.current % 360) + 360) % 360);

  const handT = new Tween(untrack(() => pi), { easing: cubicOut });
  $effect(() => move(handT, pi, 300));
  const elbowT = new Tween(untrack(() => targets[pi].elbowPref), { easing: cubicOut });
  $effect(() => move(elbowT, targets[pi].elbowPref, 300));

  function poseAt(lay: Layout, deg: number): RiderPose {
    const m = handT.current;
    const mid: Vec2 = { x: lay.hoods.x + (lay.drops.x - lay.hoods.x) * m, y: lay.hoods.y + (lay.drops.y - lay.hoods.y) * m };
    const hand = m <= 0 ? lay.hoods : m >= 1 ? lay.drops : mid;
    return { ...riderPose(dSeg, { ...lay, hoods: hand }, ctx, 'hoods', elbowT.current, deg), contact };
  }
  const pose = $derived(poseAt(layout, crankNow));
  const farPose = $derived(poseAt(layout, crankNow + 180));
  const ghostPose = $derived(otherShown ? poseAt(forwardLayout(dFrame, dComp, otherShown), crankNow) : null);
  const toeTip = $derived(
    Number.isFinite(evaluation.toeClearance)
      && (linked === 'r:toe' || ((resultsLevel >= 2 || evaluation.toeClearance < -TOE_OVERLAP_FLAG) && evaluation.toeClearance < 10))
      ? poseAt(layout, 0).toe
      : null,
  );

  $effect(() => {
    if (!ui.playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      const dt = Math.min(64, t - last);
      last = t;
      ui.crank = (((ui.crank - (360 * dt) / 1200) % 360) + 360) % 360;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  });

  $effect(() => {
    save();
  });

  $effect(() => {
    if (app.current.spacers > mine.maxSpacers) app.current.spacers = mine.maxSpacers;
  });

  function switchTab(id: Tab) {
    if (app.tab !== id) {
      event('Tab opened', { tab: id });
      ui.animate = true;
    }
    app.tab = id;
    ui.pin = null;
    clearPeek();
  }

  /** Committed Find-a-bike preview shown right on the canvas pill. */
  const previewBanner = $derived(
    app.tab === 'find' && ui.preview && !peekBike
      ? {
          name: ui.preview.row.frameName,
          verdict: ui.preview.row.result.verdict,
          score: ui.preview.row.result.score,
          onMakeMine: makePreviewMine,
          onClose: stopPreview,
        }
      : null,
  );

  const peekingLabel = $derived(
    peekBike
      ? `Previewing ${peekBike.row.frameName}`
      : peekSetup
        ? `Previewing ${peekSetup.label}`
        : peekNow?.kind === 'style'
          ? `Previewing ${style.name} style`
          : null,
  );

  // Mobile sheet snapping: 'half' (default), 'expanded' (focus form/catalog), 'collapsed' (inspect/drag bike)
  type SheetMode = 'collapsed' | 'half' | 'expanded';
  let sheet = $state<SheetMode>('half');
  let dragStartY = $state<number | null>(null);
  let dragDelta = $state(0);

  function cycleSheet() {
    sheet = sheet === 'half' ? 'expanded' : sheet === 'expanded' ? 'collapsed' : 'half';
  }
  function onHandleDown(e: PointerEvent) {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    dragStartY = e.clientY;
    dragDelta = 0;
  }
  function onHandleMove(e: PointerEvent) {
    if (dragStartY === null) return;
    dragDelta = e.clientY - dragStartY;
  }
  function onHandleUp() {
    if (dragStartY === null) return;
    const d = dragDelta;
    dragStartY = null;
    dragDelta = 0;
    if (Math.abs(d) < 12) {
      cycleSheet();
      return;
    }
    if (d < -36) {
      sheet = sheet === 'collapsed' ? 'half' : 'expanded';
    } else if (d > 36) {
      sheet = sheet === 'expanded' ? 'half' : 'collapsed';
    }
  }

  const navTabs: { id: Tab; num: string; label: string }[] = [
    { id: 'rider', num: '1', label: 'Rider' },
    { id: 'mybike', num: '2', label: 'Fit bike' },
    { id: 'find', num: '3', label: 'Find bike' },
  ];
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') { ui.pin = null; ui.statusPin = null; ui.manualCrank = null; } }} />

<div class="shell" class:find-wide={app.tab === 'find'} data-sheet={sheet}>
  <TopBar />

  <div class="workspace">
    <section class="stage">
      <div class="canvas">
        <BikeView
          frame={dFrame}
          components={dComp}
          {layout}
          {pose}
          {farPose}
          {ghostPose}
          {ghostBike}
          ideal={idealT.current}
          idealLabel={style.position ? 'your fit' : 'ideal'}
          target={shownTarget}
          poseEval={evaluation.poses[pi]}
          level={resultsLevel}
          height={dSeg.stature}
          seg={dSeg}
          params={shown.current}
          {toeTip}
          toeClearance={evaluation.toeClearance}
          peakCrank={evaluation.peakKneeCrank}
          crankDeg={crankNow}
          units={app.units}
          editable={app.tab === 'mybike' && !previewing && !peekSetup}
          {whyImpossible}
          options={app.options}
          bikeName={frame.name}
          {previewBanner}
          {peekingLabel}
        />
        <ScoreCard
          {score}
          {styleId}
          {breakdown}
          previewStyle={styleId !== app.styleId}
          from={otherShown ? setupScore(otherShown) : null}
        />
      </div>
      <MetricStrip
        poses={evaluation.poses}
        baselinePoses={baselineEval?.poses ?? null}
        {targets}
        level={resultsLevel}
        activePose={pi}
        toeClearance={evaluation.toeClearance}
      />
    </section>

    <aside class="panel">
      <!-- Desktop panel step switcher directly above the sidebar it controls -->
      <div class="panel-tabs" role="tablist" aria-label="Workspace">
        {#each navTabs as t (t.id)}
          <button
            type="button"
            role="tab"
            aria-selected={app.tab === t.id}
            class="ptab"
            class:on={app.tab === t.id}
            onclick={() => switchTab(t.id)}
          >
            <span class="pstep mono">{t.num}</span>
            <span>{t.label}</span>
          </button>
        {/each}
      </div>

      <div
        class="sheet-handle"
        role="button"
        tabindex="0"
        aria-label="Resize panel"
        onpointerdown={onHandleDown}
        onpointermove={onHandleMove}
        onpointerup={onHandleUp}
        onpointercancel={onHandleUp}
        onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); cycleSheet(); } }}
      >
        <span class="bar"></span>
        <span class="sheet-lbl">
          {app.tab === 'rider' ? 'Rider profile' : app.tab === 'mybike' ? 'Fit adjustments' : 'Bike explorer'}
        </span>
        <span class="sheet-hint mono">{sheet === 'expanded' ? '▼' : sheet === 'collapsed' ? '▲' : '⇅'}</span>
      </div>

      {#if ui.storageFailed}
        <p class="warn" role="status">This browser is not saving what you enter. Export from Settings to keep it.</p>
      {/if}

      <div class="body">
        {#if app.tab === 'rider'}<RiderPanel />
        {:else if app.tab === 'mybike'}<MyBikePanel {layout} {evaluation} {whyImpossible} {reaches} />
        {:else}<FindPanel />{/if}
      </div>
    </aside>
  </div>

  <div class="mob-nav" role="tablist" aria-label="Workspace">
    {#each navTabs as t (t.id)}
      <button
        type="button"
        role="tab"
        aria-selected={app.tab === t.id}
        class:on={app.tab === t.id}
        onclick={() => switchTab(t.id)}
      >
        {#if t.id === 'rider'}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="7" r="4" />
            <path d="M5.5 21a6.5 6.5 0 0 1 13 0" />
          </svg>
        {:else if t.id === 'mybike'}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
          </svg>
        {:else}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        {/if}
        <span>{t.label}</span>
      </button>
    {/each}
  </div>
</div>

<style>
  .shell {
    height: 100dvh;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    padding-top: env(safe-area-inset-top);
    background: var(--bg);
  }

  .workspace {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
  }

  .stage {
    flex: 0 0 44%;
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--canvas);
    transition: flex-basis 0.25s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .shell[data-sheet='expanded'] .stage { flex-basis: 24%; }
  .shell[data-sheet='collapsed'] .stage { flex-basis: calc(100% - 46px); }

  .canvas {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .canvas > :global(.score-cluster) {
    position: absolute;
    right: 12px;
    bottom: 10px;
    z-index: 10;
  }

  .panel {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: var(--bg);
    border-top: 1px solid var(--line);
    box-shadow: 0 -2px 14px rgba(0, 0, 0, 0.05);
    z-index: 15;
    overflow: hidden;
  }

  .panel-tabs { display: none; }

  .sheet-handle {
    flex: none;
    height: 36px;
    padding: 0 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    position: relative;
    background: var(--surface);
    border-bottom: 1px solid var(--line);
    cursor: grab;
    touch-action: none;
    user-select: none;
  }
  .sheet-handle .bar {
    position: absolute;
    left: 50%;
    top: 6px;
    transform: translateX(-50%);
    width: 34px;
    height: 4px;
    border-radius: 999px;
    background: var(--line-strong);
  }
  .sheet-lbl {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--muted);
    margin-top: 4px;
  }
  .sheet-hint { font-size: 11px; color: var(--muted); margin-top: 4px; }

  .body {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .mob-nav {
    flex: none;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    background: var(--surface);
    border-top: 1px solid var(--line);
    padding-bottom: env(safe-area-inset-bottom);
    z-index: 30;
  }
  .mob-nav button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    height: 54px;
    border: 0;
    background: transparent;
    color: var(--muted);
    font-size: 11px;
    font-weight: 600;
    position: relative;
  }
  .mob-nav button.on { color: var(--accent); }
  .mob-nav button.on::before {
    content: '';
    position: absolute;
    top: 0;
    left: 24%;
    right: 24%;
    height: 2.5px;
    border-radius: 0 0 3px 3px;
    background: var(--accent);
  }

  @media (min-width: 900px) {
    .workspace {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 416px;
      transition: grid-template-columns 0.25s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .shell.find-wide .workspace {
      grid-template-columns: minmax(0, 1fr) 440px;
    }
    .stage,
    .shell[data-sheet='expanded'] .stage,
    .shell[data-sheet='collapsed'] .stage {
      flex: none;
      flex-basis: auto;
      height: 100%;
    }
    .canvas > :global(.score-cluster) { right: 16px; bottom: 14px; }
    .panel {
      margin-top: 0;
      border-top: 0;
      border-left: 1px solid var(--line);
      border-radius: 0;
      box-shadow: none;
    }
    .panel-tabs {
      flex: none;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 4px;
      padding: 8px 12px;
      background: var(--surface);
      border-bottom: 1px solid var(--line);
    }
    .ptab {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      height: 34px;
      padding: 0 8px;
      border: 1px solid transparent;
      border-radius: 9px;
      background: transparent;
      color: var(--muted);
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
      transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
    }
    .ptab:hover:not(.on) { background: var(--surface-2); color: var(--ink); }
    .ptab.on {
      background: var(--bg);
      border-color: var(--line);
      color: var(--ink);
      box-shadow: var(--shadow-sm);
    }
    .pstep {
      width: 17px;
      height: 17px;
      border-radius: 5px;
      display: grid;
      place-items: center;
      font-size: 10.5px;
      font-weight: 700;
      background: color-mix(in srgb, var(--muted) 15%, transparent);
      color: var(--muted);
      transition: background 0.14s ease, color 0.14s ease;
    }
    .ptab.on .pstep { background: var(--accent); color: var(--accent-ink); }
    .sheet-handle, .mob-nav { display: none; }
  }

  @media (min-width: 1220px) {
    .shell.find-wide .workspace {
      grid-template-columns: minmax(0, 1fr) 500px;
    }
  }
</style>
