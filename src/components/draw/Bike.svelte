<script lang="ts">
  import {
    barPath, forkPath, hoodPoints, leverPath, saddlePoints, seatpostHead, smoothClosedPath,
  } from '../../draw/shapes';
  import { frameSkeleton, steerAxis } from '../../model/geometry';
  import type { Components, FitParams, Frame, Layout } from '../../model/types';
  import { add, rotate, scale as vscale, sub, type Vec2 } from '../../model/vec';

  let { frame, components, layout, params, variant = 'solid' }: {
    frame: Frame;
    components: Components;
    layout: Layout;
    params: FitParams;
    /**
     * `ghost` draws only the frame, fork and cockpit in outline, for a second size behind the first; `parts`
     * draws only the saddle, seatpost and cockpit in outline, for another setup on the same frame.
     */
    variant?: 'solid' | 'ghost' | 'parts';
  } = $props();

  const sk = $derived(frameSkeleton(frame));
  const h = $derived(steerAxis(frame));
  const tyre = $derived(frame.tyreWidth);
  const wheelOuter = $derived(311 + tyre);
  const groundY = $derived(frame.bbDrop - wheelOuter);
  const post = $derived(seatpostHead(layout.seatAxisTop, frame.seatTubeAngle, params.seatpostSetback));
  const rear = $derived(layout.saddle.x - 120);
  const spacerTop = $derived(add(layout.headTop, vscale(h, params.spacers + components.headsetCap)));
  const P = (q: Vec2) => `${q.x},${q.y}`;
  const nose0 = $derived({ x: layout.saddle.x + components.saddleLength - 120, y: layout.saddle.y });
  const roll = $derived(params.barRoll ?? 0);
  const hoods0 = $derived(add(layout.clamp, rotate(sub(layout.hoods, layout.clamp), -roll)));
  const tiltT = $derived(`rotate(${params.saddleTilt ?? 0} ${layout.saddle.x} ${layout.saddle.y})`);
  const rollT = $derived(`rotate(${roll} ${layout.clamp.x} ${layout.clamp.y})`);

  // Subtle spoke angles (8 pairs across hub for authentic wheel silhouette without clutter)
  const SPOKES = [0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5];
  const rad = (d: number) => (d * Math.PI) / 180;

  // Tangent chainlines from rear cassette (r=40) to front chainring (r=94)
  const cassetteR = 40;
  const ringR = 94;
  const chainLines = $derived.by(() => {
    const a = sk.rearAxle;
    const dx = -a.x;
    const dy = -a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const base = Math.atan2(dy, dx);
    const phi = Math.acos(Math.max(-1, Math.min(1, (ringR - cassetteR) / dist)));
    const aTop = base + Math.PI - phi;
    const aBot = base - Math.PI + phi;
    return [
      {
        x1: a.x + cassetteR * Math.cos(aTop), y1: a.y + cassetteR * Math.sin(aTop),
        x2: ringR * Math.cos(aTop), y2: ringR * Math.sin(aTop),
      },
      {
        x1: a.x + cassetteR * Math.cos(aBot), y1: a.y + cassetteR * Math.sin(aBot),
        x2: ringR * Math.cos(aBot), y2: ringR * Math.sin(aBot),
      },
    ];
  });

  // Individual 5mm spacer separator ticks along the steerer
  const spacerTicks = $derived.by(() => {
    const out: { a: Vec2; b: Vec2 }[] = [];
    const n = { x: -h.y, y: h.x };
    for (let s = 5; s < params.spacers; s += 5) {
      const c = add(layout.headTop, vscale(h, components.headsetCap + s));
      out.push({ a: add(c, vscale(n, -14)), b: add(c, vscale(n, 14)) });
    }
    return out;
  });
</script>

{#snippet cockpitOutline(color: string)}
<g stroke={color} opacity="0.72">
  <line x1={layout.headTop.x} y1={layout.headTop.y} x2={spacerTop.x} y2={spacerTop.y} stroke-width="12" stroke-dasharray="14 10" />
  <line x1={layout.stemBase.x} y1={layout.stemBase.y} x2={layout.clamp.x} y2={layout.clamp.y} stroke-width="8" stroke-dasharray="14 10" />
  <path d={barPath(layout.clamp, components.barReach, components.barDrop)} stroke-width="7" stroke-dasharray="14 10" transform={rollT} />
</g>
{/snippet}

{#if variant === 'parts'}
  <g stroke="var(--ghost)" opacity="0.72" stroke-dasharray="14 10">
    <line x1={sk.seatCluster.x} y1={sk.seatCluster.y} x2={post.postTop.x} y2={post.postTop.y} stroke-width="8" />
    <line x1={post.postTop.x} y1={post.postTop.y} x2={post.head.x} y2={post.head.y} stroke-width="8" />
    <path d={smoothClosedPath(saddlePoints(layout.saddle, nose0))} stroke-width="6" transform={tiltT} />
  </g>
  {@render cockpitOutline('var(--ghost)')}
{:else if variant === 'ghost'}
  <g stroke="var(--ghost)" opacity="0.62" stroke-dasharray="22 14">
    <polyline points={[sk.bb, sk.seatCluster, sk.headTop, sk.headBottom, sk.bb].map(P).join(' ')} stroke-width="8" />
    <polyline points={[sk.seatCluster, sk.rearAxle, sk.bb].map(P).join(' ')} stroke-width="6" />
    <path d={forkPath(sk.headBottom, sk.frontAxle, h)} stroke-width="7" />
  </g>
  {@render cockpitOutline('var(--ghost)')}
{:else}
  <!-- Soft floor contact shadows under both tyres -->
  <ellipse cx={sk.rearAxle.x} cy={groundY} rx="120" ry="12" fill="var(--ground-shadow)" stroke="none" />
  <ellipse cx={sk.frontAxle.x} cy={groundY} rx="120" ry="12" fill="var(--ground-shadow)" stroke="none" />

  <!-- Wheels: subtle spokes, deep carbon-style rim, distinct tyre -->
  {#each [sk.rearAxle, sk.frontAxle] as a}
    <g opacity="0.16" stroke="var(--frame)" stroke-width="2.5">
      {#each SPOKES as deg}
        {@const c = Math.cos(rad(deg))}
        {@const s = Math.sin(rad(deg))}
        <line x1={a.x - 274 * c} y1={a.y - 274 * s} x2={a.x + 274 * c} y2={a.y + 274 * s} />
      {/each}
    </g>
    <!-- Tyre -->
    <circle cx={a.x} cy={a.y} r={311 + tyre / 2} stroke="var(--tyre)" stroke-width={tyre} opacity="0.72" />
    <!-- Tyre outer edge hairline -->
    <circle cx={a.x} cy={a.y} r={311 + tyre - 2} stroke="var(--frame-hi)" stroke-width="2" opacity="0.35" />
    <!-- Aero rim section -->
    <circle cx={a.x} cy={a.y} r="293" stroke="var(--rim)" stroke-width="22" opacity="0.58" />
    <circle cx={a.x} cy={a.y} r="282" stroke="var(--frame)" stroke-width="3" opacity="0.5" />
    <!-- Brake rotor hint -->
    <circle cx={a.x} cy={a.y} r="76" stroke="var(--frame)" stroke-width="4" stroke-dasharray="10 8" opacity="0.22" />
    <!-- Hub shell & axle -->
    <circle cx={a.x} cy={a.y} r="22" fill="var(--frame)" stroke="none" opacity="0.88" />
    <circle cx={a.x} cy={a.y} r="9" fill="var(--canvas)" stroke="none" />
  {/each}

  <!-- Drivetrain: rear cassette, clean chainlines, front chainring -->
  <g stroke="var(--drivetrain)" opacity="0.68">
    <circle cx={sk.rearAxle.x} cy={sk.rearAxle.y} r={cassetteR} stroke-width="5" stroke-dasharray="4 4" />
    <circle cx={sk.rearAxle.x} cy={sk.rearAxle.y} r="28" stroke-width="2.5" opacity="0.65" />
    {#each chainLines as ln}
      <line x1={ln.x1} y1={ln.y1} x2={ln.x2} y2={ln.y2} stroke-width="3.5" opacity="0.42" />
    {/each}
  </g>

  <!-- Main frame silhouette -->
  <g stroke="var(--frame)">
    <polyline points={[sk.bb, sk.rearAxle, sk.seatCluster].map(P).join(' ')} stroke-width="14" />
    <line x1={sk.bb.x} y1={sk.bb.y} x2={sk.seatCluster.x} y2={sk.seatCluster.y} stroke-width="24" />
    <line x1={sk.seatCluster.x} y1={sk.seatCluster.y} x2={sk.headTop.x} y2={sk.headTop.y} stroke-width="22" />
    <line x1={sk.headBottom.x} y1={sk.headBottom.y} x2={sk.bb.x} y2={sk.bb.y} stroke-width="30" />
    <line x1={sk.headTop.x} y1={sk.headTop.y} x2={sk.headBottom.x} y2={sk.headBottom.y} stroke-width="36" />
    <path d={forkPath(sk.headBottom, sk.frontAxle, h)} stroke-width="20" />
  </g>
  <!-- Crisp drafting centerline accent on primary tubes -->
  <g stroke="var(--frame-hi)" opacity="0.32">
    <line x1={sk.seatCluster.x} y1={sk.seatCluster.y} x2={sk.headTop.x} y2={sk.headTop.y} stroke-width="4" />
    <line x1={sk.headBottom.x} y1={sk.headBottom.y} x2={sk.bb.x} y2={sk.bb.y} stroke-width="5" />
    <path d={forkPath(sk.headBottom, sk.frontAxle, h)} stroke-width="4" />
  </g>

  <!-- Seatpost, clamp & saddle -->
  <g stroke="var(--part)">
    <line x1={sk.seatCluster.x} y1={sk.seatCluster.y} x2={post.postTop.x} y2={post.postTop.y} stroke-width="15" />
    <line x1={post.postTop.x} y1={post.postTop.y} x2={post.head.x} y2={post.head.y} stroke-width="13" />
    <line x1={rear + 50} y1={layout.saddle.y - 30} x2={nose0.x - 50} y2={nose0.y - 30} stroke-width="5.5" />
  </g>
  <rect x={post.head.x - 16} y={layout.saddle.y - 38} width="32" height="18" rx="4" fill="var(--part)" stroke="none" />
  <path d={smoothClosedPath(saddlePoints(layout.saddle, nose0))} fill="var(--ink)" stroke="none" transform={tiltT} />

  <!-- Headset spacer stack + separator rings -->
  <line x1={layout.headTop.x} y1={layout.headTop.y} x2={spacerTop.x} y2={spacerTop.y} stroke="var(--part)" stroke-width="28" stroke-linecap="butt" />
  {#each spacerTicks as t}
    <line x1={t.a.x} y1={t.a.y} x2={t.b.x} y2={t.b.y} stroke="var(--canvas)" stroke-width="2.5" opacity="0.55" />
  {/each}

  <!-- Stem, drop bars, brake lever & hoods -->
  <line x1={layout.stemBase.x} y1={layout.stemBase.y} x2={layout.clamp.x} y2={layout.clamp.y} stroke="var(--ink)" stroke-width="16" />
  <circle cx={layout.clamp.x} cy={layout.clamp.y} r="12" fill="var(--part)" stroke="none" />
  <g transform={rollT}>
    <path d={barPath(layout.clamp, components.barReach, components.barDrop)} stroke="var(--ink)" stroke-width="13" />
    <path d={leverPath(layout.clamp, components.barReach, components.barDrop)} stroke="var(--part)" stroke-width="8" />
    <path d={smoothClosedPath(hoodPoints(layout.clamp, hoods0, components.barReach))} fill="var(--ink)" stroke="none" />
  </g>

  <!-- Chainring & spider at BB origin -->
  <g stroke="var(--drivetrain)">
    <circle cx="0" cy="0" r={ringR} stroke-width="7" stroke-dasharray="4 4" opacity="0.82" />
    <circle cx="0" cy="0" r="83" stroke-width="3" opacity="0.5" />
    {#each [0, 90, 180, 270] as a}
      <line x1="0" y1="0" x2={81 * Math.cos(rad(a + 45))} y2={81 * Math.sin(rad(a + 45))} stroke-width="5.5" opacity="0.4" />
    {/each}
  </g>
{/if}
