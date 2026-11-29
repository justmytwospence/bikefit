<script lang="ts">
  import { PRESETS } from '../lib/knobs';
  import { sameParams } from '../lib/ladder';
  import { link } from '../lib/link.svelte';
  import type { SettingLink } from '../lib/linkIds';
  import { changeList, type Change } from '../model/advice';
  import type { Impossible } from '../model/limits';
  import type { FitParams } from '../model/types';
  import {
    app, chooseRung, keepAsIs, ladderKey, markAsMine, setupScore, styleOf, ui,
  } from '../state.svelte';
  import Info from './Info.svelte';
  import KnobField from './KnobField.svelte';

  let { whyImpossible }: { whyImpossible: (p: FitParams) => Impossible | null } = $props();

  const snap = <T,>(x: T) => $state.snapshot(x) as T;
  const ladder = $derived(ui.ladder && ui.ladder.key === ladderKey() ? ui.ladder : null);
  const step = $derived(ui.rung !== null && ladder ? ladder.steps[ui.rung] : null);
  const base = $derived(snap(app.baseline) as FitParams);
  const target = $derived(snap(app.current) as FitParams);
  const changes = $derived(changeList(base, target));
  const from = $derived(setupScore(base));
  const to = $derived(setupScore(target));
  const edited = $derived(!!step && !sameParams(step.params, target));
  let open = $state<string | null>(null);

  const MEASURE: Record<Change['id'], SettingLink> = {
    saddle: 'saddleHeight', rails: 'setback', seatpost: 'setback', spacers: 'spacers', stem: 'stem', cranks: 'crank',
    cleats: 'cleat', tilt: 'tilt', bars: 'barRoll',
  };
  const PART_TAG: Record<Change['id'], string> = {
    saddle: 'Saddle', rails: 'Rails', seatpost: 'Post', spacers: 'Spacers', stem: 'Stem',
    cranks: 'Cranks', cleats: 'Cleats', tilt: 'Tilt', bars: 'Bars',
  };
  const tone = (s: number) => (s >= 85 ? 'ok' : s >= 60 ? 'near' : 'off');
</script>

<div class="card changes">
  <div class="head">
    <div class="htitle">
      <h2>
        {ui.rung !== null ? PRESETS[ui.rung].label : 'Custom target'}
        <Info text={ui.rung !== null ? PRESETS[ui.rung].hint : 'Pick a step above to restart from a suggested target.'} />
      </h2>
      {#if changes.length}
        <span class="count mono">{changes.length} step{changes.length === 1 ? '' : 's'}</span>
      {/if}
    </div>
    {#if changes.length}
      <span class="gain mono {tone(to)}">{from} → {to}</span>
    {/if}
  </div>

  {#if ui.laddering && !ladder}
    <p class="muted small working"><span class="spin"></span>Calculating optimal adjustments…</p>
  {:else if !changes.length}
    <p class="muted small">Your current setup already matches this target.</p>
  {:else}
    <ul class="list">
      {#each changes as ch (ch.id)}
        <li use:link={MEASURE[ch.id]} class:expanded={open === ch.id}>
          <div class="line">
            <button
              type="button"
              class="what"
              aria-expanded={open === ch.id}
              onclick={() => (open = open === ch.id ? null : ch.id)}
            >
              <span class="tag">{PART_TAG[ch.id]}</span>
              <span class="txt">{ch.text}</span>
              <svg class="chev" class:rot={open === ch.id} width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M3 4.5L6 7.5L9 4.5" />
              </svg>
            </button>
            <button
              type="button"
              class="lock"
              aria-label="Keep the {ch.label} as it is"
              title="Lock & keep current {ch.label}"
              onclick={() => keepAsIs(ch.keys)}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 9.9-1" />
              </svg>
            </button>
          </div>
          {#if ch.note}<p class="step-note">{ch.note}</p>{/if}
          {#if open === ch.id}
            <div class="knobs">
              {#each ch.keys as k (k)}<KnobField {k} {whyImpossible} />{/each}
            </div>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}

  {#if edited}
    <div class="edited small">
      <span class="muted">Adjusted manually</span>
      <button type="button" class="link-btn" onclick={() => chooseRung(ui.rung!)}>Reset to suggested</button>
    </div>
  {/if}

  {#if ui.notes && app.detail.results >= 2}
    <h3>Why it stops here</h3>
    <ul class="notes">{#each ui.notes as n}<li>{n}</li>{/each}</ul>
  {/if}

  {#if ui.verdict}
    <div class="verdict {ui.verdict}">
      <span class="vdot"></span>
      {#if ui.verdict === 'fits'}
        <span>Fits your {styleOf().name.toLowerCase()} target</span>
      {:else if ui.verdict === 'compromise'}
        <span>Fits with compromises{ui.flags.length ? ': ' + ui.flags.join('; ') : ''}</span>
      {:else}
        <span>Does not fit the {styleOf().name} style</span>
      {/if}
    </div>
  {/if}

  {#if changes.length}
    <div class="row-actions">
      <button type="button" class="btn primary small full" onclick={markAsMine}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
        </svg>
        I've made these changes
      </button>
    </div>
  {/if}
</div>

<style>
  .changes { margin-top: 12px; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; }
  .htitle { display: flex; align-items: center; gap: 8px; }
  .head h2 { margin: 0; }
  .count {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--muted);
    background: var(--surface-2);
    padding: 1px 7px;
    border-radius: 999px;
  }
  .gain {
    font-size: 12.5px;
    font-weight: 700;
    white-space: nowrap;
    padding: 2px 8px;
    border-radius: 999px;
  }
  .gain.ok { color: var(--ok); background: var(--ok-soft); }
  .gain.near { color: var(--near); background: var(--near-soft); }
  .gain.off { color: var(--off); background: var(--off-soft); }

  .working { display: flex; align-items: center; gap: 6px; margin: 4px 0; }

  .list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .list li {
    border-radius: 10px;
    border: 1px solid var(--line);
    background: var(--bg);
    overflow: hidden;
    transition: border-color 0.14s ease, background-color 0.14s ease;
  }
  .list li.expanded { border-color: var(--line-strong); background: var(--surface); }
  .list li:global(.linked) {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 7%, var(--surface));
    box-shadow: none;
  }

  .line { display: flex; align-items: stretch; }
  .what {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 7px 10px;
    text-align: left;
    border: 0;
    background: transparent;
    color: var(--ink);
  }
  .what:hover { background: color-mix(in srgb, var(--surface-2) 60%, transparent); }
  .tag {
    flex: none;
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    color: var(--muted);
    background: var(--surface);
    border: 1px solid var(--line);
    padding: 2px 6px;
    border-radius: 6px;
  }
  .txt { flex: 1; font-size: 13px; font-weight: 600; line-height: 1.3; }
  .chev { flex: none; color: var(--muted); transition: transform 0.15s ease; }
  .chev.rot { transform: rotate(180deg); color: var(--ink); }

  .lock {
    flex: none;
    width: 38px;
    border: 0;
    border-left: 1px solid var(--line);
    background: transparent;
    color: var(--muted);
    display: grid;
    place-items: center;
    transition: background 0.12s ease, color 0.12s ease;
  }
  .lock:hover { background: var(--off-soft); color: var(--off); }

  .step-note {
    margin: 0;
    padding: 5px 10px 7px;
    font-size: 11.5px;
    color: var(--near);
    background: color-mix(in srgb, var(--near) 8%, transparent);
    border-top: 1px solid color-mix(in srgb, var(--near) 20%, transparent);
  }
  .knobs {
    padding: 10px 12px 4px;
    border-top: 1px solid var(--line);
    background: var(--surface);
  }

  .edited {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid var(--line);
  }
  .link-btn { border: 0; background: none; padding: 0; color: var(--accent); font-weight: 600; }
  .link-btn:hover { text-decoration: underline; }

  h3 {
    font-size: 10.5px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
    margin: 12px 0 6px;
  }
  .notes { margin: 0; padding-left: 16px; font-size: 12px; color: var(--muted); }
  .notes li { margin-bottom: 3px; }

  .verdict {
    display: flex;
    align-items: flex-start;
    gap: 7px;
    margin-top: 10px;
    padding: 7px 10px;
    border-radius: 9px;
    font-size: 12px;
    font-weight: 600;
  }
  .verdict .vdot { width: 7px; height: 7px; border-radius: 50%; margin-top: 5px; flex: none; }
  .verdict.fits { color: var(--ok); background: var(--ok-soft); }
  .verdict.fits .vdot { background: var(--ok); }
  .verdict.compromise { color: var(--near); background: var(--near-soft); }
  .verdict.compromise .vdot { background: var(--near); }
  .verdict.no { color: var(--off); background: var(--off-soft); }
  .verdict.no .vdot { background: var(--off); }

  .row-actions { margin-top: 12px; }
  .full { width: 100%; }
</style>
