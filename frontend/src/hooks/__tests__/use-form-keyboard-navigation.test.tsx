import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { useFormKeyboardNavigation } from '@/hooks/use-form-keyboard-navigation';

function FormFixture({ onSubmit }: { onSubmit: () => void }) {
  const ref = useRef<HTMLFormElement>(null);
  useFormKeyboardNavigation(ref);

  return (
    <form
      ref={ref}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <input aria-label="Nombre" />
      <input aria-label="Precio" type="number" defaultValue={10} />
      <textarea aria-label="Notas" />
      <input aria-label="Codigo" />
      <button type="submit">Guardar</button>
    </form>
  );
}

describe('useFormKeyboardNavigation', () => {
  it('moves between fields with arrows and Enter', async () => {
    const user = userEvent.setup();
    render(<FormFixture onSubmit={vi.fn()} />);

    const name = screen.getByLabelText('Nombre');
    const price = screen.getByLabelText('Precio');
    const notes = screen.getByLabelText('Notas');
    const code = screen.getByLabelText('Codigo');

    name.focus();
    await user.keyboard('{ArrowDown}');
    expect(price).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(notes).toHaveFocus();

    await user.keyboard('{ArrowUp}');
    expect(notes).toHaveFocus();

    code.focus();
    await user.keyboard('{ArrowUp}');
    expect(notes).toHaveFocus();
  });

  it('does not change a number input when navigating with arrows', async () => {
    const user = userEvent.setup();
    render(<FormFixture onSubmit={vi.fn()} />);
    const price = screen.getByLabelText('Precio') as HTMLInputElement;

    price.focus();
    await user.keyboard('{ArrowDown}');
    expect(price.value).toBe('10');
    expect(screen.getByLabelText('Notas')).toHaveFocus();

    price.focus();
    await user.keyboard('{ArrowUp}');
    expect(price.value).toBe('10');
    expect(screen.getByLabelText('Nombre')).toHaveFocus();
  });

  it('keeps textarea arrows and Enter for multiline editing', async () => {
    const user = userEvent.setup();
    render(<FormFixture onSubmit={vi.fn()} />);
    const notes = screen.getByLabelText('Notas') as HTMLTextAreaElement;

    notes.focus();
    await user.keyboard('hola{Enter}mundo');
    expect(notes).toHaveFocus();
    expect(notes.value).toContain('\n');
  });

  it('submits with Ctrl+Enter and Cmd+Enter, including from a textarea', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<FormFixture onSubmit={onSubmit} />);

    screen.getByLabelText('Nombre').focus();
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(onSubmit).toHaveBeenCalledTimes(1);

    screen.getByLabelText('Notas').focus();
    await user.keyboard('{Meta>}{Enter}{/Meta}');
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('submits from the last field with Enter', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<FormFixture onSubmit={onSubmit} />);

    screen.getByLabelText('Codigo').focus();
    await user.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('does not move fields when a combobox list is open', async () => {
    const user = userEvent.setup();
    render(<FormFixture onSubmit={vi.fn()} />);
    const name = screen.getByLabelText('Nombre');
    const trigger = document.createElement('button');
    trigger.setAttribute('aria-expanded', 'true');
    trigger.setAttribute('role', 'combobox');
    document.body.appendChild(trigger);

    name.focus();
    await user.keyboard('{ArrowDown}');
    expect(name).toHaveFocus();
    trigger.remove();
  });
});
