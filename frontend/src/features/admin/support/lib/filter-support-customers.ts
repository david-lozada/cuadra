import { AdminUser } from '@/features/admin/users/models/admin-user.model';

export function customerDisplayName(user: Pick<AdminUser, 'firstName' | 'lastName'>): string {
  return `${user.firstName} ${user.lastName}`.trim();
}

export function filterSupportCustomers(users: AdminUser[], query: string): AdminUser[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return users;
  return users.filter((user) => {
    const haystack = `${user.firstName} ${user.lastName} ${user.email} ${user.userName}`.toLowerCase();
    return haystack.includes(needle);
  });
}
