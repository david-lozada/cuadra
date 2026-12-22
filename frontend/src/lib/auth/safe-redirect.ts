/** Allow only same-origin relative paths (blocks open redirects). */
export function safeInternalRedirect(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  if (trimmed.includes('\\')) return null;
  return trimmed;
}
