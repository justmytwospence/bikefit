<script lang="ts">
  import { KNOB_ORDER, PRESETS } from '../lib/knobs';
  import { PARAM_LABELS } from '../model/advice';
  import type { FitParams } from '../model/types';
  import { peek } from '../lib/peek.svelte';
  import { app, chooseRung, ladderKey, release, setupScore, ui } from '../state.svelte';

  const shown = $derived(ui.ladder);
  const fresh = $derived(!!shown && shown.key === ladderKey());
  const currentScore = $derived(setupScore($state.snapshot(app.baseline) as FitParams));
  const value = $derived(ui.editing === 'current' ? -1 : (ui.rung ?? -2));
  const NAMES = ['Tools', 'Parts', 'All'];

  function lower(i: number): string {
    for (let j = i - 1; j >= 0; j--) if (shown && !shown.steps[j].same) return PRESETS[j].label;
    return 'your current setup';
  }
  const snap = <T,>(x: T) => $state.snapshot(x) as T;

  function peekFor(o: { value: number; name: string; same: boolean }) {
    if (o.value === value || o.same || (o.value >= 0 && (!shown || !fresh))) return null;
    return {
      kind: 'setup' as const, label: o.name,
      params: o.value === -1 ? snap(app.baseline) as FitParams : shown!.steps[o.value].params,
    };
  }

  const options = $derived([
    { value: -1, name: 'Current', title: 'Your bike as you ride it now', score: currentScore as number | null, gain: 0, same: false, suggested: false },
    ...PRESETS.map((p, i) => {
      const same = !!shown && shown.steps[i].same;
      const sc = shown ? shown.steps[i].score : null;
      return {
        value: i,
        name: NAMES[i],
        title: same ? `Same as ${lower(i)}` : p.label,
        score: sc,
        gain: sc !== null ? sc - currentScore : 0,
        same,
        suggested: !!shown && fresh && shown.suggested === i,
      };
    }),
  ]);

  const tone = (s: number) => (s >= 85 ? 'ok' : s >= 60 ? 'near' : 'off');
  const pinned = $derived(KNOB_ORDER.filter((k) => app.pins[k]));

  function key(e: KeyboardEvent) {
    const live = options.filter((o) => !o.same);
    const i = live.findIndex((o) => o.value === value);
    let n = i;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % live.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + live.length) % live.length;
    else return;
    e.preventDefault();
    chooseRung(live[n].value);
    const idx = options.findIndex((o) => o.value === live[n].value);
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=radio]')[idx]?.focus();
  }
</script>

<div class="ladder" role="radiogroup" aria-label="Current setup and optimization targets" tabindex="-1" onkeydown={key}>
  {#each options as o (o.value)}
    <button
      type="button"
      role="radio"
      aria-checked={value === o.value}
      title={o.title}
      disabled={o.same}
      tabindex={value === o.value || (value === -2 && o.value === -1) ? 0 : -1}
      class="rung"
      class:on={value === o.value}
      class:rec={o.suggested}
      onclick={() => chooseRung(o.value)}
      use:peek={() => peekFor(o)}
    >
      {#if o.suggested}
        <span class="rec-tag" title="Smallest step within 3 points of the highest score">Pick</span>
      {/if}
      <span class="name">{o.name}</span>
      <span class="sc mono" class:stale={o.value >= 0 && !fresh}>
        {#if o.same}
          <span class="same">same</span>
        {:else if o.score === null}
          <span class="muted">…</span>
        {:else}
          <span class={tone(o.score)}>{o.score}</span>
        {/if}
      </span>
      <span class="delta mono" class:show={o.value >= 0 && !o.same && o.score !== null && o.gain > 0}>
        {#if o.value >= 0 && !o.same && o.score !== null && o.gain > 0}+{o.gain}{:else}&nbsp;{/if}
      </span>
    </button>
  {/each}
</div>

{#if pinned.length}
  <div class="pins">
    <span class="pins-lbl">Locked:</span>
    {#each pinned as k (k)}
      <button type="button" class="pin" title="Unlock so targets can adjust this again" onclick={() => release(k)}>
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="11" width="18" height="11" rx="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
        </svg>
        <span>{PARAM_LABELS[k]}</span>
        <span class="px" aria-hidden="true">×</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .ladder {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .rung {
    position: relative;
    border: 1px solid var(--line);
    background: var(--surface);
    border-radius: 11px;
    padding: 11px 6px 8px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    color: var(--muted);
    transition: border-color 0.14s ease, background 0.14s ease, box-shadow 0.14s ease, transform 0.08s ease;
  }
  .rung:hover:not(:disabled):not(.on) {
    border-color: var(--line-strong);
    background: color-mix(in srgb, var(--surface-2) 50%, var(--surface));
    color: var(--ink);
  }
  .rung:active:not(:disabled) { transform: scale(0.985); }
  .rung.on {
    border-color: var(--accent);
    background: var(--accent-soft);
    color: var(--ink);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 25%, transparent);
  }
  .rung:disabled { opacity: 0.45; cursor: default; background: var(--bg); }

  .rec-tag {
    position: absolute;
    top: -8px;
    left: 50%;
    transform: translateX(-50%);
    font-size: 9px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    background: var(--accent);
    color: var(--accent-ink);
    padding: 1px 6px;
    border-radius: 999px;
    line-height: 1.3;
    white-space: nowrap;
  }
  .name { font-size: 11.5px; font-weight: 700; white-space: nowrap; }
  .sc { font-size: 19px; font-weight: 700; line-height: 1.15; transition: opacity 0.2s; }
  .sc.stale { opacity: 0.45; }
  .same { font-family: var(--font-sans); font-size: 11px; font-weight: 600; color: var(--muted); }
  .delta { font-size: 10.5px; font-weight: 700; color: var(--ok); opacity: 0; }
  .delta.show { opacity: 1; }
  .ok { color: var(--ok); }
  .near { color: var(--near); }
  .off { color: var(--off); }

  .pins { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 9px; }
  .pins-lbl { font-size: 11.5px; font-weight: 600; color: var(--muted); }
  .pin {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: 1px solid var(--line);
    background: var(--surface);
    border-radius: 999px;
    padding: 3px 9px;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--ink-2);
    transition: border-color 0.12s ease, background 0.12s ease;
  }
  .pin:hover { border-color: var(--accent); color: var(--ink); background: var(--accent-soft); }
  .px { color: var(--muted); font-size: 13px; line-height: 1; }
</style>
