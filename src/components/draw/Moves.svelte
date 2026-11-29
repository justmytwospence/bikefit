<script lang="ts" module>
  import type { Layout } from '../../model/types';
  import type { Vec2 } from '../../model/vec';

  function words(a: Vec2, b: Vec2): string {
    const out: string[] = [];
    const dy = Math.round(b.y - a.y);
    const dx = Math.round(b.x - a.x);
    if (Math.abs(dy) >= 3) out.push(`${Math.abs(dy)} mm ${dy > 0 ? 'up' : 'down'}`);
    if (Math.abs(dx) >= 3) out.push(`${Math.abs(dx)} mm ${dx > 0 ? 'forward' : 'back'}`);
    return out.join(', ');
  }

  /** How far the saddle and bars move from one layout to the other; only the ones that move 3 mm or more. */
  export function moves(from: Layout, to: Layout) {
    return [
      { key: 'saddle', name: 'Saddle', a: from.saddle, b: to.saddle },
      { key: 'bars', name: 'Bars', a: from.hoods, b: to.hoods },
    ]
      .map((m) => ({ ...m, text: words(m.a, m.b) }))
      .filter((m) => m.text)
      .map((m) => ({ ...m, label: `${m.name} ${m.text}` }));
  }
</script>

<script lang="ts">
  let { from, to, fs, vb, labels = true }: {
    from: Layout; to: Layout; fs: number; vb: { x: number; w: number }; labels?: boolean;
  } = $props();

  const size = $derived(0.8 * fs);
  const items = $derived(
    moves(from, to).map((m) => {
      const w = m.label.length * 0.58 * size + size * 1.1;
      const h = size * 1.75;
      const cx = m.key === 'saddle'
        ? Math.max(vb.x + w / 2 + 12, m.b.x - 150 - w / 2)
        : Math.min(vb.x + vb.w - w / 2 - 12, m.b.x + 65 + w / 2);
      const cy = m.key === 'saddle' ? m.b.y - 1.5 * fs : m.b.y + 2.4 * fs;
      return { ...m, w, h, cx, cy };
    }),
  );
</script>

{#each items as m (m.key)}
  <line x1={m.a.x} y1={m.a.y} x2={m.b.x} y2={m.b.y} stroke="var(--accent)" stroke-width="5.5" />
  <circle cx={m.a.x} cy={m.a.y} r="9" stroke="var(--ghost)" stroke-width="4.5" fill="var(--canvas)" />
  <circle cx={m.b.x} cy={m.b.y} r="9" fill="var(--accent)" stroke="none" />
  {#if labels}
    <g transform="translate({m.cx},{m.cy}) scale(1,-1)" pointer-events="none">
      <rect x={-m.w / 2} y={-m.h / 2} width={m.w} height={m.h} rx={m.h / 2} fill="var(--surface)" stroke="var(--accent)" stroke-width={size * 0.08} />
      <text
        x="0" y="0" text-anchor="middle" dominant-baseline="central"
        font-family="var(--font-mono)" font-size={size} font-weight="600" fill="var(--accent)" stroke="none"
      >{m.label}</text>
    </g>
  {/if}
{/each}
