'use client';

import InviteAcceptForm from '@/features/auth/components/invite-accept-form';
import { CuadraLogo } from '@/components/brand/cuadra-logo';

export default function InvitePage() {
  return (
    <div className="relative flex h-full items-center justify-center overflow-hidden bg-background p-4">
      <div className="neo-raised w-full max-w-sm space-y-5 rounded-2xl p-6 text-foreground">
        <CuadraLogo variant="full" size={28} theme="auto" />
        <InviteAcceptForm />
      </div>
    </div>
  );
}
