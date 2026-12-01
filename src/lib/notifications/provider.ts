import 'server-only';

import { NotificationAdapter, NotificationPayload, NotificationResult } from './types';

export interface ProviderEmailConfig {
  provider: 'smtp' | 'sendgrid' | 'resend';
  apiKey?: string;
  from?: string;
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
}

export interface ProviderWhatsAppConfig {
  provider: 'twilio' | 'wablas' | 'fonnte';
  apiKey?: string;
  from?: string;
  baseUrl?: string;
}

export function createProviderNotificationAdapter(
  emailConfig?: ProviderEmailConfig,
  whatsappConfig?: ProviderWhatsAppConfig
): NotificationAdapter {
  return {
    getName: () => 'provider',
    async send(payload: NotificationPayload): Promise<NotificationResult> {
      try {
        if (payload.channel === 'email') {
          return await sendEmail(payload, emailConfig);
        } else if (payload.channel === 'whatsapp') {
          return await sendWhatsApp(payload, whatsappConfig);
        }
        return { success: false, error: `Unsupported channel: ${payload.channel}` };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
        };
      }
    },
  };
}

async function sendEmail(
  payload: NotificationPayload,
  config?: ProviderEmailConfig
): Promise<NotificationResult> {
  if (!config) {
    return { success: false, error: 'Email provider not configured' };
  }

  const from = config.from || 'noreply@e-resik-teluk.local';

  switch (config.provider) {
    case 'resend': {
      const apiKey = config.apiKey;
      if (!apiKey) return { success: false, error: 'Resend API key not configured' };

      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: payload.recipient,
          subject: payload.subject || 'Notifikasi E-RESIK-TELUK',
          text: payload.body,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error: `Resend error: ${error}` };
      }

      const result = await response.json();
      return { success: true, messageId: result.id };
    }

    case 'sendgrid': {
      const apiKey = config.apiKey;
      if (!apiKey) return { success: false, error: 'SendGrid API key not configured' };

      const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: payload.recipient }] }],
          from: { email: from },
          subject: payload.subject || 'Notifikasi E-RESIK-TELUK',
          content: [{ type: 'text/plain', value: payload.body }],
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error: `SendGrid error: ${error}` };
      }

      return { success: true, messageId: `sendgrid-${Date.now()}` };
    }

    case 'smtp': {
      return { success: false, error: 'SMTP not implemented yet - use Resend or SendGrid' };
    }

    default:
      return { success: false, error: `Unknown email provider: ${config.provider}` };
  }
}

async function sendWhatsApp(
  payload: NotificationPayload,
  config?: ProviderWhatsAppConfig
): Promise<NotificationResult> {
  if (!config) {
    return { success: false, error: 'WhatsApp provider not configured' };
  }

  const from = config.from || '+628000000000';

  switch (config.provider) {
    case 'twilio': {
      const apiKey = config.apiKey;
      const baseUrl = config.baseUrl || 'https://api.twilio.com/2010-04-01';
      if (!apiKey) return { success: false, error: 'Twilio API key not configured' };

      const accountSid = config.from;
      if (!accountSid) return { success: false, error: 'Twilio Account SID not configured' };

      const response = await fetch(`${baseUrl}/Accounts/${accountSid}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${apiKey}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          From: from,
          To: payload.recipient,
          Body: payload.body,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error: `Twilio error: ${error}` };
      }

      const result = await response.json();
      return { success: true, messageId: result.sid };
    }

    case 'wablas': {
      const apiKey = config.apiKey;
      const baseUrl = config.baseUrl || 'https://wablas.com/api';
      if (!apiKey) return { success: false, error: 'Wablas API key not configured' };

      const response = await fetch(`${baseUrl}/send-message`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phone: payload.recipient,
          message: payload.body,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error: `Wablas error: ${error}` };
      }

      const result = await response.json();
      return { success: true, messageId: result.data?.id || `wablas-${Date.now()}` };
    }

    case 'fonnte': {
      const apiKey = config.apiKey;
      if (!apiKey) return { success: false, error: 'Fonnte API key not configured' };

      const response = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: {
          Authorization: apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          target: payload.recipient,
          message: payload.body,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        return { success: false, error: `Fonnte error: ${error}` };
      }

      const result = await response.json();
      return { success: true, messageId: result.id || `fonnte-${Date.now()}` };
    }

    default:
      return { success: false, error: `Unknown WhatsApp provider: ${config.provider}` };
  }
}
