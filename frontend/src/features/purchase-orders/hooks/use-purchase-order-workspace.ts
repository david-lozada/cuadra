'use client';

import { useCallback, useReducer } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { PurchaseOrderStatus, type PurchaseOrder } from '../models/purchase-order.model';
import { purchaseOrderService } from '../services/purchase-order.service';
import type { DrawerMode } from '../components/purchase-order-drawer';
import {
  draftFromOrder,
  emptyPurchaseOrderDraft,
  toPurchaseOrderPayload,
  type PurchaseOrderDraft,
} from '../lib/purchase-order-draft';
import { receptionProgress } from '../lib/purchase-order-view';
import type { PurchaseOrderProductOption, PurchaseOrderRateOption } from './use-purchase-order-lookups';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { uploadFile } from '@/lib/api/upload';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';

interface WorkspaceState {
  open: boolean;
  mode: DrawerMode;
  selected: PurchaseOrder | null;
  draft: PurchaseOrderDraft;
  receiveQty: Record<string, number>;
  error: string;
  saving: boolean;
  uploading: boolean;
}

type WorkspaceAction =
  | { type: 'close' }
  | { type: 'create'; draft: PurchaseOrderDraft }
  | { type: 'loaded'; order: PurchaseOrder; mode: DrawerMode; receiveQty?: Record<string, number> }
  | { type: 'mode'; mode: DrawerMode; receiveQty?: Record<string, number> }
  | { type: 'draft'; draft: PurchaseOrderDraft }
  | { type: 'receiveQty'; receiveQty: Record<string, number> }
  | { type: 'error'; error: string }
  | { type: 'saving'; saving: boolean }
  | { type: 'uploading'; uploading: boolean }
  | { type: 'proof'; path: string };

function reducer(state: WorkspaceState, action: WorkspaceAction): WorkspaceState {
  switch (action.type) {
    case 'close':
      return { ...state, open: false, selected: null, error: '', receiveQty: {} };
    case 'create':
      return { ...state, open: true, mode: 'create', selected: null, draft: action.draft, error: '', receiveQty: {} };
    case 'loaded':
      return {
        ...state,
        open: true,
        selected: action.order,
        draft: draftFromOrder(action.order),
        mode: action.mode,
        receiveQty: action.receiveQty ?? {},
        error: '',
      };
    case 'mode':
      return { ...state, mode: action.mode, receiveQty: action.receiveQty ?? state.receiveQty };
    case 'draft':
      return { ...state, draft: action.draft };
    case 'receiveQty':
      return { ...state, receiveQty: action.receiveQty };
    case 'error':
      return { ...state, error: action.error };
    case 'saving':
      return { ...state, saving: action.saving };
    case 'uploading':
      return { ...state, uploading: action.uploading };
    case 'proof':
      return { ...state, draft: { ...state.draft, withholdingProof: action.path } };
    default:
      return state;
  }
}

async function loadOrder(order: PurchaseOrder) {
  return purchaseOrderService.getById(order.id);
}

function pendingQty(order: PurchaseOrder): Record<string, number> {
  const qty: Record<string, number> = {};
  for (const line of order.details ?? []) {
    qty[line.id] = Math.max(0, (line.quantity ?? 0) - (line.receivedQuantity ?? 0));
  }
  return qty;
}

export function usePurchaseOrderWorkspace(options: {
  products: PurchaseOrderProductOption[];
  exchangeRateDays: PurchaseOrderRateOption[];
  bcvRate: number;
  isWithholdingAgent: boolean;
  withholdingPercentage: number;
  onPageError: (message: string) => void;
  onReceivedAll?: () => void;
}) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(reducer, undefined, () => ({
    open: false,
    mode: 'view' as DrawerMode,
    selected: null,
    draft: emptyPurchaseOrderDraft(),
    receiveQty: {},
    error: '',
    saving: false,
    uploading: false,
  }));

  const invalidate = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['purchaseOrders'] });
  }, [queryClient]);

  const openCreate = () => {
    const latest = options.exchangeRateDays[0];
    const rate = latest?.rateBcvUsd ?? latest?.rateParalelo ?? options.bcvRate;
    dispatch({
      type: 'create',
      draft: emptyPurchaseOrderDraft({
        applyWithholding: options.isWithholdingAgent,
        withholdingPercentage: options.withholdingPercentage,
        exchangeRate: rate,
        exchangeRateDayId: latest?.id,
        manualRate: !latest?.id,
      }),
    });
  };

  const openWithMode = async (order: PurchaseOrder, mode: DrawerMode) => {
    try {
      const full = await loadOrder(order);
      dispatch({ type: 'loaded', order: full, mode, receiveQty: mode === 'receive' ? pendingQty(full) : {} });
    } catch (err) {
      options.onPageError(userFacingApiError(err, t('purchaseOrders.error.load')));
    }
  };

  const refreshSelected = async (id: string) => {
    const full = await purchaseOrderService.getById(id);
    dispatch({ type: 'loaded', order: full, mode: 'view' });
    await invalidate();
    return full;
  };

  const handleSave = async () => {
    dispatch({ type: 'error', error: '' });
    if (state.draft.applyWithholding && !state.draft.withholdingProof) {
      dispatch({ type: 'error', error: t('purchaseOrders.withholdingRequired') });
      return;
    }
    if (!(state.draft.exchangeRate > 0)) {
      dispatch({ type: 'error', error: t('purchaseOrders.error.rateRequired') });
      return;
    }
    dispatch({ type: 'saving', saving: true });
    const payload = toPurchaseOrderPayload(state.draft, options.products);
    try {
      if (state.selected?.id) {
        await purchaseOrderService.update(state.selected.id, payload);
        sileo.success({ description: t('purchaseOrders.updated') });
        await refreshSelected(state.selected.id);
      } else {
        const created = await purchaseOrderService.create(payload);
        sileo.success({ description: t('purchaseOrders.created') });
        await invalidate();
        dispatch({ type: 'loaded', order: created, mode: 'view' });
      }
    } catch (err) {
      dispatch({ type: 'error', error: userFacingApiError(err, t('purchaseOrders.error.save')) });
    } finally {
      dispatch({ type: 'saving', saving: false });
    }
  };

  const handleStatusChange = async (next: PurchaseOrderStatus) => {
    if (!state.selected?.id) return;
    dispatch({ type: 'error', error: '' });
    dispatch({ type: 'saving', saving: true });
    try {
      await purchaseOrderService.update(state.selected.id, { status: next });
      sileo.success({ description: t('purchaseOrders.updated') });
      await refreshSelected(state.selected.id);
    } catch (err) {
      dispatch({ type: 'error', error: userFacingApiError(err, t('purchaseOrders.error.save')) });
    } finally {
      dispatch({ type: 'saving', saving: false });
    }
  };

  const handleIssue = async () => {
    if (!state.selected?.id) return;
    if ((state.selected.details?.length ?? 0) === 0) {
      dispatch({ type: 'error', error: t('purchaseOrders.error.issueEmpty') });
      return;
    }
    await handleStatusChange(PurchaseOrderStatus.ISSUED);
  };

  const handleConfirmReceive = async () => {
    if (!state.selected?.id) return;
    dispatch({ type: 'error', error: '' });
    dispatch({ type: 'saving', saving: true });
    try {
      const details = Object.entries(state.receiveQty).reduce<{ id: string; quantity: number }[]>((rows, [id, quantity]) => {
        if (quantity > 0) rows.push({ id, quantity });
        return rows;
      }, []);
      await purchaseOrderService.receive(state.selected.id, details);
      sileo.success({ description: t('purchaseOrders.receiveSuccess') });
      const full = await refreshSelected(state.selected.id);
      if (receptionProgress(full).pending === 0) options.onReceivedAll?.();
    } catch (err) {
      dispatch({ type: 'error', error: userFacingApiError(err, t('purchaseOrders.error.save')) });
    } finally {
      dispatch({ type: 'saving', saving: false });
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    dispatch({ type: 'uploading', uploading: true });
    try {
      const path = await uploadFile(file);
      dispatch({ type: 'proof', path });
    } catch (err) {
      dispatch({ type: 'error', error: userFacingApiError(err, t('purchaseOrders.error.upload')) });
    } finally {
      dispatch({ type: 'uploading', uploading: false });
    }
  };

  const handlePrint = async (order?: PurchaseOrder) => {
    if (order && order.id !== state.selected?.id) {
      try {
        const full = await loadOrder(order);
        dispatch({ type: 'loaded', order: full, mode: 'view' });
      } catch (err) {
        options.onPageError(userFacingApiError(err, t('purchaseOrders.error.load')));
        return;
      }
    }
    window.print();
  };

  return {
    state,
    dispatch,
    invalidate,
    openCreate,
    openView: (order: PurchaseOrder) => openWithMode(order, 'view'),
    openEdit: (order: PurchaseOrder) => openWithMode(order, 'edit'),
    openReceive: (order: PurchaseOrder) => openWithMode(order, 'receive'),
    close: () => dispatch({ type: 'close' }),
    handleSave,
    handleIssue,
    handleStatusChange,
    handleConfirmReceive,
    handleFileUpload,
    handlePrint,
    startReceive: () => {
      if (!state.selected) return;
      dispatch({ type: 'mode', mode: 'receive', receiveQty: pendingQty(state.selected) });
    },
  };
}
