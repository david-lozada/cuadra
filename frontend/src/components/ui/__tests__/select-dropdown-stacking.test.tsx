import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { FLOATING_LAYER_CLASS, TOOLTIP_LAYER_CLASS } from '@/lib/overlay';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
  }),
}));

function clippedShell(children: ReactNode) {
  return (
    <div data-testid="clip-shell" className="overflow-hidden" style={{ overflow: 'hidden' }}>
      {children}
    </div>
  );
}

describe('Select and dropdown stacking', () => {
  it('portals SelectContent outside overflow clipping and uses the floating layer', () => {
    render(
      clippedShell(
        <Select open defaultValue="alpha">
          <SelectTrigger aria-label="Producto">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="alpha">Alpha</SelectItem>
          </SelectContent>
        </Select>,
      ),
    );

    const content = document.querySelector('[data-slot="select-content"]');
    expect(content).toBeTruthy();
    expect(content?.className).toContain(FLOATING_LAYER_CLASS);
    expect(screen.getByTestId('clip-shell').contains(content)).toBe(false);
    expect(document.body.contains(content)).toBe(true);
  });

  it('portals SelectContent into an open native dialog', () => {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('open', '');
    document.body.appendChild(dialog);

    render(
      <Select open defaultValue="alpha">
        <SelectTrigger aria-label="Producto">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="alpha">Alpha</SelectItem>
        </SelectContent>
      </Select>,
    );

    const content = document.querySelector('[data-slot="select-content"]');
    expect(content).toBeTruthy();
    expect(dialog.contains(content)).toBe(true);

    dialog.remove();
  });

  it('portals DropdownMenuContent outside overflow clipping and uses the floating layer', async () => {
    const user = userEvent.setup();
    render(
      clippedShell(
        <DropdownMenu>
          <DropdownMenuTrigger>Acciones</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Editar</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Acciones' }));
    const content = document.querySelector('[data-slot="dropdown-menu-content"]');
    expect(content).toBeTruthy();
    expect(content?.className).toContain(FLOATING_LAYER_CLASS);
    expect(screen.getByTestId('clip-shell').contains(content)).toBe(false);
  });

  it('portals SearchableSelect results above clipping containers', async () => {
    const user = userEvent.setup();
    render(
      clippedShell(
        <SearchableSelect
          value={undefined}
          onChange={() => undefined}
          placeholder="Buscar"
          emptyText="Sin resultados"
          searchFn={async () => [{ id: '1', name: 'Harina' }]}
          renderItem={(item) => item.name}
          getKey={(item) => item.id}
        />,
      ),
    );

    await user.click(screen.getByRole('button', { name: 'Buscar' }));
    const content = await screen.findByRole('button', { name: 'Harina' });
    const menu = document.querySelector('[data-slot="searchable-select-content"]');
    expect(menu).toBeTruthy();
    expect(menu?.className).toContain(FLOATING_LAYER_CLASS);
    expect(screen.getByTestId('clip-shell').contains(menu)).toBe(false);
    expect(content).toBeInTheDocument();
  });

  it('renders tooltips on the tooltip layer', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider delayDuration={0}>
        <Tooltip>
          <TooltipTrigger>Ayuda</TooltipTrigger>
          <TooltipContent>Detalle</TooltipContent>
        </Tooltip>
      </TooltipProvider>,
    );

    await user.hover(screen.getByRole('button', { name: 'Ayuda' }));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Detalle');
    const tooltip = document.querySelector('[data-slot="tooltip-content"]');
    expect(tooltip?.className).toContain(TOOLTIP_LAYER_CLASS);
  });
});
