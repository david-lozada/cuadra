'use client';

import { monthLabel, type CashflowMonth } from '../lib/aging';

interface CashflowChartProps {
  months: CashflowMonth[];
  locale: string;
  emptyLabel: string;
  showPaid?: boolean;
}

export function CashflowChart({ months, locale, emptyLabel, showPaid = true }: CashflowChartProps) {
  const maxValue = Math.max(
    1,
    ...months.flatMap((month) => (showPaid ? [month.collected, month.paid] : [month.collected])),
  );
  const hasValues = months.some((month) => month.collected > 0 || (showPaid && month.paid > 0));
  const width = 560;
  const height = 150;
  const baseline = 128;
  const plotTop = 8;
  const plotHeight = baseline - plotTop;
  const groupWidth = months.length > 0 ? width / months.length : width;

  if (months.length === 0) {
    return (
      <div className="flex h-[150px] items-center justify-center text-sm text-muted-foreground">
        {emptyLabel}
      </div>
    );
  }

  return (
    <svg
      width="100%"
      height="150"
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="block"
      role="img"
    >
      {[8, 38, 68, 98, 128].map((y) => (
        <line
          key={y}
          x1="0"
          x2={width}
          y1={y}
          y2={y}
          stroke="#2e3843"
          strokeDasharray="2 5"
        />
      ))}
      {!hasValues && (
        <text x={width / 2} y="70" textAnchor="middle" fill="#93a1ae" fontSize="12" fontFamily="Inter, sans-serif">
          {emptyLabel}
        </text>
      )}
      {months.map((month, index) => {
        const groupX = index * groupWidth;
        const collectedH = (month.collected / maxValue) * plotHeight;
        const paidH = (month.paid / maxValue) * plotHeight;
        const barW = 18;
        const collectedX = showPaid ? groupX + groupWidth / 2 - barW - 3 : groupX + groupWidth / 2 - barW / 2;
        const paidX = groupX + groupWidth / 2 + 3;
        const isLast = index === months.length - 1;
        return (
          <g key={month.key}>
            <rect
              x={collectedX}
              y={baseline - collectedH}
              width={barW}
              height={Math.max(collectedH, month.collected > 0 ? 2 : 0)}
              rx="4"
              fill="#5eead4"
              opacity={isLast ? 1 : 0.78}
            />
            {showPaid ? (
              <rect
                x={paidX}
                y={baseline - paidH}
                width={barW}
                height={Math.max(paidH, month.paid > 0 ? 2 : 0)}
                rx="4"
                fill="#7dd3fc"
                opacity={isLast ? 0.85 : 0.55}
              />
            ) : null}
            <text
              x={groupX + groupWidth / 2}
              y="144"
              textAnchor="middle"
              fill="#7d8b99"
              fontSize="11"
              fontFamily="Inter, sans-serif"
            >
              {monthLabel(month.key, locale)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
