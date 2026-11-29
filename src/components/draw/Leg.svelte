<script lang="ts">
  import type { RiderPose } from '../../model/pose';
  import type { Segments } from '../../model/types';
  import { pts } from './line';
  import Shoe from './Shoe.svelte';

  let {
    pose, seg, footStack, cleatOffset, variant = 'near', showBallMark = false, highlightCleat = false,
  }: {
    pose: RiderPose;
    seg: Segments;
    footStack: number;
    cleatOffset: number;
    variant?: 'near' | 'far' | 'ghost';
    showBallMark?: boolean;
    highlightCleat?: boolean;
  } = $props();
  const stroke = $derived(variant === 'far' ? 'var(--rider-far)' : variant === 'ghost' ? 'var(--ghost)' : 'var(--rider)');
</script>

{#if pose.overextended && variant === 'near'}
  <polyline points={pts(pose.hip, pose.knee)} {stroke} stroke-width="8.5" fill="none" />
  <polyline points={pts(pose.knee, pose.ankle)} stroke="var(--off)" stroke-width="8.5" fill="none" stroke-dasharray="20 14" />
{:else}
  <polyline
    points={pts(pose.hip, pose.knee, pose.ankle)}
    {stroke}
    stroke-width={variant === 'far' ? 7.5 : 8.5}
    fill="none"
    opacity={variant === 'ghost' ? 0.6 : variant === 'far' ? 0.62 : 1}
    stroke-dasharray={variant === 'ghost' ? '14 12' : undefined}
  />
{/if}
<Shoe
  ball={pose.ball} soleDeg={pose.soleDeg} {seg} {footStack} {cleatOffset} {variant}
  {showBallMark} highlight={highlightCleat}
/>
