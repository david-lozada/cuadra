import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { useTableKeyboardNavigation } from '@/hooks/use-table-keyboard-navigation';

function TableFixture({
  onSelect,
  onPagePrev,
  onPageNext,
}: {
  onSelect: (id: string) => void;
  onPagePrev?: () => void;
  onPageNext?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useTableKeyboardNavigation({
    containerRef: ref,
    onPagePrev,
    onPageNext,
    canPagePrev: true,
    canPageNext: true,
  });

  return (
    <div>
      <input aria-label="Buscar" data-table-search="" />
      <div ref={ref}>
        <table>
          <tbody>
            {['Alpha', 'Beta', 'Gamma'].map((name) => (
              <tr key={name} data-kb-row="" tabIndex={0} onClick={() => onSelect(name)}>
                <td>{name}</td>
                <td>
                  <button type="button" onClick={(event) => event.stopPropagation()}>
                    Edit {name}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

describe('useTableKeyboardNavigation', () => {
  it('moves with arrows, Home, and End', async () => {
    const user = userEvent.setup();
    render(<TableFixture onSelect={vi.fn()} />);
    const rows = screen.getAllByRole('row');

    rows[0].focus();
    await user.keyboard('{ArrowDown}');
    expect(rows[1]).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(rows[2]).toHaveFocus();

    await user.keyboard('{Home}');
    expect(rows[0]).toHaveFocus();

    await user.keyboard('{End}');
    expect(rows[2]).toHaveFocus();

    await user.keyboard('{ArrowUp}');
    expect(rows[1]).toHaveFocus();
  });

  it('activates the focused row with Enter and ignores inner buttons', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<TableFixture onSelect={onSelect} />);
    const rows = screen.getAllByRole('row');

    rows[1].focus();
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('Beta');

    onSelect.mockClear();
    screen.getByRole('button', { name: 'Edit Alpha' }).focus();
    await user.keyboard('{Enter}');
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('does not move rows while typing in search', async () => {
    const user = userEvent.setup();
    render(<TableFixture onSelect={vi.fn()} />);
    const search = screen.getByLabelText('Buscar');
    const rows = screen.getAllByRole('row');

    search.focus();
    await user.keyboard('{ArrowDown}');
    expect(search).toHaveFocus();
    expect(rows[0]).not.toHaveFocus();
  });

  it('paginates with Alt+Arrow and focuses search with /', async () => {
    const user = userEvent.setup();
    const onPagePrev = vi.fn();
    const onPageNext = vi.fn();
    render(<TableFixture onSelect={vi.fn()} onPagePrev={onPagePrev} onPageNext={onPageNext} />);
    const rows = screen.getAllByRole('row');

    rows[0].focus();
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');
    expect(onPageNext).toHaveBeenCalledTimes(1);

    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}');
    expect(onPagePrev).toHaveBeenCalledTimes(1);

    rows[0].focus();
    await user.keyboard('/');
    expect(screen.getByLabelText('Buscar')).toHaveFocus();
  });

  it('does not steal arrows when a listbox is open', async () => {
    const user = userEvent.setup();
    render(<TableFixture onSelect={vi.fn()} />);
    const rows = screen.getAllByRole('row');
    const list = document.createElement('div');
    list.setAttribute('role', 'listbox');
    document.body.appendChild(list);

    rows[0].focus();
    await user.keyboard('{ArrowDown}');
    expect(rows[0]).toHaveFocus();
    list.remove();
  });
});
