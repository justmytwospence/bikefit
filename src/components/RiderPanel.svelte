<script lang="ts">
  import { link } from '../lib/link.svelte';
  import { effectiveShoeSize, resolveSegments, SEGMENT_LABELS } from '../model/body';
  import { ANKLING, EFFORT_LABELS, HANDS_LABELS, shoeLabel } from '../model/riding';
  import { feetInches, fromDisplay, fromFeetInches, lengthField, toDisplay } from '../lib/units';
  import { enterPeek, leavePeek } from '../lib/peek.svelte';
  import type { Ankling, Effort, Flexibility, HandsPref, Sex, StyleId } from '../model/types';
  import { event, eventOnce } from '../lib/analytics';
  import { app, styleChoices, styleOf, ui } from '../state.svelte';
  import CustomSelect from './CustomSelect.svelte';
  import FitReportCard from './FitReportCard.svelte';
  import Info from './Info.svelte';
  import NumberField from './NumberField.svelte';
  import Segmented from './Segmented.svelte';

  const est = $derived(resolveSegments({ ...app.body, overrides: {} }));
  const keys = Object.keys(SEGMENT_LABELS) as (keyof typeof SEGMENT_LABELS)[];
  const style = $derived(styleOf(ui.peek?.kind === 'style' ? ui.peek.styleId : app.styleId));
  const STYLE_OWNER = {};
  const styleOpts = $derived(styleChoices());
  const shoes = Array.from({ length: 29 }, (_, i) => 36 + i * 0.5);
  const shoeOpts = $derived(shoes.map((s) => ({ value: String(s), label: shoeLabel(s, app.units) })));

  const STYLE_SUB: Record<StyleId, string> = {
    endurance: 'Upright · all-day',
    sport: 'Balanced · fast group',
    race: 'Low & long · aero',
    gravel: 'Stable · rough ground',
    fitted: 'From your fit report',
  };

  const sexes: { value: Sex; label: string }[] = [
    { value: 'male', label: 'Male' },
    { value: 'female', label: 'Female' },
  ];
  const flex: { value: Flexibility; label: string; cue: string }[] = [
    { value: 'low', label: 'Low', cue: 'Short of toes' },
    { value: 'medium', label: 'Medium', cue: 'Reach toes' },
    { value: 'high', label: 'High', cue: 'Palms flat' },
  ];
  const ankles = (Object.keys(ANKLING) as Ankling[]).map((k) => ({ value: k, label: ANKLING[k].label }));
  const efforts = (Object.keys(EFFORT_LABELS) as Effort[]).map((k) => ({ value: k, label: EFFORT_LABELS[k].label }));
  const hands = (Object.keys(HANDS_LABELS) as HandsPref[]).map((k) => ({ value: k, label: HANDS_LABELS[k] }));
  const effort = $derived(app.effort ?? style.defaultEffort);
  const handsPref = $derived(app.hands ?? style.defaultHands);
  const getOv = (k: keyof typeof SEGMENT_LABELS) => app.body.overrides[k] ?? est[k];
  const imperial = $derived(app.units === 'imperial');
  const heightF = $derived(lengthField(app.units, 'cm', 1400, 2100));
  const inseamF = $derived(lengthField(app.units, 'cm', 600, 1050));
  const armF = $derived(lengthField(app.units, 'cm', 500, 900));
  const segF = $derived(lengthField(app.units, 'mm', 50, 900));
  const fi = $derived(feetInches(app.body.height));

  // Live leg-to-height proportion readout
  const ratio = $derived((app.body.inseam / Math.max(1, app.body.height)) * 100);
  const ratioDesc = $derived(
    ratio < 44.5 ? 'Longer torso' : ratio > 48.5 ? 'Longer legs' : 'Balanced proportions',
  );
  const ratioPct = $derived(Math.max(4, Math.min(96, ((ratio - 41) / 11) * 100)));

  const rideSummary = $derived(
    `${EFFORT_LABELS[effort].label} · ${HANDS_LABELS[handsPref]}`
      + (app.effort == null && app.hands == null ? ' (default)' : ''),
  );
  const armEst = $derived.by(() => {
    const s = resolveSegments({ ...app.body, armLength: null, overrides: {} });
    return s.upperArm + s.forearmGrip;
  });
  const arm = $derived(app.body.armLength ?? armEst);
  const armsSummary = $derived(
    `Arm ${app.body.armLength == null ? 'est. ' : ''}${toDisplay(arm, armF)} ${armF.unit} · ${ANKLING[app.body.ankling].label.toLowerCase()} ankling`,
  );
  const measured = $derived(Object.keys(app.body.overrides).length);
  const segSummary = $derived(measured ? `${measured} of ${keys.length} measured` : 'Estimated from height & inseam');
</script>

<div class="scroll">
  <!-- Core Body Measurements Card -->
  <div class="card hero-card">
    <div class="card-head">
      <h2>Body <Info text="Body type sets typical segment proportions. Anything you measure overrides the estimate." /></h2>
      <div class="sex-wrap">
        <Segmented compact options={sexes} bind:value={app.body.sex} ariaLabel="Body type" />
      </div>
    </div>

    {#if imperial}
      <div class="two">
        <NumberField
          label="Height (ft)" link="b:height" unit="ft" min={4} max={7} step={1}
          bind:value={() => fi.ft, (v) => (app.body.height = fromFeetInches(v, fi.inch))}
        />
        <NumberField
          label="Height (in)" link="b:height" unit="in" min={0} max={11.5} step={0.5}
          bind:value={() => fi.inch, (v) => (app.body.height = fromFeetInches(fi.ft, v))}
        />
      </div>
      <NumberField
        label="Inseam" link="b:inseam" hint="Barefoot, floor to crotch with a book pressed up firmly: 1–2 in more than trouser inseam." unit={inseamF.unit} min={inseamF.min} max={inseamF.max} step={inseamF.step}
        bind:value={() => toDisplay(app.body.inseam, inseamF), (v) => (app.body.inseam = fromDisplay(v, inseamF))}
      />
    {:else}
      <div class="two">
        <NumberField
          label="Height" link="b:height" unit={heightF.unit} min={heightF.min} max={heightF.max} step={heightF.step}
          bind:value={() => toDisplay(app.body.height, heightF), (v) => (app.body.height = fromDisplay(v, heightF))}
        />
        <NumberField
          label="Inseam" link="b:inseam" hint="Barefoot, floor to crotch with a book pressed up firmly: 3 to 5 cm more than trouser inseam." unit={inseamF.unit} min={inseamF.min} max={inseamF.max} step={inseamF.step}
          bind:value={() => toDisplay(app.body.inseam, inseamF), (v) => (app.body.inseam = fromDisplay(v, inseamF))}
        />
      </div>
    {/if}

    <!-- Live biomechanical proportion indicator -->
    <div class="prop-bar" title="Inseam-to-height ratio affects frame stack & reach balance">
      <div class="prop-top">
        <span class="prop-lbl">{ratioDesc}</span>
        <span class="prop-val mono">{ratio.toFixed(1)}% leg ratio</span>
      </div>
      <div class="prop-track">
        <div class="prop-zone"></div>
        <div class="prop-dot" style="left: {ratioPct}%"></div>
      </div>
    </div>

    {#if app.body.height < 1550 || app.body.height > 1930}
      <p class="small edge">
        Scores run lower at your height <Info text="Below about 155 cm or above about 193 cm, stock frames are built closer to the middle. Compare bikes against each other rather than reading the raw score alone." />
      </p>
    {/if}

    <div class="shoe" use:link={'b:shoe'}>
      <div class="lrow">
        <span>Cycling shoe size</span>
        {#if app.body.shoeSizeAuto}
          <span class="estb">suggested</span>
        {:else}
          <button type="button" class="relink" onclick={() => (app.body.shoeSizeAuto = true)}>Use suggested</button>
        {/if}
      </div>
      <CustomSelect
        ariaLabel="Cycling shoe size"
        options={shoeOpts}
        bind:value={() => String(effectiveShoeSize(app.body)), (v) => { app.body.shoeSize = Number(v); app.body.shoeSizeAuto = false; }}
      />
    </div>
  </div>

  <!-- Visual 2x2 Riding Style Selector -->
  <h2>Riding style <Info text="{style.name}: {style.blurb}" /></h2>
  <div class="style-grid" role="radiogroup" aria-label="Riding style">
    {#each styleOpts as s (s.id)}
      {@const on = app.styleId === s.id}
      <button
        type="button"
        role="radio"
        aria-checked={on}
        class="style-card"
        class:on
        onclick={() => { app.styleId = s.id; event('Style chosen', { style: s.id }); }}
        onpointerenter={(e) => { if (e.pointerType !== 'touch' && s.id !== app.styleId) enterPeek(STYLE_OWNER, () => ({ kind: 'style', styleId: s.id })); }}
        onpointerleave={() => leavePeek(STYLE_OWNER)}
      >
        <span class="st-ico" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            {#if s.id === 'endurance'}
              <circle cx="15" cy="5.5" r="2.2" />
              <path d="M7 18l5-8.5L17 13" />
              <path d="M5 18h14" opacity="0.35" />
            {:else if s.id === 'sport'}
              <circle cx="16.5" cy="7" r="2.2" />
              <path d="M6.5 17.5l6.5-7 5 3.5" />
              <path d="M5 18h14" opacity="0.35" />
            {:else if s.id === 'race'}
              <circle cx="18" cy="9.5" r="2.2" />
              <path d="M5.5 16.5l8.5-4.5 5 2" />
              <path d="M5 18h14" opacity="0.35" />
            {:else if s.id === 'gravel'}
              <circle cx="15.5" cy="6.5" r="2.2" />
              <path d="M6.5 16l5.5-6.5 5 3" />
              <path d="M4 19l3-2 3 2 3-2 3 2 4-2" opacity="0.45" />
            {:else}
              <circle cx="12" cy="12" r="7" />
              <circle cx="12" cy="12" r="2.5" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
            {/if}
          </svg>
        </span>
        <span class="st-text">
          <span class="st-name">{s.name}</span>
          <span class="st-sub">{STYLE_SUB[s.id]}</span>
        </span>
      </button>
    {/each}
  </div>

  <!-- Inline-cued Flexibility Cards -->
  <h2>Flexibility <Info text="Stand with straight legs and reach for the floor. Moves target bar height roughly ±3 cm." /></h2>
  <div class="flex-grid" role="radiogroup" aria-label="Flexibility">
    {#each flex as fl (fl.value)}
      <button
        type="button"
        role="radio"
        aria-checked={app.body.flexibility === fl.value}
        class="flex-card"
        class:on={app.body.flexibility === fl.value}
        onclick={() => (app.body.flexibility = fl.value)}
      >
        <span class="fl-name">{fl.label}</span>
        <span class="fl-cue">{fl.cue}</span>
      </button>
    {/each}
  </div>

  <!-- Progressive Detail Sections -->
  <h2>Fine-tune &amp; fit report <Info text="Optional. Measuring any segment replaces its proportion-based estimate." /></h2>

  <details class="card sec" bind:open={app.riderOpen.ride}>
    <summary onclick={() => { if (!app.riderOpen.ride) event('Measurements opened', { section: 'ride' }); }}>
      <div class="sum-row">
        <b>Riding effort &amp; hands</b>
        <span class="badge">{app.effort == null && app.hands == null ? 'Default' : 'Custom'}</span>
      </div>
      <span class="muted small">{rideSummary}</span>
    </summary>
    <div class="sec-body">
      <div class="lrow">
        <span>Effort <Info text={EFFORT_LABELS[effort].hint} /></span>
        {#if app.effort != null}<button type="button" class="relink" onclick={() => (app.effort = null)}>Use default</button>{/if}
      </div>
      <Segmented compact options={efforts} ariaLabel="Effort" bind:value={() => effort, (v) => (app.effort = v)} />
      <div class="lrow">
        <span>Where your hands sit</span>
        {#if app.hands != null}<button type="button" class="relink" onclick={() => (app.hands = null)}>Use default</button>{/if}
      </div>
      <Segmented compact options={hands} ariaLabel="Hand position" bind:value={() => handsPref, (v) => (app.hands = v)} />
    </div>
  </details>

  <details class="card sec" bind:open={app.riderOpen.arms}>
    <summary onclick={() => { if (!app.riderOpen.arms) event('Measurements opened', { section: 'arms' }); }}>
      <div class="sum-row">
        <b>Arms &amp; feet</b>
        <span class="badge">{app.body.armLength == null ? 'Estimated' : 'Measured'}</span>
      </div>
      <span class="muted small">{armsSummary}</span>
    </summary>
    <div class="sec-body">
      <NumberField
        label="Arm length" link="b:arm" unit={armF.unit} min={armF.min} max={armF.max} step={armF.step}
        estimated={app.body.armLength == null} onreset={() => (app.body.armLength = null)}
        hint="Arm hanging straight: bony point of the shoulder to the centre of your closed fist"
        bind:value={() => toDisplay(arm, armF), (v) => { app.body.armLength = fromDisplay(v, armF); eventOnce('Measurement entered', { field: 'armLength' }); }}
      />
      <div class="lrow"><span>Ankling <Info text={ANKLING[app.body.ankling].hint} /></span></div>
      <Segmented compact options={ankles} bind:value={app.body.ankling} ariaLabel="Ankling" />
    </div>
  </details>

  <details class="card sec" bind:open={app.riderOpen.segments}>
    <summary onclick={() => { if (!app.riderOpen.segments) event('Measurements opened', { section: 'segments' }); }}>
      <div class="sum-row">
        <b>Body segments</b>
        <span class="badge mono">{measured}/{keys.length}</span>
      </div>
      <span class="muted small">{segSummary}</span>
    </summary>
    <div class="sec-body">
      <div class="two">
        {#each keys as k (k)}
          <NumberField
            label={SEGMENT_LABELS[k]} link={`b:${k}`} unit={segF.unit} min={segF.min} max={segF.max} step={segF.step}
            estimated={app.body.overrides[k] == null} onreset={() => delete app.body.overrides[k]}
            bind:value={() => toDisplay(getOv(k), segF), (v) => { app.body.overrides[k] = fromDisplay(v, segF); eventOnce('Measurement entered', { field: k }); }}
          />
        {/each}
      </div>
      <button type="button" class="btn small" disabled={!measured} onclick={() => (app.body.overrides = {})}>Reset all to estimates</button>
    </div>
  </details>

  <FitReportCard />

  <!-- Subtle workflow progression footer -->
  <div class="next-row">
    <button type="button" class="next-btn" onclick={() => { app.tab = 'mybike'; ui.animate = true; event('Tab opened', { tab: 'mybike' }); }}>
      <span>Tune my bike</span>
      <span aria-hidden="true">→</span>
    </button>
    <button type="button" class="next-btn" onclick={() => { app.tab = 'find'; ui.animate = true; event('Tab opened', { tab: 'find' }); }}>
      <span>Find a bike</span>
      <span aria-hidden="true">→</span>
    </button>
  </div>

  <p class="trust-note">
    Runs locally in your browser · starting point, not a pro fit ·
    <a href="https://github.com/justmytwospence/bikefit/blob/main/docs/model.md" target="_blank" rel="noopener" onclick={() => event('About link', { link: 'model' })}>Model methodology ↗</a>
  </p>
</div>

<style>
  .scroll { flex: 1; overflow-y: auto; padding: 14px 16px 24px; }

  .hero-card { padding: 14px; }
  .card-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 12px;
  }
  .card-head h2 { margin: 0; }
  .sex-wrap { width: 152px; flex: none; }

  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }

  .prop-bar {
    margin: 2px 0 12px;
    padding: 8px 10px;
    border-radius: 9px;
    background: var(--bg);
    border: 1px solid color-mix(in srgb, var(--line) 75%, transparent);
  }
  .prop-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 6px;
  }
  .prop-lbl { font-size: 11.5px; font-weight: 600; color: var(--ink-2); }
  .prop-val { font-size: 11px; color: var(--muted); }
  .prop-track {
    position: relative;
    height: 4px;
    border-radius: 999px;
    background: var(--surface-2);
  }
  .prop-zone {
    position: absolute;
    left: 32%;
    width: 36%;
    top: 0;
    bottom: 0;
    border-radius: 999px;
    background: color-mix(in srgb, var(--ok) 32%, transparent);
  }
  .prop-dot {
    position: absolute;
    top: -3px;
    width: 10px;
    height: 10px;
    margin-left: -5px;
    border-radius: 50%;
    background: var(--accent);
    border: 2px solid var(--surface);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
    transition: left 0.2s ease;
  }

  .edge {
    margin: 0 0 10px;
    padding: 8px 10px;
    border-radius: 9px;
    background: var(--near-soft);
    color: var(--ink-2);
  }

  .shoe {
    padding: 6px 8px 8px;
    margin: -2px -8px -6px;
    border-radius: 10px;
  }
  .shoe .lrow { margin-top: 0; }
  .lrow {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 22px;
    font-weight: 600;
    font-size: 12px;
    color: var(--ink-2);
    margin: 10px 0 5px;
  }
  .lrow:first-child { margin-top: 0; }
  .estb {
    font-size: 10px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--muted);
    background: var(--surface-2);
    border-radius: 999px;
    padding: 1px 7px;
  }
  .relink {
    border: 0;
    background: transparent;
    color: var(--accent);
    font-weight: 600;
    font-size: 11.5px;
    padding: 0;
  }
  .relink:hover { text-decoration: underline; }

  /* 2x2 Riding style cards */
  .style-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
  }
  .style-card {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 11px;
    border-radius: 11px;
    border: 1px solid var(--line);
    background: var(--surface);
    text-align: left;
    transition: border-color 0.14s ease, background 0.14s ease, box-shadow 0.14s ease;
  }
  .style-card:last-child:nth-child(odd) {
    grid-column: 1 / -1;
  }
  .style-card:hover:not(.on) { border-color: var(--line-strong); background: color-mix(in srgb, var(--surface-2) 45%, var(--surface)); }
  .style-card.on {
    border-color: var(--accent);
    background: var(--accent-soft);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--accent) 25%, transparent);
  }
  .st-ico {
    flex: none;
    width: 34px;
    height: 34px;
    border-radius: 9px;
    background: var(--surface-2);
    color: var(--muted);
    display: grid;
    place-items: center;
    transition: background 0.14s ease, color 0.14s ease;
  }
  .style-card.on .st-ico { background: var(--accent); color: var(--accent-ink); }
  .st-text { display: flex; flex-direction: column; min-width: 0; }
  .st-name { font-size: 13px; font-weight: 700; color: var(--ink); line-height: 1.2; }
  .st-sub { font-size: 11px; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 1px; }

  /* 3-card Flexibility row */
  .flex-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 7px;
  }
  .flex-card {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 9px 6px;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: var(--surface);
    text-align: center;
    transition: border-color 0.14s ease, background 0.14s ease;
  }
  .flex-card:hover:not(.on) { border-color: var(--line-strong); background: var(--surface-2); }
  .flex-card.on {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .fl-name { font-size: 12.5px; font-weight: 700; color: var(--ink); }
  .fl-cue { font-size: 10.5px; color: var(--muted); }
  .flex-card.on .fl-cue { color: var(--ink-2); }

  /* Clean accordions */
  .sec { padding: 0; margin-bottom: 8px; overflow: hidden; }
  .sec summary {
    cursor: pointer;
    padding: 11px 14px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    list-style: none;
    transition: background 0.12s ease;
  }
  .sec summary:hover { background: color-mix(in srgb, var(--surface-2) 55%, var(--surface)); }
  .sec summary::-webkit-details-marker { display: none; }
  .sum-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .sum-row b { font-size: 13px; font-weight: 700; color: var(--ink); }
  .sum-row b::after { content: ' ▾'; color: var(--muted); font-weight: 400; }
  .sec[open] .sum-row b::after { content: ' ▴'; }
  .badge {
    font-size: 10.5px;
    font-weight: 600;
    color: var(--muted);
    background: var(--surface-2);
    padding: 1px 7px;
    border-radius: 999px;
  }
  .sec-body {
    padding: 12px 14px 14px;
    border-top: 1px solid var(--line);
  }

  .next-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-top: 14px;
  }
  .next-btn {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
    font-size: 12.5px;
    font-weight: 700;
    transition: border-color 0.14s ease, background 0.14s ease;
  }
  .next-btn:hover { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
  .trust-note {
    margin: 14px 2px 0;
    font-size: 11.5px;
    line-height: 1.5;
    color: var(--muted);
    text-align: center;
  }
  .trust-note a { color: var(--ink-2); font-weight: 600; }
  .trust-note a:hover { color: var(--accent); }
</style>
