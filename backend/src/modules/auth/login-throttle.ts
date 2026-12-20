/** Production login limit. Jest raises it so suites can call login freely. */
export const LOGIN_THROTTLE_TTL_MS = 60_000;

export function loginThrottleLimit(
  nodeEnv: string | undefined = process.env.NODE_ENV,
): number {
  return nodeEnv === 'test' ? 100 : 5;
}
