'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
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
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DataTable, Column } from '@/components/ui/data-table';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { SlideForm } from '@/components/ui/slide-form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAdminOrgs } from '@/features/admin/organizations/hooks/use-admin-orgs';
import { AdminOrg, CreateAdminOrgRequest } from '@/features/admin/organizations/models/admin-org.model';
import { adminOrgsService } from '@/features/admin/organizations/services/admin-orgs.service';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import apiClient from '@/lib/api/api-client';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { useAuth } from '@/providers/auth-provider';
import { isMasterRole } from '@/lib/auth/roles';

export default function AdminOrgsPage() {
  const [filterStatus, setFilterStatus] = useState('active');
  const { items: orgsData, isLoading: loading, create, update, remove } = useAdminOrgs(filterStatus);
  const { t, tp } = useI18n();
  const { systemRoleSlug } = useAuth();
  const isMaster = isMasterRole(systemRoleSlug);
  const [formOpen, setFormOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [selectedOrg, setSelectedOrg] = useState<AdminOrg | null>(null);
  const [membersOrg, setMembersOrg] = useState<AdminOrg | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminOrg | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<AdminOrg | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<AdminOrg | null>(null);
  const [plans, setPlans] = useState<{ id: string; name: string; label: string }[]>([]);
  const [roles, setRoles] = useState<{ id: string; name: string; slug: string; type?: string }[]>([]);
  const [users, setUsers] = useState<{ id: string; firstName: string; lastName: string; email: string }[]>([]);
  const [formData, setFormData] = useState<CreateAdminOrgRequest & { isActive?: boolean }>({
    name: '',
    slug: '',
    planId: undefined,
    isActive: true,
  });
  const [assignData, setAssignData] = useState({ userId: '', roleId: '' });
  const [error, setError] = useState('');
  const selectedUser = users.find((u) => String(u.id) === assignData.userId);
  const selectedRole = roles.find((r) => String(r.id) === assignData.roleId);
  const queryClient = useQueryClient();
  const invalidateAdminOrgs = () => {
    void queryClient.invalidateQueries({ queryKey: ['adminOrgs'] });
  };

  useEffect(() => {
    apiClient.get('/admin/plans').then((r) => setPlans(r.data.data || [])).catch((err) => {
      setError(userFacingApiError(err, t('admin.organizations.error.load')));
    });
    apiClient
      .get('/admin/roles')
      .then((r) => {
        const all = (r.data.data || []) as { id: string; name: string; slug: string; type?: string }[];
        setRoles(all.filter((role) => role.type !== 'system'));
      })
      .catch((err) => {
        setError(userFacingApiError(err, t('admin.organizations.members.error.load')));
      });
    apiClient.get('/admin/users').then((r) => setUsers(r.data.data || [])).catch((err) => {
      setError(userFacingApiError(err, t('admin.organizations.members.error.load')));
    });
  }, [t]);

  const slugify = (text: string) =>
    text.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').trim();

  const columns: Column<AdminOrg>[] = [
    { field: 'name', headerName: t('admin.organizations.field.name') },
    { field: 'slug', headerName: t('admin.organizations.field.slug') },
    { field: 'plan', render: (row) => row.plan?.name ?? '—', headerName: t('admin.organizations.field.plan') },
    { field: 'userCount', render: (row) => String(row._count?.userMemberships ?? 0), headerName: t('admin.organizations.field.userCount') },
    {
      field: 'isActive',
      render: (row) =>
        row.archivedAt ? (
          <Badge variant="outline">{t('admin.organizations.badge.archived')}</Badge>
        ) : row.isActive ? (
          t('common.yes')
        ) : (
          t('common.no')
        ),
      headerName: t('admin.organizations.field.status'),
    },
    {
      field: 'members',
      headerName: '',
      render: (row) => (
        <Button variant="outline" size="sm" onClick={(e) => { e.stopPropagation(); openMembers(row); }}>
          <Users className="mr-1 h-4 w-4" />
          {t('admin.organizations.members.title')}
        </Button>
      ),
    },
    {
      field: 'rowActions',
      headerName: '',
      mobile: 'action',
      render: (row) => {
        const isArchived = Boolean(row.archivedAt);
        return (
          <div className="flex items-center justify-end gap-1">
            {!isArchived && (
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
            {!isArchived && (
              <TableActionTooltip label={t('admin.organizations.archive')}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setArchiveTarget(row);
                    setArchiveOpen(true);
                    setError('');
                  }}
                  aria-label={t('admin.organizations.archive')}
                >
                  <Archive className="h-4 w-4" />
                </Button>
              </TableActionTooltip>
            )}
            {isArchived && (
              <TableActionTooltip label={t('admin.organizations.restore')}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setRestoreTarget(row);
                    setRestoreOpen(true);
                    setError('');
                  }}
                  aria-label={t('admin.organizations.restore')}
                >
                  <ArchiveRestore className="h-4 w-4" />
                </Button>
              </TableActionTooltip>
            )}
            {isMaster && isArchived && (
              <TableActionTooltip label={t('admin.organizations.permanentDelete')}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setDeleteTarget(row);
                    setDeleteOpen(true);
                    setError('');
                  }}
                  aria-label={t('admin.organizations.permanentDelete')}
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
    setSelectedOrg(null);
    setError('');
    setFormData({ name: '', slug: '', planId: undefined, isActive: true });
    setFormOpen(true);
  };

  const openEdit = (org: AdminOrg) => {
    setSelectedOrg(org);
    setError('');
    setFormData({
      name: org.name,
      slug: org.slug,
      planId: org.plan?.id ?? undefined,
      isActive: org.isActive,
    });
    setFormOpen(true);
  };

  const openMembers = async (org: AdminOrg) => {
    setError('');
    try {
      const detail = await adminOrgsService.getById(org.id);
      setMembersOrg(detail);
      setMembersOpen(true);
    } catch (err) {
      setError(userFacingApiError(err, t('admin.organizations.members.error.load')));
    }
  };

  const handleSave = () => {
    setError('');
    setFormOpen(false);
    const data: CreateAdminOrgRequest = {
      name: formData.name,
      slug: formData.slug || slugify(formData.name),
      planId: formData.planId || undefined,
      ...(isMaster || !selectedOrg ? { isActive: formData.isActive } : {}),
    };
    if (selectedOrg) {
      update.mutate(
        { id: selectedOrg.id, data },
        {
          onSuccess: () => sileo.success({ description: t('admin.organizations.updated') }),
          onError: (err) => { setError(userFacingApiError(err, t('admin.organizations.error.save'))); setFormOpen(true); },
        },
      );
    } else {
      create.mutate(data, {
        onSuccess: () => sileo.success({ description: t('admin.organizations.created') }),
        onError: (err) => { setError(userFacingApiError(err, t('admin.organizations.error.save'))); setFormOpen(true); },
      });
    }
  };

  const archiveMutation = useMutation({
    mutationFn: (id: string) => adminOrgsService.archive(id),
    onSuccess: () => {
      setArchiveOpen(false);
      setArchiveTarget(null);
      setFilterStatus('archived');
      sileo.success({ description: t('admin.organizations.archived') });
    },
    onError: (err) => {
      setError(userFacingApiError(err, t('admin.organizations.error.archive')));
      setArchiveOpen(false);
      setArchiveTarget(null);
    },
    onSettled: invalidateAdminOrgs,
  });

  const restoreMutation = useMutation({
    mutationFn: (id: string) => adminOrgsService.restore(id),
    onSuccess: () => {
      setRestoreOpen(false);
      setRestoreTarget(null);
      setFilterStatus('active');
      sileo.success({ description: t('admin.organizations.restored') });
    },
    onError: (err) => {
      setError(userFacingApiError(err, t('admin.organizations.error.restore')));
      setRestoreOpen(false);
      setRestoreTarget(null);
    },
    onSettled: invalidateAdminOrgs,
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

  const handleDelete = () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    setError('');
    remove.mutate(targetId, {
      onSuccess: () => {
        setDeleteOpen(false);
        setDeleteTarget(null);
        sileo.success({ description: t('admin.organizations.permanentlyDeleted') });
      },
      onError: (err) => {
        setError(userFacingApiError(err, t('admin.organizations.error.permanentDelete')));
        setDeleteOpen(false);
        setDeleteTarget(null);
      },
    });
  };

  const refreshMembers = async (orgId: string) => {
    const detail = await adminOrgsService.getById(orgId);
    setMembersOrg(detail);
  };

  const handleAssign = async () => {
    if (!membersOrg || !assignData.userId || !assignData.roleId) return;
    setAssignOpen(false);
    try {
      await adminOrgsService.assignUser(membersOrg.id, assignData.userId, assignData.roleId);
      sileo.success({ description: t('admin.organizations.members.assigned') });
      await refreshMembers(membersOrg.id);
      setAssignData({ userId: '', roleId: '' });
    } catch (err) {
      setError(userFacingApiError(err, t('admin.organizations.members.error.assign')));
      try {
        await refreshMembers(membersOrg.id);
      } catch (refreshErr) {
        setError(userFacingApiError(refreshErr, t('admin.organizations.members.error.load')));
      }
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (!membersOrg) return;
    try {
      await adminOrgsService.removeUser(membersOrg.id, userId);
      sileo.success({ description: t('admin.organizations.members.removed') });
      await refreshMembers(membersOrg.id);
    } catch (err) {
      setError(userFacingApiError(err, t('admin.organizations.members.error.remove')));
      try {
        await refreshMembers(membersOrg.id);
      } catch (refreshErr) {
        setError(userFacingApiError(refreshErr, t('admin.organizations.members.error.load')));
      }
    }
  };

  const handleChangeRole = async (userId: string, roleId: string) => {
    if (!membersOrg) return;
    try {
      await adminOrgsService.changeUserRole(membersOrg.id, userId, roleId);
      sileo.success({ description: t('admin.organizations.members.roleChanged') });
      await refreshMembers(membersOrg.id);
    } catch (err) {
      setError(userFacingApiError(err, t('admin.organizations.members.error.changeRole')));
      try {
        await refreshMembers(membersOrg.id);
      } catch (refreshErr) {
        setError(userFacingApiError(refreshErr, t('admin.organizations.members.error.load')));
      }
    }
  };

  return (
    <SlideForm
      open={formOpen}
      title={selectedOrg ? t('admin.organizations.edit') : t('admin.organizations.new')}
      onClose={() => setFormOpen(false)}
      panel={
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>{t('admin.organizations.field.name')}</Label>
            <Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required />
          </div>
          <div className="space-y-2">
            <Label>{t('admin.organizations.field.slug')}</Label>
            <Input value={formData.slug ?? ''} onChange={(e) => setFormData({ ...formData, slug: e.target.value })} placeholder={slugify(formData.name)} />
          </div>
          <div className="space-y-2">
            <Label>{t('admin.organizations.field.plan')}</Label>
            <Select
              value={String(formData.planId ?? '')}
              onValueChange={(v) => setFormData({ ...formData, planId: v || undefined })}
            >
              <SelectTrigger><SelectValue placeholder={t('common.none')} /></SelectTrigger>
              <SelectContent>
                {plans.map((p) => (
                  <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {isMaster && (
          <div className="flex items-center gap-2">
            <Switch checked={formData.isActive ?? true} onCheckedChange={(c) => setFormData({ ...formData, isActive: c })} />
            <Label>{t('admin.organizations.field.isActive')}</Label>
          </div>
          )}
          <Button onClick={handleSave} disabled={create.isPending || update.isPending} className="w-full">
            {create.isPending || update.isPending ? t('common.saving') : t('common.save')}
          </Button>
        </div>
      }
    >
      <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-40" aria-label={t('admin.organizations.filter.status')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="active">{t('admin.organizations.filter.active')}</SelectItem>
            <SelectItem value="inactive">{t('admin.organizations.filter.inactive')}</SelectItem>
            <SelectItem value="archived">{t('admin.organizations.filter.archived')}</SelectItem>
            <SelectItem value="all">{t('admin.organizations.filter.all')}</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          {t('admin.organizations.new')}
        </Button>
      </div>

      {error && <Alert variant="destructive" className="mb-4"><AlertDescription>{error}</AlertDescription></Alert>}

      <DataTable
        columns={columns}
        rows={orgsData}
        loading={loading}
        emptyMessage={t('admin.organizations.empty')}
      />

      <ConfirmDialog
        open={archiveOpen}
        title={t('admin.organizations.archive')}
        message={tp('admin.organizations.archiveConfirm', { name: archiveTarget?.name ?? '' })}
        confirmLabel={t('admin.organizations.archive')}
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
        title={t('admin.organizations.restore')}
        message={tp('admin.organizations.restoreConfirm', { name: restoreTarget?.name ?? '' })}
        confirmLabel={t('admin.organizations.restore')}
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
        title={t('admin.organizations.permanentDelete')}
        message={tp('admin.organizations.permanentDeleteConfirm', { name: deleteTarget?.name ?? '' })}
        confirmLabel={t('admin.organizations.permanentDelete')}
        confirmationPhrase="cuadra"
        confirmationPrompt={t('admin.organizations.permanentDeleteTypeConfirm')}
        confirmationPlaceholder="cuadra"
        confirmationResetKey={deleteTarget?.id ?? null}
        onConfirm={handleDelete}
        onCancel={() => { setDeleteOpen(false); setDeleteTarget(null); }}
        loading={remove.isPending}
      />

      <Dialog open={membersOpen} onOpenChange={(o) => { if (!o) { setMembersOpen(false); setMembersOrg(null); } }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{membersOrg ? `${t('admin.organizations.members.title')} — ${membersOrg.name}` : ''}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {membersOrg && (
              <div className="rounded-lg border p-3 space-y-1 text-sm">
                <p className="font-medium">{t('admin.organizations.fiscal.title')}</p>
                <p className="text-xs text-muted-foreground">
                  {t('billing.fiscal.fiscalName')}: {membersOrg.fiscalName || t('common.none')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('billing.fiscal.taxId')}: {membersOrg.taxId || t('common.none')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('billing.fiscal.fiscalAddress')}: {membersOrg.fiscalAddress || t('common.none')}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('billing.fiscal.billingEmail')}: {membersOrg.billingEmail || t('common.none')}
                </p>
              </div>
            )}
            {membersOrg?.userMemberships && membersOrg.userMemberships.length > 0
              ? membersOrg.userMemberships.map((m) => (
                  <div key={`${m.userId}-${m.organizationId}`} className="flex items-center justify-between gap-2 border rounded-lg p-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{m.user.firstName} {m.user.lastName}</p>
                      <p className="text-xs text-muted-foreground truncate">{m.user.email}</p>
                    </div>
                    <Select value={m.role.id} onValueChange={(v) => handleChangeRole(m.user.id, v)}>
                      <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {roles.map((r) => (
                          <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <TableActionTooltip label={t('admin.organizations.members.remove')}>
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(m.user.id)}
                        className="text-destructive hover:text-destructive/80 p-1"
                        aria-label={t('admin.organizations.members.remove')}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </TableActionTooltip>
                  </div>
                ))
              : (
                <p className="text-sm text-muted-foreground text-center py-4">{t('admin.organizations.members.empty')}</p>
              )
            }
          </div>
          <Button onClick={() => setAssignOpen(true)} variant="outline" className="w-full">
            <Plus className="mr-2 h-4 w-4" />
            {t('admin.organizations.members.assign')}
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('admin.organizations.members.assign')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('admin.organizations.members.field.user')}</Label>
              <SearchableSelect
                value={assignData.userId}
                onChange={(v) => setAssignData({ ...assignData, userId: v ?? '' })}
                placeholder={t('admin.organizations.members.placeholder.user')}
                emptyText={t('admin.organizations.members.noUsers')}
                searchFn={async (term) =>
                  users.filter(
                    (u) =>
                      `${u.firstName} ${u.lastName} ${u.email}`.toLowerCase().includes(term.toLowerCase()),
                  )
                }
                renderItem={(u) => `${u.firstName} ${u.lastName}`}
                getKey={(u) => String(u.id)}
                selectedLabel={selectedUser ? `${selectedUser.firstName} ${selectedUser.lastName}` : undefined}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.organizations.members.field.role')}</Label>
              <SearchableSelect
                value={assignData.roleId}
                onChange={(v) => setAssignData({ ...assignData, roleId: v ?? '' })}
                placeholder={t('admin.organizations.members.placeholder.role')}
                emptyText={t('admin.organizations.members.noRoles')}
                searchFn={async (term) =>
                  roles.filter((r) => r.name.toLowerCase().includes(term.toLowerCase()))
                }
                renderItem={(r) => r.name}
                getKey={(r) => String(r.id)}
                selectedLabel={selectedRole?.name}
              />
            </div>
            <Button onClick={handleAssign} className="w-full">
              {t('admin.organizations.members.assign')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      </div>
    </SlideForm>
  );
}
