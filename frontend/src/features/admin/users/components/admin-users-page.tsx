'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, KeyRound, Pencil, Plus, Shield, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { TableActionTooltip } from '@/components/ui/table-action-tooltip';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { DataTable, Column } from '@/components/ui/data-table';
import { SlideForm } from '@/components/ui/slide-form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAdminUsers } from '@/features/admin/users/hooks/use-admin-users';
import { AdminUser, CreateAdminUserRequest, UpdateAdminUserRequest } from '@/features/admin/users/models/admin-user.model';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { Role } from '@/features/roles/models/role.model';
import apiClient from '@/lib/api/api-client';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { useAuth } from '@/providers/auth-provider';
import { canAssignRole, canManageAdminUser, isMasterRole } from '@/lib/auth/roles';
import { supportAccessService } from '@/features/support-access/services/support-access.service';
import { ActiveSupportGrant } from '@/features/support-access/models/support-access.model';
import { ImpersonateUserButton } from './impersonate-user-button';
import { adminUsersService } from '@/features/admin/users/services/admin-users.service';

export default function AdminUsersPage() {
  const [filterStatus, setFilterStatus] = useState('active');
  const [filterOrg, setFilterOrg] = useState('all');
  const { items: usersData, isLoading: loading, create, update, remove } = useAdminUsers(
    filterStatus,
    filterOrg === 'all' ? undefined : filterOrg,
  );
  const { t, tp } = useI18n();
  const { systemRoleSlug, user: currentUser } = useAuth();
  const isMaster = isMasterRole(systemRoleSlug);
  const [grants, setGrants] = useState<ActiveSupportGrant[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<AdminUser | null>(null);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState<AdminUser | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
  const [resetLoading, setResetLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [orgs, setOrgs] = useState<{ id: string; name: string }[]>([]);
  const [createData, setCreateData] = useState<CreateAdminUserRequest>({
    firstName: '',
    lastName: '',
    userName: '',
    email: '',
    idRole: '',
    password: '',
    isActive: true,
    organizationId: undefined,
    orgRoleId: undefined,
  });
  const [editData, setEditData] = useState<UpdateAdminUserRequest>({
    isActive: true,
    roleId: undefined,
  });
  const [error, setError] = useState('');
  const assignableRoles = roles.filter((r) => canAssignRole(systemRoleSlug, r.slug));
  const assignableOrgRoles = assignableRoles.filter((r) => r.type !== 'system');
  const memberSystemRoleId = roles.find((r) => r.slug === 'employee')?.id ?? '';
  const queryClient = useQueryClient();
  const invalidateAdminUsers = () => {
    void queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
  };

  useEffect(() => {
    apiClient
      .get('/admin/roles')
      .then((r) => setRoles(r.data.data || []))
      .catch((err) => { setError(userFacingApiError(err, t('admin.users.error.load'))); });
    apiClient
      .get('/admin/orgs?isActive=all')
      .then((r) => setOrgs(r.data.data || []))
      .catch((err) => { setError(userFacingApiError(err, t('admin.users.error.load'))); });
    supportAccessService
      .listActiveGrants()
      .then(setGrants)
      .catch((err) => { setError(userFacingApiError(err, t('admin.users.error.load'))); });
  }, [t]);

  const grantForUser = (userId: string) =>
    grants.find((grant) => grant.userId === userId);

  const columns: Column<AdminUser>[] = [
    { field: 'name', render: (row) => `${row.firstName} ${row.lastName}`.trim(), headerName: t('admin.users.field.name') },
    { field: 'email', headerName: t('admin.users.field.email') },
    {
      field: 'role', render: (row) => {
        const isSystem = row.role?.type === 'system';
        return (
          <span className="flex items-center gap-1.5">
            {isSystem ? <Shield className="h-3.5 w-3.5 text-primary" /> : <Users className="h-3.5 w-3.5 text-muted-foreground" />}
            <span>{row.role?.slug ?? '—'}</span>
            {isSystem && <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4">{t('admin.users.badge.system')}</Badge>}
          </span>
        );
      },
      headerName: t('admin.users.field.role'),
    },
    {
      field: 'isActive',
      render: (row) =>
        row.archivedAt ? (
          <Badge variant="outline">{t('admin.users.badge.archived')}</Badge>
        ) : row.isActive ? (
          t('common.yes')
        ) : (
          t('common.no')
        ),
      headerName: t('admin.users.field.status'),
    },
    { field: 'orgCount', render: (row) => {
      const orgs = row.organizations?.map((o) => o.organization.name).join(', ') ?? '';
      return orgs || '0';
    }, headerName: t('admin.users.field.orgCount') },
    {
      field: 'supportAccess',
      headerName: t('admin.users.badge.supportAuthorized'),
      render: (row) =>
        grantForUser(row.id) ? (
          <Badge variant="warning">{t('admin.users.badge.supportAuthorized')}</Badge>
        ) : (
          '—'
        ),
    },
    {
      field: 'rowActions',
      headerName: '',
      mobile: 'action',
      render: (row) => {
        const grant = grantForUser(row.id);
        const blockedTarget =
          row.id === currentUser?.id ||
          row.role?.slug === 'master' ||
          (systemRoleSlug === 'admin' && row.role?.slug === 'admin');
        const canEdit = canManageAdminUser(systemRoleSlug, row.role?.slug);
        const isArchived = Boolean(row.archivedAt);
        const canArchive = canEdit && !blockedTarget && !isArchived;
        const canRestore = canEdit && isArchived;
        const canPermanentlyDelete =
          isMaster && row.id !== currentUser?.id && isArchived;
        return (
          <div className="flex items-center justify-end gap-1">
            {!blockedTarget && !isArchived && (
              <ImpersonateUserButton
                user={row}
                grant={grant}
                onError={setError}
              />
            )}
            {canEdit && !isArchived && (
              <TableActionTooltip label={t('admin.users.resetPassword')}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setResetTarget(row);
                    setResetOpen(true);
                    setError('');
                  }}
                  aria-label={t('admin.users.resetPassword')}
                >
                  <KeyRound className="h-4 w-4" />
                </Button>
              </TableActionTooltip>
            )}
            {canEdit && !isArchived && (
              <TableActionTooltip label={t('common.edit')}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => openEdit(row)}
                  aria-label={t('common.edit')}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              </TableActionTooltip>
            )}
            {canArchive && (
              <TableActionTooltip label={t('admin.users.archive')}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setArchiveTarget(row);
                    setArchiveOpen(true);
                    setError('');
                  }}
                  aria-label={t('admin.users.archive')}
                >
                  <Archive className="h-4 w-4" />
                </Button>
              </TableActionTooltip>
            )}
            {canRestore && (
              <TableActionTooltip label={t('admin.users.restore')}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setRestoreTarget(row);
                    setRestoreOpen(true);
                    setError('');
                  }}
                  aria-label={t('admin.users.restore')}
                >
                  <ArchiveRestore className="h-4 w-4" />
                </Button>
              </TableActionTooltip>
            )}
            {canPermanentlyDelete && (
              <TableActionTooltip label={t('admin.users.permanentDelete')}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setDeleteTarget(row);
                    setDeleteOpen(true);
                    setError('');
                  }}
                  aria-label={t('admin.users.permanentDelete')}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </TableActionTooltip>
            )}
          </div>
        );
      },
    },
  ];

  const openCreate = () => {
    setSelectedUser(null);
    setError('');
    setCreateData({ firstName: '', lastName: '', userName: '', email: '', idRole: '', password: '', isActive: true, organizationId: undefined, orgRoleId: undefined });
    setFormOpen(true);
  };

  const openEdit = (user: AdminUser) => {
    setSelectedUser(user);
    setError('');
    setEditData({ isActive: user.isActive, roleId: user.idRole });
    setFormOpen(true);
  };

  const handleResetPassword = async () => {
    if (!resetTarget) return;
    setError('');
    setResetLoading(true);
    try {
      await adminUsersService.resetPassword(resetTarget.id);
      setResetOpen(false);
      setResetTarget(null);
      sileo.success({ description: t('admin.users.resetPasswordSent') });
    } catch (err) {
      setError(userFacingApiError(err, t('admin.users.error.resetPassword')));
      setResetOpen(false);
      setResetTarget(null);
    } finally {
      setResetLoading(false);
    }
  };

  const archiveMutation = useMutation({
    mutationFn: (id: string) => adminUsersService.archive(id),
    onSuccess: () => {
      setArchiveOpen(false);
      setArchiveTarget(null);
      setFilterStatus('archived');
      sileo.success({ description: t('admin.users.archived') });
    },
    onError: (err) => {
      setError(userFacingApiError(err, t('admin.users.error.archive')));
      setArchiveOpen(false);
      setArchiveTarget(null);
    },
    onSettled: invalidateAdminUsers,
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => adminUsersService.restore(id),
    onSuccess: () => {
      setRestoreOpen(false);
      setRestoreTarget(null);
      setFilterStatus('active');
      sileo.success({ description: t('admin.users.restored') });
    },
    onError: (err) => {
      setError(userFacingApiError(err, t('admin.users.error.restore')));
      setRestoreOpen(false);
      setRestoreTarget(null);
    },
    onSettled: invalidateAdminUsers,
  });

  const handleArchive = () => {
    if (!archiveTarget) return;
    setError('');
    archiveMutation.mutate(archiveTarget.id);
  };

  const handleRestore = () => {
    if (!restoreTarget) return;
    setError('');
    restoreMutation.mutate(restoreTarget.id);
  };

  const handlePermanentDelete = () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setError('');
    remove.mutate(targetId, {
      onSuccess: () => {
        setDeleteOpen(false);
        setDeleteTarget(null);
        sileo.success({ description: t('admin.users.permanentlyDeleted') });
      },
      onError: (err) => {
        setError(userFacingApiError(err, t('admin.users.error.permanentDelete')));
        setDeleteOpen(false);
        setDeleteTarget(null);
      },
    });
  };

  const handleSave = () => {
    setError('');
    setFormOpen(false);
    if (selectedUser) {
      update.mutate(
        { id: selectedUser.id, data: editData },
        {
          onSuccess: () => sileo.success({ description: t('admin.users.updated') }),
          onError: (err) => { setError(userFacingApiError(err, t('admin.users.error.save'))); setFormOpen(true); },
        },
      );
    } else {
      create.mutate(
        {
          ...createData,
          idRole: createData.orgRoleId || createData.idRole || memberSystemRoleId,
        },
        {
          onSuccess: () => {
            setFilterOrg(createData.organizationId || 'all');
            setFilterStatus(createData.isActive === false ? 'inactive' : 'active');
            sileo.success({ description: t('admin.users.created') });
          },
          onError: (err) => { setError(userFacingApiError(err, t('admin.users.error.save'))); setFormOpen(true); },
        },
      );
    }
  };

  return (
    <SlideForm
      open={formOpen}
      title={selectedUser ? t('admin.users.edit') : t('admin.users.new')}
      onClose={() => setFormOpen(false)}
      panel={
        selectedUser ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Switch checked={editData.isActive ?? true} onCheckedChange={(c) => setEditData({ ...editData, isActive: c })} />
              <Label>{t('admin.users.field.isActive')}</Label>
            </div>
            {selectedUser.organizations && selectedUser.organizations.length > 0 && (
              <div className="space-y-1">
                <Label>{t('admin.users.field.orgsList')}</Label>
                <div className="flex flex-wrap gap-1">
                  {selectedUser.organizations.map((o) => (
                    <span key={o.organization.id} className="text-xs bg-muted px-2 py-1 rounded">
                      {o.organization.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <Button onClick={handleSave} disabled={update.isPending} className="w-full">
              {update.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('admin.users.field.firstName')}</Label>
              <Input value={createData.firstName} onChange={(e) => setCreateData({ ...createData, firstName: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.users.field.lastName')}</Label>
              <Input value={createData.lastName} onChange={(e) => setCreateData({ ...createData, lastName: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.users.field.userName')}</Label>
              <Input value={createData.userName} onChange={(e) => setCreateData({ ...createData, userName: e.target.value })} required />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.users.field.email')}</Label>
              <Input type="email" value={createData.email} onChange={(e) => setCreateData({ ...createData, email: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.users.field.password')}</Label>
              <Input type="password" value={createData.password} onChange={(e) => setCreateData({ ...createData, password: e.target.value })} required />
            </div>
            {!createData.organizationId && assignableOrgRoles.length > 0 && (
            <div className="space-y-2">
              <Label>{t('admin.users.field.role')}</Label>
              <Select
                value={createData.idRole || undefined}
                onValueChange={(v) => setCreateData({ ...createData, idRole: v })}
              >
                <SelectTrigger className="w-full"><SelectValue placeholder={t('admin.users.field.role')} /></SelectTrigger>
                <SelectContent>
                  {assignableOrgRoles.map((r) => (
                    <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            )}
            <div className="space-y-2">
              <Label>{t('admin.users.field.organization')}</Label>
              <Select
                value={createData.organizationId || undefined}
                onValueChange={(v) => setCreateData({ ...createData, organizationId: v || undefined, orgRoleId: v ? createData.orgRoleId : undefined })}
              >
                <SelectTrigger className="w-full"><SelectValue placeholder={t('common.none')} /></SelectTrigger>
                <SelectContent>
                  {orgs.map((o) => (
                    <SelectItem key={o.id} value={String(o.id)}>{o.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {createData.organizationId && (
              <div className="space-y-2">
                <Label>{t('admin.users.field.orgRole')}</Label>
                <Select
                  value={createData.orgRoleId || undefined}
                  onValueChange={(v) => setCreateData({ ...createData, orgRoleId: v || undefined })}
                >
                  <SelectTrigger className="w-full"><SelectValue placeholder={t('admin.users.field.orgRole')} /></SelectTrigger>
                  <SelectContent>
                    {assignableOrgRoles.map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Switch checked={createData.isActive ?? true} onCheckedChange={(c) => setCreateData({ ...createData, isActive: c })} />
              <Label>{t('admin.users.field.isActive')}</Label>
            </div>
            <Button onClick={handleSave} disabled={create.isPending} className="w-full">
              {create.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        )
      }
    >
      <div className="max-w-6xl mx-auto">
        <div className="mb-4">
          <p className="font-heading text-[21px] font-bold tracking-tight">{t('admin.users.title')}</p>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">{t('admin.users.subtitle')}</p>
        </div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={filterOrg} onValueChange={setFilterOrg}>
            <SelectTrigger className="w-56" aria-label={t('admin.users.filter.organization')}>
              <SelectValue placeholder={t('admin.users.filter.allOrgs')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('admin.users.filter.allOrgs')}</SelectItem>
              {orgs.map((o) => (
                <SelectItem key={o.id} value={String(o.id)}>{o.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-40" aria-label={t('admin.users.filter.status')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">{t('admin.users.filter.active')}</SelectItem>
              <SelectItem value="inactive">{t('admin.users.filter.inactive')}</SelectItem>
              <SelectItem value="archived">{t('admin.users.filter.archived')}</SelectItem>
              <SelectItem value="all">{t('admin.users.filter.all')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          {t('admin.users.new')}
        </Button>
      </div>

      {error && <Alert variant="destructive" className="mb-4"><AlertDescription>{error}</AlertDescription></Alert>}

      <DataTable
        columns={columns}
        rows={usersData}
        loading={loading}
        emptyMessage={t('admin.users.empty')}
      />
      </div>
      <ConfirmDialog
        open={archiveOpen}
        title={t('admin.users.archive')}
        message={tp('admin.users.archiveConfirm', {
          name: archiveTarget
            ? `${archiveTarget.firstName} ${archiveTarget.lastName}`.trim()
            : '',
        })}
        confirmLabel={t('admin.users.archive')}
        onConfirm={handleArchive}
        onCancel={() => {
          if (archiveMutation.isPending) return;
          setArchiveOpen(false);
          setArchiveTarget(null);
        }}
        loading={archiveMutation.isPending}
      />
      <ConfirmDialog
        open={restoreOpen}
        title={t('admin.users.restore')}
        message={tp('admin.users.restoreConfirm', {
          name: restoreTarget
            ? `${restoreTarget.firstName} ${restoreTarget.lastName}`.trim()
            : '',
        })}
        confirmLabel={t('admin.users.restore')}
        onConfirm={handleRestore}
        onCancel={() => {
          if (restoreMutation.isPending) return;
          setRestoreOpen(false);
          setRestoreTarget(null);
        }}
        loading={restoreMutation.isPending}
      />
      <ConfirmDialog
        open={deleteOpen}
        title={t('admin.users.permanentDelete')}
        message={tp('admin.users.permanentDeleteConfirm', {
          name: deleteTarget
            ? `${deleteTarget.firstName} ${deleteTarget.lastName}`.trim()
            : '',
        })}
        confirmLabel={t('admin.users.permanentDelete')}
        confirmationPhrase="cuadra"
        confirmationPrompt={t('admin.users.permanentDeleteTypeConfirm')}
        confirmationPlaceholder="cuadra"
        confirmationResetKey={deleteTarget?.id ?? null}
        onConfirm={handlePermanentDelete}
        onCancel={() => {
          setDeleteOpen(false);
          setDeleteTarget(null);
        }}
        loading={remove.isPending}
      />
      <ConfirmDialog
        open={resetOpen}
        title={t('admin.users.resetPassword')}
        message={tp('admin.users.resetPasswordConfirm', {
          name: resetTarget
            ? `${resetTarget.firstName} ${resetTarget.lastName}`.trim()
            : '',
          email: resetTarget?.email ?? '',
        })}
        confirmLabel={t('admin.users.resetPassword')}
        onConfirm={() => {
          void handleResetPassword();
        }}
        onCancel={() => {
          if (resetLoading) return;
          setResetOpen(false);
          setResetTarget(null);
        }}
        loading={resetLoading}
      />
    </SlideForm>
  );
}
