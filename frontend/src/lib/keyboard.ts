const TEXT_ENTRY_INPUT_TYPES = new Set([
  'text',
  'search',
  'email',
  'password',
  'tel',
  'url',
  'number',
  'date',
  'datetime-local',
  'month',
  'time',
  'week',
]);

const FORM_FIELD_SELECTOR = [
  'input:not([type="hidden"]):not([disabled])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  '[data-slot="select-trigger"]:not([disabled])',
  '[data-slot="searchable-select-trigger"]:not([disabled])',
  '[role="combobox"]:not([aria-disabled="true"])',
  '[role="switch"]:not([disabled])',
  '[role="checkbox"]:not([disabled])',
  'button[role="switch"]:not([disabled])',
].join(',');

export function isHTMLElement(value: EventTarget | null): value is HTMLElement {
  return value instanceof HTMLElement;
}

export function isTextEntryElement(target: EventTarget | null): boolean {
  if (!isHTMLElement(target)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type || 'text';
    return TEXT_ENTRY_INPUT_TYPES.has(type);
  }
  const role = target.getAttribute('role');
  return role === 'textbox' || role === 'searchbox' || role === 'combobox';
}

export function isTextareaElement(target: EventTarget | null): boolean {
  return isHTMLElement(target) && target.tagName === 'TEXTAREA';
}

export function isNumberInput(target: EventTarget | null): boolean {
  return isHTMLElement(target) && target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'number';
}

export function isButtonLike(target: EventTarget | null): boolean {
  if (!isHTMLElement(target)) return false;
  if (target.tagName === 'BUTTON') return true;
  if (target.tagName === 'A' && target.hasAttribute('href')) return true;
  const role = target.getAttribute('role');
  return role === 'button' || role === 'checkbox' || role === 'switch' || role === 'menuitem' || role === 'option';
}

export function isDisabledOrHidden(element: HTMLElement): boolean {
  if (element.hasAttribute('disabled') || element.getAttribute('aria-disabled') === 'true') return true;
  if (element.tabIndex < 0 && element.tagName !== 'TR' && !element.hasAttribute('data-kb-row')) return true;
  if (element.hidden || element.getAttribute('aria-hidden') === 'true') return true;
  if (element.closest('[hidden], [aria-hidden="true"]')) return true;
  const style = window.getComputedStyle(element);
  if (style.display === 'none' || style.visibility === 'hidden') return true;
  return false;
}

export function isFloatingLayerOpen(root: ParentNode = document): boolean {
  const expanded = root.querySelector(
    '[aria-expanded="true"][role="combobox"], [aria-expanded="true"][data-slot="select-trigger"], [aria-expanded="true"][data-slot="searchable-select-trigger"], [aria-expanded="true"][aria-haspopup]',
  );
  if (expanded) return true;
  return Boolean(
    root.querySelector(
      [
        '[role="listbox"]',
        '[role="menu"]',
        '[data-slot="select-content"]',
        '[data-slot="dropdown-menu-content"]',
        '[data-slot="popover-content"]',
        '[data-radix-popper-content-wrapper]',
      ].join(','),
    ),
  );
}

export function isModalOpen(root: ParentNode = document): boolean {
  return Boolean(
    root.querySelector(
      [
        'dialog[open]',
        '[data-slot="dialog-content"]',
        '[data-slot="sheet-content"]',
        '[data-slot="slide-form-panel"]',
        '[role="dialog"][aria-modal="true"]',
      ].join(','),
    ),
  );
}

export function isInsideKeyboardOffRegion(target: EventTarget | null): boolean {
  return isHTMLElement(target) && Boolean(target.closest('[data-keyboard-nav="off"]'));
}

export function getFormFields(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FORM_FIELD_SELECTOR)).filter((element) => {
    if (element.tabIndex < 0) return false;
    if (isDisabledOrHidden(element)) return false;
    if (element.closest('[data-keyboard-nav="off"]')) return false;
    return true;
  });
}

export function getTableRows(container: HTMLElement): HTMLElement[] {
  const marked = Array.from(container.querySelectorAll<HTMLElement>('[data-kb-row]'));
  const rows = marked.length > 0 ? marked : Array.from(container.querySelectorAll<HTMLElement>('tbody tr'));
  return rows.filter((row) => {
    if (row.closest('thead, tfoot')) return false;
    if (row.getAttribute('aria-hidden') === 'true') return false;
    const style = window.getComputedStyle(row);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    const hiddenAncestor = row.closest('.hidden');
    if (hiddenAncestor && hiddenAncestor !== container) {
      const ancestorStyle = window.getComputedStyle(hiddenAncestor);
      if (ancestorStyle.display === 'none') return false;
    }
    return true;
  });
}

export function applyRovingTabIndex(rows: HTMLElement[], activeIndex: number): void {
  rows.forEach((row, index) => {
    row.tabIndex = index === activeIndex ? 0 : -1;
    row.setAttribute('data-kb-row', '');
  });
}

export function focusTableRow(row: HTMLElement): void {
  row.focus({ preventScroll: true });
  row.scrollIntoView?.({ block: 'nearest' });
}

export function findPageSearchInput(root: ParentNode = document): HTMLInputElement | null {
  const marked = root.querySelector<HTMLInputElement>('[data-table-search]');
  if (marked && !isDisabledOrHidden(marked)) return marked;
  const candidates = Array.from(
    root.querySelectorAll<HTMLInputElement>(
      'input[aria-label], input[placeholder], input[type="search"]',
    ),
  );
  return (
    candidates.find((input) => {
      if (isDisabledOrHidden(input)) return false;
      const haystack = `${input.getAttribute('aria-label') ?? ''} ${input.placeholder} ${input.type}`.toLowerCase();
      return haystack.includes('search') || haystack.includes('buscar') || input.type === 'search';
    }) ?? null
  );
}

export function findSubmitControl(container: HTMLElement): HTMLElement | null {
  const explicit = container.querySelector<HTMLElement>(
    'button[type="submit"]:not([disabled]), [data-form-submit]:not([disabled])',
  );
  if (explicit && !isDisabledOrHidden(explicit)) return explicit;

  const form = container.querySelector('form');
  if (form) {
    const formSubmit = form.querySelector<HTMLElement>('button[type="submit"]:not([disabled]), [data-form-submit]:not([disabled])');
    if (formSubmit && !isDisabledOrHidden(formSubmit)) return formSubmit;
  }

  const primaries = Array.from(
    container.querySelectorAll<HTMLElement>('[data-slot="button"][data-variant="default"]:not([disabled])'),
  ).filter((button) => !isDisabledOrHidden(button));
  return primaries.at(-1) ?? null;
}

export function submitContainer(container: HTMLElement, onSubmit?: () => void): boolean {
  if (onSubmit) {
    onSubmit();
    return true;
  }
  const active = document.activeElement;
  const form =
    (isHTMLElement(active) ? active.closest('form') : null) ?? container.querySelector('form');
  if (form instanceof HTMLFormElement) {
    if (typeof form.requestSubmit === 'function') form.requestSubmit();
    else form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    return true;
  }
  const submit = findSubmitControl(container);
  if (!submit) return false;
  submit.click();
  return true;
}
