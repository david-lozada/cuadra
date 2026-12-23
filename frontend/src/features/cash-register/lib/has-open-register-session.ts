export function hasOpenRegisterSession<T extends { id?: string | null }>(
  session: T | null | undefined,
): session is T & { id: string } {
  return Boolean(session?.id);
}
