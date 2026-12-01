import 'server-only';

import { getEnv } from '@/env';

import { createDryRunNotificationAdapter } from './dry-run';
import { createProviderNotificationAdapter } from './provider';

import type { NotificationAdapter } from './types';

let cachedAdapter: NotificationAdapter | null = null;

export async function getNotificationAdapter(): Promise<NotificationAdapter> {
  if (cachedAdapter) return cachedAdapter;

  const env = getEnv();

  if (env.NOTIF_DRIVER === 'provider') {
    const emailProvider = env.EMAIL_PROVIDER as 'smtp' | 'sendgrid' | 'resend' | undefined;
    const emailApiKey = env.EMAIL_API_KEY;
    const emailFrom = env.EMAIL_FROM;

    const whatsappProvider = env.WA_PROVIDER as 'twilio' | 'wablas' | 'fonnte' | undefined;
    const whatsappApiKey = env.WA_API_KEY;
    const whatsappFrom = env.WA_FROM;

    cachedAdapter = createProviderNotificationAdapter(
      emailProvider
        ? {
            provider: emailProvider,
            apiKey: emailApiKey,
            from: emailFrom,
          }
        : undefined,
      whatsappProvider
        ? {
            provider: whatsappProvider,
            apiKey: whatsappApiKey,
            from: whatsappFrom,
          }
        : undefined
    );
  } else {
    cachedAdapter = createDryRunNotificationAdapter();
  }

  return cachedAdapter;
}

export function resetNotificationAdapter(): void {
  cachedAdapter = null;
}
