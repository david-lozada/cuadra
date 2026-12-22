'use client';

import * as React from 'react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

type TableActionTooltipProps = {
  label: string;
  children: React.ReactElement<{ disabled?: boolean; 'aria-label'?: string }>;
  side?: React.ComponentProps<typeof TooltipContent>['side'];
};

function isDisabledElement(element: React.ReactElement<{ disabled?: boolean }>): boolean {
  return Boolean(element.props.disabled);
}

/**
 * Wraps an icon-only table action so hover and keyboard focus show a design-system tooltip.
 * Disabled triggers are wrapped in a span because Radix TooltipTrigger swallows pointer
 * events on a disabled button.
 */
export function TableActionTooltip({ label, children, side = 'top' }: TableActionTooltipProps) {
  const child = React.cloneElement(children, {
    'aria-label': children.props['aria-label'] ?? label,
  });
  const disabled = isDisabledElement(children);
  const trigger = disabled ? (
    <span className="inline-flex" tabIndex={0}>
      {child}
    </span>
  ) : (
    child
  );

  return (
    <Tooltip>
      <TooltipTrigger asChild>{trigger}</TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}
