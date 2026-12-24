import { request } from '@playwright/test';
import { teardownRoles } from './fixtures/roles';

export default async function globalTeardown() {
  const api = await request.newContext();
  try {
    await teardownRoles(api);
  } catch {
    // Teardown is best-effort when the API is already stopped.
  } finally {
    await api.dispose();
  }
}
