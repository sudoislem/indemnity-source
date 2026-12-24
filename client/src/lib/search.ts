export function normalizeSearch(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .toLowerCase()
    .trim();
}

export function autocompleteFilter({ options, search }: { options: readonly any[]; search: string }): any[] {
  const query = normalizeSearch(search);
  if (!query) {
    return [...options];
  }
  return options.filter((option) => {
    const text = typeof option === 'string'
      ? option
      : String(option?.value ?? option?.label ?? '');
    return normalizeSearch(text).includes(query);
  });
}
