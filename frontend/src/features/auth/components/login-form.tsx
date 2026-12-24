'use client';

import { useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/providers/auth-provider';
import { useI18n } from '@/i18n';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { userFacingApiError } from '@/lib/api/user-facing-api-error';
import { postLoginPath } from '@/lib/auth/post-login-path';
import { safeInternalRedirect } from '@/lib/auth/safe-redirect';
import { useFormKeyboardNavigation } from '@/hooks/use-form-keyboard-navigation';

export default function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const searchParams = useSearchParams();
  const formRef = useRef<HTMLFormElement>(null);
  useFormKeyboardNavigation(formRef);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { organizations, user } = await login(email, password);
      const redirect = safeInternalRedirect(searchParams.get('redirect'));
      router.push(redirect ?? postLoginPath(user, organizations));
    } catch (err) {
      setError(userFacingApiError(err, t('auth.error')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">{t('auth.email')}</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
            disabled={loading}
            className="h-11 px-4"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">{t('auth.password')}</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={loading}
            className="h-11 px-4"
          />
        </div>
        <Button
          type="submit"
          className="landing-btn-entrar neo-cta h-11 w-full rounded-2xl"
          disabled={loading}
        >
          {loading ? t('auth.loggingIn') : t('auth.loginButton')}
        </Button>
      </form>
    </div>
  );
}
