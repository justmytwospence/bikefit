<script lang="ts">
  import { event } from '../lib/analytics';
  import { forwardLayout } from '../model/geometry';
  import { offsetText, reportInseam, reportPosition } from '../model/fitReport';
  import { lengthField, toDisplay } from '../lib/units';
  import type { FitParams } from '../model/types';
  import { activeFrame, addReport, app, applyReport, fittedNow, removeReport } from '../state.svelte';
  import NumberField from './NumberField.svelte';

  const r = $derived(app.report);
  const frame = $derived(activeFrame());
  const summary = $derived(
    r ? `${r.label || 'Your fit'} · saddle ${r.saddleHeight} mm · hoods ${r.gripReach} mm` : 'Import numbers from a pro fit (Retül)',
  );
  const fitted = $derived(fittedNow());
  const inseamF = $derived(lengthField(app.units, 'cm', 600, 1050));
  const show = (mm: number) => `${toDisplay(mm, inseamF)} ${inseamF.unit}`;
  const suggestedInseam = $derived(
    fitted?.problem === 'pedal' && r ? reportInseam($state.snapshot(r), $state.snapshot(app.body), app.components, app.effort ?? 'tempo') : null,
  );
  function aim() {
    app.styleId = 'fitted';
    event('Style chosen', { style: 'fitted' });
  }
  function matchInseam() {
    if (suggestedInseam === null) return;
    app.body.inseam = suggestedInseam;
    event('Inseam matched');
  }
  const onThisBike = $derived.by(() => {
    if (!r) return '';
    const pos = reportPosition($state.snapshot(r), app.components);
    const L = forwardLayout(frame, app.components, $state.snapshot(app.baseline) as FitParams);
    return `On ${frame.name}: saddle ${offsetText({ x: L.saddle.x - pos.saddle.x, y: L.saddle.y - pos.saddle.y })}, hoods ${offsetText({ x: L.hoods.x - pos.hoods.x, y: L.hoods.y - pos.hoods.y })}.`;
  });
</script>

<details class="card sec" bind:open={app.riderOpen.report}>
  <summary>
    <div class="sum-row">
      <b>Fit report</b>
      <span class="badge" class:active={!!r}>{r ? (app.styleId === 'fitted' ? 'Target active' : 'Loaded') : 'Optional'}</span>
    </div>
    <span class="muted small">{summary}</span>
  </summary>
  <div class="sec-body">
    {#if !r}
      <p class="muted small">Enter measurements from a professional fit (named as on a Retül Zin report) to copy onto your bike or aim at as your personal target.</p>
      <button type="button" class="btn small" onclick={addReport}>Add fit report</button>
    {:else}
      <label class="name">
        <span>Fitter &amp; date</span>
        <input type="text" placeholder="e.g. Retül Studio · May 2026" bind:value={app.report!.label} />
      </label>
      <div class="two">
        <NumberField label="Saddle height" unit="mm" min={500} max={950} step={1} hint="BB centre to the middle of the saddle top (Saddle Height)" bind:value={app.report!.saddleHeight} />
        <NumberField label="Seat angle" unit="°" min={65} max={80} step={0.1} hint="BB centre to the middle of the saddle top, from horizontal (Eff. Seat Tube Angle)" bind:value={app.report!.seatAngle} />
        <NumberField label="Saddle setback" unit="mm" min={-150} max={50} step={1} hint="BB centre to the saddle nose, horizontally; negative behind BB (Saddle Setback)" bind:value={app.report!.saddleSetback} />
        <NumberField label="Saddle angle" unit="°" min={-15} max={10} step={0.5} hint="+ nose up, − nose down (Saddle Angle)" bind:value={app.report!.saddleAngle} />
        <NumberField label="Hoods reach" unit="mm" min={350} max={750} step={1} hint="BB centre forward to trough of the hoods (BB to Grip Reach)" bind:value={app.report!.gripReach} />
        <NumberField label="Hoods drop" unit="mm" min={-250} max={100} step={1} hint="Middle of saddle top down to trough of hoods; negative when lower (Grip Drop)" bind:value={app.report!.gripDrop} />
        <NumberField label="Crank length" unit="mm" min={145} max={180} step={2.5} bind:value={app.report!.crankLength} />
      </div>
      <p class="diff mono">{onThisBike}</p>

      {#if fitted?.style}
        {#if app.styleId === 'fitted'}
          <p class="aim-on small">All targets and Find a bike now aim at this position (My fit).</p>
        {:else}
          <button type="button" class="btn small primary full" onclick={aim}>Aim at this position (My fit)</button>
        {/if}
      {:else if fitted?.problem === 'pedal'}
        <div class="alert-box small">
          With a {show(app.body.inseam)} inseam your foot cannot reach the pedal here.
          {#if suggestedInseam !== null}
            Fit suggests an inseam near <b>{show(suggestedInseam)}</b>.
            <button type="button" class="btn small primary" style="margin-top:8px" onclick={matchInseam}>Set inseam to {show(suggestedInseam)}</button>
          {/if}
        </div>
      {:else if fitted?.problem === 'bars'}
        <div class="alert-box small">Hoods are out of reach for your arm and torso lengths. Check hoods numbers or arm length.</div>
      {/if}

      <div class="row">
        <button type="button" class="btn small" onclick={() => applyReport('current')}>Set as current</button>
        <button type="button" class="btn small" onclick={() => applyReport('target')}>Set as target</button>
        <button type="button" class="relink" onclick={removeReport}>Remove</button>
      </div>
    {/if}
  </div>
</details>

<style>
  .sec { padding: 0; margin-bottom: 8px; overflow: hidden; }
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
  .sum-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .sum-row b { font-size: 13px; font-weight: 700; color: var(--ink); }
  .sum-row b::after { content: ' ▾'; color: var(--muted); font-weight: 400; }
  .sec[open] .sum-row b::after { content: ' ▴'; }
  .badge {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--muted);
    background: var(--surface-2);
    padding: 1px 7px;
    border-radius: 999px;
  }
  .badge.active { color: var(--accent); background: var(--accent-soft); }
  .sec-body { padding: 12px 14px 14px; border-top: 1px solid var(--line); }

  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 14px; }
  .name { display: block; margin-bottom: 10px; font-weight: 600; font-size: 12px; color: var(--ink-2); }
  .name span { display: block; margin-bottom: 5px; }
  .diff {
    font-size: 11.5px;
    color: var(--muted);
    background: var(--bg);
    border: 1px solid var(--line);
    padding: 7px 9px;
    border-radius: 8px;
    margin: 4px 0 10px;
  }
  .aim-on {
    color: var(--ok);
    font-weight: 600;
    background: var(--ok-soft);
    padding: 7px 10px;
    border-radius: 8px;
    margin: 0 0 10px;
  }
  .alert-box {
    padding: 9px 11px;
    border-radius: 9px;
    background: var(--near-soft);
    border: 1px solid color-mix(in srgb, var(--near) 35%, transparent);
    margin-bottom: 10px;
  }
  .full { width: 100%; margin-bottom: 8px; }
  .row { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
  .relink { border: 0; background: transparent; color: var(--off); font-weight: 600; font-size: 12px; padding: 0 6px; margin-left: auto; }
  .relink:hover { text-decoration: underline; }
</style>
