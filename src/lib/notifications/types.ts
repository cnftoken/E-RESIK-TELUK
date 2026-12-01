import 'server-only';

export interface NotificationPayload {
  channel: 'email' | 'whatsapp';
  recipient: string;
  subject?: string;
  body: string;
}

export interface NotificationResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface NotificationAdapter {
  send(payload: NotificationPayload): Promise<NotificationResult>;
  getName(): string;
}

export interface NotificationConfig {
  driver: 'dry-run' | 'provider';
  email?: {
    provider: 'smtp' | 'sendgrid' | 'resend';
    apiKey?: string;
    from?: string;
  };
  whatsapp?: {
    provider: 'twilio' | 'wablas' | 'fonnte';
    apiKey?: string;
    from?: string;
  };
}
