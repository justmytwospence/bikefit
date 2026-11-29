<script lang="ts">
  import { event } from '../lib/analytics';
  import { link } from '../lib/link.svelte';
  import { enterPeek, leavePeek } from '../lib/peek.svelte';
  import type { ScorePart } from '../model/score';
  import { METRIC_LABELS } from '../model/styles';
  import { app, styleChoices, styleOf } from '../state.svelte';
  import type { MetricId, StyleId } from '../model/types';
  import CustomSelect from './CustomSelect.svelte';

  let { score, styleId, previewStyle = false, from = null, breakdown = null }: {
    score: number;
    styleId: StyleId;
    previewStyle?: boolean;
    from?: number | null;
    breakdown?: { score: number; parts: ScorePart[] } | null;
  } = $props();

  const C = 2 * Math.PI * 16;
  const color = $derived(score >= 85 ? 'var(--ok)' : score >= 60 ? 'var(--near)' : 'var(--off)');
  const STYLE_OWNER = {};
  const styleOpts = $derived(styleChoices().map((s) => ({ value: s.id, label: s.name })));

  let root: HTMLElement | undefined = $state();
  let open = $state(false);
  let hovering = $state(false);
  const shown = $derived((open || hovering) && !!breakdown);
  const LABEL: Record<string, string> = {
    legShort: "Leg can't reach the pedal",
    overreach: "Hands can't reach the bars",
    parts: 'Unusual parts or settings (stem, cranks, cleats, angles)',
  };
  const label = (id: string) => LABEL[id] ?? METRIC_LABELS[id as MetricId].long;
  const rows = $derived((breakdown?.parts ?? []).filter((x) => Math.round(x.points) >= 1).slice(0, 5));
  const delta = $derived(from !== null && from !== score ? score - from : null);
</script>

<svelte:window
  onkeydown={(e) => { if (e.key === 'Escape') open = false; }}
  onpointerdown={(e) => { if (open && root && !root.contains(e.target as Node)) open = false; }}
/>

<div class="score-cluster" bind:this={root}>
  <!-- Unambiguous Riding Style switcher pill -->
  <div class="style-pill" class:peeking={previewStyle}>
    <CustomSelect
      pill
      align="right"
      label={previewStyle ? 'Preview' : 'Style'}
      ariaLabel="Riding style"
      options={styleOpts}
      bind:value={() => app.styleId, (v) => { app.styleId = v; event('Style chosen', { style: v }); }}
      onhover={(v) => (v && v !== app.styleId ? enterPeek(STYLE_OWNER, () => ({ kind: 'style', styleId: v })) : leavePeek(STYLE_OWNER))}
    />
  </div>

  <!-- Dedicated Fit Score badge with clear breakdown trigger -->
  <button
    type="button"
    class="score-pill"
    class:active={shown}
    aria-expanded={shown}
    aria-label="Fit score {score} out of 100 for {styleOf(styleId).name}: click for point breakdown"
    onclick={() => { open = !open; if (open) event('Score explained'); }}
    onpointerenter={(e) => e.pointerType !== 'touch' && (hovering = true)}
    onpointerleave={() => (hovering = false)}
  >
    <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="16" fill="none" stroke="var(--surface-2)" stroke-width="3.8" />
      <circle
        cx="20" cy="20" r="16" fill="none" stroke={color} stroke-width="3.8" stroke-linecap="round"
        stroke-dasharray="{(C * Math.min(100, score)) / 100} {C}" transform="rotate(-90 20 20)"
        style="transition: stroke-dasharray 0.4s cubic-bezier(0.22, 1, 0.36, 1)"
      />
      <text x="20" y="24.5" text-anchor="middle" font-family="var(--font-mono)" font-size="13" font-weight="700" fill="currentColor">{score}</text>
    </svg>
    <span class="meta">
      <span class="k">Fit score</span>
      {#if delta !== null}
        <span class="gain mono" class:pos={delta > 0} class:neg={delta < 0}>{from}→{score} ({delta > 0 ? '+' : ''}{delta})</span>
      {:else}
        <span class="sub">{breakdown ? (rows.length ? `${rows.length} deduction${rows.length === 1 ? '' : 's'}` : 'All in range') : styleOf(styleId).name}</span>
      {/if}
    </span>
  </button>

  {#if shown}
    <div
      class="why"
      role="dialog"
      tabindex="-1"
      aria-label="What costs points"
      onpointerenter={(e) => e.pointerType !== 'touch' && (hovering = true)}
      onpointerleave={() => (hovering = false)}
    >
      <div class="why-head">
        <b>Fit score breakdown</b>
        <span class="mono" style="color:{color}">{score}/100</span>
      </div>
      {#if rows.length}
        <ul>
          {#each rows as r (r.id)}
            <li use:link={r.id in LABEL ? undefined : (`m:${r.id}` as `m:${MetricId}`)}>
              <span>{label(r.id)}</span>
              <span class="pts mono">−{Math.round(r.points)}</span>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="ok-msg">Every measured angle sits cleanly inside its target band.</p>
      {/if}
    </div>
  {/if}
</div>

<style>
  .score-cluster {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .style-pill.peeking :global(.trig) {
    border-color: var(--accent);
  }

  .score-pill {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 3px 13px 3px 4px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--surface) 92%, transparent);
    backdrop-filter: blur(10px);
    border: 1px solid var(--line);
    box-shadow: var(--shadow);
    color: var(--ink);
    text-align: left;
    transition: border-color 0.14s ease, transform 0.1s ease;
  }
  .score-pill:hover, .score-pill.active { border-color: var(--line-strong); }
  .score-pill:active { transform: scale(0.985); }

  .meta { display: flex; flex-direction: column; line-height: 1.2; }
  .k { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
  .sub { font-size: 12px; font-weight: 600; color: var(--ink-2); white-space: nowrap; }
  .gain { font-size: 11.5px; font-weight: 700; white-space: nowrap; }
  .gain.pos { color: var(--ok); }
  .gain.neg { color: var(--off); }

  .why {
    position: absolute;
    right: 0;
    bottom: calc(100% + 8px);
    width: 280px;
    padding: 12px;
    z-index: 25;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 13px;
    box-shadow: var(--shadow-lg);
  }
  .why-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 12.5px;
    padding-bottom: 8px;
    border-bottom: 1px solid var(--line);
    margin-bottom: 6px;
  }
  .why ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
  .why li {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 10px;
    padding: 5px 7px;
    border-radius: 8px;
    font-size: 12.5px;
    color: var(--ink-2);
  }
  .why li:global([data-link]) { cursor: pointer; }
  .why li:global([data-link]):hover, .why li:global(.linked) {
    background: var(--accent-soft);
    color: var(--ink);
    box-shadow: none;
    border-radius: 8px;
  }
  .pts { font-weight: 700; color: var(--off); flex: none; }
  .ok-msg { margin: 2px 0 0; font-size: 12.5px; color: var(--ok); font-weight: 500; }

  @media (max-width: 640px) {
    .style-pill { display: none; }
    .score-pill { padding: 2px 9px 2px 2px; gap: 6px; }
    .score-pill svg { width: 32px; height: 32px; }
    .k { display: none; }
    .sub, .gain { font-size: 11px; }
    .why {
      position: fixed;
      left: 10px;
      right: 10px;
      bottom: calc(64px + env(safe-area-inset-bottom));
      width: auto;
      max-height: 48dvh;
      overflow-y: auto;
      z-index: 90;
    }
  }
</style>
