<script lang="ts">
  import { link } from '../lib/link.svelte';
  import type { LinkId } from '../lib/linkIds';
  import Info from './Info.svelte';
  let {
    label,
    value = $bindable(),
    unit = '',
    min,
    max,
    step = 1,
    hint,
    placeholder,
    estimated = false,
    onreset,
    link: linkId,
  }: {
    label: string;
    value: number;
    unit?: string;
    min: number;
    max: number;
    step?: number;
    hint?: string;
    placeholder?: string;
    estimated?: boolean;
    onreset?: () => void;
    link?: LinkId;
  } = $props();

  const round = (n: number) => Math.round(n * 1000) / 1000;
  const bump = (d: number) => (value = round(Math.min(max, Math.max(min, (Number.isFinite(value) ? value : min) + d))));
  function input(e: Event) {
    const n = (e.currentTarget as HTMLInputElement).valueAsNumber;
    if (Number.isFinite(n)) value = n;
  }
  function blur(e: Event) {
    const el = e.currentTarget as HTMLInputElement;
    const n = el.valueAsNumber;
    value = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : value;
    el.value = String(value);
  }
</script>

<label class="nf" use:link={linkId}>
  <span class="l">
    <span class="lt">{label}{#if hint}<Info text={hint} label="How to measure {label.toLowerCase()}" />{/if}</span>
    {#if estimated}
      <span class="est">est.</span>
    {:else if onreset}
      <button type="button" class="relink" onclick={(e) => { e.preventDefault(); onreset(); }}>Reset</button>
    {/if}
  </span>
  <span class="box">
    <button type="button" class="step" aria-label="Decrease {label}" onclick={() => bump(-step)}>−</button>
    <span class="valwrap">
      <input type="number" class="mono" inputmode="decimal" {step} {min} {max} {placeholder} {value} oninput={input} onblur={blur} />
      {#if unit}<span class="unit mono">{unit}</span>{/if}
    </span>
    <button type="button" class="step" aria-label="Increase {label}" onclick={() => bump(step)}>+</button>
  </span>
</label>

<style>
  .nf {
    display: block;
    min-width: 0;
    padding: 5px 6px 7px;
    margin: -5px -6px 5px;
    border-radius: 10px;
  }
  .l {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    font-weight: 600;
    font-size: 12px;
    color: var(--ink-2);
    margin-bottom: 5px;
    min-height: 20px;
  }
  .lt { display: inline-flex; align-items: center; gap: 2px; min-width: 0; }
  .relink {
    width: auto;
    min-height: 0;
    font-size: 11px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--accent);
    font-weight: 600;
    line-height: 1;
  }
  .relink:hover { text-decoration: underline; }
  .est {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--muted);
    background: var(--surface-2);
    border-radius: 999px;
    padding: 1px 6px;
  }
  .box {
    display: flex;
    align-items: stretch;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: var(--surface);
    overflow: hidden;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }
  .box:hover { border-color: var(--line-strong); }
  .box:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
  .step {
    flex: none;
    width: 34px;
    min-height: 36px;
    border: 0;
    background: transparent;
    color: var(--muted);
    font-size: 16px;
    font-weight: 500;
    line-height: 1;
    display: grid;
    place-items: center;
    transition: background 0.12s ease, color 0.12s ease;
  }
  .step:hover { background: var(--surface-2); color: var(--ink); }
  .step:active { background: var(--surface-3); }
  .step:focus-visible { outline: none; background: var(--accent-soft); color: var(--accent); }
  .valwrap {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    border-left: 1px solid color-mix(in srgb, var(--line) 65%, transparent);
    border-right: 1px solid color-mix(in srgb, var(--line) 65%, transparent);
    padding: 0 4px;
  }
  input {
    width: 100%;
    min-width: 0;
    min-height: 36px;
    padding: 0 2px;
    border: 0;
    border-radius: 0;
    background: transparent;
    text-align: center;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--ink);
  }
  input:focus-visible { outline: none; }
  .unit { font-size: 11px; color: var(--muted); padding-right: 2px; flex: none; }
</style>
