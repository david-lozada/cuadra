import { test as base, type Page, type TestInfo } from '@playwright/test';
import { isApiUrl } from './env';

const DEFAULT_CONSOLE_ALLOWLIST: RegExp[] = [
  /Download the React DevTools/i,
  /third-party cookie/i,
  /Failed to load resource: the server responded with a status of 404/i,
];

export interface DiagnosticsController {
  allowHttpError: (predicate: (status: number, url: string) => boolean) => void;
  allowConsoleError: (pattern: RegExp) => void;
  snapshot: () => DiagnosticSnapshot;
  reset: () => void;
  assertClean: () => void;
}

export interface DiagnosticSnapshot {
  pageErrors: string[];
  consoleErrors: string[];
  httpErrors: string[];
}

interface InternalState {
  pageErrors: string[];
  consoleErrors: string[];
  httpErrors: Array<{ status: number; url: string; method: string }>;
  httpAllow: Array<(status: number, url: string) => boolean>;
  consoleAllow: RegExp[];
}

function formatSummary(state: InternalState): string {
  const lines = ['Unexpected runtime diagnostics:'];
  if (state.pageErrors.length) {
    lines.push('pageerror:');
    for (const err of state.pageErrors) lines.push(`  - ${err}`);
  }
  if (state.consoleErrors.length) {
    lines.push('console.error:');
    for (const err of state.consoleErrors) lines.push(`  - ${err}`);
  }
  const unexpectedHttp = state.httpErrors.filter(
    (item) => !state.httpAllow.some((allow) => allow(item.status, item.url)),
  );
  if (unexpectedHttp.length) {
    lines.push('HTTP >= 400:');
    for (const item of unexpectedHttp) {
      lines.push(`  - ${item.status} ${item.method} ${item.url}`);
    }
  }
  return lines.join('\n');
}

export function attachDiagnostics(page: Page, testInfo?: TestInfo): DiagnosticsController {
  const state: InternalState = {
    pageErrors: [],
    consoleErrors: [],
    httpErrors: [],
    httpAllow: [],
    consoleAllow: [...DEFAULT_CONSOLE_ALLOWLIST],
  };

  page.on('pageerror', (error) => {
    state.pageErrors.push(error.message);
  });

  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (state.consoleAllow.some((pattern) => pattern.test(text))) return;
    state.consoleErrors.push(text);
  });

  page.on('response', (response) => {
    const status = response.status();
    if (status < 400) return;
    const url = response.url();
    if (!isApiUrl(url)) return;
    state.httpErrors.push({
      status,
      url,
      method: response.request().method(),
    });
  });

  const controller: DiagnosticsController = {
    allowHttpError(predicate) {
      state.httpAllow.push(predicate);
    },
    allowConsoleError(pattern) {
      state.consoleAllow.push(pattern);
    },
    snapshot() {
      return {
        pageErrors: [...state.pageErrors],
        consoleErrors: [...state.consoleErrors],
        httpErrors: state.httpErrors
          .filter((item) => !state.httpAllow.some((allow) => allow(item.status, item.url)))
          .map((item) => `${item.status} ${item.method} ${item.url}`),
      };
    },
    reset() {
      state.pageErrors.length = 0;
      state.consoleErrors.length = 0;
      state.httpErrors.length = 0;
    },
    assertClean() {
      const unexpectedHttp = state.httpErrors.filter(
        (item) => !state.httpAllow.some((allow) => allow(item.status, item.url)),
      );
      if (!state.pageErrors.length && !state.consoleErrors.length && !unexpectedHttp.length) {
        return;
      }
      const summary = formatSummary(state);
      if (testInfo) {
        void testInfo.attach('diagnostics', {
          body: summary,
          contentType: 'text/plain',
        });
      }
      throw new Error(summary);
    },
  };

  return controller;
}

export const test = base.extend<{ diagnostics: DiagnosticsController }>({
  diagnostics: [
    async ({ page }, use, testInfo) => {
      const diagnostics = attachDiagnostics(page, testInfo);
      await use(diagnostics);
      diagnostics.assertClean();
    },
    { auto: true },
  ],
});

export { expect } from '@playwright/test';
