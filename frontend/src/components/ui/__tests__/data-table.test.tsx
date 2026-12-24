import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DataTable, type Column } from '@/components/ui/data-table';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
    tp: (k: string) => k,
    locale: 'es',
  }),
}));

interface Row {
  id: string;
  name: string;
}

const columns: Column<Row>[] = [{ field: 'name', headerName: 'Name' }];
const rows: Row[] = [
  { id: '1', name: 'Alpha' },
  { id: '2', name: 'Beta' },
];

describe('DataTable', () => {
  it('grows with content and only allows horizontal overflow', () => {
    const { container } = render(<DataTable columns={columns} rows={rows} searchable={false} />);

    const root = container.querySelector('[data-slot="data-table"]');
    expect(root).toBeTruthy();
    expect(root?.className).not.toMatch(/h-\[calc/);
    expect(root?.className).not.toMatch(/overflow-hidden/);
    expect(root?.className).not.toMatch(/overflow-auto/);
    expect(root?.className).not.toMatch(/overflow-y-auto/);

    const scroller = container.querySelector('.overflow-x-auto');
    expect(scroller).toBeTruthy();
    expect(scroller?.className).not.toMatch(/overflow-auto/);
    expect(scroller?.className).not.toMatch(/overflow-y-auto/);
    expect(scroller?.className).not.toMatch(/max-h-/);
    expect(scroller?.className).not.toMatch(/flex-1/);
    expect(scroller?.className).not.toMatch(/min-h-0/);

    expect(screen.getAllByText('Alpha').length).toBeGreaterThan(0);
    expect(screen.getAllByText('common.previous').length).toBeGreaterThan(0);
  });

  it('moves row focus with arrows and opens the primary action with Enter', async () => {
    const user = userEvent.setup();
    const onRowClick = vi.fn();
    render(<DataTable columns={columns} rows={rows} searchable onRowClick={onRowClick} />);

    const desktopRows = screen.getAllByRole('row').filter((row) => row.hasAttribute('data-kb-row'));
    expect(desktopRows.length).toBeGreaterThan(1);

    desktopRows[0].focus();
    await user.keyboard('{ArrowDown}');
    expect(desktopRows[1]).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(onRowClick).toHaveBeenCalledWith(rows[1]);

    await user.keyboard('/');
    expect(screen.getByLabelText('common.search')).toHaveFocus();
  });
});
