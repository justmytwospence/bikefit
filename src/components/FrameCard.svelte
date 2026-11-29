<script lang="ts">
  import { buildSummary } from '../model/advice';
  import type { CompareRow } from '../model/optimize';
  import type { Verdict } from '../model/verdict';
  import { betweenSizes, type ModelGroup, type SizeEntry, type Standing } from '../lib/sizes';
  import { peek } from '../lib/peek.svelte';
  import { ui, type Peek } from '../state.svelte';
  import SizeCompare from './SizeCompare.svelte';

  let { group, withCleats, showScore = false, showing = null, onshow, onuse }: {
    group: ModelGroup;
    withCleats: boolean;
    showScore?: boolean;
    showing?: string | null;
    onshow: (e: SizeEntry, other: SizeEntry | null) => void;
    onuse: (row: CompareRow) => void;
  } = $props();

  const OK = 'Every angle is inside its target range.';
  const CHIP: Record<Verdict, string> = { fits: 'Fits', compromise: 'Compromise', no: 'No fit' };
  const STANDING_TEXT: Record<Standing, string> = {
    pick: 'best size', alt: 'fits as well', ok: 'can be made to work', far: 'too far off', no: 'does not fit',
  };

  let shownId = $state<string | null>(null);
  const pair = $derived(betweenSizes(group.sizes));
  const entry = $derived(
    group.sizes.find((s) => s.row.frameId === shownId) ?? group.sizes.find((s) => s.row === group.best) ?? group.sizes[0],
  );
  const row = $derived(entry.row);
  const pickSize = $derived(group.sizes.find((s) => s.standing === 'pick')?.size ?? '');
  const size = $derived(entry.size);
  const notes = $derived([...row.result.flags, ...row.result.notes.filter((n) => n !== OK)].slice(0, 3));
  const facts = $derived.by(() => {
    const f = row.result.facts;
    const drop = Math.round(f.barDrop);
    const parts = [
      drop < 0 ? `Bars +${-drop} mm above saddle` : `Drop ${drop} mm`,
      f.standover < 0 ? 'Tight standover' : `Standover +${Math.round(f.standover)} mm`,
    ];
    if (f.toeClearance < 0) parts.push(`Toe −${Math.round(-f.toeClearance)} mm`);
    return parts;
  });
  const otherOf = (e: SizeEntry): SizeEntry | null => (pair && pair.includes(e) ? pair.find((x) => x !== e)! : null);
  function bikePeek(e: SizeEntry): Peek {
    const o = otherOf(e);
    return {
      kind: 'bike', row: e.row, frame: e.frame,
      other: o ? { row: o.row, frame: o.frame, size: o.size } : null,
    };
  }
  const peekId = $derived(ui.peek?.kind === 'bike' ? ui.peek.row.frameId : null);
  const isShowing = $derived(showing === row.frameId);
  function show(e: SizeEntry) {
    shownId = e.row.frameId;
    onshow(e, otherOf(e));
  }
</script>

<article
  class="card fcard"
  class:showing={isShowing}
  class:peeked={peekId !== null && group.sizes.some((s) => s.row.frameId === peekId)}
  use:peek={() => bikePeek(entry)}
>
  <div class="top">
    <span class="fname">{group.name}</span>
    <div class="badges">
      {#if showScore}
        <span class="score mono" title="Score with stock/shop parts">{row.result.score}</span>
      {/if}
      <span class="chip {row.result.verdict}">{CHIP[row.result.verdict]}</span>
    </div>
  </div>

  {#if group.sizes.length > 1}
    <div class="sizes" role="group" aria-label="Sizes of {group.name}">
      {#each group.sizes as s (s.row.frameId)}
        <button
          type="button"
          class="sz mono {s.standing}"
          class:on={s === entry}
          aria-pressed={s === entry}
          aria-label="Size {s.size}: {STANDING_TEXT[s.standing]}"
          title="{STANDING_TEXT[s.standing]} ({s.row.result.score})"
          onclick={() => show(s)}
          use:peek={() => bikePeek(s)}
        >{s.size}</button>
      {/each}
    </div>
  {/if}

  {#if pair}
    <SizeCompare {pair} entries={group.sizes} activeId={showing} onpick={show} peekOf={bikePeek} />
  {/if}

  <div class="spec">{buildSummary(row.result.params, withCleats)}</div>
  <div class="facts mono">
    {#each facts as ft}<span>{ft}</span>{/each}
  </div>

  <div class="notes">
    {#if notes.length}
      {#each notes as n}<div class="note-line muted">{n}</div>{/each}
    {:else if entry.standing === 'pick' || entry.standing === 'alt'}
      <div class="note-line okc">Fits within every target band</div>
    {:else}
      <div class="note-line muted">{entry.standing === 'ok' ? 'Workable, though' : 'Off target:'} size {pickSize} fits closer.</div>
    {/if}
  </div>

  <div class="btnrow">
    <button type="button" class="btn small show-btn" class:is-on={isShowing} disabled={isShowing} onclick={() => show(entry)}>
      {isShowing ? 'On rig' : size ? `Inspect ${size}` : 'Inspect'}
    </button>
    <button type="button" class="btn small primary" onclick={() => onuse(row)}>Make it my bike</button>
  </div>
</article>

<style>
  .fcard { padding: 12px 13px; margin-bottom: 9px; transition: border-color 0.14s ease, box-shadow 0.14s ease; }
  .fcard.peeked { border-color: color-mix(in srgb, var(--accent) 55%, var(--line)); }
  .fcard.showing { border-color: var(--accent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 25%, transparent), var(--shadow-sm); }

  .top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
  .fname { flex: 1; font-size: 14px; font-weight: 700; color: var(--ink); line-height: 1.25; }
  .badges { display: flex; align-items: center; gap: 5px; flex: none; }
  .score {
    font-size: 12px;
    font-weight: 700;
    color: var(--ink);
    background: var(--surface-2);
    border-radius: 7px;
    padding: 2px 7px;
  }
  .chip {
    font-size: 11px;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 7px;
    white-space: nowrap;
  }
  .chip.fits { color: var(--ok); background: var(--ok-soft); }
  .chip.compromise { color: var(--near); background: var(--near-soft); }
  .chip.no { color: var(--off); background: var(--off-soft); }

  .sizes { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 8px; }
  .sz {
    min-width: 34px;
    height: 28px;
    padding: 0 8px;
    border-radius: 7px;
    border: 1.5px solid transparent;
    font-size: 11.5px;
    font-weight: 700;
    background: var(--surface-2);
    transition: border-color 0.12s ease, background 0.12s ease;
  }
  .sz.pick { color: var(--accent-ink); background: var(--ok); }
  .sz.alt { color: var(--ok); background: var(--ok-soft); }
  .sz.ok { color: var(--near); background: var(--near-soft); }
  .sz.far { color: var(--muted); opacity: 0.65; }
  .sz.no { color: var(--off); opacity: 0.55; }
  .sz.on { border-color: var(--ink); background: var(--surface); color: var(--ink); }
  .sz.pick.on { border-color: var(--ok); color: var(--ok); background: var(--ok-soft); }

  .spec { font-size: 12px; font-weight: 600; color: var(--ink-2); line-height: 1.4; }
  .facts {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 10px;
    margin-top: 4px;
    font-size: 11px;
    color: var(--muted);
  }

  .notes { margin-top: 6px; display: flex; flex-direction: column; gap: 2px; }
  .note-line { font-size: 11.5px; line-height: 1.35; }
  .okc { color: var(--ok); font-weight: 600; }

  .btnrow { display: flex; gap: 6px; margin-top: 10px; }
  .show-btn { min-width: 102px; }
  .show-btn.is-on { border-color: var(--accent); color: var(--accent); background: var(--accent-soft); opacity: 1; }
</style>
