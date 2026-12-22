'use client';

import { useEffect, useState } from 'react';
import { supplierService } from '@/features/suppliers/services/supplier.service';
import { productService } from '@/features/products/services/product.service';
import { companyService } from '@/features/companies/services/company.service';
import { exchangeRateService } from '@/features/exchange-rates/services/exchange-rate.service';

export interface PurchaseOrderSupplierOption {
  id: string;
  companyName: string;
  taxId?: string | null;
}

export interface PurchaseOrderProductOption {
  id: string;
  name: string;
  code?: string;
  price: number;
  priceUsd?: number;
  taxPercentage?: number;
}

export interface PurchaseOrderRateOption {
  id: string;
  date: string;
  rateBcvUsd?: number | null;
  rateParalelo?: number | null;
}

export function usePurchaseOrderLookups(onError: () => void) {
  const [suppliers, setSuppliers] = useState<PurchaseOrderSupplierOption[]>([]);
  const [products, setProducts] = useState<PurchaseOrderProductOption[]>([]);
  const [companies, setCompanies] = useState<{ id: string; isWithholdingAgent?: boolean; withholdingPercentage?: number }[]>([]);
  const [exchangeRateDays, setExchangeRateDays] = useState<PurchaseOrderRateOption[]>([]);
  const [bcvRate, setBcvRate] = useState(0);

  useEffect(() => {
    supplierService
      .getAll()
      .then((rows) => setSuppliers(rows.map((row) => ({ id: row.id, companyName: row.companyName, taxId: row.taxId }))))
      .catch(onError);
    productService
      .getAll({ includeUnavailable: true })
      .then((rows) =>
        setProducts(
          rows.map((row) => ({
            id: row.id,
            name: row.name,
            code: row.code,
            price: row.price,
            priceUsd: row.dollarPrice ?? undefined,
            taxPercentage: row.tax?.percentage,
          })),
        ),
      )
      .catch(onError);
    companyService
      .getAll()
      .then((rows) =>
        setCompanies(rows.map((row) => ({ id: row.id, isWithholdingAgent: row.isWithholdingAgent, withholdingPercentage: row.withholdingPercentage }))),
      )
      .catch(onError);
    exchangeRateService
      .getAll()
      .then((rows) => setExchangeRateDays(rows.map((row) => ({ id: row.id, date: row.date, rateBcvUsd: row.rateBcvUsd, rateParalelo: row.rateParalelo }))))
      .catch(onError);
    exchangeRateService
      .getLatest()
      .then((day) => {
        if (day?.rateBcvUsd) setBcvRate(day.rateBcvUsd);
      })
      .catch(() => setBcvRate(0));
    exchangeRateService
      .getAll()
      .then((rows) => {
        const latest = rows[0];
        if (latest?.rateBcvUsd) setBcvRate((current) => current || latest.rateBcvUsd || 0);
      })
      .catch(() => undefined);
  }, [onError]);

  return { suppliers, products, companies, exchangeRateDays, bcvRate };
}
