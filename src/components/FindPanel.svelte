<script lang="ts">
  import type { Verdict } from '../model/verdict';
  import { groupRows } from '../lib/sizes';
  import { compareKey, makePreviewMine, previewRow, previewSize, runCompareAll } from '../find.svelte';
  import { app, ui } from '../state.svelte';
  import CatalogBrowser from './CatalogBrowser.svelte';
  import FrameCard from './FrameCard.svelte';
  import Segmented from './Segmented.svelte';

  const curKey = $derived(compareKey());
  const stale = $derived(!!ui.compareRows && ui.compareKey !== curKey);
  const withCleats = $derived(app.detail.results >= 2);
  const GROUPS: { id: Verdict; title: string }[] = [
    { id: 'fits', title: 'Fits' },
    { id: 'compromise', title: 'Fits with compromises' },
    { id: 'no', title: 'Does not fit' },
  ];
  const sources = $derived([
    { value: 'all' as const, label: 'All 800+ bikes' },
    { value: 'saved' as const, label: `Saved (${app.frames.length})` },
  ]);
  const models = $derived(groupRows(ui.compareRows ?? [], app.frames));
  const groups = $derived(
    GROUPS.map((g) => ({ ...g, models: models.filter((m) => m.best.result.verdict === g.id) }))
      .filter((g) => g.models.length > 0),
  );

  // Auto-run Saved frame comparison when viewing Saved and stale/empty
  $effect(() => {
    if (ui.compareSource !== 'saved') return;
    curKey;
    if (!ui.busy && (!ui.compareRows || ui.compareKey !== curKey)) {
      void runCompareAll();
    }
  });
</script>

<div class="subbar">
  <Segmented compact ariaLabel="Bikes to check" options={sources} bind:value={ui.compareSource} />
</div>

<div class="scroll">
  {#if ui.compareSource === 'all'}
    <CatalogBrowser />
  {:else}
    {#if ui.busy}
      <p class="muted small"><span class="spin"></span>Comparing {app.frames.length} saved frames…</p>
    {/if}
    {#if ui.error}<p class="err small">{ui.error}</p>{/if}

    {#if ui.compareRows}
      <div class="list" class:dim={stale}>
        {#each groups as g (g.id)}
          <h2>{g.title}</h2>
          {#each g.models as m (m.key)}
            <FrameCard
              group={m} {withCleats} showScore showing={ui.preview?.row.frameId ?? null}
              onshow={previewSize}
              onuse={(r) => { previewRow(r, app.frames); makePreviewMine(); }}
            />
          {/each}
        {/each}
      </div>
    {/if}
  {/if}
</div>

<style>
  .subbar {
    padding: 10px 16px;
    border-bottom: 1px solid var(--line);
    background: var(--surface);
    flex: none;
  }
  .scroll { flex: 1; overflow-y: auto; padding: 12px 16px 24px; }
  .list { margin-top: 2px; }
  .dim { opacity: 0.5; }
  .err { color: var(--off); font-weight: 600; }
</style>
