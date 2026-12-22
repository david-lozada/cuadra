'use client';

import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DangerZoneProps {
  title: string;
  description: string;
  actionLabel: string;
  onDelete: () => void;
  disabled?: boolean;
}

export function DangerZone({
  title,
  description,
  actionLabel,
  onDelete,
  disabled,
}: DangerZoneProps) {
  return (
    <div className="flex items-center gap-3 rounded-[9px] border border-destructive/30 bg-destructive/[0.04] px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="text-[12.5px] font-semibold text-destructive">{title}</div>
        <div className="mt-0.5 text-[11.5px] text-muted-foreground">{description}</div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-[26px] shrink-0 rounded-[7px] border-destructive/35 bg-destructive/[0.06] px-2 text-[11.5px] text-destructive hover:bg-destructive/10 hover:text-destructive"
        onClick={onDelete}
        disabled={disabled}
      >
        <Trash2 className="h-3 w-3" />
        {actionLabel}
      </Button>
    </div>
  );
}
