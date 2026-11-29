<script lang="ts">
  import Info from './Info.svelte';
  import { onMount } from 'svelte';
  import type { FrameCategory } from '../data/catalog';
  import { searchLogger } from '../lib/analytics';
  import { groupRows, type ModelGroup } from '../lib/sizes';
  import { bestEntry, inArea, type Area } from '../lib/stackReach';
  import { VERDICT_RANK, type Verdict } from '../model/verdict';
  import { catalogKey, makePreviewMine, previewRow, previewSize, runCatalogFit } from '../find.svelte';
  import { app, ui } from '../state.svelte';
  import CustomSelect from './CustomSelect.svelte';
  import FrameCard from './FrameCard.svelte';
  import StackReachChart from './StackReachChart.svelte';

  type Cat = typeof import('../data/catalog');
  type Search = typeof import('../data/search');
  let cat = $state.raw<Cat | null>(null);
  let search = $state.raw<Search | null>(null);
  let query = $state('');
  let category = $state<'all' | FrameCategory>('all');
  let brand = $state('all');
  let show = $state<Verdict>('compromise');
  let limit = $state(30);
  let since = $state('0');
  let area = $state<Area | null>(null);

  onMount(async () => {
    const [c, s] = await Promise.all([import('../data/catalog'), import('../data/search')]);
    cat = c;
    search = s;
  });

  const shows = [
    { value: 'fits' as Verdict, label: 'Fits only' },
    { value: 'compromise' as Verdict, label: '+ Compromises' },
    { value: 'no' as Verdict, label: 'All verdicts' },
  ];
  const yearOpts = [
    { value: '0', label: 'Any year' },
    { value: '2026', label: '2026+' },
    { value: '2025', label: '2025+' },
    { value: '2024', label: '2024+' },
    { value: '2022', label: '2022+' },
    { value: '2020', label: '2020+' },
  ];
  const brands = $derived(
    cat ? [...new Set(cat.CATALOG.map((m) => m.brand))].sort((a, b) => a.localeCompare(b, 'en')) : [],
  );
  const brandOpts = $derived([{ value: 'all', label: 'All brands' }, ...brands.map((b) => ({ value: b, label: b }))]);
  const hitIds = $derived(
    cat && search ? new Set(search.searchCatalog(cat.CATALOG, query, category).map((h) => h.model.id)) : new Set<string>(),
  );
  const byId = $derived(new Map((cat?.CATALOG ?? []).map((m) => [m.id, m])));
  const lastYear = (g: ModelGroup) => byId.get(ui.catalog!.modelOf[g.best.frameId])?.lastYear ?? 0;
  const all = $derived(
    ui.catalog
      ? groupRows(ui.catalog.rows, ui.catalog.frames).sort((a, b) =>
          Number(a.best.result.verdict === 'no') - Number(b.best.result.verdict === 'no')
          || b.best.result.score - a.best.result.score || lastYear(b) - lastYear(a) || a.name.localeCompare(b.name, 'en'))
      : [],
  );
  const sinceNum = $derived(Number(since));
  const filtered = $derived(
    all.filter((g) => {
      const id = ui.catalog!.modelOf[g.best.frameId];
      const m = byId.get(id);
      return !!m && hitIds.has(id) && (brand === 'all' || m.brand === brand) && m.lastYear >= sinceNum
        && VERDICT_RANK[g.best.result.verdict] <= VERDICT_RANK[show];
    }),
  );
  const pointOf = (g: ModelGroup) => bestEntry(g).frame;
  const matching = $derived(area ? filtered.filter((g) => inArea(pointOf(g), area!)) : filtered);
  const curKey = $derived(catalogKey());
  const stale = $derived(!!ui.catalog && !ui.catalog.running && ui.catalog.key !== curKey);
  const withCleats = $derived(app.detail.results >= 2);
  const pct = $derived(ui.catalog && ui.catalog.total > 0 ? Math.round((ui.catalog.done / ui.catalog.total) * 100) : 0);

  // Auto-run catalog fit immediately on open (and whenever rider/style changes).
  $effect(() => {
    curKey;
    if (!ui.catalog || (!ui.catalog.running && ui.catalog.key !== curKey)) {
      void runCatalogFit();
    }
  });

  $effect(() => {
    query; category; brand; show; since; area;
    limit = 30;
  });

  const logSearch = searchLogger();
  $effect(() => {
    logSearch(query, matching.length);
  });
</script>

<!-- Streaming progress / result summary header -->
<div class="status-bar">
  {#if ui.catalog?.running}
    <div class="prog-row">
      <span class="small muted"><span class="spin"></span>Fitting {ui.catalog.done} / {ui.catalog.total} models…</span>
      <span class="mono small muted">{pct}%</span>
    </div>
    <div class="prog-track"><div class="prog-fill" style="width:{pct}%"></div></div>
  {:else if ui.catalog}
    <div class="count-row">
      <span class="small">
        <b class="mono">{matching.length}</b> <span class="muted">bike{matching.length === 1 ? '' : 's'}{area ? ' in selection' : ''}</span>
        <Info text="Each model's best size for your body and style, ranked by how closely stock/shop parts hit your ideal position." />
      </span>
      {#if area}
        <button type="button" class="clear-area" onclick={() => (area = null)}>Clear area ×</button>
      {/if}
    </div>
  {:else}
    <div class="prog-row"><span class="small muted"><span class="spin"></span>Starting catalog search…</span></div>
  {/if}
</div>

{#if ui.error}<p class="err small">{ui.error}</p>{/if}

{#if ui.catalog && cat}
  <!-- Compact filter cluster -->
  <div class="filter-cluster">
    <div class="search-wrap">
      <svg class="sico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" />
      </svg>
      <input type="search" placeholder="Search 800+ bikes (brand, model, year)…" aria-label="Search bikes" bind:value={query} />
      {#if query}
        <button type="button" class="clear-q" aria-label="Clear search" onclick={() => (query = '')}>×</button>
      {/if}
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

    <div class="tri">
      <CustomSelect compact ariaLabel="Brand" options={brandOpts} bind:value={brand} />
      <CustomSelect compact ariaLabel="Model year" options={yearOpts} bind:value={since} />
      <CustomSelect compact align="right" ariaLabel="Verdicts shown" options={shows} bind:value={show} />
    </div>
  </div>

  <!-- Spacious Stack & Reach Scatter Plot -->
  <details class="card chart-card" open>
    <summary>
      <span><b>Stack &amp; reach map</b> <Info text="Every dot is a model's best size for you. Drag a box to filter the list to that geometry window; hover to preview on the rig." /></span>
      {#if area}<span class="area-badge">Filtered</span>{/if}
    </summary>
    <div class="chart-body">
      <StackReachChart
        groups={filtered} extent={all} bind:area
        onpick={(g) => { const e = bestEntry(g); previewSize(e, null); }}
      />
    </div>
  </details>

  <!-- Ranked bike list -->
  <div class="list" class:dim={stale}>
    {#each matching.slice(0, limit) as g (g.key)}
      <FrameCard
        group={g} {withCleats} showScore showing={ui.preview?.row.frameId ?? null}
        onshow={previewSize}
        onuse={(r) => { previewRow(r, ui.catalog!.frames); makePreviewMine(); }}
      />
    {:else}
      <p class="empty muted small">{ui.catalog.running ? 'Scanning catalog…' : 'No bikes match these filters.'}</p>
    {/each}
  </div>

  {#if matching.length > limit}
    <button type="button" class="btn small full" onclick={() => (limit += 30)}>
      Show more ({matching.length - limit} remaining)
    </button>
  {/if}
{/if}

<style>
  .status-bar { min-height: 28px; display: flex; flex-direction: column; justify-content: center; gap: 6px; margin-bottom: 10px; }
  .prog-row, .count-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .prog-track { height: 4px; border-radius: 999px; background: var(--surface-2); overflow: hidden; }
  .prog-fill { height: 100%; background: var(--accent); border-radius: 999px; transition: width 0.2s ease; }
  .clear-area {
    border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent);
    background: var(--accent-soft);
    color: var(--accent);
    border-radius: 999px;
    padding: 2px 9px;
    font-size: 11.5px;
    font-weight: 700;
  }

  .filter-cluster { display: flex; flex-direction: column; gap: 7px; margin-bottom: 10px; }
  .search-wrap { position: relative; }
  .sico { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--muted); pointer-events: none; }
  .search-wrap input { padding-left: 32px; padding-right: 28px; min-height: 36px; font-size: 13px; }
  .clear-q {
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    width: 24px;
    height: 24px;
    border: 0;
    border-radius: 50%;
    background: transparent;
    color: var(--muted);
    font-size: 16px;
    display: grid;
    place-items: center;
  }
  .clear-q:hover { background: var(--surface-2); color: var(--ink); }

  .cat-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
  }
  .cat-pills button {
    height: 28px;
    padding: 0 10px;
    border-radius: 999px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink-2);
    font-size: 12px;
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
  .tri { display: grid; grid-template-columns: 1.15fr 0.85fr 1.1fr; gap: 6px; }

  .chart-card { padding: 0; margin-bottom: 10px; overflow: hidden; }
  .chart-card summary {
    cursor: pointer;
    padding: 9px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    list-style: none;
    font-size: 12.5px;
  }
  .chart-card summary:hover { background: color-mix(in srgb, var(--surface-2) 55%, var(--surface)); }
  .chart-card summary::-webkit-details-marker { display: none; }
  .chart-card summary b { color: var(--ink); font-weight: 700; }
  .chart-card summary b::after { content: ' ▾'; color: var(--muted); font-weight: 400; }
  .chart-card[open] summary b::after { content: ' ▴'; }
  .area-badge {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--accent);
    background: var(--accent-soft);
    padding: 1px 7px;
    border-radius: 999px;
  }
  .chart-body { padding: 4px 10px 10px; border-top: 1px solid var(--line); }

  .list { margin-top: 4px; }
  .empty { text-align: center; padding: 24px 0; }
  .full { width: 100%; margin-top: 4px; }
  .dim { opacity: 0.5; }
  .err { color: var(--off); font-weight: 600; }
</style>
