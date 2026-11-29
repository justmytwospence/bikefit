<script lang="ts">
  import { event } from '../lib/analytics';
  import { enterPeek, leavePeek } from '../lib/peek.svelte';
  import type { ModelGroup } from '../lib/sizes';
  import { chartPoints, idealFrame, inArea, type Area } from '../lib/stackReach';
  import { ui } from '../state.svelte';

  let { groups, extent, area = $bindable(null), onpick }: {
    groups: ModelGroup[];
    extent: ModelGroup[];
    area?: Area | null;
    onpick: (g: ModelGroup) => void;
  } = $props();

  const W = 420;
  const H = 250;
  const L = 40;
  const R = 12;
  const T = 12;
  const B = 28;
  const OWNER = {};

  const points = $derived(chartPoints(groups));
  const ideal = $derived(idealFrame(groups));
  const groupOf = $derived(new Map(groups.map((g) => [g.key, g])));
  const modelOfFrame = $derived(new Map(groups.flatMap((g) => g.sizes.map((s) => [s.row.frameId, g.key] as const))));
  const dom = $derived.by(() => {
    const all = chartPoints(extent);
    const rs = all.map((p) => p.reach);
    const ss = all.map((p) => p.stack);
    if (ideal) { rs.push(ideal.reach); ss.push(ideal.stack); }
    if (!rs.length) return { r0: 350, r1: 450, s0: 500, s1: 650 };
    const lo = (v: number, s: number) => Math.floor((v - 6) / s) * s;
    const hi = (v: number, s: number) => Math.ceil((v + 6) / s) * s;
    return { r0: lo(Math.min(...rs), 20), r1: hi(Math.max(...rs), 20), s0: lo(Math.min(...ss), 40), s1: hi(Math.max(...ss), 40) };
  });
  const sx = (r: number) => L + ((r - dom.r0) / (dom.r1 - dom.r0)) * (W - L - R);
  const sy = (s: number) => T + (1 - (s - dom.s0) / (dom.s1 - dom.s0)) * (H - T - B);
  const dr = (x: number) => dom.r0 + ((x - L) / (W - L - R)) * (dom.r1 - dom.r0);
  const ds = (y: number) => dom.s0 + (1 - (y - T) / (H - T - B)) * (dom.s1 - dom.s0);
  const rxFor = (mm: number) => (mm / (dom.r1 - dom.r0)) * (W - L - R);
  const ryFor = (mm: number) => (mm / (dom.s1 - dom.s0)) * (H - T - B);

  const ticks = (a: number, b: number, step: number) => {
    const out: number[] = [];
    for (let v = Math.ceil(a / step) * step; v <= b; v += step) out.push(v);
    return out;
  };
  const rTicks = $derived(ticks(dom.r0, dom.r1, 20));
  const sTicks = $derived(ticks(dom.s0, dom.s1, 40));
  const shownFrame = $derived(ui.peek?.kind === 'bike' ? ui.peek.row.frameId : ui.preview?.row.frameId ?? null);
  const shownKey = $derived(shownFrame ? modelOfFrame.get(shownFrame) ?? null : null);
  const lit = $derived(points.find((p) => p.key === shownKey) ?? null);
  const colour = { fits: 'var(--ok)', compromise: 'var(--near)', no: 'var(--off)' } as const;

  let hovered = $state<(typeof points)[number] | null>(null);
  let brush = $state<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  let down: { x: number; y: number } | null = null;

  const activePoint = $derived(hovered ?? lit);

  function at(e: PointerEvent) {
    const svg = e.currentTarget as SVGSVGElement;
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    return { x: q.x, y: q.y };
  }
  function nearest(q: { x: number; y: number }) {
    let best: (typeof points)[number] | null = null;
    let bd = 13;
    for (const p of points) {
      if (area && !inArea(p, area)) continue;
      const d = Math.hypot(sx(p.reach) - q.x, sy(p.stack) - q.y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  function onDown(e: PointerEvent) {
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    down = at(e);
    brush = null;
  }
  function onMove(e: PointerEvent) {
    const q = at(e);
    if (down) {
      if (Math.hypot(q.x - down.x, q.y - down.y) >= 4) brush = { x0: down.x, y0: down.y, x1: q.x, y1: q.y };
      return;
    }
    if (e.pointerType === 'touch') return;
    const p = nearest(q);
    hovered = p;
    if (p) enterPeek(OWNER, () => ({ kind: 'bike', row: p.entry.row, frame: p.entry.frame, other: null }));
    else leavePeek(OWNER);
  }
  function onUp(e: PointerEvent) {
    const q = at(e);
    const b = brush;
    down = null;
    brush = null;
    if (b && Math.abs(b.x1 - b.x0) >= 6 && Math.abs(b.y1 - b.y0) >= 6) {
      const next: Area = { reach: [dr(b.x0), dr(b.x1)], stack: [ds(b.y0), ds(b.y1)] };
      area = next;
      event('Chart brushed', { bikes: points.filter((p) => inArea(p, next)).length });
      return;
    }
    const p = nearest(q);
    if (p) onpick(groupOf.get(p.key)!);
    else area = null;
  }
</script>

<figure class="chart">
  <!-- Live hover / active readout strip -->
  <div class="readout">
    {#if activePoint}
      <span class="rd-dot" style="background: {colour[activePoint.verdict]}"></span>
      <span class="rd-name">{activePoint.entry.row.frameName}</span>
      <span class="rd-geo mono">S {Math.round(activePoint.stack)} · R {Math.round(activePoint.reach)}</span>
      <span class="rd-sc mono">{activePoint.entry.row.result.score}</span>
    {:else if ideal}
      <span class="rd-hint">Drag to filter area · Tap a dot to show on rig</span>
      <span class="rd-geo mono">Ideal S {Math.round(ideal.stack)} · R {Math.round(ideal.reach)}</span>
    {:else}
      <span class="rd-hint">Drag to filter area · Tap a dot to inspect</span>
    {/if}
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_element_interactions, a11y_no_noninteractive_tabindex -->
  <svg
    viewBox="0 0 {W} {H}" role="img" aria-label="Frame reach and stack of each bike, with your ideal frame target"
    onpointerdown={onDown} onpointermove={onMove} onpointerup={onUp} onpointercancel={() => { down = null; brush = null; }}
    onpointerleave={() => { hovered = null; leavePeek(OWNER); }}
  >
    <!-- Plot well -->
    <rect x={L} y={T} width={W - L - R} height={H - T - B} rx="6" fill="var(--canvas)" />

    <!-- Subtle quadrant guidance -->
    <text class="quad" x={L + 8} y={T + 14}>UPRIGHT · SHORT</text>
    <text class="quad" x={W - R - 8} y={H - B - 8} text-anchor="end">LOW · LONG</text>

    {#each rTicks as r (r)}
      <line class="grid" x1={sx(r)} x2={sx(r)} y1={T} y2={H - B} />
      <text class="tick" x={sx(r)} y={H - B + 12} text-anchor="middle">{r}</text>
    {/each}
    {#each sTicks as s (s)}
      <line class="grid" x1={L} x2={W - R} y1={sy(s)} y2={sy(s)} />
      <text class="tick" x={L - 6} y={sy(s) + 3} text-anchor="end">{s}</text>
    {/each}

    <text class="axis" x={(L + W - R) / 2} y={H - 4} text-anchor="middle">REACH (MM)</text>
    <text class="axis" transform="translate(10,{(T + H - B) / 2}) rotate(-90)" text-anchor="middle">STACK (MM)</text>

    {#if ideal}
      <g class="you">
        <ellipse cx={sx(ideal.reach)} cy={sy(ideal.stack)} rx={rxFor(30)} ry={ryFor(30)} fill="var(--accent)" fill-opacity="0.04" stroke-dasharray="3 4" opacity="0.45" />
        <ellipse cx={sx(ideal.reach)} cy={sy(ideal.stack)} rx={rxFor(15)} ry={ryFor(15)} fill="var(--accent)" fill-opacity="0.07" stroke-dasharray="4 3" opacity="0.8" />
        <path d="M {sx(ideal.reach) - 8} {sy(ideal.stack)} h 16 M {sx(ideal.reach)} {sy(ideal.stack) - 8} v 16" stroke-width="1.6" />
        <text x={sx(ideal.reach) + 9} y={sy(ideal.stack) - 8}>YOU</text>
      </g>
    {/if}

    {#each points as p (p.key)}
      <circle
        cx={sx(p.reach)} cy={sy(p.stack)} r="3.4" fill={colour[p.verdict]}
        opacity={area && !inArea(p, area) ? 0.1 : p.verdict === 'no' ? 0.3 : 0.85}
      />
    {/each}

    {#if activePoint}
      <circle cx={sx(activePoint.reach)} cy={sy(activePoint.stack)} r="9" fill={colour[activePoint.verdict]} opacity="0.2" />
      <circle cx={sx(activePoint.reach)} cy={sy(activePoint.stack)} r="5.5" fill={colour[activePoint.verdict]} stroke="var(--surface)" stroke-width="2" />
    {/if}

    {#if brush}
      <rect class="brush" x={Math.min(brush.x0, brush.x1)} y={Math.min(brush.y0, brush.y1)} width={Math.abs(brush.x1 - brush.x0)} height={Math.abs(brush.y1 - brush.y0)} rx="3" />
    {:else if area}
      <rect
        class="brush" x={Math.min(sx(area.reach[0]), sx(area.reach[1]))} y={Math.min(sy(area.stack[0]), sy(area.stack[1]))}
        width={Math.abs(sx(area.reach[1]) - sx(area.reach[0]))} height={Math.abs(sy(area.stack[1]) - sy(area.stack[0]))} rx="3"
      />
    {/if}
  </svg>
</figure>

<style>
  .chart { margin: 6px 0 0; }
  .readout {
    display: flex;
    align-items: center;
    gap: 7px;
    min-height: 24px;
    margin-bottom: 6px;
    font-size: 11.5px;
  }
  .rd-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; }
  .rd-name { flex: 1; min-width: 0; font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rd-hint { flex: 1; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rd-geo { color: var(--muted); font-size: 11px; flex: none; }
  .rd-sc { font-size: 11px; font-weight: 700; color: var(--ink); background: var(--surface-2); padding: 1px 6px; border-radius: 999px; flex: none; }

  svg {
    display: block;
    width: 100%;
    height: auto;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: var(--surface);
    touch-action: none;
    cursor: crosshair;
    user-select: none;
  }
  .grid { stroke: var(--line); stroke-width: 0.7; }
  .tick { font-family: var(--font-mono); font-size: 9px; fill: var(--muted); }
  .axis { font-family: var(--font-mono); font-size: 8.5px; font-weight: 600; letter-spacing: 0.08em; fill: var(--faint); }
  .quad { font-family: var(--font-mono); font-size: 8px; font-weight: 600; letter-spacing: 0.08em; fill: var(--faint); opacity: 0.8; pointer-events: none; }
  .you { stroke: var(--accent); stroke-width: 1.2; fill: var(--accent); pointer-events: none; }
  .you text { font-family: var(--font-mono); font-size: 9px; font-weight: 700; stroke: none; letter-spacing: 0.05em; }
  .brush { fill: color-mix(in srgb, var(--accent) 13%, transparent); stroke: var(--accent); stroke-width: 1.2; stroke-dasharray: 4 3; pointer-events: none; }
</style>
