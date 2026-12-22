import { IsIn } from 'class-validator';

export const SUPPORT_ACCESS_DURATIONS = ['1h', '4h', '24h'] as const;
export type SupportAccessDuration = (typeof SUPPORT_ACCESS_DURATIONS)[number];

export class GrantSupportAccessDto {
  @IsIn(SUPPORT_ACCESS_DURATIONS)
  duration: SupportAccessDuration;
}
