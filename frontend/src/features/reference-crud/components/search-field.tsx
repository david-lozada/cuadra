'use client';

import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { SearchShortcutHint } from '@/components/ui/search-shortcut-hint';

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

export function SearchField({ value, onChange, placeholder }: SearchFieldProps) {
  return (
    <div className="relative w-full sm:w-[290px]">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input
        className="h-[34px] rounded-lg border-border bg-card pl-9 pr-9 text-[12.5px]"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        data-table-search=""
      />
      {!value ? <SearchShortcutHint /> : null}
    </div>
  );
}
