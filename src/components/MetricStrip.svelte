<script lang="ts">
  import { link } from '../lib/link.svelte';
  import type { Level } from '../lib/appData';
  import { metricCost, status } from '../model/score';
  import { TOE_OVERLAP_FLAG } from '../model/verdict';
  import { ui } from '../state.svelte';
  import { METRIC_LABELS, METRIC_ORDER, SIMPLE_METRICS } from '../model/styles';
  import type { Band, MetricId, PoseEval, PoseTarget } from '../model/types';

  let {
    poses,
    baselinePoses = null,
    targets,
    level,
    activePose = 0,
    toeClearance,
  }: {
    poses: PoseEval[];
    /** Baseline pose evaluation when comparing a target against current setup. */
    baselinePoses?: PoseEval[] | null;
    targets: PoseTarget[];
    level: Level;
    activePose?: 0 | 1;
    toeClearance: number;
  } = $props();

  const LEG: MetricId[] = ['knee', 'kneeTop', 'seatAngle', 'kops'];
  const NAME = ['Hoods', 'Drops'];

  const ids = $derived(
    METRIC_ORDER.filter((k) => {
      const b = targets[0].bands[k];
      if (!b) return false;
      if (level === 1) return SIMPLE_METRICS.includes(k);
      if (level === 2) return b.weight > 0;
      return true;
    }),
  );

  /** Active pose row for this metric, plus the companion pose if it has its own band. */
  function metricData(k: MetricId) {
    const hasDrops = !LEG.includes(k) && !!targets[1]?.bands[k];
    const primaryIdx = hasDrops ? activePose : 0;
    const altIdx = hasDrops ? (activePose === 0 ? 1 : 0) : null;
    const band = targets[primaryIdx]!.bands[k]!;
    const val = poses[primaryIdx].metrics[k];
    const baseVal = baselinePoses ? baselinePoses[primaryIdx].metrics[k] : null;
    const st = status(val, band);
    const alt = altIdx !== null ? {
      label: NAME[altIdx],
      val: poses[altIdx].metrics[k],
      band: targets[altIdx]!.bands[k]!,
      st: status(poses[altIdx].metrics[k], targets[altIdx]!.bands[k]!),
    } : null;
    return { primaryIdx, band, val, baseVal, st, alt };
  }

  const statusFocus = $derived(ui.statusHover ?? ui.statusPin);
  const overextended = $derived(poses.some((p) => p.overextended));
  const shortfall = $derived(Math.max(...poses.map((p) => p.legShortfall)));

  const toe = $derived(Number.isFinite(toeClearance) ? Math.round(toeClearance) : null);
  const toeSt = $derived(toe === null ? 'info' : toe < -TOE_OVERLAP_FLAG ? 'off' : toe < 10 ? 'near' : 'ok');
  const TOE_LO = -40;
  const TOE_HI = 80;
  const toePos = (v: number) => Math.max(0, Math.min(100, ((v - TOE_LO) / (TOE_HI - TOE_LO)) * 100));

  const pos = (v: number, b: Band) => {
    const lo = b.min - 3 * b.scale;
    const hi = b.max + 3 * b.scale;
    return Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100));
  };
  const end = (n: number) => String(Math.round(n * 10) / 10);
  const span = (b: Band) => `${end(b.min)}–${end(b.max)}${b.unit}`;
  const fmt = (k: MetricId, v: number) => (k === 'seatAngle' ? v.toFixed(1) : String(Math.round(v)));
</script>

<div class="dock" class:dense={ids.length >= 6}>
  {#each ids as k (k)}
    {@const d = metricData(k)}
    {@const matchesFocus = !statusFocus || d.st === statusFocus || d.alt?.st === statusFocus}
    <div
      class="tile st-{d.st}"
      class:dim={!matchesFocus}
      role="button"
      tabindex="0"
      use:link={{ id: `m:${k}`, pin: true }}
      title="{METRIC_LABELS[k].long} — target {span(d.band)}{d.alt ? ` (${d.alt.label}: ${fmt(k, d.alt.val)}${d.alt.band.unit}, target ${span(d.alt.band)})` : ''}"
    >
      <div class="top">
        <span class="name">{METRIC_LABELS[k].short}</span>
        <span class="dot-ind" style="background: var(--{d.st})"></span>
      </div>

      <div class="valrow">
        <span class="val mono">{fmt(k, d.val)}<span class="u">{d.band.unit}</span></span>
        {#if d.alt}
          <span class="alt mono" class:alt-warn={d.alt.st === 'near' || d.alt.st === 'off'}>
            {d.alt.label === 'Drops' ? 'D' : 'H'} {fmt(k, d.alt.val)}{d.alt.band.unit}
          </span>
        {/if}
      </div>

      <div class="gauge">
        {#if d.st !== 'info'}
          <div class="band" style="left:{pos(d.band.min, d.band)}%; width:{pos(d.band.max, d.band) - pos(d.band.min, d.band)}%"></div>
        {/if}
        {#if d.baseVal !== null && Math.abs(d.baseVal - d.val) >= 0.4}
          <div class="base-tick" style="left:{pos(d.baseVal, d.band)}%"></div>
        {/if}
        <div class="needle" style="left:{pos(d.val, d.band)}%; background: var(--{d.st})"></div>
      </div>

      <div class="foot">
        {#if k === 'knee' && overextended}
          {@const n = Math.max(1, Math.round(shortfall))}
          <span class="range alert mono">Leg {n} mm short</span>
        {:else if d.st !== 'info'}
          <span class="range mono">{span(d.band)}</span>
        {:else}
          <span class="range">reference</span>
        {/if}
        {#if level === 3}
          <span class="cost mono">{metricCost(d.val, d.band).toFixed(1)}</span>
        {/if}
      </div>
    </div>
  {/each}

  <div
    class="tile st-{toeSt}"
    class:dim={!!statusFocus && toeSt !== statusFocus}
    role="button"
    tabindex="0"
    use:link={{ id: 'r:toe', pin: true }}
    title="Toe and front wheel at the closest point of the pedal stroke, bars straight."
  >
    <div class="top">
      <span class="name">Toe</span>
      <span class="dot-ind" style="background: var(--{toeSt})"></span>
    </div>
    <div class="valrow">
      <span class="val mono">{toe === null ? '–' : Math.abs(toe)}<span class="u">mm</span></span>
    </div>
    <div class="gauge">
      <div class="band" style="left:{toePos(0)}%; width:{100 - toePos(0)}%"></div>
      {#if toe !== null}<div class="needle" style="left:{toePos(toe)}%; background: var(--{toeSt})"></div>{/if}
    </div>
    <div class="foot">
      <span class="range" class:alert={toeSt === 'off'}>{toe === null ? 'clear' : toe < 0 ? 'overlap' : 'clear'}</span>
    </div>
  </div>
</div>

<style>
  .dock {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    scroll-snap-type: x proximity;
    padding: 7px 10px;
    scrollbar-width: none;
    background: var(--surface);
    border-top: 1px solid var(--line);
    flex: none;
  }
  .dock::-webkit-scrollbar { display: none; }

  .tile {
    cursor: pointer;
    flex: 0 0 auto;
    scroll-snap-align: start;
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: 10px;
    padding: 6px 10px;
    display: flex;
    align-items: center;
    gap: 8px;
    transition: opacity 0.15s ease, border-color 0.15s ease, background 0.15s ease;
  }
  .tile:hover { border-color: var(--line-strong); background: var(--surface); }
  .tile:global(.linked) {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 8%, var(--surface));
    box-shadow: 0 0 0 1px color-mix(in srgb, var(--accent) 28%, transparent);
  }
  .tile.dim { opacity: 0.3; }
  .tile.st-near { border-color: color-mix(in srgb, var(--near) 45%, var(--line)); background: color-mix(in srgb, var(--near) 5%, var(--surface)); }
  .tile.st-off { border-color: color-mix(in srgb, var(--off) 50%, var(--line)); background: color-mix(in srgb, var(--off) 6%, var(--surface)); }

  .top { display: flex; align-items: center; gap: 5px; }
  .name { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); white-space: nowrap; }
  .dot-ind { width: 6px; height: 6px; border-radius: 50%; flex: none; }

  .valrow { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; }
  .val { font-size: 14px; font-weight: 700; color: var(--ink); line-height: 1.1; white-space: nowrap; }
  .u { font-size: 10.5px; font-weight: 500; color: var(--muted); margin-left: 1px; }
  .alt {
    display: none;
    font-size: 10.5px;
    font-weight: 600;
    color: var(--muted);
    background: var(--surface-2);
    padding: 1px 5px;
    border-radius: 5px;
    white-space: nowrap;
  }
  .alt.alt-warn { color: var(--near); background: var(--near-soft); }

  .gauge, .foot { display: none; }

  @media (min-width: 900px) {
    .dock {
      display: grid;
      grid-auto-flow: column;
      grid-auto-columns: minmax(104px, 1fr);
      overflow-x: auto;
      gap: 8px;
      padding: 10px 14px;
    }
    .dock.dense {
      grid-auto-columns: minmax(94px, 1fr);
    }
    .tile {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 0;
      padding: 9px 11px 8px;
      background: var(--surface);
      position: relative;
      overflow: hidden;
    }
    .tile.st-near::before, .tile.st-off::before {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      top: 0;
      height: 2.5px;
    }
    .tile.st-near::before { background: var(--near); }
    .tile.st-off::before { background: var(--off); }
    .top { justify-content: space-between; margin-bottom: 3px; }
    .val { font-size: 19px; }
    .u { font-size: 11.5px; }
    .alt { display: inline-block; }

    .gauge {
      display: block;
      position: relative;
      height: 6px;
      margin-top: 7px;
      background: var(--surface-2);
      border-radius: 999px;
    }
    .band {
      position: absolute;
      top: 0;
      bottom: 0;
      background: color-mix(in srgb, var(--ok) 24%, transparent);
      border-left: 1.5px solid color-mix(in srgb, var(--ok) 55%, transparent);
      border-right: 1.5px solid color-mix(in srgb, var(--ok) 55%, transparent);
      border-radius: 2px;
      transition: left 0.2s ease, width 0.2s ease;
    }
    .base-tick {
      position: absolute;
      top: -2px;
      bottom: -2px;
      width: 2px;
      margin-left: -1px;
      background: var(--ghost);
      border-radius: 1px;
      opacity: 0.85;
    }
    .needle {
      position: absolute;
      top: -2px;
      width: 10px;
      height: 10px;
      margin-left: -5px;
      border-radius: 50%;
      border: 2px solid var(--surface);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.28);
      transition: left 0.2s ease;
    }

    .foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 4px;
      margin-top: 5px;
    }
    .range { font-size: 10.5px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .range.alert { color: var(--off); font-weight: 700; }
    .cost { font-size: 10px; color: var(--faint); }
  }
</style>
