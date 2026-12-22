'use client';

import { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useI18n } from '@/i18n';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { authService } from '@/features/auth/services/auth.service';
import { sileo } from 'sileo';

function ResetPasswordFormInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';
  const { t } = useI18n();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError(t('auth.reset.invalid'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('auth.reset.mismatch'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      await authService.resetPassword(token, password);
      setDone(true);
      sileo.success({ description: t('auth.reset.success') });
    } catch (err) {
      setError(userFacingApiError(err, t('auth.reset.error')));
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="space-y-4">
        <Alert variant="destructive">
          <AlertDescription>{t('auth.reset.invalid')}</AlertDescription>
        </Alert>
        <Button className="w-full" onClick={() => router.push('/login/')}>
          {t('auth.reset.backToLogin')}
        </Button>
      </div>
    );
  }

  if (done) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">{t('auth.reset.success')}</p>
        <Button className="w-full" onClick={() => router.push('/login/')}>
          {t('auth.reset.backToLogin')}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="space-y-2">
        <Label htmlFor="newPassword">{t('auth.reset.newPassword')}</Label>
        <Input
          id="newPassword"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={5}
          maxLength={25}
          autoFocus
          autoComplete="new-password"
          disabled={loading}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirmPassword">{t('auth.reset.confirmPassword')}</Label>
        <Input
          id="confirmPassword"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          minLength={5}
          maxLength={25}
          autoComplete="new-password"
          disabled={loading}
        />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? t('auth.reset.submitting') : t('auth.reset.submit')}
      </Button>
    </form>
  );
}

export default function ResetPasswordForm() {
  return (
    <Suspense fallback={<div className="text-sm text-muted-foreground">…</div>}>
      <ResetPasswordFormInner />
    </Suspense>
  );
}
