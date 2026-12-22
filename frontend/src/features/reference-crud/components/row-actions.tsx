'use client';

import { MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';

interface RowActionsProps {
  editLabel: string;
  deleteLabel: string;
  moreLabel: string;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function RowActions({
  editLabel,
  deleteLabel,
  moreLabel,
  onEdit,
  onDelete,
}: RowActionsProps) {
  if (!onEdit && !onDelete) return null;

  return (
    <div className="flex items-center justify-end gap-1 text-muted-foreground">
      {onEdit && (
        <TableActionTooltip label={editLabel}>
          <button
            type="button"
            onClick={onEdit}
            className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-elevated hover:text-foreground"
            aria-label={editLabel}
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        </TableActionTooltip>
      )}
      {onDelete && (
        <TableActionTooltip label={deleteLabel}>
          <button
            type="button"
            onClick={onDelete}
            className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-elevated hover:text-foreground"
            aria-label={deleteLabel}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </TableActionTooltip>
      )}
      {(onEdit || onDelete) && (
        <DropdownMenu>
          <TableActionTooltip label={moreLabel}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="grid h-[26px] w-[26px] place-items-center rounded-md hover:bg-elevated hover:text-foreground"
                aria-label={moreLabel}
              >
                <MoreHorizontal className="h-3.5 w-3.5" />
              </button>
            </DropdownMenuTrigger>
          </TableActionTooltip>
          <DropdownMenuContent align="end">
            {onEdit && <DropdownMenuItem onClick={onEdit}>{editLabel}</DropdownMenuItem>}
            {onDelete && (
              <DropdownMenuItem variant="destructive" onClick={onDelete}>
                {deleteLabel}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
