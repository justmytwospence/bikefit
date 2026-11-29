<script lang="ts">
  import { onMount } from 'svelte';
  import { addCatalogFrame, selectFrame } from '../frames';
  import { sizeFamily } from '../lib/sizes';
  import { highestWhere, IMPOSSIBLE_TEXT, nearestPossible, POST_SHOWING, type Impossible } from '../model/limits';
  import type { FitParams, Frame } from '../model/types';
  import { app, ui } from '../state.svelte';

  let { frame, why, current, whyImpossible, reaches, setSaddle: apply }: {
    frame: Frame;
    why: Impossible;
    current: FitParams;
    whyImpossible: (p: FitParams) => Impossible | null;
    reaches: (p: FitParams) => boolean;
    setSaddle: (v: number) => void;
  } = $props();

  type Cat = typeof import('../data/catalog');
  let cat = $state.raw<Cat | null>(null);
  onMount(async () => {
    cat = await import('../data/catalog');
  });

  const range = $derived(app.options.saddleHeightRange);
  const saddleFix = $derived(
    nearestPossible(range[0], range[1], 0.5, current.saddleHeight, (v) => whyImpossible({ ...current, saddleHeight: v })),
  );
  const legTop = $derived(highestWhere(300, range[1], 0.5, (v) => reaches({ ...current, saddleHeight: v })));
  const lowestSaddle = $derived(frame.seatTubeLength + POST_SHOWING[0]);
  const tooBig = $derived(saddleFix === null && legTop !== null && lowestSaddle > legTop);
  const smaller = $derived.by(() => {
    if (!tooBig || !cat || legTop === null) return null;
    const fam = sizeFamily(frame, cat.CATALOG, cat.toFrame);
    if (!fam) return null;
    const fits = fam.filter((o) => o.frame.seatTubeLength + POST_SHOWING[0] <= legTop);
    return fits.length ? fits.reduce((a, b) => (b.frame.seatTubeLength > a.frame.seatTubeLength ? b : a)) : null;
  });

  const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

  function setSaddle(v: number) {
    ui.animate = true;
    apply(v);
  }
  function useSize(f: Frame) {
    if (app.frames.some((x) => x.id === f.id)) selectFrame(f.id);
    else addCatalogFrame(f);
    if (legTop !== null) setSaddle(Math.max(f.seatTubeLength + POST_SHOWING[0], Math.min(current.saddleHeight, legTop)));
  }
</script>

<div class="banner" role="alert">
  {#if tooBig && legTop !== null}
    <b>This frame is too big for you</b>
    <p class="small">
      Even slammed, the saddle sits at <span class="mono">{fmt(lowestSaddle)} mm</span>, above your pedal reach of <span class="mono">{fmt(legTop)} mm</span>.
    </p>
    {#if smaller}
      <div class="row">
        <button type="button" class="btn small primary" onclick={() => useSize(smaller!.frame)}>Try size {smaller.size}</button>
      </div>
    {:else}
      <p class="small">Use Find bike to see frames and sizes built for your proportions.</p>
    {/if}
  {:else if saddleFix !== null}
    <b>{cap(IMPOSSIBLE_TEXT[why])}</b>
    <p class="small">
      {saddleFix < current.saddleHeight ? 'Lowering' : 'Raising'} the saddle to <span class="mono">{fmt(saddleFix)} mm</span>
      (<span class="mono">{fmt(Math.abs(saddleFix - current.saddleHeight))} mm</span> {saddleFix < current.saddleHeight ? 'down' : 'up'}) fixes it, or pick a target below.
    </p>
    <div class="row">
      <button type="button" class="btn small primary" onclick={() => setSaddle(saddleFix!)}>
        {saddleFix < current.saddleHeight ? 'Lower' : 'Raise'} saddle to {fmt(saddleFix)} mm
      </button>
    </div>
  {:else}
    <b>{cap(IMPOSSIBLE_TEXT[why])}</b>
    <p class="small">No saddle height fixes it with these parts. Try the Parts or All targets below.</p>
  {/if}
</div>

<style>
  .banner {
    margin: 0 0 12px;
    padding: 11px 13px;
    border-radius: var(--radius);
    border: 1px solid color-mix(in srgb, var(--off) 45%, transparent);
    background: var(--off-soft);
  }
  b { color: var(--off); font-size: 13px; }
  p { margin: 4px 0 0; color: var(--ink-2); }
  .row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 9px; }
</style>
