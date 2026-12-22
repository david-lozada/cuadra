export interface CommandItem {
  id: string;
  label: string;
  href: string;
  group: 'modules' | 'actions' | 'results';
  keywords?: string[];
}

export function filterCommandItems(query: string, items: CommandItem[]): CommandItem[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return items;
  return items.filter((item) => {
    const haystack = [item.label, ...(item.keywords ?? [])].join(' ').toLowerCase();
    return haystack.includes(needle);
  });
}
