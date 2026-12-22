'use client';

import { useEffect, useState } from 'react';
import { Pencil, Plus, Shield, Trash2 } from 'lucide-react';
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
import { DataTable, Column } from '@/components/ui/data-table';
import { SlideForm } from '@/components/ui/slide-form';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAdminStaff } from '@/features/admin/staff/hooks/use-admin-staff';
import {
  AdminStaff,
  CreateAdminStaffRequest,
  UpdateAdminStaffRequest,
} from '@/features/admin/staff/models/admin-staff.model';
import { useI18n } from '@/i18n';
import { sileo } from 'sileo';
import { Role } from '@/features/roles/models/role.model';
import apiClient from '@/lib/api/api-client';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { useAuth } from '@/providers/auth-provider';
import { canAssignRole, canManageAdminUser, isMasterRole } from '@/lib/auth/roles';

const EMPTY_CREATE: CreateAdminStaffRequest = {
  firstName: '',
  lastName: '',
  userName: '',
  email: '',
  idRole: '',
  password: '',
  isActive: true,
};

export default function AdminStaffPage() {
  const [filterActive, setFilterActive] = useState('true');
  const { items: staffData, isLoading: loading, create, update, remove } = useAdminStaff(filterActive);
  const { t, tp } = useI18n();
  const { systemRoleSlug, user: currentUser } = useAuth();
  const isMaster = isMasterRole(systemRoleSlug);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminStaff | null>(null);
  const [selected, setSelected] = useState<AdminStaff | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [createData, setCreateData] = useState<CreateAdminStaffRequest>(EMPTY_CREATE);
  const [editData, setEditData] = useState<UpdateAdminStaffRequest>({ isActive: true });
  const [error, setError] = useState('');
  const assignableSystemRoles = roles.filter(
    (role) => role.type === 'system' && canAssignRole(systemRoleSlug, role.slug),
  );

  useEffect(() => {
    apiClient
      .get('/admin/roles')
      .then((response) => setRoles(response.data.data || []))
      .catch((err) => {
        setError(userFacingApiError(err, t('admin.staff.error.load')));
      });
  }, [t]);

  const columns: Column<AdminStaff>[] = [
    {
      field: 'name',
      render: (row) => `${row.firstName} ${row.lastName}`.trim(),
      headerName: t('admin.staff.field.name'),
    },
    { field: 'email', headerName: t('admin.staff.field.email') },
    {
      field: 'role',
      render: (row) => (
        <span className="flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5 text-primary" />
          <span>{row.role?.slug ?? '—'}</span>
        </span>
      ),
      headerName: t('admin.staff.field.role'),
    },
    {
      field: 'isActive',
      render: (row) => (row.isActive ? t('common.yes') : t('common.no')),
      headerName: t('admin.staff.field.isActive'),
    },
    {
      field: 'rowActions',
      headerName: '',
      mobile: 'action',
      render: (row) => {
        const canEdit = canManageAdminUser(systemRoleSlug, row.role?.slug);
        const canPermanentlyDelete = isMaster && row.id !== currentUser?.id;
        return (
          <div className="flex items-center justify-end gap-1">
            {canEdit && (
              <TableActionTooltip label={t('common.edit')}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setSelected(row);
                    setEditData({ isActive: row.isActive, roleId: row.idRole });
                    setFormOpen(true);
                    setError('');
                  }}
                  aria-label={t('common.edit')}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              </TableActionTooltip>
            )}
            {canPermanentlyDelete && (
              <TableActionTooltip label={t('admin.staff.permanentDelete')}>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setDeleteTarget(row);
                    setDeleteOpen(true);
                    setError('');
                  }}
                  aria-label={t('admin.staff.permanentDelete')}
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

  const handleSave = () => {
    setError('');
    setFormOpen(false);
    if (selected) {
      update.mutate(
        { id: selected.id, data: editData },
        {
          onSuccess: () => sileo.success({ description: t('admin.staff.updated') }),
          onError: (err) => {
            setError(userFacingApiError(err, t('admin.staff.error.save')));
            setFormOpen(true);
          },
        },
      );
      return;
    }
    create.mutate(createData, {
      onSuccess: () => {
        setFilterActive(createData.isActive === false ? 'false' : 'true');
        sileo.success({ description: t('admin.staff.created') });
      },
      onError: (err) => {
        setError(userFacingApiError(err, t('admin.staff.error.save')));
        setFormOpen(true);
      },
    });
  };

  return (
    <SlideForm
      open={formOpen}
      title={selected ? t('admin.staff.edit') : t('admin.staff.new')}
      onClose={() => setFormOpen(false)}
      panel={
        selected ? (
          <div className="space-y-4">
            {assignableSystemRoles.length > 0 && (
              <div className="space-y-2">
                <Label>{t('admin.staff.field.role')}</Label>
                <Select
                  value={editData.roleId || undefined}
                  onValueChange={(value) => setEditData({ ...editData, roleId: value || undefined })}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {assignableSystemRoles.map((role) => (
                      <SelectItem key={role.id} value={String(role.id)}>
                        {role.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Switch
                checked={editData.isActive ?? true}
                onCheckedChange={(checked) => setEditData({ ...editData, isActive: checked })}
              />
              <Label>{t('admin.staff.field.isActive')}</Label>
            </div>
            <Button onClick={handleSave} disabled={update.isPending} className="w-full">
              {update.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('admin.staff.field.firstName')}</Label>
              <Input
                value={createData.firstName}
                onChange={(e) => setCreateData({ ...createData, firstName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.staff.field.lastName')}</Label>
              <Input
                value={createData.lastName}
                onChange={(e) => setCreateData({ ...createData, lastName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.staff.field.userName')}</Label>
              <Input
                value={createData.userName}
                onChange={(e) => setCreateData({ ...createData, userName: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.staff.field.email')}</Label>
              <Input
                type="email"
                value={createData.email}
                onChange={(e) => setCreateData({ ...createData, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.staff.field.password')}</Label>
              <Input
                type="password"
                value={createData.password}
                onChange={(e) => setCreateData({ ...createData, password: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.staff.field.role')}</Label>
              <Select
                value={createData.idRole || undefined}
                onValueChange={(value) => setCreateData({ ...createData, idRole: value })}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t('admin.staff.field.role')} />
                </SelectTrigger>
                <SelectContent>
                  {assignableSystemRoles.map((role) => (
                    <SelectItem key={role.id} value={String(role.id)}>
                      {role.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={createData.isActive ?? true}
                onCheckedChange={(checked) => setCreateData({ ...createData, isActive: checked })}
              />
              <Label>{t('admin.staff.field.isActive')}</Label>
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
          <p className="font-heading text-[21px] font-bold tracking-tight">{t('admin.staff.title')}</p>
          <p className="mt-0.5 text-[12.5px] text-muted-foreground">{t('admin.staff.subtitle')}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <Select value={filterActive} onValueChange={setFilterActive}>
            <SelectTrigger className="w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="true">{t('admin.organizations.filter.active')}</SelectItem>
              <SelectItem value="false">{t('admin.organizations.filter.inactive')}</SelectItem>
              <SelectItem value="all">{t('admin.organizations.filter.all')}</SelectItem>
            </SelectContent>
          </Select>
          <Button
            onClick={() => {
              setSelected(null);
              setCreateData(EMPTY_CREATE);
              setFormOpen(true);
              setError('');
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            {t('admin.staff.new')}
          </Button>
        </div>

        {error && (
          <Alert variant="destructive" className="mb-4">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <DataTable
          columns={columns}
          rows={staffData}
          loading={loading}
          emptyMessage={t('admin.staff.empty')}
        />
      </div>
      <ConfirmDialog
        open={deleteOpen}
        title={t('admin.staff.permanentDelete')}
        message={tp('admin.staff.permanentDeleteConfirm', {
          name: deleteTarget
            ? `${deleteTarget.firstName} ${deleteTarget.lastName}`.trim()
            : '',
        })}
        confirmLabel={t('admin.staff.permanentDelete')}
        onConfirm={() => {
          if (!deleteTarget) return;
          remove.mutate(deleteTarget.id, {
            onSuccess: () => {
              setDeleteOpen(false);
              setDeleteTarget(null);
              sileo.success({ description: t('admin.staff.permanentlyDeleted') });
            },
            onError: (err) => {
              setError(userFacingApiError(err, t('admin.staff.error.permanentDelete')));
              setDeleteOpen(false);
              setDeleteTarget(null);
            },
          });
        }}
        onCancel={() => {
          setDeleteOpen(false);
          setDeleteTarget(null);
        }}
        loading={remove.isPending}
      />
    </SlideForm>
  );
}
