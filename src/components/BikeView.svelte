<script lang="ts">
  import { fade } from 'svelte/transition';
  import { HEAD_R, headCenter } from '../draw/body';
  import { angleOf, arcPath, distToSegment, placeLabel, type Obstacle } from '../draw/shapes';
  import { event } from '../lib/analytics';
  import { LEVEL_OPTIONS, type Level } from '../lib/appData';
  import { frameSkeleton } from '../model/geometry';
  import type { RiderPose } from '../model/pose';
  import { outside, status } from '../model/score';
  import { TOE_OVERLAP_FLAG, type Verdict } from '../model/verdict';
  import type {
    Components, FitParams, Frame, Layout, MetricId, PartOptions, PoseEval, PoseTarget, Segments,
  } from '../model/types';
  import type { Impossible } from '../model/limits';
  import type { Vec2 } from '../model/vec';
  import { app, ui } from '../state.svelte';
  import { overlayFor } from '../draw/overlay';
  import { focus } from '../lib/link.svelte';
  import type { Units } from '../lib/units';
  import CustomSelect from './CustomSelect.svelte';
  import Handles from './draw/Handles.svelte';
  import Hits from './draw/Hits.svelte';
  import Arm from './draw/Arm.svelte';
  import Bike from './draw/Bike.svelte';
  import Leg from './draw/Leg.svelte';
  import Torso from './draw/Torso.svelte';
  import FootInset from './FootInset.svelte';
  import Measurements from './draw/Measurements.svelte';
  import Moves, { moves } from './draw/Moves.svelte';

  let {
    frame, components, layout, pose, farPose, ghostPose, ghostBike = null, ideal, idealLabel = 'ideal', target, poseEval, level, height, seg, params,
    toeTip, toeClearance, peakCrank, crankDeg = 0, units, editable, whyImpossible, options,
    bikeName = '', previewBanner = null, peekingLabel = null,
  }: {
    frame: Frame;
    components: Components;
    layout: Layout;
    pose: RiderPose;
    farPose: RiderPose;
    ghostPose: RiderPose | null;
    ghostBike?: { frame: Frame; layout: Layout; params: FitParams; label: string; partsOnly?: boolean } | null;
    ideal: { saddle: Vec2; hoods: Vec2 };
    idealLabel?: string;
    target: PoseTarget;
    poseEval: PoseEval;
    level: Level;
    height: number;
    seg: Segments;
    params: FitParams;
    toeTip: Vec2 | null;
    toeClearance: number;
    peakCrank: number;
    crankDeg?: number;
    units: Units;
    editable: boolean;
    whyImpossible: (p: FitParams) => Impossible | null;
    options: PartOptions;
    bikeName?: string;
    previewBanner?: { name: string; verdict: Verdict; score: number; onMakeMine: () => void; onClose: () => void } | null;
    peekingLabel?: string | null;
  } = $props();

  const f = $derived(focus());
  const fm = $derived(f?.startsWith('m:') ? (f.slice(2) as MetricId) : null);
  const statusFocus = $derived(ui.statusHover ?? ui.statusPin);
  const counts = $derived.by(() => {
    const c = { ok: 0, near: 0, off: 0 } as Record<'ok' | 'near' | 'off', number>;
    for (const k of Object.keys(target.bands) as MetricId[]) {
      const b = target.bands[k]!;
      if (b.weight === 0) continue;
      const st = status(poseEval.metrics[k], b);
      if (st !== 'info') c[st]++;
    }
    return c;
  });
  const CHIPS = [
    ['ok', 'OK', 'in range'],
    ['near', 'Near', 'just outside range'],
    ['off', 'Off', 'outside range'],
  ] as const;

  const sk = $derived(frameSkeleton(frame));
  const LINE = 14;
  const head = $derived(headCenter(pose, height));
  const vb = $derived.by(() => {
    const minX = sk.rearAxle.x - 400;
    const maxX = sk.frontAxle.x + 400;
    const minY = frame.bbDrop - 420;
    const maxY = 0.94 * height;
    return { x: minX, y: -maxY, w: maxX - minX, h: maxY - minY };
  });
  let boxW = $state(0);
  let boxH = $state(0);
  const px = $derived(boxW > 0 && boxH > 0 ? Math.min(boxW / vb.w, boxH / vb.h) : 0.3);
  const fs = $derived(12.5 / px);
  const roomy = $derived(boxW >= 580);
  const moved = $derived(ghostBike?.partsOnly && !roomy ? moves(ghostBike.layout, layout) : []);
  const tyre = $derived(frame.tyreWidth);
  const groundY = $derived(frame.bbDrop - (311 + tyre));

  // Floor tick marks every 200mm anchored to BB x=0
  const floorTicks = $derived.by(() => {
    const out: number[] = [];
    const lo = Math.ceil((vb.x + 80) / 200) * 200;
    const hi = vb.x + vb.w - 80;
    for (let x = lo; x <= hi; x += 200) out.push(x);
    return out;
  });

  const obstacles = $derived<Obstacle[]>([
    { a: pose.hip, b: pose.knee, r: LINE },
    { a: pose.knee, b: pose.ankle, r: LINE },
    { a: pose.hip, b: pose.shoulder, r: LINE },
    { a: pose.shoulder, b: head, r: LINE },
    { a: pose.shoulder, b: pose.elbow, r: LINE },
    { a: pose.elbow, b: pose.hand, r: LINE },
    { a: head, b: head, r: HEAD_R * height },
    { a: layout.saddle, b: layout.nose, r: 20 },
  ]);

  const joints = $derived.by(() => {
    const p = pose;
    const defs: { id: MetricId; c: Vec2; a: number; b: number; r: number; value: number }[] = ([
      { id: fm === 'kneeTop' ? 'kneeTop' : 'knee', c: p.knee, a: angleOf(p.knee, p.hip), b: angleOf(p.knee, p.ankle), r: 85, value: p.kneeAngle },
      { id: 'hip', c: p.hip, a: angleOf(p.hip, p.shoulder), b: angleOf(p.hip, p.knee), r: 85, value: p.hipAngle },
      { id: 'shoulder', c: p.shoulder, a: angleOf(p.shoulder, p.hip), b: angleOf(p.shoulder, p.elbow), r: 70, value: p.shoulderAngle },
      { id: 'elbow', c: p.elbow, a: angleOf(p.elbow, p.shoulder), b: angleOf(p.elbow, p.hand), r: 65, value: p.elbowAngle },
      { id: 'torso', c: p.hip, a: 0, b: angleOf(p.hip, p.shoulder), r: 215, value: p.torsoAngle },
    ] as typeof defs).filter((d) => fm === d.id || ((d.id !== 'hip' || ui.playing || ui.manualCrank !== null) && (level >= 2 || d.id === 'knee' || d.id === 'torso' || d.id === 'hip')));
    const placed: Obstacle[] = [];
    const clr = fs * 1.15;
    return defs.map((d) => {
      const arc = arcPath(d.c, d.a, d.b, d.r);
      const wedge = `M ${d.c.x} ${d.c.y} L ${arc.path.slice(2)} Z`;
      const all = [...obstacles, ...placed];
      const clear = (q: Vec2) => all.every((o) => distToSegment(q, o.a, o.b) > o.r + clr);
      let lbl = placeLabel(d.c, arc.mid, d.r + 44, all, clr, 24, 3);
      if (!clear(lbl)) {
        for (const off of [35, -35, 70, -70, 110, -110, 180]) {
          const q = placeLabel(d.c, arc.mid + off, d.r + 44, all, clr, 24, 3);
          if (clear(q)) { lbl = q; break; }
        }
      }
      placed.push({ a: lbl, b: lbl, r: fs * 1.35 });
      const shownValue = ui.playing || ui.manualCrank !== null ? d.value : poseEval.metrics[d.id];
      return {
        ...d, ...arc, wedge, lbl, on: fm === d.id,
        st: target.bands[d.id] ? status(poseEval.metrics[d.id], target.bands[d.id]!) : 'info',
        shownValue,
      };
    });
  });

  function togglePlay() {
    if (!ui.playing) {
      ui.crank = ui.manualCrank ?? peakCrank;
      ui.manualCrank = null;
    }
    ui.playing = !ui.playing;
  }

  const inBand = $derived(
    !poseEval.overextended && !poseEval.overreach
      && (Object.keys(target.bands) as MetricId[]).every((k) => {
        const b = target.bands[k]!;
        return b.weight === 0 || outside(poseEval.metrics[k], b) === 0;
      }),
  );
  const targets = $derived(inBand || level < 2 ? [] : [
    { key: 'saddle', cur: layout.saddle, tgt: ideal.saddle },
    ...(pose.contact === 'hoods' ? [{ key: 'hand', cur: layout.hoods, tgt: ideal.hoods }] : []),
  ]);
  const overlay = $derived(
    f ? overlayFor({ id: f, layout, frame, components, params, pose, poseEval, seg, toe: toeTip, toeClearance, units }) : null,
  );
  const ghostOverlay = $derived(
    f && ghostBike && !ghostBike.partsOnly
      && (f.startsWith('f:') || f.startsWith('c:') || ['saddleHeight', 'setback', 'spacers', 'stem', 'crank', 'r:seatpost'].includes(f))
      ? overlayFor({
          id: f, layout: ghostBike.layout, frame: ghostBike.frame, components, params: ghostBike.params,
          pose, poseEval, seg, toe: null, toeClearance: Infinity, units,
        })
      : null,
  );

  // Split "Model · Size" cleanly into model name and size chip
  function splitName(raw: string) {
    const cut = raw.lastIndexOf(' · ');
    if (cut < 0) return { model: raw, size: '' };
    return { model: raw.slice(0, cut), size: raw.slice(cut + 3) };
  }
  const bikeTitle = $derived(splitName(bikeName));
  const previewTitle = $derived(previewBanner ? splitName(previewBanner.name) : null);

  const crankClock = $derived(Math.round(((crankDeg % 360) + 360) % 360));
</script>

<div class="wrap" bind:clientWidth={boxW} bind:clientHeight={boxH}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <svg viewBox="{vb.x} {vb.y} {vb.w} {vb.h}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Side view of the bike and rider" onclick={() => (ui.pin = null)}>
    <defs>
      <pattern id="rig-grid" x="0" y="0" width="100" height="100" patternUnits="userSpaceOnUse">
        <circle cx="0" cy="0" r="3" fill="var(--grid-dot)" />
      </pattern>
    </defs>

    <g transform="scale(1,-1)" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <!-- Calibrated BB-origin dot grid -->
      <rect x={vb.x} y={-(vb.y + vb.h)} width={vb.w} height={vb.h} fill="url(#rig-grid)" stroke="none" />

      <!-- Subtle BB (0, 0) datum crosshairs -->
      <line x1="0" y1={groundY} x2="0" y2={-(vb.y)} stroke="var(--grid-axis)" stroke-width="2.5" stroke-dasharray="14 14" />
      <line x1={vb.x} y1="0" x2={vb.x + vb.w} y2="0" stroke="var(--grid-axis)" stroke-width="2.5" stroke-dasharray="14 14" />

      <!-- Floor datum & calibrated 200mm scale ticks -->
      <line x1={vb.x} x2={vb.x + vb.w} y1={groundY} y2={groundY} stroke="var(--ground)" stroke-width="4" />
      {#each floorTicks as tx}
        <line x1={tx} x2={tx} y1={groundY} y2={groundY - (tx === 0 ? 22 : 12)} stroke="var(--ground)" stroke-width={tx === 0 ? 4 : 2.5} />
      {/each}

      <!-- Far leg & crank -->
      <Leg
        pose={farPose} {seg} footStack={components.footStack} cleatOffset={params.cleatOffset} variant="far"
      />
      <line x1="0" y1="0" x2={farPose.spindle.x} y2={farPose.spindle.y} stroke="var(--rider-far)" stroke-width="11" opacity="0.7" />

      <!-- Bike & optional ghost comparison bike/parts -->
      <Bike {frame} {components} {layout} {params} />
      {#if ghostBike}
        <g transition:fade={{ duration: 200 }}>
          <Bike frame={ghostBike.frame} {components} layout={ghostBike.layout} params={ghostBike.params} variant={ghostBike.partsOnly ? 'parts' : 'ghost'} />
        </g>
      {/if}

      <!-- Near crank arm & BB axle -->
      <line x1="0" y1="0" x2={pose.spindle.x} y2={pose.spindle.y} stroke="var(--ink)" stroke-width="14" />
      <circle cx="0" cy="0" r="15" fill="var(--ink)" stroke="none" />
      <circle cx="0" cy="0" r="6" fill="var(--canvas)" stroke="none" />

      <!-- Ghost pose when comparing setups -->
      {#if ghostPose}
        <g transition:fade={{ duration: 200 }}>
          <Torso pose={ghostPose} {height} variant="ghost" />
          <Leg pose={ghostPose} {seg} footStack={components.footStack} cleatOffset={params.cleatOffset} variant="ghost" />
          <Arm pose={ghostPose} variant="ghost" />
        </g>
      {/if}

      <!-- Rider near side (anatomical contour + kinematic skeleton) -->
      <Torso {pose} {height} />
      <Leg
        {pose} {seg} footStack={components.footStack} cleatOffset={params.cleatOffset}
        showBallMark={level >= 2}
      />
      <Arm {pose} />

      <!-- Ideal contact-point crosshairs (Detailed / Expert) -->
      {#each targets as t (t.key)}
        {@const d = Math.hypot(t.cur.x - t.tgt.x, t.cur.y - t.tgt.y)}
        {#if d > 5}
          <line x1={t.cur.x} y1={t.cur.y} x2={t.tgt.x} y2={t.tgt.y} stroke="var(--accent)" stroke-width="4" stroke-dasharray="12 9" />
        {/if}
        <circle cx={t.tgt.x} cy={t.tgt.y} r="15" stroke="var(--accent)" stroke-width="4" stroke-dasharray="7 5" />
        <path
          d="M {t.tgt.x - 30} {t.tgt.y} h 12 M {t.tgt.x + 18} {t.tgt.y} h 12 M {t.tgt.x} {t.tgt.y - 30} v 12 M {t.tgt.x} {t.tgt.y + 18} v 12"
          stroke="var(--accent)" stroke-width="4"
        />
        {#if level >= 2}
          <line x1={t.tgt.x + 12} y1={t.tgt.y + 12} x2={t.tgt.x + 34} y2={t.tgt.y + 34} stroke="var(--accent)" stroke-width="3" />
          <text
            transform="translate({t.tgt.x + 40},{t.tgt.y + 40}) scale(1,-1)" fill="var(--accent)" stroke="none"
            font-family="var(--font-mono)" font-size={fs * 0.78} font-weight="700"
          >{idealLabel}</text>
        {/if}
      {/each}

      <!-- Protractor angle wedges & arcs -->
      <line x1={pose.hip.x} y1={pose.hip.y} x2={pose.hip.x + 215} y2={pose.hip.y} stroke="var(--muted)" stroke-width="3.5" stroke-dasharray="10 10" opacity="0.6" />
      {#each joints as j (j.id)}
        {@const dim = (fm && !j.on) || (statusFocus && j.st !== statusFocus)}
        <path d={j.wedge} fill="var(--{j.st})" stroke="none" opacity={dim ? 0.04 : j.on ? 0.22 : 0.12} />
        <path d={j.path} stroke="var(--{j.st})" stroke-width={j.on ? 14 : 8} opacity={dim ? 0.22 : 0.95} />
      {/each}

      <!-- Precision optical-marker joints -->
      {#each [pose.hip, pose.knee, pose.ankle, pose.shoulder, pose.elbow, pose.hand] as j}
        <circle cx={j.x} cy={j.y} r="14" fill="var(--surface)" stroke="var(--rider)" stroke-width="5.5" />
        <circle cx={j.x} cy={j.y} r="4.5" fill="var(--rider)" stroke="none" />
      {/each}

      <!-- Toe overlap warning halo -->
      {#if toeTip && (toeClearance < 10 || f === 'r:toe')}
        <circle cx={toeTip.x} cy={toeTip.y} r="26" fill={toeClearance < -TOE_OVERLAP_FLAG ? 'var(--off)' : 'var(--near)'} fill-opacity="0.16" stroke={toeClearance < -TOE_OVERLAP_FLAG ? 'var(--off)' : 'var(--near)'} stroke-width="6" />
      {/if}

      <!-- Center-of-mass plumb line (Expert) -->
      {#if level >= 3}
        <line x1={poseEval.comX} y1={groundY} x2={poseEval.comX} y2={pose.hip.y} stroke="var(--accent)" stroke-width="4" stroke-dasharray="12 9" opacity="0.85" />
        <circle cx={poseEval.comX} cy={pose.hip.y - 150} r="22" fill="var(--canvas)" stroke="var(--accent)" stroke-width="6" />
        <path d="M {poseEval.comX - 22} {pose.hip.y - 150} h 44 M {poseEval.comX} {pose.hip.y - 172} v 44" stroke="var(--accent)" stroke-width="5" />
      {/if}

      <!-- Pill-backed monospace angle callouts -->
      {#each joints as j (j.id)}
        {@const dim = (fm && !j.on) || (statusFocus && j.st !== statusFocus)}
        {@const txt = `${Math.round(j.shownValue)}°`}
        {@const sz = j.on ? fs * 1.12 : fs * 0.92}
        {@const pw = txt.length * sz * 0.62 + sz * 0.9}
        {@const ph = sz * 1.65}
        <g transform="translate({j.lbl.x},{j.lbl.y}) scale(1,-1)" opacity={dim ? 0.25 : 1} pointer-events="none">
          <rect
            x={-pw / 2} y={-ph / 2} width={pw} height={ph} rx={ph / 2}
            fill={j.on ? `var(--${j.st})` : 'var(--surface)'}
            stroke="var(--{j.st})"
            stroke-width={j.on ? 0 : sz * 0.14}
          />
          <text
            x="0" y="0" text-anchor="middle" dominant-baseline="central"
            font-family="var(--font-mono)" font-size={sz} font-weight="700"
            fill={j.on ? '#ffffff' : 'var(--ink)'} stroke="none"
          >{txt}</text>
        </g>
      {/each}

      {#if ghostBike?.partsOnly}<Moves from={ghostBike.layout} to={layout} {fs} {vb} labels={roomy} />{/if}
      <Measurements o={ghostOverlay} {fs} {vb} ghost />
      <Measurements o={overlay} {fs} {vb} />
      <Hits {layout} {pose} joints={joints.map((j) => ({ id: j.id, path: j.path }))} {sk} tab={app.tab} />
      <Handles {layout} {pose} {frame} {components} {options} {editable} {whyImpossible} {fs} />
    </g>
  </svg>

  {#if f === 'cleat' || f === 'c:footStack' || f === 'b:footLength' || f === 'b:shoe' || level === 3}
    <FootInset {seg} footStack={components.footStack} cleatOffset={params.cleatOffset} />
  {/if}

  <!-- Top-left: Bike Identity / Preview Banner -->
  <div class="hud-tl" class:has-preview={!!previewBanner}>
    {#if previewBanner && previewTitle}
      <div class="id-pill preview-pill">
        <span class="vdot {previewBanner.verdict}"></span>
        <span class="id-name" title={previewBanner.name}>{previewTitle.model}</span>
        {#if previewTitle.size}<span class="id-sz mono">{previewTitle.size}</span>{/if}
        <span class="pv-sc mono {previewBanner.verdict}">{previewBanner.score}</span>
        <button type="button" class="pv-use" onclick={previewBanner.onMakeMine}>Make mine</button>
        <button type="button" class="pv-x" aria-label="Stop showing preview" onclick={previewBanner.onClose}>✕</button>
      </div>
    {:else if peekingLabel}
      <div class="id-pill peek-pill">
        <span class="pdot"></span>
        <span class="id-name">{peekingLabel}</span>
      </div>
    {:else if bikeTitle.model}
      <div class="id-pill">
        <span class="id-name" title={bikeName}>{bikeTitle.model}</span>
        {#if bikeTitle.size}<span class="id-sz mono">{bikeTitle.size}</span>{/if}
      </div>
    {/if}

    {#if editable && roomy && !previewBanner && !peekingLabel}
      <span class="drag-cue">Drag saddle, bars or pedal</span>
    {/if}
  </div>

  <!-- Top-right: Direct 1-click Hoods/Drops + Detail level -->
  <div class="hud-tr">
    <div class="pose-seg" role="radiogroup" aria-label="Hand position drawn">
      <button type="button" role="radio" aria-checked={app.viewPose === 'hoods'} class:on={app.viewPose === 'hoods'} onclick={() => (app.viewPose = 'hoods')}>Hoods</button>
      <button type="button" role="radio" aria-checked={app.viewPose === 'drops'} class:on={app.viewPose === 'drops'} onclick={() => (app.viewPose = 'drops')}>Drops</button>
    </div>

    {#if roomy}
      <div class="pose-seg" role="radiogroup" aria-label="Detail level">
        {#each LEVEL_OPTIONS as opt (opt.value)}
          {@const lv = Number(opt.value) as Level}
          <button
            type="button" role="radio" aria-checked={app.detail.results === lv} class:on={app.detail.results === lv}
            onclick={() => { app.detail.results = lv; event('View level', { level: lv }); }}
          >{opt.label}</button>
        {/each}
      </div>
    {:else}
      <CustomSelect
        pill
        align="right"
        ariaLabel="Detail level"
        options={LEVEL_OPTIONS}
        bind:value={() => String(app.detail.results), (v) => { app.detail.results = Number(v) as Level; event('View level', { level: Number(v) }); }}
      />
    {/if}
  </div>

  <!-- Bottom-left: Crank Transport + Readable Status Filters & Context Legend -->
  <div class="hud-bl">
    <div class="transport">
      <button
        type="button"
        class="play"
        class:playing={ui.playing}
        aria-label={ui.playing ? 'Pause pedal stroke' : 'Play pedal stroke'}
        onclick={togglePlay}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          {#if ui.playing}
            <rect x="6" y="5" width="4.5" height="14" rx="1.2" />
            <rect x="13.5" y="5" width="4.5" height="14" rx="1.2" />
          {:else}
            <path d="M7.5 4.8v14.4a1 1 0 0 0 1.52.85l11.5-7.2a1 1 0 0 0 0-1.7l-11.5-7.2A1 1 0 0 0 7.5 4.8z" />
          {/if}
        </svg>
      </button>
      <button
        type="button"
        class="crank-read mono"
        title={ui.manualCrank !== null ? 'Reset crank to peak knee extension' : 'Current crank angle (drag pedal to scrub)'}
        class:manual={ui.manualCrank !== null}
        onclick={() => (ui.manualCrank = null)}
      >{crankClock}°</button>
    </div>

    <div class="status-pills">
      {#each CHIPS as [s, short, full] (s)}
        <button
          type="button"
          class="st"
          class:on={statusFocus === s}
          class:none={counts[s] === 0}
          disabled={counts[s] === 0}
          style="--c: var(--{s})"
          aria-pressed={ui.statusPin === s}
          title="Highlight angles {full}"
          onpointerenter={(e) => e.pointerType !== 'touch' && (ui.statusHover = s)}
          onpointerleave={() => (ui.statusHover = null)}
          onclick={() => { ui.statusPin = ui.statusPin === s ? null : s; if (ui.statusPin) event('Status highlighted', { status: s }); }}
        >
          <i class="sdot"></i>
          <span class="mono">{counts[s]}</span>
          <span class="slbl">{short}</span>
        </button>
      {/each}

      {#if ghostPose}
        <span class="lg-chip"><i class="lg-dash"></i>Current</span>
      {/if}
      {#if ghostBike && !ghostBike.partsOnly}
        <span class="lg-chip"><i class="lg-dash"></i>{ghostBike.label}</span>
      {/if}
      {#if !inBand && level >= 2}
        <span class="lg-chip"><i class="lg-ideal"></i>{idealLabel}</span>
      {/if}
      {#each moved as m (m.key)}
        <span class="lg-chip mv mono">{m.label}</span>
      {/each}
    </div>
  </div>
</div>

<style>
  .wrap { position: relative; width: 100%; height: 100%; min-height: 0; overflow: hidden; }
  svg { width: 100%; height: 100%; display: block; }

  /* Top-left identity / preview */
  .hud-tl {
    position: absolute;
    top: 10px;
    left: 12px;
    z-index: 8;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    max-width: calc(100% - 210px);
    pointer-events: none;
  }
  .hud-tl > * { pointer-events: auto; }

  .id-pill {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 32px;
    padding: 0 11px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    backdrop-filter: blur(10px);
    border: 1px solid var(--line);
    box-shadow: var(--shadow-sm);
    font-size: 12.5px;
    max-width: 100%;
  }
  .id-name { font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 240px; }
  .id-sz {
    font-size: 11px;
    font-weight: 700;
    color: var(--ink-2);
    background: var(--surface-2);
    padding: 1px 6px;
    border-radius: 999px;
    flex: none;
  }

  .peek-pill { border-color: color-mix(in srgb, var(--accent) 45%, var(--line)); }
  .pdot { width: 7px; height: 7px; border-radius: 50%; background: var(--accent); flex: none; }

  .preview-pill {
    padding-right: 4px;
    border-color: color-mix(in srgb, var(--accent) 45%, var(--line));
    box-shadow: var(--shadow);
  }
  .preview-pill .id-name { max-width: 260px; }
  .vdot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
  .vdot.fits { background: var(--ok); }
  .vdot.compromise { background: var(--near); }
  .vdot.no { background: var(--off); }
  .pv-sc {
    font-size: 11px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    flex: none;
  }
  .pv-sc.fits { color: var(--ok); background: var(--ok-soft); }
  .pv-sc.compromise { color: var(--near); background: var(--near-soft); }
  .pv-sc.no { color: var(--off); background: var(--off-soft); }
  .pv-use {
    height: 24px;
    padding: 0 10px;
    border: 0;
    border-radius: 999px;
    background: var(--accent);
    color: var(--accent-ink);
    font-size: 11.5px;
    font-weight: 700;
    white-space: nowrap;
  }
  .pv-use:hover { background: var(--accent-hover); }
  .pv-x {
    width: 24px;
    height: 24px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
    font-size: 12px;
    display: grid;
    place-items: center;
  }
  .pv-x:hover { background: var(--surface-2); color: var(--ink); }

  .drag-cue {
    font-size: 11.5px;
    font-weight: 500;
    color: var(--muted);
    background: color-mix(in srgb, var(--surface) 75%, transparent);
    border: 1px dashed var(--line-strong);
    padding: 3px 9px;
    border-radius: 999px;
    pointer-events: none;
  }

  /* Top-right controls */
  .hud-tr {
    position: absolute;
    top: 10px;
    right: 12px;
    z-index: 9;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .pose-seg {
    display: inline-flex;
    padding: 2.5px;
    gap: 2px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    backdrop-filter: blur(10px);
    border: 1px solid var(--line);
    box-shadow: var(--shadow-sm);
  }
  .pose-seg button {
    height: 27px;
    padding: 0 10px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--muted);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    transition: background 0.14s ease, color 0.14s ease;
  }
  .pose-seg button:hover:not(.on) { color: var(--ink); }
  .pose-seg button.on { background: var(--ink); color: var(--bg); }

  /* Bottom-left transport + status filters */
  .hud-bl {
    position: absolute;
    left: 12px;
    bottom: 10px;
    z-index: 8;
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    max-width: calc(100% - 240px);
  }
  .transport {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 3px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--surface) 90%, transparent);
    backdrop-filter: blur(10px);
    border: 1px solid var(--line);
    box-shadow: var(--shadow-sm);
  }
  .play {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 0;
    background: var(--surface-2);
    color: var(--ink);
    display: grid;
    place-items: center;
    transition: background 0.12s ease, color 0.12s ease;
  }
  .play:hover { background: var(--surface-3); }
  .play.playing { background: var(--accent); color: var(--accent-ink); }
  .crank-read {
    height: 30px;
    padding: 0 9px 0 6px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--muted);
    font-size: 11.5px;
    font-weight: 600;
  }
  .crank-read.manual { color: var(--accent); }
  .crank-read:hover { color: var(--ink); }

  .status-pills {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-wrap: wrap;
  }
  .st {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 28px;
    padding: 0 9px;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: color-mix(in srgb, var(--surface) 88%, transparent);
    backdrop-filter: blur(8px);
    font-size: 11.5px;
    font-weight: 600;
    color: var(--ink-2);
    transition: border-color 0.12s ease, background 0.12s ease, opacity 0.12s ease;
  }
  .st:hover:not(:disabled) { border-color: var(--c); color: var(--ink); }
  .st.on { border-color: var(--c); background: color-mix(in srgb, var(--c) 14%, var(--surface)); color: var(--ink); }
  .st.none { opacity: 0.42; cursor: default; }
  .sdot { width: 7px; height: 7px; border-radius: 50%; background: var(--c); flex: none; }
  .slbl { color: var(--muted); font-weight: 500; }

  .lg-chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 28px;
    padding: 0 9px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--surface) 82%, transparent);
    border: 1px solid var(--line);
    font-size: 11.5px;
    color: var(--muted);
    font-weight: 500;
  }
  .lg-dash { display: inline-block; width: 12px; height: 0; border-top: 2px dashed var(--ghost); }
  .lg-ideal { display: inline-block; width: 9px; height: 9px; border-radius: 50%; border: 1.8px dashed var(--accent); }
  .lg-chip.mv { color: var(--accent); border-color: color-mix(in srgb, var(--accent) 35%, var(--line)); font-weight: 600; }

  @media (max-width: 640px) {
    .hud-tl { top: 8px; left: 8px; max-width: calc(100% - 200px); }
    .hud-tl.has-preview {
      top: 40px;
      left: 8px;
      right: 8px;
      max-width: none;
    }
    .hud-tl.has-preview .preview-pill { width: 100%; justify-content: space-between; }
    .hud-tl.has-preview .id-name { flex: 1; max-width: none; }
    .hud-tr { top: 8px; right: 8px; gap: 5px; }
    .id-pill { height: 28px; padding: 0 8px; font-size: 11.5px; gap: 5px; }
    .id-name { max-width: 112px; }
    .pose-seg { padding: 2px; }
    .pose-seg button { height: 24px; padding: 0 8px; font-size: 11.5px; }
    .hud-bl { left: 8px; bottom: 8px; max-width: calc(100% - 140px); gap: 4px; }
    .slbl, .lg-chip { display: none; }
    .st.none { display: none; }
    .st { height: 26px; padding: 0 7px; }
    .play { width: 26px; height: 26px; }
    .crank-read { display: none; }
  }
  @media (max-width: 400px) {
    .hud-tl { max-width: calc(100% - 190px); }
    .id-name { max-width: 92px; }
    .pose-seg button { padding: 0 7px; }
  }
</style>
