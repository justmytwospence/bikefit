<script lang="ts">
  import Info from './Info.svelte';
  import { onMount } from 'svelte';
  import type { CatalogModel, FrameCategory } from '../data/catalog';
  import { addCatalogFrame, addCatalogModel } from '../frames';
  import { searchLogger } from '../lib/analytics';
  import { app } from '../state.svelte';

  let { onclose }: { onclose: () => void } = $props();

  type Cat = typeof import('../data/catalog');
  type Search = typeof import('../data/search');
  let cat = $state.raw<Cat | null>(null);
  let search = $state.raw<Search | null>(null);
  let query = $state('');
  let category = $state<'all' | FrameCategory>('all');
  let limit = $state(40);
  let openId = $state<string | null>(null);
  let added = $state<{ id: string; n: number } | null>(null);

  onMount(async () => {
    const [c, s] = await Promise.all([import('../data/catalog'), import('../data/search')]);
    cat = c;
    search = s;
  });

  const hits = $derived(cat && search ? search.searchCatalog(cat.CATALOG, query, category) : []);
  const groups = $derived(search ? search.groupByBrand(hits.slice(0, limit)) : []);
  const range = $derived(cat ? cat.retrievedRange(cat.CATALOG) : ['', '']);
  const label = (m: CatalogModel) => cat!.CATEGORIES.find((c) => c.value === m.category)!.label;
  const saved = (m: CatalogModel, size: string) => app.frames.some((f) => f.id === cat!.frameId(m, size));

  $effect(() => {
    query; category;
    limit = 40;
  });

  const logSearch = searchLogger();
  $effect(() => {
    logSearch(query, hits.length);
  });

  function pick(m: CatalogModel, size: string) {
    addCatalogFrame(cat!.toFrame(m, m.sizes.find((s) => s.size === size)!));
    onclose();
  }
  function addAll(m: CatalogModel) {
    added = { id: m.id, n: addCatalogModel(m.sizes.map((s) => cat!.toFrame(m, s))) };
  }
</script>

{#if !cat || !search}
  <p class="muted small"><span class="spin"></span>Loading catalog…</p>
{:else}
  <div class="search-wrap">
    <svg class="sico" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
    </svg>
    <!-- svelte-ignore a11y_autofocus -->
    <input type="search" placeholder="Search brand, model, year or size…" aria-label="Search frames" bind:value={query} autofocus />
  </div>
  <div class="cat-pills" role="radiogroup" aria-label="Category">
    {#each [{ value: 'all' as const, label: 'All' }, ...cat.CATEGORIES] as c (c.value)}
      <button
        type="button"
        role="radio"
        aria-checked={category === c.value}
        class:on={category === c.value}
        onclick={() => (category = c.value)}
      >{c.label}</button>
    {/each}
  </div>

  <div class="results">
    {#each groups as g (g.brand)}
      <h3>{g.brand}</h3>
      {#each g.hits as h (h.model.id)}
        {@const m = h.model}
        {@const open = openId === m.id || h.size !== null}
        <button type="button" class="row" class:open aria-expanded={open} onclick={() => { openId = openId === m.id ? null : m.id; added = null; }}>
          <b>{m.model}</b>
          <span class="muted small">{cat!.yearLabel(m)} · {label(m)}</span>
        </button>
        {#if open}
          <div class="open-box">
            <div class="chips">
              {#each m.sizes as s (s.size)}
                <button type="button" class="mono" class:on={saved(m, s.size)} class:match={h.size === s.size && !saved(m, s.size)} onclick={() => pick(m, s.size)}>{s.size}</button>
              {/each}
            </div>
            <div class="open-foot">
              <button type="button" class="btn small" onclick={() => addAll(m)}>Add all sizes</button>
              {#if added?.id === m.id}
                <span class="muted small">{added.n ? `Added ${added.n} sizes` : 'Already saved'}</span>
              {/if}
              <a class="src small" href={m.source} target="_blank" rel="noopener">Source ↗</a>
            </div>
            {#if m.estimated.length}
              <div class="muted est-note">Estimated: {m.estimated.join(', ')}</div>
            {/if}
          </div>
        {/if}
      {/each}
    {:else}
      <p class="muted small">No frames match. Try a brand or model name.</p>
    {/each}
  </div>

  {#if hits.length > limit}
    <button type="button" class="btn small full" onclick={() => (limit += 40)}>Show more ({hits.length - limit} left)</button>
  {/if}
  <div class="foot">
    <button type="button" class="btn small" onclick={onclose}>Done</button>
    <Info text="Geometry from manufacturer tables ({range[0]}–{range[1]}). Double-check the brand's site before buying. Max spacers and tyre width are category defaults." label="Where the geometry comes from" />
  </div>
{/if}

<style>
  .search-wrap { position: relative; }
  .sico { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
  .search-wrap input { padding-left: 34px; }
  .cat-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin: 8px 0 6px;
  }
  .cat-pills button {
    height: 27px;
    padding: 0 9px;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink-2);
    font-size: 11.5px;
    font-weight: 600;
    transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
  }
  .cat-pills button:hover:not(.on) {
    border-color: var(--line-strong);
    background: var(--surface-2);
    color: var(--ink);
  }
  .cat-pills button.on {
    background: var(--ink);
    color: var(--bg);
    border-color: var(--ink);
  }
  .results { max-height: 300px; overflow-y: auto; margin: 4px -4px; padding: 0 4px; }
  h3 { margin: 12px 0 4px; font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); font-weight: 700; }
  h3:first-child { margin-top: 4px; }
  .row {
    display: flex; justify-content: space-between; align-items: baseline; gap: 8px; width: 100%;
    min-height: 36px; padding: 6px 9px; border: 0; border-radius: 8px; background: transparent; text-align: left;
  }
  .row b { font-size: 13px; color: var(--ink); }
  .row:hover, .row.open { background: var(--surface-2); }
  .open-box { padding: 8px 9px 10px; background: var(--bg); border-radius: 9px; margin: 2px 0 6px; }
  .chips { display: flex; flex-wrap: wrap; gap: 5px; margin-bottom: 8px; }
  .chips button {
    min-height: 30px; padding: 0 10px; border-radius: 7px; border: 1px solid var(--line);
    background: var(--surface); font-size: 12px; font-weight: 600;
  }
  .chips button:hover { border-color: var(--accent); color: var(--accent); }
  .chips button.match { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); }
  .chips button.on { background: var(--ink); color: var(--bg); border-color: var(--ink); }
  .open-foot { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .src { margin-left: auto; font-weight: 600; }
  .est-note { font-size: 11px; margin-top: 6px; }
  .full { width: 100%; margin-top: 8px; }
  .foot { display: flex; align-items: center; gap: 6px; margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--line); }
</style>
