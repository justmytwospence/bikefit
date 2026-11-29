<script lang="ts">
  import { onMount } from 'svelte';
  import { catalogModelFor } from '../lib/sizes';
  import { addCatalogFrame, deleteFrame, duplicateFrame, newFrame, selectFrame } from '../frames';
  import { activeFrame, app } from '../state.svelte';
  import CustomSelect from './CustomSelect.svelte';
  import FramePicker from './FramePicker.svelte';
  import MoreMenu from './MoreMenu.svelte';

  let picking = $state(false);
  const frame = $derived(activeFrame());

  const bikes = $derived.by(() => {
    const out: { key: string; label: string; frames: { id: string; size: string }[] }[] = [];
    for (const f of app.frames) {
      const cut = f.name.lastIndexOf(' · ');
      if (!f.id.startsWith('cat:') || cut < 0) {
        out.push({ key: 'f:' + f.id, label: f.name, frames: [{ id: f.id, size: '' }] });
        continue;
      }
      const label = f.name.slice(0, cut);
      let g = out.find((x) => x.key === 'm:' + label);
      if (!g) out.push((g = { key: 'm:' + label, label, frames: [] }));
      g.frames.push({ id: f.id, size: f.name.slice(cut + 3) });
    }
    return out;
  });
  const bike = $derived(bikes.find((b) => b.frames.some((f) => f.id === app.activeFrameId)) ?? bikes[0]);
  const isCatalog = $derived(frame.id.startsWith('cat:'));

  type Cat = typeof import('../data/catalog');
  let cat = $state.raw<Cat | null>(null);
  onMount(async () => {
    cat = await import('../data/catalog');
  });
  const model = $derived(cat && isCatalog ? catalogModelFor(frame.id, cat.CATALOG) : null);
  const sizes = $derived(
    model && cat
      ? model.sizes.map((s) => ({ id: cat!.frameId(model, s.size), size: s.size }))
      : isCatalog ? bike.frames : [],
  );

  const bikeOpts = $derived(bikes.map((b) => ({ value: b.key, label: b.label })));

  function pickBike(key: string) {
    const b = bikes.find((x) => x.key === key);
    if (b && !b.frames.some((f) => f.id === app.activeFrameId)) selectFrame(b.frames[0].id);
  }
  function pickSize(id: string) {
    if (app.frames.some((f) => f.id === id)) return selectFrame(id);
    const s = model?.sizes.find((x) => cat!.frameId(model, x.size) === id);
    if (model && s) addCatalogFrame(cat!.toFrame(model, s));
  }
</script>

<div class="card bike-card">
  <div class="top">
    <div class="title-col">
      <span class="eyebrow">Active bike</span>
      {#if bikes.length > 1}
        <CustomSelect
          compact
          ariaLabel="Saved bike"
          options={bikeOpts}
          bind:value={() => bike.key, (v) => pickBike(v)}
        />
      {:else}
        <div class="bname" title={bike.label}>{bike.label}</div>
      {/if}
    </div>
    <div class="acts">
      <button type="button" class="btn small" class:active={picking} onclick={() => (picking = !picking)}>
        {picking ? 'Close' : 'Catalog'}
      </button>
      <MoreMenu
        ariaLabel="More bike actions"
        items={[
          { label: 'Duplicate this bike', onclick: duplicateFrame },
          { label: 'New custom frame', onclick: newFrame },
          { label: 'Delete this bike', onclick: () => deleteFrame(frame.id), disabled: app.frames.length <= 1, danger: true },
        ]}
      />
    </div>
  </div>

  {#if sizes.length}
    <div class="sz-row" role="radiogroup" aria-label="Frame size">
      <span class="sz-lbl">Size</span>
      <div class="sz-list">
        {#each sizes as s (s.id)}
          <button
            type="button"
            role="radio"
            aria-checked={app.activeFrameId === s.id}
            class="sz mono"
            class:on={app.activeFrameId === s.id}
            onclick={() => pickSize(s.id)}
          >{s.size}</button>
        {/each}
      </div>
    </div>
  {/if}
</div>

{#if picking}
  <div class="card picker"><FramePicker onclose={() => (picking = false)} /></div>
{/if}

<style>
  .bike-card { padding: 12px 14px; margin-bottom: 14px; }
  .top { display: flex; align-items: flex-end; justify-content: space-between; gap: 10px; }
  .title-col { flex: 1; min-width: 0; }
  .eyebrow {
    display: block;
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
    margin-bottom: 4px;
  }
  .bname {
    font-size: 15px;
    font-weight: 700;
    color: var(--ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.3;
    padding: 3px 0;
  }
  .acts { display: flex; align-items: center; gap: 6px; flex: none; }
  .acts .active { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }

  .sz-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--line);
  }
  .sz-lbl {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--muted);
    flex: none;
  }
  .sz-list {
    display: flex;
    gap: 4px;
    overflow-x: auto;
    scrollbar-width: none;
    padding-bottom: 1px;
  }
  .sz-list::-webkit-scrollbar { display: none; }
  .sz {
    flex: none;
    min-width: 34px;
    height: 28px;
    padding: 0 9px;
    border-radius: 7px;
    border: 1px solid var(--line);
    background: var(--bg);
    color: var(--ink-2);
    font-size: 12px;
    font-weight: 600;
    transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
  }
  .sz:hover:not(.on) { border-color: var(--line-strong); background: var(--surface-2); color: var(--ink); }
  .sz.on { background: var(--ink); color: var(--bg); border-color: var(--ink); }

  .picker { margin-top: -4px; margin-bottom: 14px; }
</style>
