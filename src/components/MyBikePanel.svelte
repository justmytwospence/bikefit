<script lang="ts">
  import { contactReadouts } from '../model/readouts';
  import type { Impossible } from '../model/limits';
  import type { Evaluation, FitParams, Layout, ParamKey } from '../model/types';
  import { activeFrame, app, currentMismatch, ladderKey, refreshLadder, setKnob, ui } from '../state.svelte';
  import BodyMismatch from './BodyMismatch.svelte';
  import { link } from '../lib/link.svelte';
  import BikePicker from './BikePicker.svelte';
  import ChangesCard from './ChangesCard.svelte';
  import FrameDetails from './FrameDetails.svelte';
  import ImpossibleBanner from './ImpossibleBanner.svelte';
  import KnobField from './KnobField.svelte';
  import LadderSwitch from './LadderSwitch.svelte';

  let { layout, evaluation, whyImpossible, reaches }: {
    layout: Layout; evaluation: Evaluation; whyImpossible: (p: FitParams) => Impossible | null;
    reaches: (p: FitParams) => boolean;
  } = $props();

  const resultsLv = $derived(app.detail.results);
  const frame = $derived(activeFrame());
  const ed = $derived(ui.editing === 'current' ? app.baseline : app.current);
  const isTarget = $derived(ui.editing === 'target');
  const cur = $derived($state.snapshot(ed) as FitParams);
  const blocked = $derived(whyImpossible(cur));
  const mismatch = $derived(currentMismatch());
  const readouts = $derived(contactReadouts(layout, cur, evaluation, resultsLv));

  $effect(() => {
    if (ui.dragging) return;
    const k = ladderKey();
    if (ui.ladder?.key === k) return;
    const t = setTimeout(refreshLadder, 400);
    return () => clearTimeout(t);
  });

  const GROUPS: { title: string; keys: ParamKey[] }[] = [
    { title: 'Saddle', keys: ['saddleHeight', 'railOffset', 'seatpostSetback', 'saddleTilt'] },
    { title: 'Cockpit', keys: ['spacers', 'stemLength', 'stemAngle', 'barRoll'] },
    { title: 'Cranks & cleats', keys: ['cleatOffset', 'crankLength'] },
  ];
</script>

<div class="scroll">
  {#if mismatch}<BodyMismatch {mismatch} />
  {:else if blocked}<ImpossibleBanner {frame} why={blocked} current={cur} {whyImpossible} {reaches} setSaddle={(v) => setKnob('saddleHeight', v)} />{/if}
  {#if ui.reportNote}<p class="card small report-note">{ui.reportNote}</p>{/if}

  <BikePicker />

  <h2>Setup ladder</h2>
  <LadderSwitch />

  {#snippet groups()}
    {#each GROUPS as g (g.title)}
      <div class="group-card">
        <h3>{g.title}</h3>
        {#each g.keys as k (k)}<KnobField {k} {whyImpossible} />{/each}
      </div>
    {/each}
  {/snippet}

  {#if isTarget}
    <ChangesCard {whyImpossible} />
    <details class="card sec">
      <summary>
        <b>All settings</b>
        <span class="muted small">Fine-tune any part manually</span>
      </summary>
      <div class="sec-body">{@render groups()}</div>
    </details>
  {:else}
    <div class="cur-groups">{@render groups()}</div>
  {/if}

  {#if readouts.length}
    <div class="card readouts">
      <h2>Contact points</h2>
      <dl>
        {#each readouts as r (r.id)}
          <div role="button" tabindex="0" class="ro" use:link={{ id: r.link, pin: true }}>
            <dt>{r.label}</dt>
            <dd class="mono">{r.value}</dd>
          </div>
        {/each}
      </dl>
    </div>
  {/if}

  {#if ui.error}<p class="err small">{ui.error}</p>{/if}

  <details class="card sec">
    <summary>
      <b>Frame geometry &amp; parts</b>
      <span class="muted small mono">Stack {frame.stack} · Reach {frame.reach} mm</span>
    </summary>
    <div class="sec-body"><FrameDetails /></div>
  </details>
</div>

<style>
  .scroll { flex: 1; overflow-y: auto; padding: 14px 16px 24px; }
  .report-note { border-color: color-mix(in srgb, var(--accent) 40%, var(--line)); background: var(--accent-soft); }
  .cur-groups { margin-top: 14px; display: flex; flex-direction: column; gap: 10px; }

  .group-card {
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--radius);
    padding: 12px 14px 6px;
    box-shadow: var(--shadow-sm);
  }
  .sec-body .group-card {
    background: transparent;
    border: 0;
    border-radius: 0;
    box-shadow: none;
    padding: 0;
    margin-bottom: 12px;
  }
  .sec-body .group-card:last-child { margin-bottom: 0; }
  h3 {
    font-size: 10.5px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
    font-weight: 700;
    margin: 0 0 8px;
  }

  .sec { padding: 0; margin-top: 10px; overflow: hidden; }
  .sec summary {
    cursor: pointer;
    padding: 11px 14px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    list-style: none;
    transition: background 0.12s ease;
  }
  .sec summary:hover { background: color-mix(in srgb, var(--surface-2) 55%, var(--surface)); }
  .sec summary::-webkit-details-marker { display: none; }
  .sec summary b { font-size: 13px; font-weight: 700; color: var(--ink); }
  .sec summary b::after { content: ' ▾'; color: var(--muted); font-weight: 400; }
  .sec[open] summary b::after { content: ' ▴'; }
  .sec-body { padding: 12px 14px 14px; border-top: 1px solid var(--line); }

  .readouts { margin-top: 12px; padding: 12px 14px; }
  .readouts h2 { margin-top: 0; margin-bottom: 6px; }
  dl { margin: 0; display: flex; flex-direction: column; gap: 2px; }
  dl div {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 8px;
    margin: 0 -8px;
    font-size: 13px;
    border-radius: 8px;
  }
  .ro { cursor: pointer; }
  .ro:hover { background: var(--surface-2); }
  .ro:global(.linked) {
    background: var(--accent-soft);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 38%, transparent);
  }
  dt { color: var(--muted); }
  dd { margin: 0; font-weight: 600; color: var(--ink); text-align: right; }
  .err { color: var(--off); font-weight: 600; }
</style>
