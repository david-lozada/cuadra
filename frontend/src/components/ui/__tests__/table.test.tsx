import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

describe('Table', () => {
  it('keeps horizontal overflow on the shared table container', () => {
    const { container } = render(
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Alpha</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );

    const wrapper = container.querySelector('[data-slot="table-container"]');
    expect(wrapper).toBeTruthy();
    expect(wrapper?.className).toMatch(/overflow-x-auto/);
    expect(wrapper?.className).not.toMatch(/overflow-y-auto/);
    expect(wrapper?.className).not.toMatch(/overflow-auto/);
    expect(wrapper?.className).not.toMatch(/max-h-/);
    expect(wrapper?.className).not.toMatch(/h-\[calc/);
  });
});
