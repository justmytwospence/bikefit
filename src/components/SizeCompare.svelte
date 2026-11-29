<script lang="ts">
  import Info from './Info.svelte';
  import { link } from '../lib/link.svelte';
  import { compareSizes } from '../lib/sizeCompare';
  import type { SizeEntry } from '../lib/sizes';
  import { peek } from '../lib/peek.svelte';
  import type { Peek } from '../state.svelte';
  import SizeMap from './SizeMap.svelte';

  let { pair, entries, activeId = null, onpick, peekOf }: {
    pair: [SizeEntry, SizeEntry];
    entries: SizeEntry[];
    activeId?: string | null;
    onpick: (e: SizeEntry) => void;
    peekOf: (e: SizeEntry) => Peek;
  } = $props();

  const cmp = $derived(compareSizes(pair[0], pair[1]));
  const isShowingPair = $derived(pair.some((e) => e.frame.id === activeId));
  let expanded = $state(false);
  const open = $derived(expanded || isShowingPair);
</script>

<div class="between" class:open>
  <button type="button" class="toggle" aria-expanded={open} onclick={() => (expanded = !expanded)}>
    <span class="b-badge">Between sizes</span>
    <span class="b-title mono">{cmp.sizes[0]} vs {cmp.sizes[1]}</span>
    <span class="b-chev">{open ? '▴' : 'Compare ▾'}</span>
  </button>

  {#if open}
    <div class="body">
      <div class="b-head">
        <span class="muted small">Tap a size to inspect; the other overlays in blue outline.</span>
        <Info text="Each bar shows how high a size places the bars with its stock stem (0 to max spacers). The dot is typical for your style; the vertical line is your bar height." />
      </div>
      <SizeMap {entries} {activeId} {onpick} {peekOf} />
      <table>
        <thead>
          <tr>
            <th></th>
            {#each pair as e (e.frame.id)}
              <th>
                <button type="button" class="pick mono" class:on={e.frame.id === activeId} aria-pressed={e.frame.id === activeId} onclick={() => onpick(e)} use:peek={() => peekOf(e)}>
                  {e.size} <span class="pts">{e.row.result.score}</span>
                </button>
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each cmp.lines as l (l.label)}
            <tr use:link={l.link ? { id: l.link, pin: true } : undefined}>
              <th scope="row">{l.label}</th>
              <td class="mono" class:win={l.better === 0}>{l.values[0]}</td>
              <td class="mono" class:win={l.better === 1}>{l.values[1]}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      <p class="small gist">{cmp.gist[0]}</p>
      <p class="small gist">{cmp.gist[1]}</p>
    </div>
  {/if}
</div>

<style>
  .between {
    margin: 8px 0;
    border: 1px solid var(--line);
    border-radius: 10px;
    background: var(--bg);
    overflow: hidden;
  }
  .between.open { border-color: color-mix(in srgb, var(--ghost) 45%, var(--line)); }

  .toggle {
    width: 100%;
    padding: 7px 10px;
    border: 0;
    background: transparent;
    display: flex;
    align-items: center;
    gap: 7px;
    text-align: left;
  }
  .toggle:hover { background: var(--surface-2); }
  .b-badge {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--ghost);
    background: color-mix(in srgb, var(--ghost) 14%, transparent);
    padding: 2px 6px;
    border-radius: 5px;
  }
  .b-title { font-size: 12px; font-weight: 700; color: var(--ink); flex: 1; }
  .b-chev { font-size: 11.5px; font-weight: 600; color: var(--muted); }

  .body { padding: 8px 10px 10px; border-top: 1px solid var(--line); background: var(--surface); }
  .b-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
  p { margin: 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 12px; }
  th, td { padding: 5px 4px; text-align: right; border-top: 1px solid var(--line); }
  thead th { border-top: 0; padding-bottom: 5px; }
  th[scope='row'] { text-align: left; font-weight: 500; color: var(--muted); }
  td.win { color: var(--ok); font-weight: 700; }
  .pick {
    height: 28px;
    padding: 0 9px;
    border-radius: 7px;
    border: 1.5px solid transparent;
    background: var(--surface-2);
    font-size: 11.5px;
    font-weight: 700;
    color: var(--ok);
  }
  .pick.on { border-color: var(--ok); background: var(--ok-soft); }
  .pts { font-weight: 600; color: var(--muted); margin-left: 3px; }
  tr:global(.linked) { background: transparent; box-shadow: none; border-radius: 0; }
  tr:global(.linked) th, tr:global(.linked) td { background: var(--accent-soft); }
  tr:global([data-link]) { cursor: pointer; }
  .gist { margin-top: 7px; color: var(--ink-2); }
  .gist + .gist { margin-top: 3px; }
</style>
