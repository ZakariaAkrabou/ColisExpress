//whatsapp.service.ts
import twilio from 'twilio';
import { ColisService } from './colis.service';
import type { IColis } from '../models/colis.model';

export interface WhatsAppRecipientPreview {
  normalizedPhone: string;
  displayPhone: string;
  receiverName: string;
  colisIds: string[];
  ncommands: string[];
  statusSummary: string;
  fromCity: string;
  toCity: string;
  previewMessage: string;
}

export interface WhatsAppSendResultItem {
  phone: string;
  receiverName: string;
  ncommands: string[];
  previewMessage: string;
  status: 'sent' | 'failed';
  messageId?: string;
  error?: string;
}

export interface InvalidColisItem {
  colisId: string;
  receiverName: string;
  receiverPhone: string;
  ncommand: string;
  direction?: 'FR_TO_MA' | 'MA_TO_FR';
  reason: string;
}

export interface BulkPreviewResponse {
  totalColis: number;
  uniqueRecipientsCount: number;
  invalidPhonesCount: number;
  invalidColis: InvalidColisItem[];
  recipients: WhatsAppRecipientPreview[];
}

export interface BulkSendResponse {
  total: number;
  sentCount: number;
  failedCount: number;
  results: WhatsAppSendResultItem[];
}

export interface TwilioConfig {
  accountSid: string;
  authToken: string;
  whatsappFrom: string;
  contentSid: string;
  sendDelayMs: number;
}

const DEFAULT_SEND_DELAY_MS = 3000;
const OPT_OUT_KEYWORDS = new Set([
  'STOP',
  'STOPALL',
  'UNSUBSCRIBE',
  'CANCEL',
  'END',
  'QUIT',
  'ARRET',
  'ARRÊT',
  'DESABONNER',
  'DÉSABONNER',
  'SE DESABONNER',
  'SE DÉSABONNER',
]);

// Runtime opt-out store (in-memory; resets on server restart).
// Persistent opt-out enforcement is handled by Twilio Advanced Opt-Out.
const optedOutPhones = new Set<string>();

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const sanitizeErrorMessage = (err: unknown): string => {
  if (err instanceof Error) {
    return err.message;
  }
  return 'Unknown Twilio error';
};

const summarizeStatuses = (statuses: string[]): string => {
  const counts = new Map<string, number>();
  for (const status of statuses) {
    const label = status || 'Ramassé';
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }

  if (counts.size === 1) {
    return Array.from(counts.keys())[0];
  }

  return Array.from(counts.entries())
    .map(([status, count]) => `${status} (${count})`)
    .join(', ');
};

export class WhatsappService {
  static validateTwilioConfig(): TwilioConfig {
    const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim() || '';
    const authToken = process.env.TWILIO_AUTH_TOKEN?.trim() || '';
    const whatsappFrom = process.env.TWILIO_WHATSAPP_FROM?.trim() || '';
    const contentSid = process.env.TWILIO_CONTENT_SID?.trim() || '';

    const missing: string[] = [];
    if (!accountSid) missing.push('TWILIO_ACCOUNT_SID');
    if (!authToken) missing.push('TWILIO_AUTH_TOKEN');
    if (!whatsappFrom) missing.push('TWILIO_WHATSAPP_FROM');
    if (!contentSid) missing.push('TWILIO_CONTENT_SID');

    if (missing.length > 0) {
      throw new Error(
        `Missing required Twilio environment variable(s): ${missing.join(', ')}`
      );
    }

    if (!whatsappFrom.startsWith('whatsapp:+')) {
      throw new Error(
        'Invalid TWILIO_WHATSAPP_FROM format. Expected format: whatsapp:+<country_code><number>'
      );
    }

    if (!contentSid.startsWith('HX')) {
      throw new Error(
        'Invalid TWILIO_CONTENT_SID format. Expected a Twilio Content Template SID starting with "HX".'
      );
    }

    const rawDelay = Number(process.env.TWILIO_SEND_DELAY_MS);
    const sendDelayMs =
      Number.isFinite(rawDelay) && rawDelay >= 0
        ? rawDelay
        : DEFAULT_SEND_DELAY_MS;

    return {
      accountSid,
      authToken,
      whatsappFrom,
      contentSid,
      sendDelayMs,
    };
  }

  static getTwilioClient() {
    const config = WhatsappService.validateTwilioConfig();
    return {
      client: twilio(config.accountSid, config.authToken),
      config,
    };
  }

  static normalizePhoneWithReason(
    rawPhone: string,
    direction?: 'FR_TO_MA' | 'MA_TO_FR'
  ): { normalizedPhone: string | null; reason?: string } {
    if (!rawPhone || typeof rawPhone !== 'string' || !rawPhone.trim()) {
      return { normalizedPhone: null, reason: 'Missing receiver phone.' };
    }

    const cleaned = rawPhone.trim().replace(/[\s.\-()]/g, '');
    if (!cleaned) {
      return { normalizedPhone: null, reason: 'Missing receiver phone.' };
    }

    if (cleaned.startsWith('00')) {
      const digits = cleaned.slice(2).replace(/\D/g, '');
      return digits
        ? { normalizedPhone: digits }
        : { normalizedPhone: null, reason: 'Invalid phone format.' };
    }

    if (cleaned.startsWith('+')) {
      const digits = cleaned.slice(1).replace(/\D/g, '');
      return digits
        ? { normalizedPhone: digits }
        : { normalizedPhone: null, reason: 'Invalid phone format.' };
    }

    const digitsOnly = cleaned.replace(/\D/g, '');
    if (!digitsOnly) {
      return { normalizedPhone: null, reason: 'Invalid phone format.' };
    }

    if (/^0\d{9}$/.test(digitsOnly)) {
      if (direction === 'FR_TO_MA') {
        return { normalizedPhone: `212${digitsOnly.slice(1)}` };
      }
      if (direction === 'MA_TO_FR') {
        return { normalizedPhone: `33${digitsOnly.slice(1)}` };
      }
      const prefix = digitsOnly.slice(0, 2);
      const countryCode =
        prefix === '05' || prefix === '06' || prefix === '07' ? '212' : '33';
      return { normalizedPhone: `${countryCode}${digitsOnly.slice(1)}` };
    }

    return { normalizedPhone: digitsOnly };
  }

  static normalizePhone(
    rawPhone: string,
    direction?: 'FR_TO_MA' | 'MA_TO_FR'
  ): string | null {
    return WhatsappService.normalizePhoneWithReason(rawPhone, direction)
      .normalizedPhone;
  }

  static isOptOutMessage(body?: string): boolean {
    if (!body || typeof body !== 'string') return false;
    const normalized = body.trim().toUpperCase();
    return OPT_OUT_KEYWORDS.has(normalized);
  }

  static registerOptOut(rawFrom?: string): string | null {
    if (!rawFrom) return null;
    const stripped = rawFrom.replace(/^whatsapp:/i, '').trim();
    const normalized = WhatsappService.normalizePhone(stripped);
    if (!normalized) return null;
    optedOutPhones.add(normalized);
    return normalized;
  }

  static isOptedOut(normalizedPhone: string): boolean {
    return optedOutPhones.has(normalizedPhone);
  }

  static validateWebhookSignature(
    signature: string | undefined,
    url: string,
    params: Record<string, any>
  ): boolean {
    const authToken = process.env.TWILIO_AUTH_TOKEN?.trim();
    if (!authToken || !signature) {
      return false;
    }
    return twilio.validateRequest(authToken, signature, url, params);
  }

  static async buildBulkPreview(
    filter: Record<string, any> = {}
  ): Promise<BulkPreviewResponse> {
    const colisList: IColis[] = await ColisService.getAllColis(filter);

    const grouped = new Map<
      string,
      {
        normalizedPhone: string;
        displayPhone: string;
        receiverName: string;
        colisIds: string[];
        ncommands: string[];
        statuses: string[];
        fromCities: string[];
        toCities: string[];
      }
    >();

    const invalidColis: InvalidColisItem[] = [];

    for (const colis of colisList) {
      const colisId = String(colis._id);
      const ncommand = colis.ncommand || colisId;
      const { normalizedPhone } = WhatsappService.normalizePhoneWithReason(
        colis.receiverPhone,
        colis.direction
      );

      if (normalizedPhone && WhatsappService.isOptedOut(normalizedPhone)) {
        continue;
      }

      const groupKey = normalizedPhone || `unusable:${colisId}`;
      const existing = grouped.get(groupKey);

      if (existing) {
        existing.colisIds.push(colisId);
        existing.ncommands.push(ncommand);
        existing.statuses.push(colis.status);
        if (colis.fromCity) existing.fromCities.push(colis.fromCity);
        if (colis.toCity) existing.toCities.push(colis.toCity);
      } else {
        grouped.set(groupKey, {
          normalizedPhone: normalizedPhone || '',
          displayPhone: colis.receiverPhone || '',
          receiverName: colis.receiverName,
          colisIds: [colisId],
          ncommands: [ncommand],
          statuses: [colis.status],
          fromCities: colis.fromCity ? [colis.fromCity] : [],
          toCities: colis.toCity ? [colis.toCity] : [],
        });
      }
    }

    const recipients: WhatsAppRecipientPreview[] = Array.from(grouped.values()).map(
      (entry) => {
        const statusSummary = summarizeStatuses(entry.statuses);
        const fromCity = Array.from(new Set(entry.fromCities)).join(' / ') || '—';
        const toCity = Array.from(new Set(entry.toCities)).join(' / ') || '—';
        const commandsJoined = entry.ncommands.join(', ');

        const previewMessage = [
          `Bonjour ${entry.receiverName},`,
          `Votre/vos colis (${commandsJoined}) : ${statusSummary}.`,
          `Trajet : ${fromCity} → ${toCity}.`,
          'Répondez STOP pour ne plus recevoir de notifications.',
        ].join('\n');

        return {
          normalizedPhone: entry.normalizedPhone,
          displayPhone: entry.displayPhone,
          receiverName: entry.receiverName,
          colisIds: entry.colisIds,
          ncommands: entry.ncommands,
          statusSummary,
          fromCity,
          toCity,
          previewMessage,
        };
      }
    );

    return {
      totalColis: colisList.length,
      uniqueRecipientsCount: recipients.length,
      invalidPhonesCount: invalidColis.length,
      invalidColis,
      recipients,
    };
  }

  static async sendBulkMessages(
    recipients: WhatsAppRecipientPreview[]
  ): Promise<BulkSendResponse> {
    const { client, config } = WhatsappService.getTwilioClient();

    const results: WhatsAppSendResultItem[] = [];
    let sentCount = 0;
    let failedCount = 0;

    for (let i = 0; i < recipients.length; i++) {
      if (i > 0 && config.sendDelayMs > 0) {
        await sleep(config.sendDelayMs);
      }

      const recipient = recipients[i];
      const digitsOnly = (recipient.normalizedPhone || '')
        .replace(/^\+/, '')
        .replace(/\D/g, '');

      if (!digitsOnly) {
        failedCount += 1;
        results.push({
          phone: recipient.displayPhone || recipient.normalizedPhone || '',
          receiverName: recipient.receiverName,
          ncommands: recipient.ncommands || [],
          previewMessage: recipient.previewMessage || '',
          status: 'failed',
          error: 'Missing or unusable receiver phone number.',
        });
        continue;
      }

      if (WhatsappService.isOptedOut(digitsOnly)) {
        failedCount += 1;
        results.push({
          phone: `+${digitsOnly}`,
          receiverName: recipient.receiverName,
          ncommands: recipient.ncommands || [],
          previewMessage: recipient.previewMessage || '',
          status: 'failed',
          error: 'Recipient has opted out of WhatsApp notifications',
        });
        continue;
      }

      const toWhatsApp = `whatsapp:+${digitsOnly}`;

      try {
        const message = await client.messages.create({
          from: config.whatsappFrom,
          to: toWhatsApp,
          contentSid: config.contentSid,
          contentVariables: JSON.stringify({
            '1': recipient.receiverName,
            '2': recipient.ncommands.join(', '),
            '3': recipient.statusSummary,
            '4': recipient.fromCity,
            '5': recipient.toCity,
          }),
        });

        sentCount += 1;
        results.push({
          phone: `+${digitsOnly}`,
          receiverName: recipient.receiverName,
          ncommands: recipient.ncommands,
          previewMessage: recipient.previewMessage,
          status: 'sent',
          messageId: message.sid,
        });
      } catch (err: unknown) {
        failedCount += 1;
        results.push({
          phone: `+${digitsOnly}`,
          receiverName: recipient.receiverName,
          ncommands: recipient.ncommands,
          previewMessage: recipient.previewMessage,
          status: 'failed',
          error: sanitizeErrorMessage(err),
        });
      }
    }

    return {
      total: recipients.length,
      sentCount,
      failedCount,
      results,
    };
  }
}
