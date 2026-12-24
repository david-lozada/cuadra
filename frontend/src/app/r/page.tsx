'use client';

import { Suspense } from 'react';
import PublicReceiptPage from '@/features/receipts/components/public-receipt-page';

export default function ReceiptSharePage() {
  return (
    <Suspense fallback={null}>
      <PublicReceiptPage />
    </Suspense>
  );
}
