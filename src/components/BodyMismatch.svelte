<script lang="ts">
  import { event } from '../lib/analytics';
  import type { Mismatch } from '../lib/mismatch';
  import { lengthField, toDisplay } from '../lib/units';
  import { app } from '../state.svelte';

  let { mismatch }: { mismatch: Mismatch } = $props();

  const f = $derived(lengthField(app.units, 'cm', 600, 1050));
  const show = (mm: number) => `${toDisplay(mm, f)} ${f.unit}`;

  function match() {
    if (mismatch.inseam === null) return;
    app.body.inseam = mismatch.inseam;
    event('Inseam matched');
  }
</script>

<div class="banner" role="status">
  <b>Saddle height &amp; inseam disagree</b>
  <p class="small">
    {#if mismatch.over}
      With a <span class="mono">{show(app.body.inseam)}</span> inseam your foot cannot reach the pedal at this saddle height.
    {:else}
      With a <span class="mono">{show(app.body.inseam)}</span> inseam your leg would be nearly straight (<span class="mono">{Math.round(mismatch.knee)}°</span>).
    {/if}
    {#if mismatch.inseam !== null}
      If you ride this setup comfortably, your barefoot book-inseam is likely nearer <span class="mono">{show(mismatch.inseam)}</span>.
    {:else}
      Check your leg measurements on the Rider tab.
    {/if}
  </p>
  {#if mismatch.inseam !== null}
    <div class="row">
      <button type="button" class="btn small primary" onclick={match}>Set inseam to {show(mismatch.inseam)}</button>
    </div>
  {/if}
</div>

<style>
  .banner {
    margin: 0 0 12px;
    padding: 11px 13px;
    border-radius: var(--radius);
    border: 1px solid color-mix(in srgb, var(--near) 45%, transparent);
    background: var(--near-soft);
  }
  b { color: var(--near); font-size: 13px; }
  p { margin: 4px 0 0; color: var(--ink-2); }
  .row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 9px; }
</style>
