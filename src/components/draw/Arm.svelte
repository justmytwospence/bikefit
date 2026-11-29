<script lang="ts">
  import type { RiderPose } from '../../model/pose';
  import { pts } from './line';

  let { pose, variant = 'near' }: { pose: RiderPose; variant?: 'near' | 'ghost' } = $props();
  const ghost = $derived(variant === 'ghost');
</script>

<polyline
  points={pts(pose.shoulder, pose.elbow, pose.hand)}
  stroke={ghost ? 'var(--ghost)' : 'var(--rider)'}
  stroke-width="8"
  fill="none"
  opacity={ghost ? 0.6 : 1}
  stroke-dasharray={ghost ? '14 12' : undefined}
/>
