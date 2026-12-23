/**
 * Stacking order for Cuadra chrome and floating UI.
 *
 * Drawers, sheets, and dialogs sit at 50. The mobile sidebar overlay sits at 100.
 * Select menus, dropdowns, popovers, and combobox lists must render above both.
 * Tooltips sit above floating menus; toasts stay on top so feedback remains visible.
 */
export const OVERLAY_Z = {
  modal: 50,
  mobileSidebar: 100,
  floating: 120,
  tooltip: 130,
  toast: 140,
} as const;

export const FLOATING_LAYER_CLASS = 'z-[120]';
export const TOOLTIP_LAYER_CLASS = 'z-[130]';

/**
 * Native `<dialog showModal()>` elements live in the browser top layer, so a
 * portal on `document.body` paints behind them. Prefer the topmost open dialog
 * and fall back to `document.body` for Radix sheets, SlideForm, and page chrome.
 */
export function getFloatingPortalContainer(): HTMLElement | undefined {
  if (typeof document === 'undefined') return undefined;
  const dialogs = document.querySelectorAll('dialog[open]');
  const topmost = dialogs.item(dialogs.length - 1);
  if (topmost instanceof HTMLElement) return topmost;
  return document.body;
}
