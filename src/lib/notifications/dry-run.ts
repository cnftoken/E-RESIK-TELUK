import 'server-only';

import { NotificationAdapter, NotificationPayload, NotificationResult } from './types';

export function createDryRunNotificationAdapter(): NotificationAdapter {
  return {
    getName: () => 'dry-run',
    async send(_payload: NotificationPayload): Promise<NotificationResult> {
      // Simulate network delay
      await new Promise((resolve) => setTimeout(resolve, 10));

      return {
        success: true,
        messageId: `dry-run-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      };
    },
  };
}
