import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ReportEmptyState } from '../report-empty-state';

vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    tp: (key: string) => key,
    locale: 'es',
  }),
}));

describe('ReportEmptyState', () => {
  it('renders title, description, and optional period pill', () => {
    render(<ReportEmptyState period="01/12/2026 – 22/12/2026" />);

    expect(screen.getByTestId('report-empty-state')).toBeInTheDocument();
    expect(screen.getByText('reports.resultsEmpty.title')).toBeInTheDocument();
    expect(screen.getByText('reports.resultsEmpty.description')).toBeInTheDocument();
    expect(screen.getByText('reports.fields.period: 01/12/2026 – 22/12/2026')).toBeInTheDocument();
  });

  it('omits the period pill when no period is provided', () => {
    render(<ReportEmptyState />);
    expect(screen.queryByText(/reports.fields.period/)).not.toBeInTheDocument();
  });
});
