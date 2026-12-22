'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Mail, Plus, Search, ShieldCheck } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { RoleGuard } from '@/components/ui/role-guard';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { useUsers } from '@/features/users/hooks/use-users';
import { userService } from '@/features/users/services/user.service';
import type { CreateUserRequest, User } from '@/features/users/models/user.model';
import { AccessTabs } from '@/features/users/components/access-tabs';
import { UserFormDialog, type UserFormState } from '@/features/users/components/user-form-dialog';
import { UserRoleCards } from '@/features/users/components/user-role-cards';
import { UsersTable } from '@/features/users/components/users-table';
import { InviteUserDialog } from '@/features/users/components/invite-user-dialog';
import { OrgInvitesPanel } from '@/features/users/components/org-invites-panel';
import { companyService } from '@/features/companies/services/company.service';
import type { CompanyOption } from '@/features/users/components/company-multi-select';
import { orgInviteService } from '@/features/users/services/org-invite.service';
import type { OrgInvite } from '@/features/users/models/org-invite.model';
import { countUsersByRole, mergeRolesWithUsers, userFullName } from '@/features/users/lib/user-display';
import { roleDisplayName } from '@/features/users/lib/role-scope';
import { useRoles } from '@/features/roles/hooks/use-roles';
import { useI18n } from '@/i18n';
import { useAuth } from '@/providers/auth-provider';
import { canAssignRole, hasMinLevel, isMasterRole } from '@/lib/auth/roles';
import { sileo } from 'sileo';

const PAGE_SIZE = 10;
const EMPTY_FORM: UserFormState = {
  firstName: '',
  lastName: '',
  userName: '',
  password: '',
  email: '',
  idRole: '',
  isActive: true,
  companyIds: [],
};

type StatusFilter = 'all' | 'active' | 'inactive';

export default function UsersPage() {
  const { items: usersData, isLoading: loading, create, update, remove } = useUsers();
  const { items: rolesData } = useRoles();
  const { t, tp } = useI18n();
  const { user: currentUser, effectiveRoleSlug, currentOrg, systemRoleSlug } = useAuth();
  const queryClient = useQueryClient();
  const canEdit = hasMinLevel(effectiveRoleSlug, 60);
  const canDelete = hasMinLevel(effectiveRoleSlug, 80);
  const canPermanentDelete = isMasterRole(systemRoleSlug);
  const canAssignCompanies = hasMinLevel(effectiveRoleSlug, 60);
  const permanentDelete = useMutation({
    mutationFn: (id: string) => userService.permanentDelete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });

  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [permanentDeleteOpen, setPermanentDeleteOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [focusPassword, setFocusPassword] = useState(false);
  const [formData, setFormData] = useState<UserFormState>(EMPTY_FORM);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<User | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [roleFilter, setRoleFilter] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [section, setSection] = useState<'members' | 'invites'>('members');
  const [invites, setInvites] = useState<OrgInvite[]>([]);
  const [invitesLoading, setInvitesLoading] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<OrgInvite | null>(null);
  const [assignableCompanies, setAssignableCompanies] = useState<CompanyOption[]>([]);

  const roles = useMemo(() => mergeRolesWithUsers(rolesData, usersData), [rolesData, usersData]);
  const assignableRoles = roles.filter((role) => canAssignRole(effectiveRoleSlug, role.slug));
  const counts = useMemo(() => countUsersByRole(usersData), [usersData]);
  const activeCount = usersData.filter((user) => user.isActive).length;
  const inactiveCount = usersData.length - activeCount;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return usersData.filter((user) => {
      if (statusFilter === 'active' && !user.isActive) return false;
      if (statusFilter === 'inactive' && user.isActive) return false;
      if (roleFilter && (user.role?.id ?? user.idRole) !== roleFilter) return false;
      if (!q) return true;
      const haystack = `${user.firstName} ${user.lastName} ${user.userName} ${user.email ?? ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [usersData, search, statusFilter, roleFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, roleFilter]);

  const loadInvites = async () => {
    if (!canEdit) return;
    setInvitesLoading(true);
    try {
      setInvites(await orgInviteService.list());
    } catch (err) {
      setError(userFacingApiError(err, t('users.error.load')));
    } finally {
      setInvitesLoading(false);
    }
  };

  useEffect(() => {
    if (section === 'invites') void loadInvites();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, canEdit]);

  useEffect(() => {
    if (!canAssignCompanies) return;
    void companyService
      .getMine()
      .then((rows) =>
        setAssignableCompanies(rows.map((row) => ({ id: row.id, name: row.name }))),
      )
      .catch(() => setAssignableCompanies([]));
  }, [canAssignCompanies]);

  const openCreate = () => {
    setSelectedUser(null);
    setFocusPassword(false);
    setError('');
    setFormData({
      ...EMPTY_FORM,
      idRole: assignableRoles[assignableRoles.length - 1]?.id ?? '',
      companyIds: assignableCompanies.map((company) => company.id),
    });
    setFormOpen(true);
  };

  const openEdit = (user: User, password = false) => {
    setSelectedUser(user);
    setHighlightedId(user.id);
    setFocusPassword(password);
    setError('');
    setFormData({
      firstName: user.firstName,
      lastName: user.lastName,
      userName: user.userName,
      password: '',
      email: user.email ?? '',
      idRole: user.idRole,
      isActive: user.isActive,
      companyIds: (user.companies ?? []).map((company) => company.id),
    });
    setFormOpen(true);
  };

  const handleSave = () => {
    setError('');
    if (!formData.firstName.trim() || !formData.lastName.trim() || !formData.userName.trim() || !formData.idRole) {
      setError(t('users.error.required'));
      return;
    }
    if (!selectedUser && !formData.password) {
      setError(t('users.error.passwordRequired'));
      return;
    }
    if (!selectedUser && !formData.email.trim()) {
      setError(t('users.error.required'));
      return;
    }
    const selectedRole = roles.find((role) => role.id === formData.idRole);
    if (
      selectedRole?.slug !== 'executive' &&
      assignableCompanies.length > 0 &&
      (formData.companyIds ?? []).length === 0
    ) {
      setError(t('users.error.companiesRequired'));
      return;
    }

    const isEdit = !!selectedUser;
    if (isEdit) {
      update.mutate(
        {
          id: selectedUser.id,
          data: {
            firstName: formData.firstName,
            lastName: formData.lastName,
            email: formData.email || undefined,
            idRole: formData.idRole,
            isActive: formData.isActive,
            ...(selectedRole?.slug !== 'executive'
              ? { companyIds: formData.companyIds ?? [] }
              : {}),
            ...(formData.password ? { password: formData.password } : {}),
          },
        },
        {
          onSuccess: () => {
            sileo.success({ description: t('users.updated') });
            setFormOpen(false);
          },
          onError: (err) => {
            setError(userFacingApiError(err, t('users.error.save')));
          },
        },
      );
      return;
    }

    const payload: CreateUserRequest = {
      firstName: formData.firstName,
      lastName: formData.lastName,
      userName: formData.userName,
      password: formData.password,
      email: formData.email,
      idRole: formData.idRole,
      isActive: formData.isActive ?? true,
      ...(selectedRole?.slug !== 'executive'
        ? { companyIds: formData.companyIds ?? [] }
        : {}),
    };
    create.mutate(payload, {
      onSuccess: () => {
        sileo.success({ description: t('users.created') });
        setFormOpen(false);
      },
      onError: (err) => {
        setError(userFacingApiError(err, t('users.error.save')));
      },
    });
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setDeleteOpen(false);
    setDeleteTarget(null);
    setFormOpen(false);
    remove.mutate(targetId, {
      onSuccess: () => sileo.success({ description: t('users.deleted') }),
      onError: (err) => {
        setError(userFacingApiError(err, t('users.error.delete')));
        setDeleteOpen(true);
      },
    });
  };

  const openPermanentDelete = (user: User) => {
    if (user.id === currentUser?.id) return;
    setPermanentDeleteTarget(user);
    setPermanentDeleteOpen(true);
    setError('');
  };

  const handlePermanentDelete = () => {
    if (!permanentDeleteTarget) return;
    const targetId = permanentDeleteTarget.id;
    permanentDelete.mutate(targetId, {
      onSuccess: () => {
        sileo.success({ description: t('users.permanentlyDeleted') });
        setPermanentDeleteOpen(false);
        setPermanentDeleteTarget(null);
        setFormOpen(false);
      },
      onError: (err) => {
        setError(userFacingApiError(err, t('users.error.permanentDelete')));
        setPermanentDeleteOpen(false);
        setPermanentDeleteTarget(null);
      },
    });
  };

  const orgName = currentOrg?.name ?? t('users.orgFallback');

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-heading text-[21px] font-bold tracking-tight">{t('users.title')}</p>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">
            {tp('users.subtitle', { org: orgName })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AccessTabs />
          <RoleGuard minLevel={60}>
            <Button
              variant="outline"
              onClick={() => setInviteOpen(true)}
              className="h-8 rounded-lg px-3 text-[12.5px]"
            >
              <Mail className="h-3.5 w-3.5" />
              {t('users.invite')}
            </Button>
            <Button onClick={openCreate} className="h-8 rounded-lg px-3 text-[12.5px]">
              <Plus className="h-3.5 w-3.5" />
              {t('users.new')}
            </Button>
          </RoleGuard>
        </div>
      </div>

      {canEdit && (
        <div className="mb-3 inline-flex rounded-lg border border-border bg-background p-0.5">
          <button
            type="button"
            onClick={() => setSection('members')}
            className={`rounded-md px-3 py-1 text-xs font-medium ${
              section === 'members' ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground'
            }`}
          >
            {t('users.membersTab')}
          </button>
          <button
            type="button"
            onClick={() => setSection('invites')}
            className={`rounded-md px-3 py-1 text-xs font-medium ${
              section === 'invites' ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground'
            }`}
          >
            {t('users.invitesTab')}
          </button>
        </div>
      )}

      {section === 'members' && (
      <UserRoleCards
        roles={roles}
        counts={counts}
        selectedRoleId={roleFilter}
        onSelect={setRoleFilter}
      />
      )}

      {section === 'members' && (
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-[290px]">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('users.searchPlaceholder')}
            className="h-[34px] rounded-lg bg-card pl-8 text-[12.5px]"
          />
        </div>
        <FilterChip active={statusFilter === 'all'} onClick={() => setStatusFilter('all')} label={t('users.filter.all')} count={usersData.length} />
        <FilterChip active={statusFilter === 'active'} onClick={() => setStatusFilter('active')} label={t('users.filter.active')} count={activeCount} />
        <FilterChip active={statusFilter === 'inactive'} onClick={() => setStatusFilter('inactive')} label={t('users.filter.inactive')} count={inactiveCount} />
        <div className="ml-auto">
          <Select value={roleFilter ?? 'all'} onValueChange={(value) => setRoleFilter(value === 'all' ? null : value)}>
            <SelectTrigger className="h-[30px] rounded-lg border border-border bg-card px-2.5 text-xs" aria-label={t('users.field.role')}>
              <ShieldCheck className="h-3.5 w-3.5" />
              <SelectValue placeholder={t('users.roleAll')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('users.roleAll')}</SelectItem>
              {roles.map((role) => (
                <SelectItem key={role.id} value={role.id}>
                  {roleDisplayName(role, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      )}

      {error && !formOpen && (
        <Alert variant="destructive" className="mb-3">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {section === 'invites' ? (
        <OrgInvitesPanel
          invites={invites}
          loading={invitesLoading}
          actorRole={effectiveRoleSlug}
          onCopy={async (invite) => {
            try {
              await navigator.clipboard.writeText(invite.inviteUrl);
              sileo.success({ description: t('users.linkCopied') });
            } catch {
              sileo.error({ description: t('users.error.save') });
            }
          }}
          onResend={async (invite) => {
            try {
              await orgInviteService.resend(invite.id);
              sileo.success({ description: t('users.inviteResent') });
              await loadInvites();
            } catch (err) {
              setError(userFacingApiError(err, t('users.error.save')));
            }
          }}
          onRevoke={(invite) => setRevokeTarget(invite)}
        />
      ) : (
      <UsersTable
        users={pageRows}
        loading={loading}
        selectedId={highlightedId}
        canEdit={canEdit}
        canDelete={canDelete}
        canPermanentDelete={canPermanentDelete}
        currentUserId={currentUser?.id}
        actorRoleSlug={effectiveRoleSlug}
        page={currentPage}
        pageSize={PAGE_SIZE}
        total={filtered.length}
        onPageChange={setPage}
        onSelect={(user) => setHighlightedId(user.id)}
        onEdit={(user) => openEdit(user)}
        onResetPassword={(user) => openEdit(user, true)}
        onRemove={(user) => {
          setDeleteTarget(user);
          setDeleteOpen(true);
        }}
        onPermanentDelete={openPermanentDelete}
      />
      )}

      <InviteUserDialog
        open={inviteOpen}
        roles={assignableRoles}
        companies={assignableCompanies}
        onClose={() => setInviteOpen(false)}
        onCreated={() => {
          void loadInvites();
        }}
      />

      <UserFormDialog
        open={formOpen}
        user={selectedUser}
        formData={formData}
        roles={assignableRoles}
        companies={assignableCompanies}
        error={error}
        saving={create.isPending || update.isPending}
        canRemove={canDelete}
        canPermanentDelete={canPermanentDelete && selectedUser?.id !== currentUser?.id}
        focusPassword={focusPassword}
        onChange={setFormData}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
        onRemove={() => {
          if (!selectedUser) return;
          setDeleteTarget(selectedUser);
          setDeleteOpen(true);
        }}
        onPermanentDelete={() => {
          if (!selectedUser) return;
          openPermanentDelete(selectedUser);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={t('users.delete')}
        message={tp('users.deleteConfirm', { name: deleteTarget ? userFullName(deleteTarget) : '' })}
        confirmLabel={t('users.removeAction')}
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteOpen(false);
          setDeleteTarget(null);
        }}
        loading={remove.isPending}
      />

      <ConfirmDialog
        open={permanentDeleteOpen}
        title={t('users.permanentDelete')}
        message={tp('users.permanentDeleteConfirm', {
          name: permanentDeleteTarget ? userFullName(permanentDeleteTarget) : '',
        })}
        confirmLabel={t('users.permanentDelete')}
        onConfirm={handlePermanentDelete}
        onCancel={() => {
          setPermanentDeleteOpen(false);
          setPermanentDeleteTarget(null);
        }}
        loading={permanentDelete.isPending}
      />

      <ConfirmDialog
        open={!!revokeTarget}
        title={t('users.revokeInvite')}
        message={tp('users.revokeInviteConfirm', { email: revokeTarget?.email ?? '' })}
        confirmLabel={t('users.revokeInvite')}
        onConfirm={async () => {
          if (!revokeTarget) return;
          try {
            await orgInviteService.revoke(revokeTarget.id);
            sileo.success({ description: t('users.inviteRevoked') });
            setRevokeTarget(null);
            await loadInvites();
          } catch (err) {
            setError(userFacingApiError(err, t('users.error.save')));
            setRevokeTarget(null);
          }
        }}
        onCancel={() => setRevokeTarget(null)}
      />
    </div>
  );
}

function FilterChip({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-[30px] items-center gap-1.5 rounded-full border px-2.5 text-[12.5px] ${
        active
          ? 'border-primary/55 bg-primary/10 font-semibold text-primary'
          : 'border-border bg-card font-medium text-muted-foreground'
      }`}
    >
      {label}
      <b className="text-[10.5px] font-semibold tabular-nums">{count}</b>
    </button>
  );
}
