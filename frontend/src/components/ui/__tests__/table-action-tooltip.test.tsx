import { describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TooltipProvider } from '@/components/ui/tooltip';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';

function renderWithProvider(ui: ReactElement) {
  return render(<TooltipProvider delayDuration={0}>{ui}</TooltipProvider>);
}

describe('TableActionTooltip', () => {
  it('exposes the action label and shows the tooltip on hover', async () => {
    const user = userEvent.setup();
    renderWithProvider(
      <TableActionTooltip label="Editar">
        <button type="button">✎</button>
      </TableActionTooltip>,
    );

    const button = screen.getByRole('button', { name: 'Editar' });
    expect(button).toHaveAttribute('aria-label', 'Editar');

    await user.hover(button);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Editar');
  });

  it('keeps click handlers working', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderWithProvider(
      <TableActionTooltip label="Eliminar">
        <button type="button" onClick={onClick}>
          ×
        </button>
      </TableActionTooltip>,
    );

    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('shows a tooltip for a disabled action without swallowing hover', async () => {
    const user = userEvent.setup();
    renderWithProvider(
      <TableActionTooltip label="Copiar link">
        <button type="button" disabled>
          link
        </button>
      </TableActionTooltip>,
    );

    const button = screen.getByRole('button', { name: 'Copiar link' });
    expect(button).toBeDisabled();

    await user.hover(button.parentElement as HTMLElement);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Copiar link');
  });
});
