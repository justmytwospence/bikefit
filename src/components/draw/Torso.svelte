<script lang="ts">
  import { HEAD_R, headCenter } from '../../draw/body';
  import { capsulePath, helmetPoints, riderRadii, smoothClosedPath } from '../../draw/shapes';
  import type { RiderPose } from '../../model/pose';
  import { pts } from './line';

  let { pose, height, variant = 'near' }: { pose: RiderPose; height: number; variant?: 'near' | 'ghost' } = $props();
  const head = $derived(headCenter(pose, height));
  const r = $derived(riderRadii(height));
  const ghost = $derived(variant === 'ghost');
  const headR = $derived(HEAD_R * height);
</script>

{#if ghost}
  <g stroke="var(--ghost)" fill="none" opacity="0.6" stroke-dasharray="14 12">
    <polyline points={pts(pose.hip, pose.shoulder, head)} stroke-width="9" />
    <circle cx={head.x} cy={head.y} r={headR} stroke-width="8" />
  </g>
{:else}
  <!-- Seamless anatomical silhouette envelope (single-pass opacity avoids joint-overlap seams) -->
  <g pointer-events="none" opacity="0.075" fill="var(--rider)" stroke="none">
    <path d={capsulePath(pose.hip, pose.shoulder, r.torsoHip * 1.15, r.torsoShoulder * 1.18)} />
    <path d={capsulePath(pose.shoulder, head, r.neck * 1.1, r.neck * 0.9)} />
    <circle cx={head.x} cy={head.y} r={headR * 0.92} />
    <path d={capsulePath(pose.hip, pose.knee, r.thighHip * 1.05, r.thighKnee * 1.05)} />
    <path d={capsulePath(pose.knee, pose.ankle, r.shinKnee * 1.05, r.shinAnkle * 1.05)} />
    <path d={capsulePath(pose.shoulder, pose.elbow, r.upperArmShoulder * 1.1, r.upperArmElbow * 1.1)} />
    <path d={capsulePath(pose.elbow, pose.hand, r.forearmElbow * 1.1, r.forearmWrist * 1.1)} />
  </g>
  <!-- Crisp subtle head contour & sleek aero helmet -->
  <g pointer-events="none">
    <circle cx={head.x} cy={head.y} r={headR * 0.92} fill="none" stroke="var(--body-stroke)" stroke-width="3.5" />
    <path d={smoothClosedPath(helmetPoints(head, headR * 0.88))} fill="var(--helmet)" stroke="var(--helmet-stroke)" stroke-width="4" />
  </g>
  <!-- Motion-capture kinematic spine vector -->
  <g stroke="var(--rider)" fill="none">
    <polyline points={pts(pose.hip, pose.shoulder)} stroke-width="8.5" />
    <line x1={pose.shoulder.x} y1={pose.shoulder.y} x2={head.x} y2={head.y} stroke-width="5.5" opacity="0.6" />
  </g>
{/if}
