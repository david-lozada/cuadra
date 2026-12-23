'use client';

import { createContext, useContext } from 'react';

interface ReportViewContextValue {
  period?: string;
}

export const ReportViewContext = createContext<ReportViewContextValue>({});

export function useReportView() {
  return useContext(ReportViewContext);
}
