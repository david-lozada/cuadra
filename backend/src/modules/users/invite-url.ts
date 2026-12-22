export function buildInviteUrl(code: string): string {
  const frontendUrl = (
    process.env.FRONTEND_URL ?? 'http://localhost:3000'
  ).replace(/\/$/, '');
  return `${frontendUrl}/invite/?code=${encodeURIComponent(code)}`;
}

export function inviteExpiryDate(): Date {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
}
