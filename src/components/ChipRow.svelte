<script lang="ts">
  let {
    options,
    value = $bindable(),
    format,
    disabled = false,
    onedit,
    blocked,
  }: {
    options: number[];
    value: number;
    format: (n: number) => string;
    disabled?: boolean;
    onedit?: () => void;
    blocked?: Map<number, string>;
  } = $props();
  const all = $derived(options.includes(value) ? options : [...options, value].sort((a, b) => a - b));
</script>

<div class="chips" role="radiogroup">
  {#each all as o (o)}
    <button
      type="button"
      role="radio"
      aria-checked={o === value}
      class="mono"
      class:on={o === value}
      disabled={disabled || !!blocked?.has(o)}
      title={blocked?.get(o)}
      onclick={() => { value = o; onedit?.(); }}
    >{format(o)}</button>
  {/each}
</div>

<style>
  .chips { display: flex; flex-wrap: wrap; gap: 5px; padding: 2px 0 8px; }
  button {
    flex: none;
    min-height: 32px;
    padding: 0 11px;
    border-radius: 8px;
    border: 1px solid var(--line);
    background: var(--surface);
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-2);
    transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
  }
  button:hover:not(:disabled):not(.on) {
    border-color: var(--line-strong);
    background: var(--surface-2);
    color: var(--ink);
  }
  button.on {
    background: var(--ink);
    color: var(--bg);
    border-color: var(--ink);
  }
  button:disabled { opacity: 0.4; cursor: default; }
  button[title]:disabled { text-decoration: line-through; }
</style>
