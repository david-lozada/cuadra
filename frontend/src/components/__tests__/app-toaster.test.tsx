import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { AppToaster } from '@/components/app-toaster';

const toasterSpy = vi.fn();

vi.mock('sileo', () => ({
  Toaster: (props: Record<string, unknown>) => {
    toasterSpy(props);
    return null;
  },
}));

const useThemeMock = vi.fn(
  (): { forcedTheme?: string; resolvedTheme?: string } => ({
    forcedTheme: 'dark',
    resolvedTheme: 'dark',
  }),
);

vi.mock('next-themes', () => ({
  useTheme: () => useThemeMock(),
}));

describe('AppToaster', () => {
  beforeEach(() => {
    toasterSpy.mockClear();
    useThemeMock.mockReturnValue({ forcedTheme: 'dark', resolvedTheme: 'dark' });
  });

  it('uses the Obsidian Night Shift card fill and omits Sileo theme inversion', () => {
    render(<AppToaster />);

    expect(toasterSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        position: 'top-right',
        options: expect.objectContaining({
          fill: '#1c2229',
          styles: expect.objectContaining({
            description: 'text-[#e6edf3]!',
          }),
        }),
      }),
    );
    expect(toasterSpy.mock.calls.at(0)?.at(0)).not.toHaveProperty('theme');
  });

  it('keeps the dark fill when next-themes forces dark over a light resolved theme', () => {
    useThemeMock.mockReturnValue({ forcedTheme: 'dark', resolvedTheme: 'light' });
    render(<AppToaster />);

    expect(toasterSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          fill: '#1c2229',
        }),
      }),
    );
  });

  it('switches to a light fill when next-themes resolves light', () => {
    useThemeMock.mockReturnValue({ resolvedTheme: 'light' });
    render(<AppToaster />);

    expect(toasterSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        options: expect.objectContaining({
          fill: '#ffffff',
          styles: expect.objectContaining({
            description: 'text-[#14181d]!',
          }),
        }),
      }),
    );
  });
});
