<script lang="ts" generics="T extends string">
  let {
    options,
    value = $bindable(),
    ariaLabel,
    compact = false,
    onchange,
    onhover,
  }: {
    options: { value: T; label: string; title?: string }[];
    value: T;
    ariaLabel: string;
    compact?: boolean;
    onchange?: () => void;
    /** The option the pointer rests on, or null when it leaves. */
    onhover?: (v: T | null) => void;
  } = $props();

  function select(v: T) {
    value = v;
    onchange?.();
  }
  function key(e: KeyboardEvent) {
    const i = options.findIndex((o) => o.value === value);
    let n = i;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % options.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + options.length) % options.length;
    else return;
    e.preventDefault();
    select(options[n].value);
    (e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=radio]')[n]?.focus();
  }
</script>

<div class="seg" class:compact role="radiogroup" aria-label={ariaLabel} tabindex="-1" onkeydown={key}>
  {#each options as o (o.value)}
    <button
      type="button"
      role="radio"
      aria-checked={value === o.value}
      title={o.title}
      tabindex={value === o.value ? 0 : -1}
      class:on={value === o.value}
      onclick={() => select(o.value)}
      onpointerenter={(e) => e.pointerType !== 'touch' && onhover?.(o.value)}
      onpointerleave={() => onhover?.(null)}
    >{o.label}</button>
  {/each}
</div>

<style>
  .seg {
    display: flex;
    background: var(--surface-2);
    border: 1px solid color-mix(in srgb, var(--line) 70%, transparent);
    border-radius: 10px;
    padding: 2.5px;
    gap: 2px;
    min-width: 0;
  }
  button {
    flex: 1;
    border: 0;
    background: transparent;
    border-radius: 7.5px;
    min-height: 33px;
    padding: 0 10px;
    font-size: 13px;
    font-weight: 600;
    color: var(--muted);
    white-space: nowrap;
    transition: background 0.15s ease, color 0.15s ease, box-shadow 0.15s ease;
  }
  button:hover:not(.on) { color: var(--ink); }
  .compact button { min-height: 28px; padding: 0 8px; font-size: 12.5px; }
  button.on {
    background: var(--surface);
    color: var(--ink);
    box-shadow: var(--shadow-sm);
  }
</style>
