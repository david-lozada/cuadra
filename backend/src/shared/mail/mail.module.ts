import { Global, Module } from '@nestjs/common';
import { createEmailAdapter } from './email-provider.factory';
import { EmailService } from './email.service';
import { EMAIL_ADAPTER } from './email.tokens';
import { MailService } from './mail.service';

@Global()
@Module({
  providers: [
    {
      provide: EMAIL_ADAPTER,
      useFactory: () => createEmailAdapter(),
    },
    EmailService,
  ],
  exports: [EmailService, MailService],
})
export class MailModule {}
