<script lang="ts">
  import Info from './Info.svelte';
  let {
    label,
    value = $bindable(),
    min,
    max,
    step,
    unit = 'mm',
    delta = 0,
    baseline,
    hint,
    onedit,
    limit,
    stop,
    note,
  }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    unit?: string;
    delta?: number;
    /** Optional current-setup value to render as a blueprint tick on the track while editing a target. */
    baseline?: number;
    hint?: string;
    onedit?: () => void;
    limit?: [number, number];
    stop?: string;
    note?: string;
  } = $props();

  const at = (v: number) => Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100));
  const pct = $derived(at(value));
  const d = $derived(Math.abs(delta));
  const lo = $derived(limit && at(limit[0]) >= 2 ? at(limit[0]) : 0);
  const hi = $derived(limit && at(limit[1]) <= 98 ? at(limit[1]) : 100);
  const basePct = $derived(baseline !== undefined && Math.abs(baseline - value) >= 0.4 ? at(baseline) : null);

  function input(e: Event & { currentTarget: HTMLInputElement }) {
    let v = Number(e.currentTarget.value);
    if (limit) v = Math.min(limit[1], Math.max(limit[0], v));
    e.currentTarget.value = String(v);
    if (v !== value) {
      value = v;
      onedit?.();
    }
  }
</script>

<div class="field">
  <div class="head">
    <span class="label">{label}{#if hint}<Info text={hint} label="About {label.toLowerCase()}" />{/if}</span>
    <span class="val mono">{Number.isInteger(value) ? value : value.toFixed(1)}<span class="u"> {unit}</span></span>
    <span class="delta mono" class:none={d < 0.5}>{d < 0.5 ? '0' : (delta > 0 ? '+' : '−') + (d % 1 ? d.toFixed(1) : d)}</span>
  </div>
  <div class="track-wrap">
    {#if basePct !== null}
      <span class="base-mark" style="left: calc(10px + (100% - 20px) * {basePct / 100})" title="Current setup"></span>
    {/if}
    <input
      type="range" {min} {max} {step} {value}
      style="--p:{pct}%;--lo:{lo}%;--hi:{hi}%"
      aria-label={label}
      class:limited={!!limit && (lo > 0 || hi < 100)}
      oninput={input}
    />
  </div>
  <div class="msg" class:note={!stop && !!note} role={stop ? 'status' : undefined} title={stop ?? note}>{stop ?? note ?? ''}</div>
</div>

<style>
  .field { margin-bottom: 6px; }
  .head { display: flex; align-items: center; gap: 8px; min-height: 26px; }
  .label { font-weight: 600; font-size: 13px; color: var(--ink-2); flex: 1; display: inline-flex; align-items: center; }
  .val { font-weight: 700; font-size: 13px; color: var(--ink); }
  .u { font-weight: 500; font-size: 11px; color: var(--muted); }
  .delta {
    font-size: 11px;
    font-weight: 700;
    color: var(--accent);
    background: var(--accent-soft);
    padding: 1px 7px;
    border-radius: 999px;
    min-width: 44px;
    text-align: center;
  }
  .delta.none { visibility: hidden; }

  .track-wrap { position: relative; display: flex; align-items: center; }
  .base-mark {
    position: absolute;
    top: 50%;
    width: 2.5px;
    height: 13px;
    transform: translate(-50%, -50%);
    background: var(--ghost);
    border-radius: 2px;
    pointer-events: none;
    z-index: 1;
  }

  .msg {
    font-size: 11.5px;
    color: var(--off);
    font-weight: 600;
    margin-top: -4px;
    min-height: 1.35em;
    line-height: 1.35;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .msg.note { color: var(--muted); font-weight: 500; }
</style>
