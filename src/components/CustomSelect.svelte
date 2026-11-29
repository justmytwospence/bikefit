<script lang="ts" generics="T extends string">
  let {
    options,
    value = $bindable(),
    ariaLabel,
    label,
    compact = false,
    pill = false,
    align = 'left',
    onchange,
    onhover,
  }: {
    options: { value: T; label: string; sub?: string }[];
    value: T;
    ariaLabel: string;
    label?: string;
    compact?: boolean;
    pill?: boolean;
    align?: 'left' | 'right';
    onchange?: (v: T) => void;
    onhover?: (v: T | null) => void;
  } = $props();

  let open = $state(false);
  let root: HTMLElement | undefined = $state();
  let trigger: HTMLButtonElement | undefined = $state();
  let popEl: HTMLElement | undefined = $state();
  let pos = $state({ left: 0, top: 0, width: 180, up: false });

  const selected = $derived(options.find((o) => o.value === value) ?? options[0]);

  function place() {
    if (!trigger) return;
    const r = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(280, Math.max(r.width, 168), vw - 16);
    const spaceBelow = vh - r.bottom - 10;
    const spaceAbove = r.top - 10;
    const up = spaceBelow < 220 && spaceAbove > spaceBelow;
    const rawLeft = align === 'right' ? r.right - w : r.left;
    const left = Math.max(8, Math.min(vw - w - 8, rawLeft));
    const top = up ? r.top - 5 : r.bottom + 5;
    pos = { left, top, width: w, up };
  }

  function toggle() {
    if (!open) place();
    open = !open;
  }

  function pick(v: T) {
    value = v;
    open = false;
    onhover?.(null);
    onchange?.(v);
    trigger?.focus();
  }

  function away(e: PointerEvent) {
    const t = e.target as Node;
    if (open && root && !root.contains(t) && (!popEl || !popEl.contains(t))) {
      open = false;
      onhover?.(null);
    }
  }

  function onScroll(e: Event) {
    if (!open) return;
    if (popEl && (e.target === popEl || popEl.contains(e.target as Node))) return;
    open = false;
    onhover?.(null);
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape' && open) {
      e.stopPropagation();
      open = false;
      onhover?.(null);
      trigger?.focus();
    } else if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const idx = options.findIndex((o) => o.value === value);
      const next = (idx + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
      pick(options[next].value);
    }
  }
</script>

<svelte:window onpointerdown={away} onresize={() => open && place()} />
<svelte:document onscroll={onScroll} />

<div class="csel" class:compact class:pill class:open bind:this={root}>
  <button
    bind:this={trigger}
    type="button"
    class="trig"
    aria-label={ariaLabel}
    aria-haspopup="listbox"
    aria-expanded={open}
    onclick={toggle}
    onkeydown={onKey}
  >
    {#if label}<span class="k">{label}</span>{/if}
    <span class="v">{selected?.label ?? ''}</span>
    <svg class="chev" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3 4.5L6 7.5L9 4.5" />
    </svg>
  </button>

  {#if open}
    <div
      bind:this={popEl}
      class="pop"
      class:up={pos.up}
      style="left:{pos.left}px; top:{pos.top}px; width:{pos.width}px"
      role="listbox"
      tabindex="-1"
      aria-label={ariaLabel}
      onkeydown={onKey}
      onpointerleave={() => onhover?.(null)}
    >
      {#each options as o (o.value)}
        <button
          type="button"
          role="option"
          aria-selected={o.value === value}
          class="opt"
          class:on={o.value === value}
          onclick={() => pick(o.value)}
          onpointerenter={(e) => e.pointerType !== 'touch' && onhover?.(o.value)}
        >
          <span class="opt-txt">
            <span class="opt-l">{o.label}</span>
            {#if o.sub}<span class="opt-s">{o.sub}</span>{/if}
          </span>
          {#if o.value === value}
            <svg class="chk" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
            </svg>
          {/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .csel { position: relative; min-width: 0; }
  .trig {
    width: 100%;
    min-height: 38px;
    padding: 0 10px 0 12px;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: var(--surface);
    display: flex;
    align-items: center;
    gap: 6px;
    text-align: left;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .trig:hover { border-color: var(--line-strong); background: color-mix(in srgb, var(--surface-2) 45%, var(--surface)); }
  .open .trig { border-color: var(--accent); }
  .compact .trig { min-height: 32px; padding: 0 8px 0 10px; font-size: 12.5px; border-radius: 8px; }
  .pill .trig {
    width: auto;
    min-height: 32px;
    padding: 0 10px 0 12px;
    border-radius: 999px;
    box-shadow: var(--shadow-sm);
    font-size: 12.5px;
  }
  @media (max-width: 640px) {
    .pill .trig { min-height: 28px; padding: 0 8px 0 10px; font-size: 11.5px; }
  }
  .k { color: var(--muted); font-weight: 500; white-space: nowrap; }
  .v { flex: 1; min-width: 0; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .chev { flex: none; color: var(--muted); transition: transform 0.15s ease; }
  .open .chev { transform: rotate(180deg); color: var(--ink); }

  .pop {
    position: fixed;
    max-height: min(260px, 44dvh);
    overflow-y: auto;
    padding: 5px;
    border-radius: 12px;
    border: 1px solid var(--line);
    background: var(--surface);
    box-shadow: var(--shadow-lg);
    z-index: 95;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .pop.up { transform: translateY(-100%); }

  .opt {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
    min-height: 34px;
    padding: 6px 9px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    text-align: left;
    font-size: 13px;
    font-weight: 500;
    color: var(--ink-2);
    transition: background 0.1s ease, color 0.1s ease;
  }
  .opt:hover { background: var(--surface-2); color: var(--ink); }
  .opt.on { background: var(--accent-soft); color: var(--ink); font-weight: 600; }
  .opt-txt { display: flex; flex-direction: column; min-width: 0; }
  .opt-l { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .opt-s { font-size: 11px; color: var(--muted); font-weight: 400; }
  .chk { flex: none; color: var(--accent); }
</style>
