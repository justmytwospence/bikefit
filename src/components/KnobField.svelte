<script lang="ts">
  import { noseSetback, railForSetback, setbackRange } from '../model/geometry';
  import { IMPOSSIBLE_SHORT, IMPOSSIBLE_TEXT, possibleRange, type Impossible } from '../model/limits';
  import type { FitParams, ParamKey } from '../model/types';
  import { CRANK_CHOICES } from '../model/presets';
  import { crankFor } from '../model/score';
  import { clamp } from '../model/vec';
  import { link } from '../lib/link.svelte';
  import { activeFrame, app, kneeRangeFor, setKnob, ui } from '../state.svelte';
  import ChipRow from './ChipRow.svelte';
  import Info from './Info.svelte';
  import SliderField from './SliderField.svelte';

  let { k, whyImpossible }: { k: ParamKey; whyImpossible: (p: FitParams) => Impossible | null } = $props();

  const frame = $derived(activeFrame());
  const o = $derived(app.options);
  const c = $derived(app.current);
  const b = $derived(app.baseline);
  const ed = $derived(ui.editing === 'current' ? app.baseline : app.current);
  const isTarget = $derived(ui.editing === 'target');
  const stops = $derived(isTarget);
  const cur = $derived($state.snapshot(ed) as FitParams);

  const setback = $derived(noseSetback(frame, app.components, ed));
  const baseSetback = $derived(noseSetback(frame, app.components, b));
  const setbackDelta = $derived(noseSetback(frame, app.components, c) - baseSetback);
  const sbRange = $derived(setbackRange(frame, app.components, ed, o.railRange));

  const with_ = (patch: Partial<FitParams>) => whyImpossible({ ...cur, ...patch });
  const saddleLim = $derived(possibleRange(
    o.saddleHeightRange[0], o.saddleHeightRange[1], 0.5, cur.saddleHeight, (v) => with_({ saddleHeight: v }),
  ));
  const sbMin = $derived(Math.ceil(sbRange[0] * 2) / 2);
  const sbMax = $derived(Math.floor(sbRange[1] * 2) / 2);
  const sbLim = $derived(possibleRange(
    sbMin, sbMax, 0.5, Math.round(setback * 2) / 2,
    (v) => with_({ railOffset: railForSetback(frame, app.components, cur, v) }),
  ));
  const spacerLim = $derived(possibleRange(0, frame.maxSpacers, o.spacerStep, cur.spacers, (v) => with_({ spacers: v })));
  const cleatLim = $derived(possibleRange(o.cleatRange[0], o.cleatRange[1], 1, cur.cleatOffset, (v) => with_({ cleatOffset: v })));
  const tiltLim = $derived(possibleRange(o.saddleTiltRange[0], o.saddleTiltRange[1], 0.5, cur.saddleTilt, (v) => with_({ saddleTilt: v })));
  const rollLim = $derived(possibleRange(o.barRollRange[0], o.barRollRange[1], 0.5, cur.barRoll, (v) => with_({ barRoll: v })));
  type Lim = ReturnType<typeof possibleRange>;
  const blocked = $derived(whyImpossible(cur));
  function stopText(l: Lim, v: number): string | undefined {
    if (blocked) return undefined;
    if (v <= l.lo && l.lowWhy) return `Stops: ${IMPOSSIBLE_SHORT[l.lowWhy]}`;
    if (v >= l.hi && l.highWhy) return `Stops: ${IMPOSSIBLE_SHORT[l.highWhy]}`;
    return undefined;
  }
  function blockedChips(key: ParamKey, options: number[]): Map<number, string> {
    const out = new Map<number, string>();
    for (const n of options) {
      if (n === cur[key]) continue;
      const w = with_({ [key]: n });
      if (w) out.set(n, `Out of reach: ${IMPOSSIBLE_TEXT[w]}`);
    }
    return out.size === options.filter((n) => n !== cur[key]).length && blocked ? new Map() : out;
  }

  function setSetback(v: number) {
    setKnob('railOffset', clamp(railForSetback(frame, app.components, cur, v), o.railRange[0], o.railRange[1]));
  }
  const kneeOk = $derived(k === 'saddleHeight' ? kneeRangeFor(cur) : null);
  const setbackLabel = (n: number) => (n === 0 ? 'Inline' : n + ' mm');
</script>

{#if k === 'saddleHeight'}
  <div class="knob" use:link={'saddleHeight'}>
    <SliderField
      label="Saddle height" min={o.saddleHeightRange[0]} max={o.saddleHeightRange[1]} step={0.5}
      bind:value={() => ed.saddleHeight, (v) => setKnob('saddleHeight', v)}
      baseline={isTarget ? b.saddleHeight : undefined}
      limit={stops ? [saddleLim.lo, saddleLim.hi] : undefined} stop={stops ? stopText(saddleLim, cur.saddleHeight) : undefined}
      delta={isTarget ? c.saddleHeight - b.saddleHeight : 0}
      note={kneeOk ? `Knee in range: ${kneeOk[0]}–${kneeOk[1]} mm` : undefined}
      hint="BB centre to saddle top, along the seat tube. Good to about ±15 mm: fine-tune by feel or side-on video."
    />
  </div>
{:else if k === 'railOffset'}
  <div class="knob" use:link={'setback'}>
    <SliderField
      label="Setback to saddle nose" min={sbMin} max={sbMax} step={0.5}
      bind:value={() => Math.round(setback * 2) / 2, setSetback}
      baseline={isTarget ? Math.round(baseSetback * 2) / 2 : undefined}
      limit={stops ? [sbLim.lo, sbLim.hi] : undefined} stop={stops ? stopText(sbLim, Math.round(setback * 2) / 2) : undefined}
      delta={isTarget ? setbackDelta : 0} hint="Plumb from the saddle nose, behind the BB"
    />
    <p class="muted rails">
      Rails: {cur.railOffset === 0 ? 'centred' : Math.abs(cur.railOffset) + ' mm ' + (cur.railOffset > 0 ? 'forward' : 'back') + ' of centre'}
    </p>
  </div>
{:else if k === 'saddleTilt'}
  <div class="knob" use:link={'tilt'}>
    <SliderField
      label="Saddle angle" unit="°" min={o.saddleTiltRange[0]} max={o.saddleTiltRange[1]} step={0.5}
      bind:value={() => ed.saddleTilt, (v) => setKnob('saddleTilt', v)}
      baseline={isTarget ? b.saddleTilt : undefined}
      limit={stops ? [tiltLim.lo, tiltLim.hi] : undefined} stop={stops ? stopText(tiltLim, cur.saddleTilt) : undefined}
      delta={isTarget ? c.saddleTilt - b.saddleTilt : 0}
      hint="Saddle top from horizontal: + nose up, − nose down. Most fits start level."
    />
  </div>
{:else if k === 'barRoll'}
  <div class="knob" use:link={'barRoll'}>
    <SliderField
      label="Bar rotation" unit="°" min={o.barRollRange[0]} max={o.barRollRange[1]} step={0.5}
      bind:value={() => ed.barRoll, (v) => setKnob('barRoll', v)}
      baseline={isTarget ? b.barRoll : undefined}
      limit={stops ? [rollLim.lo, rollLim.hi] : undefined} stop={stops ? stopText(rollLim, cur.barRoll) : undefined}
      delta={isTarget ? c.barRoll - b.barRoll : 0}
      hint="Turns the bar in the stem clamp: + rolls hoods up and back, − down and forward."
    />
  </div>
{:else if k === 'seatpostSetback'}
  <div class="knob" use:link={'setback'}>
    <div class="chiphead">Seatpost setback</div>
    <ChipRow options={o.seatpostSetbacks} bind:value={() => ed.seatpostSetback, (v) => setKnob('seatpostSetback', v, true)} format={setbackLabel} blocked={stops ? blockedChips('seatpostSetback', o.seatpostSetbacks) : undefined} />
  </div>
{:else if k === 'spacers'}
  <div class="knob" use:link={'spacers'}>
    <SliderField
      label="Spacers" min={0} max={frame.maxSpacers} step={o.spacerStep}
      bind:value={() => ed.spacers, (v) => setKnob('spacers', v)}
      baseline={isTarget ? b.spacers : undefined}
      limit={stops ? [spacerLim.lo, spacerLim.hi] : undefined} stop={stops ? stopText(spacerLim, cur.spacers) : undefined}
      delta={isTarget ? c.spacers - b.spacers : 0} hint="Under the stem, above the headset"
    />
  </div>
{:else if k === 'stemLength'}
  <div class="knob" use:link={'stem'}>
    <div class="chiphead">Stem length</div>
    <ChipRow options={o.stemLengths} bind:value={() => ed.stemLength, (v) => setKnob('stemLength', v, true)} format={(n) => n + ' mm'} blocked={stops ? blockedChips('stemLength', o.stemLengths) : undefined} />
  </div>
{:else if k === 'stemAngle'}
  <div class="knob" use:link={'stem'}>
    <div class="chiphead">Stem angle</div>
    <ChipRow
      options={o.stemAngles} bind:value={() => ed.stemAngle, (v) => setKnob('stemAngle', v, true)} blocked={stops ? blockedChips('stemAngle', o.stemAngles) : undefined}
      format={(n) => (n === 0 ? '0°' : (n > 0 ? '+' : '−') + Math.abs(n) + '°')}
    />
  </div>
{:else if k === 'cleatOffset'}
  <div class="knob" use:link={'cleat'}>
    <SliderField
      label="Cleat position" unit="mm back" min={o.cleatRange[0]} max={o.cleatRange[1]} step={1}
      bind:value={() => ed.cleatOffset, (v) => setKnob('cleatOffset', v)}
      baseline={isTarget ? b.cleatOffset : undefined}
      limit={stops ? [cleatLim.lo, cleatLim.hi] : undefined} stop={stops ? stopText(cleatLim, cur.cleatOffset) : undefined}
      delta={isTarget ? c.cleatOffset - b.cleatOffset : 0} hint="0 = pedal axle under the ball of the foot"
    />
  </div>
{:else if k === 'crankLength'}
  <div class="knob" use:link={'crank'}>
    <div class="chiphead">Crank length<Info text="Targets choose among lengths nearest 20.5% of your inseam ({Math.round(crankFor(app.body.inseam))} mm)." label="About crank length" /></div>
    <ChipRow options={CRANK_CHOICES} bind:value={() => ed.crankLength, (v) => setKnob('crankLength', v, true)} format={(n) => n + ' mm'} blocked={stops ? blockedChips('crankLength', CRANK_CHOICES) : undefined} />
  </div>
{/if}

<style>
  .knob {
    padding: 6px 9px 4px;
    margin: 0 -9px 2px;
    border-radius: 10px;
  }
  .chiphead { display: flex; align-items: center; min-height: 26px; font-size: 13px; font-weight: 600; color: var(--ink-2); }
  .rails { margin: -2px 0 6px; font-size: 11.5px; }
</style>
