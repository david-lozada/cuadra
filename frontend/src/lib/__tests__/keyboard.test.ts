import { describe, expect, it } from 'vitest';
import {
  findSubmitControl,
  getFormFields,
  getTableRows,
  isFloatingLayerOpen,
  isNumberInput,
  isTextEntryElement,
  isTextareaElement,
} from '@/lib/keyboard';

describe('keyboard helpers', () => {
  it('detects text entry, textarea, and number inputs', () => {
    const text = document.createElement('input');
    const area = document.createElement('textarea');
    const number = document.createElement('input');
    number.type = 'number';
    const button = document.createElement('button');

    expect(isTextEntryElement(text)).toBe(true);
    expect(isTextareaElement(area)).toBe(true);
    expect(isNumberInput(number)).toBe(true);
    expect(isTextEntryElement(button)).toBe(false);
  });

  it('collects enabled visible form fields and skips disabled ones', () => {
    const root = document.createElement('div');
    root.innerHTML = `
      <input id="name" />
      <input id="skip" disabled />
      <input id="hidden" type="hidden" />
      <textarea id="notes"></textarea>
      <button type="button">Save</button>
    `;
    document.body.appendChild(root);

    const fields = getFormFields(root).map((field) => field.id);
    expect(fields).toEqual(['name', 'notes']);
    root.remove();
  });

  it('finds table body rows and a submit control', () => {
    const root = document.createElement('div');
    root.innerHTML = `
      <table>
        <thead><tr><th>Name</th></tr></thead>
        <tbody>
          <tr data-kb-row><td>Alpha</td></tr>
          <tr data-kb-row><td>Beta</td></tr>
        </tbody>
      </table>
      <button data-slot="button" data-variant="default">Guardar</button>
    `;
    document.body.appendChild(root);

    expect(getTableRows(root)).toHaveLength(2);
    expect(findSubmitControl(root)?.textContent).toBe('Guardar');
    root.remove();
  });

  it('treats an open listbox as a floating layer', () => {
    const list = document.createElement('div');
    list.setAttribute('role', 'listbox');
    document.body.appendChild(list);
    expect(isFloatingLayerOpen()).toBe(true);
    list.remove();
    expect(isFloatingLayerOpen()).toBe(false);
  });
});
