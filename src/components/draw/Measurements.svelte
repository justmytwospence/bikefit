<script lang="ts">
  import type { Overlay } from '../../draw/overlay';
  import type { Vec2 } from '../../model/vec';

  /** Draws what a linked number measures, with its name and value. */
  let { o, fs, vb, ghost = false }: { o: Overlay | null; fs: number; vb: { x: number; w: number }; ghost?: boolean } = $props();

  const seg = (a: Vec2, b: Vec2) => `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
  const line = (pts: Vec2[]) => 'M ' + pts.map((q) => `${q.x} ${q.y}`).join(' L ');
  const pillW = $derived(o ? o.label.length * fs * 0.58 + fs * 1.1 : 0);
  const pillH = $derived(fs * 1.75);
  const labelX = $derived.by(() => {
    if (!o) return 0;
    return Math.min(vb.x + vb.w - pillW / 2 - 14, Math.max(vb.x + pillW / 2 + 14, o.at.x));
  });
</script>

{#if o}
  <g stroke={ghost ? 'var(--ghost)' : 'var(--accent)'} fill="none" opacity={ghost ? 0.65 : 1}>
    {#each o.strong as s}<path d={line(s)} stroke-width="14" opacity="0.88" />{/each}
    {#each o.dims as d}
      <path d={seg(d.a, d.b)} stroke-width="5" />
      {#each d.ticks as t}<path d={seg(t[0], t[1])} stroke-width="5" />{/each}
      {#each d.ext as e}<path d={seg(e[0], e[1])} stroke-width="3" stroke-dasharray="8 6" opacity="0.7" />{/each}
    {/each}
    {#each o.guides as g}<path d={seg(g[0], g[1])} stroke-width="4" stroke-dasharray="10 8" opacity="0.8" />{/each}
    {#each o.arcs as a}<path d={a} stroke-width="7.5" />{/each}
    {#each o.rings as r}<circle cx={r.c.x} cy={r.c.y} r={r.r} stroke-width="6.5" />{/each}
  </g>
  {#if !ghost}
    <g transform="translate({labelX},{o.at.y}) scale(1,-1)" pointer-events="none">
      <rect x={-pillW / 2} y={-pillH / 2} width={pillW} height={pillH} rx={pillH / 2} fill="var(--accent)" />
      <text
        x="0" y="0" text-anchor="middle" dominant-baseline="central"
        font-family="var(--font-mono)" font-size={fs * 0.88} font-weight="600" fill="var(--accent-ink)" stroke="none"
      >{o.label}</text>
    </g>
  {/if}
{/if}
