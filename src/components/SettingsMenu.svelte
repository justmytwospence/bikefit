<script lang="ts">
  import Info from './Info.svelte';
  import { event } from '../lib/analytics';
  import { FEEDBACK_EMAIL, feedbackMailto, ISSUES_URL } from '../lib/feedback';
  import { setTheme, themeState, type ThemePref } from '../lib/theme.svelte';
  import type { Units } from '../lib/units';
  import { app, exportJson, importJson, shareUrl } from '../state.svelte';
  import Segmented from './Segmented.svelte';

  const units = [
    { value: 'metric', label: 'Metric' },
    { value: 'imperial', label: 'Imperial' },
  ];
  const themes: { value: ThemePref; label: string }[] = [
    { value: 'system', label: 'Auto' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];
  let open = $state(false);
  let status = $state('');
  let file: HTMLInputElement | undefined = $state();

  function download() {
    event('Exported');
    const url = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bikefit.json';
    a.click();
    URL.revokeObjectURL(url);
    status = '';
  }
  async function upload(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    status = importJson(await f.text()) ? 'Imported.' : 'That file is not a bikefit export.';
  }
  async function copyLink() {
    event('Link copied');
    const url = shareUrl();
    try {
      await navigator.clipboard.writeText(url);
      status = 'Link copied.';
    } catch {
      prompt('Copy this link', url);
      status = '';
    }
  }
  let root: HTMLElement | undefined = $state();

  function away(e: PointerEvent) {
    if (open && root && !root.contains(e.target as Node)) open = false;
  }
  function esc(e: KeyboardEvent) {
    if (e.key === 'Escape') open = false;
  }
</script>

<svelte:window onpointerdown={away} onkeydown={esc} />

<div class="menu" bind:this={root}>
  <button
    type="button"
    class="gear"
    class:on={open}
    aria-label="Settings"
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17" x2="20" y2="17" />
      <circle cx="9" cy="7" r="2.2" fill="var(--surface)" />
      <circle cx="15" cy="12" r="2.2" fill="var(--surface)" />
      <circle cx="8" cy="17" r="2.2" fill="var(--surface)" />
    </svg>
  </button>
  {#if open}
    <div class="pop card">
      <h2>Appearance</h2>
      <Segmented
        compact
        options={themes}
        ariaLabel="Theme"
        bind:value={() => themeState.pref, (v) => setTheme(v as ThemePref)}
      />
      <h2>Units <Info text="Body measurements and shoe size. Bike geometry and fit settings stay in mm." /></h2>
      <Segmented
        compact
        options={units}
        ariaLabel="Units"
        bind:value={() => app.units, (v) => { app.units = v as Units; event('Units', { units: v }); }}
      />
      <h2>Your data <Info text="Your measurements and bikes stay in this browser. The link carries everything: your body, every bike and setup, your fit report and what the drawing shows." /></h2>
      <div class="data">
        <button type="button" class="btn small" onclick={download}>Export</button>
        <button type="button" class="btn small" onclick={() => file?.click()}>Import</button>
        <button type="button" class="btn small" onclick={copyLink}>Copy link</button>
        <input bind:this={file} type="file" accept=".json,application/json" hidden onchange={upload} />
      </div>
      {#if status}<p class="status small">{status}</p>{/if}
      <h2>About</h2>
      <p class="muted small">A starting point, not a substitute for a professional fit. Your measurements and bikes stay in this browser. Anonymous, cookie-free usage counts go to Vercel Analytics.</p>
      <p class="links small">
        <a href="https://github.com/justmytwospence/bikefit/blob/main/docs/model.md" target="_blank" rel="noopener" onclick={() => event('About link', { link: 'model' })}>Model methodology</a> ·
        <a href={feedbackMailto()} onclick={() => event('About link', { link: 'email' })}>{FEEDBACK_EMAIL}</a> ·
        <a href={ISSUES_URL} target="_blank" rel="noopener" onclick={() => event('About link', { link: 'issues' })}>GitHub issues</a>
      </p>
    </div>
  {/if}
</div>

<style>
  .menu { position: relative; }
  .gear {
    width: 34px;
    height: 34px;
    border: 1px solid transparent;
    background: transparent;
    border-radius: 9px;
    display: grid;
    place-items: center;
    color: var(--muted);
    transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;
  }
  .gear:hover, .gear.on { background: var(--surface-2); color: var(--ink); border-color: var(--line); }
  .pop {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    width: 292px;
    z-index: 70;
    margin: 0;
    box-shadow: var(--shadow-lg);
  }
  .pop h2 { margin: 14px 0 6px; }
  .pop h2:first-child { margin-top: 0; }
  .pop p { margin: 8px 0 0; }
  .status { color: var(--ok); font-weight: 600; }
  .data { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .data .btn { padding: 0 8px; }
  .links { line-height: 1.6; }
</style>
