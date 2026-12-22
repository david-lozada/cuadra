'use client';

import type { ReactNode } from 'react';
import { Label } from '@/components/ui/label';

interface FieldProps {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}

export function Field({ label, hint, htmlFor, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="flex justify-between text-[11.5px] font-medium text-muted-foreground">
        <span>{label}</span>
        {hint && <em className="font-normal not-italic text-[#6b7886]">{hint}</em>}
      </Label>
      {children}
    </div>
  );
}
