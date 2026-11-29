<script lang="ts">
  import { peek } from '../lib/peek.svelte';
  import type { SizeEntry } from '../lib/sizes';
  import type { Peek } from '../state.svelte';

  let { entries, activeId = null, onpick, peekOf }: {
    entries: SizeEntry[];
    activeId?: string | null;
    onpick?: (e: SizeEntry) => void;
    peekOf?: (e: SizeEntry) => Peek;
  } = $props();

  const SPAN = 60;
  const X0 = 42;
  const X1 = 216;
  const ROW = 22;
  const TOP = 20;
  const x = (mm: number) => X0 + ((Math.max(-SPAN, Math.min(SPAN, mm)) + SPAN) / (2 * SPAN)) * (X1 - X0);

  const rows = $derived(
    entries.flatMap((e) => {
      const r = e.row.result.facts.stockRange;
      if (!r || r.high.y < -SPAN || r.low.y > SPAN) return [];
      const rise = r.high.y - r.low.y;
      const reach = r.low.x + (rise === 0 ? 0 : (-r.low.y / rise) * (r.high.x - r.low.x));
      const note = Math.abs(reach) < 5 ? 'same reach' : `${Math.round(Math.abs(reach))} mm ${reach > 0 ? 'longer' : 'shorter'}`;
      return [{ e, low: r.low.y, high: r.high.y, dot: r.low.y + r.share * rise, note }];
    }),
  );
  const height = $derived(TOP + rows.length * ROW + 6);
</script>

{#if rows.length}
  <figure class="map">
    <svg viewBox="0 0 308 {height}" role="img" aria-label="How high each size can put the bars, against your bar height">
      <text class="hint" x={X0} y="11">LOWER</text>
      <text class="hint" x={X1} y="11" text-anchor="end">HIGHER</text>
      <text class="you" x={x(0)} y="11" text-anchor="middle">YOU</text>
      <line class="youline" x1={x(0)} x2={x(0)} y1="15" y2={height - 4} />
      {#each rows as r, i (r.e.frame.id)}
        {@const y = TOP + i * ROW + ROW / 2}
        {@const on = r.e.frame.id === activeId}
        <g class="row {r.e.standing}" class:on>
          <text class="size" x="6" y={y + 4}>{r.e.size}</text>
          <line class="bar" x1={x(r.low)} x2={x(r.high)} y1={y} y2={y} />
          <circle cx={x(r.dot)} cy={y} r="3.4" />
          <text class="note" x={X1 + 8} y={y + 3.5}>{r.note}</text>
          {#if onpick}
            <rect
              class="hit" x="0" y={y - ROW / 2} width="308" height={ROW}
              role="button" tabindex="-1" aria-label="Show size {r.e.size}" onclick={() => onpick(r.e)}
              use:peek={() => peekOf?.(r.e) ?? null}
              onkeydown={(ev) => { if (ev.key === 'Enter') onpick(r.e); }}
            />
          {/if}
        </g>
      {/each}
    </svg>
  </figure>
{/if}

<style>
  .map { margin: 8px 0 0; }
  svg { display: block; width: 100%; height: auto; background: var(--canvas); border: 1px solid var(--line); border-radius: 9px; }
  .hint { font-family: var(--font-mono); font-size: 8px; font-weight: 600; letter-spacing: 0.05em; fill: var(--faint); }
  .you { font-family: var(--font-mono); font-size: 8.5px; font-weight: 700; fill: var(--accent); letter-spacing: 0.05em; }
  .youline { stroke: var(--accent); stroke-width: 1.4; stroke-dasharray: 3 3; }
  .row { color: var(--muted); }
  .row.pick, .row.alt { color: var(--ok); }
  .row.ok { color: var(--near); }
  .row.far, .row.no { opacity: 0.4; }
  .size { font-family: var(--font-mono); font-size: 10.5px; font-weight: 700; fill: currentColor; }
  .bar { stroke: currentColor; stroke-width: 5.5; stroke-linecap: round; opacity: 0.55; }
  .row.on .bar { opacity: 1; stroke-width: 7.5; }
  circle { fill: var(--surface); stroke: currentColor; stroke-width: 2; }
  .note { font-family: var(--font-mono); font-size: 9px; fill: var(--muted); }
  .row.on .note, .row.on .size { fill: var(--ink); }
  .hit { fill: transparent; cursor: pointer; outline: none; }
</style>
