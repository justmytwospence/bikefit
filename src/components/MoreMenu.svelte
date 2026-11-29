<script lang="ts">
  let { items, ariaLabel }: {
    items: { label: string; onclick: () => void; disabled?: boolean; danger?: boolean }[];
    ariaLabel: string;
  } = $props();

  let open = $state(false);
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
    class="btn small trigger"
    aria-label={ariaLabel}
    aria-haspopup="menu"
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="3" cy="8" r="1.4" />
      <circle cx="8" cy="8" r="1.4" />
      <circle cx="13" cy="8" r="1.4" />
    </svg>
  </button>
  {#if open}
    <div class="pop card" role="menu">
      {#each items as it (it.label)}
        <button
          type="button"
          role="menuitem"
          class:danger={it.danger}
          disabled={it.disabled}
          onclick={() => { open = false; it.onclick(); }}
        >{it.label}</button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .menu { position: relative; }
  .trigger { width: 34px; padding: 0; color: var(--muted); }
  .trigger:hover { color: var(--ink); }
  .pop {
    position: absolute;
    right: 0;
    top: calc(100% + 5px);
    z-index: 60;
    min-width: 196px;
    margin: 0;
    padding: 5px;
    box-shadow: var(--shadow-lg);
  }
  .pop button {
    display: flex;
    align-items: center;
    width: 100%;
    min-height: 36px;
    border: 0;
    background: transparent;
    border-radius: 8px;
    text-align: left;
    padding: 0 10px;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-2);
    transition: background 0.1s ease, color 0.1s ease;
  }
  .pop button:hover:not(:disabled) { background: var(--surface-2); color: var(--ink); }
  .pop button.danger:hover:not(:disabled) { background: var(--off-soft); color: var(--off); }
  .pop button:disabled { opacity: 0.4; cursor: default; }
</style>
