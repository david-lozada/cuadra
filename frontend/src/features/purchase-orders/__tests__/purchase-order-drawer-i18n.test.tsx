import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nProvider } from '@/i18n';
import { PurchaseOrderDrawer } from '@/features/purchase-orders/components/purchase-order-drawer';
import { emptyPurchaseOrderDraft } from '@/features/purchase-orders/lib/purchase-order-draft';

function renderCreateDrawer() {
  return render(
    <I18nProvider>
      <PurchaseOrderDrawer
        open
        mode="create"
        order={null}
        draft={emptyPurchaseOrderDraft({ applyWithholding: true, withholdingPercentage: 75 })}
        suppliers={[]}
        products={[]}
        exchangeRateDays={[]}
        isWithholdingAgent
        canEdit
        canDelete
        saving={false}
        uploading={false}
        error=""
        receiveQty={{}}
        onDraftChange={vi.fn()}
        onReceiveQty={vi.fn()}
        onClose={vi.fn()}
        onSave={vi.fn()}
        onIssue={vi.fn()}
        onStatusChange={vi.fn()}
        onStartReceive={vi.fn()}
        onConfirmReceive={vi.fn()}
        onFileUpload={vi.fn()}
        onPrint={vi.fn()}
        onDelete={vi.fn()}
        onEdit={vi.fn()}
      />
    </I18nProvider>,
  );
}

describe('PurchaseOrderDrawer withholding proof upload label', () => {
  it('shows the Spanish upload label instead of the raw common.upload key', () => {
    renderCreateDrawer();

    expect(screen.getByText('Subir')).toBeInTheDocument();
    expect(screen.queryByText('common.upload')).not.toBeInTheDocument();
  });
});
