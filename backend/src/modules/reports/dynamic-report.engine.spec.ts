import { BadRequestException } from '@nestjs/common';
import {
  DYNAMIC_SOURCES,
  SOURCE_CATALOG,
  getSourceCatalog,
} from './dynamic-report.catalog';
import {
  buildDynamicQuery,
  sqlFingerprint,
  validateDynamicQuery,
} from './dynamic-report.engine';
import type { DynamicReportQueryDto } from './dto/dynamic-report-query.dto';

const ORG = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
const OTHER = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

function baseDto(
  overrides: Partial<DynamicReportQueryDto> = {},
): DynamicReportQueryDto {
  return {
    source: 'sales',
    groupBy: 'category',
    metrics: ['revenue', 'units', 'count'],
    dateFrom: '2026-12-01',
    dateTo: '2026-12-21',
    ...overrides,
  };
}

describe('dynamic report catalog', () => {
  it('exposes the seven builder sources', () => {
    expect(DYNAMIC_SOURCES).toEqual([
      'sales',
      'inventory',
      'purchase_orders',
      'receivables',
      'payables',
      'cash_registers',
      'customers',
    ]);
  });

  it('keeps default groupBy and metrics inside each source allowlist', () => {
    for (const source of DYNAMIC_SOURCES) {
      const catalog = getSourceCatalog(source);
      expect(catalog.groupBy).toContain(catalog.defaultGroupBy);
      for (const metric of catalog.defaultMetrics) {
        expect(catalog.metrics).toContain(metric);
      }
    }
  });
});

describe('validateDynamicQuery allowlists', () => {
  it('accepts a valid sales category query', () => {
    expect(() => validateDynamicQuery(baseDto())).not.toThrow();
  });

  it('rejects groupBy that is not valid for the source', () => {
    expect(() =>
      validateDynamicQuery(
        baseDto({ source: 'inventory', groupBy: 'cashier' }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects metrics that are not valid for the source', () => {
    expect(() =>
      validateDynamicQuery(
        baseDto({ source: 'inventory', groupBy: 'category', metrics: ['tax'] }),
      ),
    ).toThrow(BadRequestException);
  });

  it('accepts withholding for sales and rejects it for inventory', () => {
    expect(() =>
      validateDynamicQuery(baseDto({ metrics: ['withholding'] })),
    ).not.toThrow();
    expect(() =>
      validateDynamicQuery(
        baseDto({
          source: 'inventory',
          groupBy: 'category',
          metrics: ['withholding'],
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects unknown filter fields', () => {
    expect(() =>
      validateDynamicQuery(
        baseDto({
          filters: [{ field: 'drop table sales', operator: 'eq', value: 'x' }],
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects operators that are not valid for the field', () => {
    expect(() =>
      validateDynamicQuery(
        baseDto({
          filters: [{ field: 'status', operator: 'contains', value: 'DRAFT' }],
        }),
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects non-ISO dates', () => {
    expect(() =>
      validateDynamicQuery(baseDto({ dateFrom: '21/12/2026' })),
    ).toThrow(BadRequestException);
  });

  it('rejects injection payloads in filter values that fail type checks', () => {
    expect(() =>
      validateDynamicQuery(
        baseDto({
          filters: [
            {
              field: 'revenue',
              operator: 'gt',
              value: '1; DROP TABLE sales;--',
            },
          ],
        }),
      ),
    ).toThrow(BadRequestException);
  });
});

describe('dynamic SQL org scoping and parameterization', () => {
  it.each(DYNAMIC_SOURCES)(
    'scopes %s queries to the caller organizationId parameter',
    (source) => {
      const catalog = SOURCE_CATALOG[source];
      const sql = buildDynamicQuery(
        ORG,
        baseDto({
          source,
          groupBy: catalog.defaultGroupBy,
          metrics: [...catalog.defaultMetrics],
        }),
      );
      const { text, values } = sqlFingerprint(sql);
      expect(text).toContain('organization_id');
      expect(values).toContain(ORG);
      expect(values).not.toContain(OTHER);
      expect(text).not.toContain(ORG);
    },
  );

  it('never interpolates filter text into SQL identifiers', () => {
    const payload = "Víveres'; DROP TABLE sales;--";
    const sql = buildDynamicQuery(
      ORG,
      baseDto({
        filters: [{ field: 'category', operator: 'eq', value: payload }],
      }),
    );
    const { text, values } = sqlFingerprint(sql);
    expect(text).not.toContain(payload);
    expect(text).not.toContain('DROP TABLE');
    expect(values).toContain(payload);
  });

  it('parameterizes contains filters with wildcards as a single value', () => {
    const sql = buildDynamicQuery(
      ORG,
      baseDto({
        filters: [{ field: 'customer', operator: 'contains', value: 'Juan' }],
      }),
    );
    const { text, values } = sqlFingerprint(sql);
    expect(text).toContain('ILIKE');
    expect(values).toContain('%Juan%');
    expect(text).not.toContain('%Juan%');
  });

  it('keeps sales operational status excluding ANNULLED', () => {
    const sql = buildDynamicQuery(ORG, baseDto());
    const { text } = sqlFingerprint(sql);
    expect(text).toContain("s.status IN ('DRAFT', 'ISSUED')");
    expect(text).not.toContain('ANNULLED');
  });

  it('aggregates sales withholding_amount in grouped header and line-level queries', () => {
    const headerSql = buildDynamicQuery(
      ORG,
      baseDto({ groupBy: 'day', metrics: ['withholding'] }),
    );
    const lineSql = buildDynamicQuery(
      ORG,
      baseDto({ groupBy: 'category', metrics: ['withholding'] }),
    );
    const header = sqlFingerprint(headerSql).text;
    const line = sqlFingerprint(lineSql).text;

    expect(SOURCE_CATALOG.sales.metrics).toContain('withholding');
    expect(header).toContain('withholding_amount');
    expect(header).toContain('COALESCE(SUM(');
    expect(line).toContain('withholding_amount');
    expect(line).toContain('COALESCE(SUM(');
  });

  it('C1: lines CTE does not force SUM(tax_amount) to 0', () => {
    const sql = buildDynamicQuery(ORG, baseDto({ groupBy: 'day' }));
    const { text } = sqlFingerprint(sql);
    expect(text).toContain('SUM(sd.tax_amount) AS tax_ves');
    expect(text).not.toContain('COALESCE(SUM(sd.tax_amount), 0) AS tax_ves');
    expect(text).toContain('COALESCE(lines.tax_ves, s.total_tax)');
  });

  it('C8: COGS uses sale-time unit_cost_usd before live base_cost', () => {
    const sql = buildDynamicQuery(ORG, baseDto({ groupBy: 'product' }));
    const { text } = sqlFingerprint(sql);
    expect(text).toContain('COALESCE(sd.unit_cost_usd, p.base_cost, 0)');
  });

  it('C9: inventory cost_ves uses base_cost × BCV, not retail price', () => {
    const sql = buildDynamicQuery(
      ORG,
      baseDto({
        source: 'inventory',
        groupBy: 'product',
        metrics: ['cost'],
      }),
    );
    const { text } = sqlFingerprint(sql);
    expect(text).toContain(
      'COALESCE(p.base_cost, 0) * COALESCE(bcv.rate_bcv_usd, 0) * p.total_existence',
    );
    expect(text).not.toContain(
      'COALESCE(SUM(COALESCE(p.price, 0) * p.total_existence), 0) AS cost_ves',
    );
  });
});
