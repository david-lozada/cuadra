import { describe, expect, it, afterEach } from 'vitest';
import {
  FLOATING_LAYER_CLASS,
  OVERLAY_Z,
  TOOLTIP_LAYER_CLASS,
  getFloatingPortalContainer,
} from '@/lib/overlay';

describe('overlay stacking', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('keeps floating menus above drawers, dialogs, and the mobile sidebar', () => {
    expect(OVERLAY_Z.floating).toBeGreaterThan(OVERLAY_Z.modal);
    expect(OVERLAY_Z.floating).toBeGreaterThan(OVERLAY_Z.mobileSidebar);
    expect(OVERLAY_Z.tooltip).toBeGreaterThan(OVERLAY_Z.floating);
    expect(OVERLAY_Z.toast).toBeGreaterThan(OVERLAY_Z.tooltip);
    expect(FLOATING_LAYER_CLASS).toBe('z-[120]');
    expect(TOOLTIP_LAYER_CLASS).toBe('z-[130]');
  });

  it('portals floating content to the topmost open native dialog', () => {
    const first = document.createElement('dialog');
    first.setAttribute('open', '');
    const second = document.createElement('dialog');
    second.setAttribute('open', '');
    document.body.append(first, second);

    expect(getFloatingPortalContainer()).toBe(second);
  });

  it('falls back to document.body when no native dialog is open', () => {
    expect(getFloatingPortalContainer()).toBe(document.body);
  });
});
