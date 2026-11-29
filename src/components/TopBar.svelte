<script lang="ts">
  import { event } from '../lib/analytics';
  import { resolvedTheme, toggleTheme } from '../lib/theme.svelte';
  import { app, shareUrl } from '../state.svelte';
  import SettingsMenu from './SettingsMenu.svelte';

  let copied = $state(false);
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  async function quickShare() {
    event('Link copied');
    const url = shareUrl();
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => (copied = false), 1800);
    } catch {
      prompt('Copy this link', url);
    }
  }

  function flipUnits() {
    app.units = app.units === 'metric' ? 'imperial' : 'metric';
    event('Units', { units: app.units });
  }

  const dark = $derived(resolvedTheme() === 'dark');
</script>

<header class="topbar">
  <div class="brand">
    <span class="mark" aria-hidden="true">
      <svg width="20" height="20" viewBox="0 0 32 32" fill="none">
        <circle cx="8" cy="21" r="5.5" stroke="var(--accent)" stroke-width="2.4" />
        <circle cx="24" cy="21" r="5.5" stroke="var(--accent)" stroke-width="2.4" />
        <path d="M8 21l6-10h8l2 10M14 11l4 10" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </span>
    <span class="wordmark">Bikefitter</span>
    <span class="tag">STUDIO</span>
  </div>

  <div class="actions">
    <button
      type="button"
      class="chip mono desk-only"
      title="Switch between metric and imperial body units"
      onclick={flipUnits}
    >{app.units === 'metric' ? 'cm' : 'ft/in'}</button>

    <button
      type="button"
      class="chip desk-only"
      class:ok={copied}
      title="Copy shareable link with your entire setup"
      onclick={quickShare}
    >
      {#if copied}
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
        </svg>
        <span>Copied</span>
      {:else}
        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M6.5 9.5l3-3M5 7.5L3.8 8.7a2.5 2.5 0 0 0 3.5 3.5L8.5 11M11 8.5l1.2-1.2a2.5 2.5 0 0 0-3.5-3.5L7.5 5" />
        </svg>
        <span>Share</span>
      {/if}
    </button>

    <button
      type="button"
      class="icon-btn"
      aria-label={dark ? 'Switch to light studio theme' : 'Switch to dark lab theme'}
      title={dark ? 'Light studio' : 'Dark lab'}
      onclick={toggleTheme}
    >
      {#if dark}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
        </svg>
      {:else}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      {/if}
    </button>

    <SettingsMenu />
  </div>
</header>

<style>
  .topbar {
    height: 44px;
    padding: 0 10px 0 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    background: var(--surface);
    border-bottom: 1px solid var(--line);
    z-index: 40;
    flex: none;
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }
  .mark { display: grid; place-items: center; }
  .wordmark {
    font-weight: 800;
    font-size: 14.5px;
    letter-spacing: -0.025em;
    color: var(--ink);
  }
  .tag {
    font-family: var(--font-mono);
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: var(--muted);
    background: var(--surface-2);
    border: 1px solid var(--line);
    padding: 1px 6px;
    border-radius: 5px;
  }

  .actions { display: flex; align-items: center; gap: 6px; }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 30px;
    padding: 0 10px;
    border-radius: 8px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink-2);
    font-size: 12px;
    font-weight: 600;
    transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
  }
  .chip:hover { background: var(--surface-2); border-color: var(--line-strong); color: var(--ink); }
  .chip.ok { border-color: var(--ok); color: var(--ok); background: var(--ok-soft); }

  .icon-btn {
    width: 32px;
    height: 32px;
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    color: var(--muted);
    display: grid;
    place-items: center;
    transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;
  }
  .icon-btn:hover { background: var(--surface-2); color: var(--ink); border-color: var(--line); }

  .desk-only { display: none; }

  @media (min-width: 900px) {
    .topbar { padding: 0 14px 0 16px; }
    .desk-only { display: inline-flex; }
  }
</style>
