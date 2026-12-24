'use client';

import { useEffect, useState, useRef } from 'react';
import { sileo } from 'sileo';
import { useI18n } from '@/i18n';
import { useHotkey } from '@/hooks/use-hotkey';
import { usePosStore } from '@/stores/pos-store';
import { usePos } from './hooks/use-pos';
import { useOfflineSale } from './hooks/use-offline-sale';
import { PosToolbar } from './components/pos-toolbar';
import { CustomerBar } from './components/customer-bar';
import { QuickAddCustomer } from './components/quick-add-customer';
import { ProductGrid, type ProductGridHandle } from './components/product-grid';
import { CartPanel, type CartPanelHandle } from './components/cart-panel';
import { ParkedOrders } from './components/parked-orders';
import { PaymentModal } from './components/payment-modal';
import { ReceiptDialog } from './components/receipt-dialog';
import { SaleHistory } from './components/sale-history';
import { SaleDetailModal } from './components/sale-detail-modal';
import { PaymentMethod, type SalePayment } from './models/pos.model';
import { formatBs } from './lib/pos-pricing';
import type { CartItem } from './models/pos.model';
import type { ParkedOrder, LocalSale } from '@/lib/sync/db';
import { localDb } from '@/lib/sync/db';
import { syncEngine } from '@/lib/sync/sync-engine';
import { useOffline } from '@/lib/sync/hooks/use-offline';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { useMyActiveSession } from '@/features/cash-register/hooks/use-cash-register';
import { hasOpenRegisterSession } from '@/features/cash-register/lib/has-open-register-session';
import RegisterSelector from '@/features/cash-register/components/register-selector';
import CloseRegisterDialog from '@/features/cash-register/components/close-register-dialog';

interface ReceiptData {
  open: boolean;
  code: string;
  items: CartItem[];
  total: number;
  totalUsd: number;
  withholdingAmount?: number;
  withholdingAmountUsd?: number;
  customerName?: string;
  customerTaxId?: string;
  customerPhone?: string;
  payments: SalePayment[];
  exchangeRate: number;
  saleId?: string;
  clientMutationId?: string;
}

export default function PosPage() {
  const { t } = useI18n();
  const {
    cart, addToCart, removeFromCart, updateQuantity, clearCart,
    total, totalUsd, totalTax, totalTaxUsd,
    withholdingPercentage, withholdingAmount, withholdingAmountUsd,
    netToCollect, netToCollectUsd,
    parkCart, resumeCart, parkRefresh,
    undoLastItem, canUndo,
  } = usePos();

  const customerId = usePosStore(s => s.customerId);
  const customerName = usePosStore(s => s.customerName);
  const customerTaxId = usePosStore(s => s.customerTaxId);
  const exchangeRate = usePosStore(s => s.exchangeRate);
  const setCustomer = usePosStore(s => s.setCustomer);
  const clearCustomer = usePosStore(s => s.clearCustomer);
  const setExchangeRate = usePosStore(s => s.setExchangeRate);

  const { createSale } = useOfflineSale();
  const { isOnline } = useOffline();
  const [receipt, setReceipt] = useState<ReceiptData>({ open: false, code: '', items: [], total: 0, totalUsd: 0, withholdingAmount: 0, withholdingAmountUsd: 0, payments: [], exchangeRate: 0 });
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [gridRefresh, setGridRefresh] = useState(0);
  const [detailSale, setDetailSale] = useState<LocalSale | null>(null);
  const [parkedSheetOpen, setParkedSheetOpen] = useState(false);
  const [historySheetOpen, setHistorySheetOpen] = useState(false);
  const [parkedCount, setParkedCount] = useState(0);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const { data: activeSession, isLoading: loadingSession, isError: sessionError } = useMyActiveSession();
  const [selectRegisterOpen, setSelectRegisterOpen] = useState(false);
  const [closeRegisterOpen, setCloseRegisterOpen] = useState(false);

  useEffect(() => {
    const load = async () => {
      const count = await localDb.parkedOrders.count();
      setParkedCount(count);
    };
    load();
    const id = setInterval(load, 15000);
    return () => clearInterval(id);
  }, [parkRefresh]);

  const productGridRef = useRef<ProductGridHandle>(null);
  const customerSearchRef = useRef<HTMLInputElement>(null);
  const cartPanelRef = useRef<CartPanelHandle>(null);

  const openQuickAdd = () => {
    setQuickAddOpen(true);
  };

  const barcodeBuffer = useRef('');
  const barcodeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const loadRate = async () => {
      const day = await localDb.exchangeRateDays.orderBy('updatedAt').last();
      if (day) {
        setExchangeRate(day.rateBcvUsd ?? day.rateParalelo ?? 0);
        return;
      }
      const rate = await localDb.exchangeRates.orderBy('updatedAt').last();
      if (rate) setExchangeRate(rate.rate);
    };
    loadRate().catch(console.warn);
    const unsubscribe = syncEngine.on('sync-complete', () => {
      loadRate().catch(console.warn);
    });
    return () => {
      unsubscribe();
    };
  }, [setExchangeRate]);

  const handlePark = async () => {
    const result = await parkCart(customerId, customerName);
    if (result.error) {
      sileo.error({ description: t('pos.park.error.park') });
    } else {
      sileo.success({ description: `${result.label} en espera` });
      clearCustomer();
    }
  };

  const handleClearCart = () => {
    if (cart.length > 0) clearCart();
  };

  const handleCloseModal = () => {
    setReceipt(prev => ({ ...prev, open: false }));
    setPaymentOpen(false);
    setQuickAddOpen(false);
  };

  useHotkey('pos.searchProduct', () => productGridRef.current?.focusSearch());
  useHotkey('pos.searchCustomer', () => customerSearchRef.current?.focus());
  useHotkey('pos.clearCustomer', () => clearCustomer());
  useHotkey('pos.clearCart', handleClearCart);
  useHotkey('pos.refreshProducts', () => setGridRefresh(n => n + 1));
  useHotkey('pos.parkOrder', handlePark);
  useHotkey('pos.payment', () => cartPanelRef.current?.checkout());
  useHotkey('pos.undo', undoLastItem);
  useHotkey('pos.closeModal', handleCloseModal);
  useHotkey('pos.quickAddCustomer', openQuickAdd);

  const hasSession = hasOpenRegisterSession(activeSession);

  const openRegisterSelector = () => {
    setSelectRegisterOpen(true);
  };

  const handlePayment = async (payments: SalePayment[]) => {
    if (!hasOpenRegisterSession(activeSession)) {
      sileo.error({ description: t('pos.payment.needOpenRegister') });
      if (isOnline) setSelectRegisterOpen(true);
      return;
    }
    const primaryMethod = payments.length === 1 ? payments[0].method : PaymentMethod.Mixed;
    const selectedCustomerId = customerId;
    const selectedCustomerName = customerName;
    const selectedCustomerTaxId = customerTaxId;
    let customerPhone: string | undefined;
    if (selectedCustomerId) {
      try {
        const customer = await localDb.customers.get(selectedCustomerId);
        customerPhone = customer?.phone;
      } catch (err) {
        console.warn(err);
      }
    }
    const saleCode = await createSale(cart, total, totalUsd, exchangeRate, primaryMethod, selectedCustomerId, withholdingPercentage, withholdingAmount, withholdingAmountUsd, activeSession.id, payments);
    const localSale = await localDb.sales.filter((sale) => {
      const data = sale.data as { code?: string };
      return data.code === saleCode;
    }).last();
    sileo.success({ description: t('pos.completed') });
    setReceipt({
      open: true,
      code: saleCode,
      items: [...cart],
      total,
      totalUsd,
      withholdingAmount,
      withholdingAmountUsd,
      customerName: selectedCustomerName,
      customerTaxId: selectedCustomerTaxId,
      customerPhone,
      payments,
      exchangeRate,
      saleId: localSale?.localId,
      clientMutationId: localSale?.clientMutationId,
    });
    clearCart();
    clearCustomer();
    setPaymentOpen(false);
  };

  const handleResume = (order: ParkedOrder) => {
    resumeCart(order);
  };

  const handleQuickAddCustomer = (customer: { id: string; name: string; taxId: string; isWithholdingAgent: boolean; withholdingPercentage?: number | null }) => {
    setCustomer(customer.id, customer.name, customer.taxId, customer.isWithholdingAgent ? customer.withholdingPercentage ?? null : null);
  };

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key.length === 1 && e.key !== 'Enter') {
        clearTimeout(barcodeTimer.current);
        barcodeBuffer.current += e.key;
        barcodeTimer.current = setTimeout(() => { barcodeBuffer.current = ''; }, 200);
      }
      if (e.key === 'Enter' && barcodeBuffer.current.length >= 3) {
        const code = barcodeBuffer.current;
        localDb.products.filter(p => p.code === code).first().then(product => {
          if (product) { addToCart(product); barcodeBuffer.current = ''; e.preventDefault(); }
        });
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [addToCart]);

  useEffect(() => {
    if (!isOnline) {
      setSelectRegisterOpen(false);
      return;
    }
    if (!loadingSession && !hasSession && !sessionError && !closeRegisterOpen) {
      setSelectRegisterOpen(true);
    }
  }, [isOnline, loadingSession, hasSession, sessionError, closeRegisterOpen]);

  return (
    <>
      <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[#14181d] text-[#e6edf3]">
      <PosToolbar exchangeRate={exchangeRate} onUndo={undoLastItem} canUndo={canUndo} onOpenHistory={() => setHistorySheetOpen(true)} onOpenRegister={openRegisterSelector} onCloseRegister={() => setCloseRegisterOpen(true)} activeSession={hasSession} canCloseRegister={hasSession && isOnline} />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1fr)_392px]">
        <div className={`flex min-h-0 flex-col ${mobileCartOpen ? 'hidden lg:flex' : ''}`}>
          <ProductGrid
            ref={productGridRef}
            onAddToCart={addToCart}
            refreshTrigger={gridRefresh}
            exchangeRate={exchangeRate}
            parkedCount={parkedCount}
            onOpenParked={() => setParkedSheetOpen(true)}
          />
        </div>

        <div className={`min-h-0 flex-col ${mobileCartOpen ? 'flex' : 'hidden lg:flex'}`}>
          <CartPanel
            ref={cartPanelRef}
            items={cart}
            onUpdateQuantity={updateQuantity}
            onRemove={removeFromCart}
            onClear={handleClearCart}
            onPark={handlePark}
            total={total}
            totalUsd={totalUsd}
            totalTax={totalTax}
            totalTaxUsd={totalTaxUsd}
            exchangeRate={exchangeRate}
            withholdingPercentage={withholdingPercentage}
            withholdingAmount={withholdingAmount}
            netToCollect={netToCollect}
            netToCollectUsd={netToCollectUsd}
            customerSlot={(
              <CustomerBar
                ref={customerSearchRef}
                customerId={customerId}
                customerName={customerName}
                customerTaxId={customerTaxId}
                withholdingPercentage={withholdingPercentage}
                onSelectCustomer={(id, name, taxId, withholding) => setCustomer(id, name, taxId, withholding)}
                onClearCustomer={clearCustomer}
                onQuickAdd={openQuickAdd}
              />
            )}
            onFastCheckout={handlePayment}
            onOpenMixedPayment={() => {
              if (!hasSession) {
                sileo.error({ description: t('pos.payment.needOpenRegister') });
                if (isOnline) setSelectRegisterOpen(true);
                return;
              }
              setPaymentOpen(true);
            }}
            onBackToCatalog={() => setMobileCartOpen(false)}
            checkoutDisabled={!hasSession}
            checkoutDisabledReason="pos.payment.needOpenRegister"
            onOpenRegister={openRegisterSelector}
          />
        </div>
    </div>

      {!mobileCartOpen && (
        <div className="mt-2 flex shrink-0 items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex h-12 min-w-0 flex-1 items-center justify-between rounded-[11px] border border-[#2e3843] bg-[#1c2229] px-3 text-left"
          >
            <span className="truncate text-sm font-semibold text-[#e6edf3]">{t('pos.cart.viewCart')}</span>
            <span className="tabular-nums text-sm font-bold text-[#e6edf3]">
              {cart.length} · {formatBs(withholdingAmount > 0 ? netToCollect : total + totalTax)}
            </span>
          </button>
          <button
            type="button"
            onClick={() => cartPanelRef.current?.checkout()}
            disabled={cart.length === 0 || !hasSession}
            className="h-12 shrink-0 rounded-[11px] bg-[#5eead4] px-4 font-heading text-sm font-extrabold text-[#0b1f1c] disabled:opacity-40"
          >
            {t('pos.payment.checkout')}
          </button>
        </div>
      )}

      <Sheet open={parkedSheetOpen} onOpenChange={setParkedSheetOpen}>
        <SheetContent side="right" className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{t('pos.park.title')}</SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            <ParkedOrders variant="sheet" currentCartCount={cart.length} onResume={handleResume} refreshTrigger={parkRefresh} />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={historySheetOpen} onOpenChange={setHistorySheetOpen}>
        <SheetContent side="right" className="sm:max-w-md">
          <SheetHeader>
            <SheetTitle>{t('pos.sales.title')}</SheetTitle>
            <SheetDescription className="sr-only">{t('pos.sales.search')}</SheetDescription>
          </SheetHeader>
          <div className="px-4 pb-4">
            <SaleHistory variant="sheet" onSelectSale={(sale) => { setDetailSale(sale); setHistorySheetOpen(false); }} />
          </div>
        </SheetContent>
      </Sheet>

      <PaymentModal
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
        total={total}
        totalUsd={totalUsd}
        totalTax={totalTax}
        totalTaxUsd={totalTaxUsd}
        exchangeRate={exchangeRate}
        withholdingAmount={withholdingAmount}
        withholdingAmountUsd={withholdingAmountUsd}
        netToCollect={netToCollect}
        netToCollectUsd={netToCollectUsd}
        customerId={customerId}
        onPayment={handlePayment}
      />

      <ReceiptDialog
        open={receipt.open}
        onClose={() => setReceipt(prev => ({ ...prev, open: false }))}
        code={receipt.code}
        items={receipt.items}
        total={receipt.total}
        totalUsd={receipt.totalUsd}
        withholdingAmount={receipt.withholdingAmount}
        withholdingAmountUsd={receipt.withholdingAmountUsd}
        customerName={receipt.customerName}
        customerTaxId={receipt.customerTaxId}
        customerPhone={receipt.customerPhone}
        payments={receipt.payments}
        exchangeRate={receipt.exchangeRate}
        saleId={receipt.saleId}
        clientMutationId={receipt.clientMutationId}
      />
    </div>

    <QuickAddCustomer open={quickAddOpen} onOpenChange={setQuickAddOpen} onCreated={handleQuickAddCustomer} />
    <SaleDetailModal
      sale={detailSale}
      open={detailSale !== null}
      onOpenChange={(o) => !o && setDetailSale(null)}
      onStatusChange={(status) =>
        setDetailSale((current) => (current ? { ...current, serverStatus: status } : current))
      }
    />
    <RegisterSelector open={selectRegisterOpen} onSuccess={() => setSelectRegisterOpen(false)} />
    <CloseRegisterDialog open={closeRegisterOpen} onClose={() => setCloseRegisterOpen(false)} onSuccess={() => setCloseRegisterOpen(false)} />
    </>
  );
}
