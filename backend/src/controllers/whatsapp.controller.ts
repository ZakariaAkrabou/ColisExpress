//whatsapp.controller.ts
import { Request, Response } from 'express';
import {
  WhatsappService,
  type WhatsAppRecipientPreview,
} from '../services/whatsapp.service';

export class WhatsappController {
  /**
   * GET /api/whatsapp/preview
   * Build deduplicated WhatsApp bulk message preview from colis records.
   */
  static async getPreview(req: Request, res: Response): Promise<void> {
    try {
      const { status, direction, fromCity, toCity } = req.query;
      const filter: Record<string, any> = {};

      if (typeof status === 'string' && status.trim()) filter.status = status.trim();
      if (typeof direction === 'string' && direction.trim()) filter.direction = direction.trim();
      if (typeof fromCity === 'string' && fromCity.trim()) filter.fromCity = fromCity.trim();
      if (typeof toCity === 'string' && toCity.trim()) filter.toCity = toCity.trim();

      const preview = await WhatsappService.buildBulkPreview(filter);

      res.status(200).json({
        message: 'WhatsApp bulk preview generated successfully',
        ...preview,
      });
    } catch (error: unknown) {
      console.error('WhatsApp Preview Error:', error);
      res.status(500).json({ message: 'Failed to generate WhatsApp preview' });
    }
  }

  /**
   * POST /api/whatsapp/send-bulk
   * Send approved Twilio WhatsApp Content Template messages sequentially.
   */
  static async sendBulk(req: Request, res: Response): Promise<void> {
    try {
      const { recipients } = req.body ?? {};

      if (!Array.isArray(recipients) || recipients.length === 0) {
        res.status(400).json({
          message: 'recipients must be a non-empty array',
        });
        return;
      }

      try {
        WhatsappService.validateTwilioConfig();
      } catch (configError: unknown) {
        res.status(500).json({
          message:
            configError instanceof Error
              ? configError.message
              : 'Twilio configuration is invalid or missing',
        });
        return;
      }

      const sendResult = await WhatsappService.sendBulkMessages(
        recipients as WhatsAppRecipientPreview[]
      );

      res.status(200).json({
        message: `Bulk WhatsApp sending completed (${sendResult.sentCount} sent, ${sendResult.failedCount} failed)`,
        ...sendResult,
      });
    } catch (error: unknown) {
      console.error('WhatsApp Send Bulk Error:', error);
      res.status(500).json({ message: 'Failed to process WhatsApp bulk send' });
    }
  }

  /**
   * POST /api/whatsapp/webhook
   * Receive incoming Twilio WhatsApp webhook (application/x-www-form-urlencoded),
   * verify X-Twilio-Signature, process STOP/opt-out messages, and return TwiML.
   */
  static async receiveWebhook(req: Request, res: Response): Promise<void> {
    try {
      const signature = req.header('x-twilio-signature');
      const forwardedProto = req.header('x-forwarded-proto');
      const protocol = forwardedProto ? forwardedProto.split(',')[0].trim() : req.protocol;
      const host = req.get('host');
      const fullUrl = `${protocol}://${host}${req.originalUrl}`;

      const params = (req.body ?? {}) as Record<string, any>;

      const isValid = WhatsappService.validateWebhookSignature(
        signature,
        fullUrl,
        params
      );

      if (!isValid) {
        res.status(403).type('text/plain').send('Invalid Twilio signature');
        return;
      }

      const from = typeof params.From === 'string' ? params.From : '';
      const to = typeof params.To === 'string' ? params.To : '';
      const body = typeof params.Body === 'string' ? params.Body : '';
      const messageSid = typeof params.MessageSid === 'string' ? params.MessageSid : '';

      if (WhatsappService.isOptOutMessage(body)) {
        const optedOut = WhatsappService.registerOptOut(from);
        console.info(
          `[WhatsApp Webhook] Opt-out processed for ${optedOut ?? from} (To: ${to}, MessageSid: ${messageSid})`
        );
      } else {
        console.info(
          `[WhatsApp Webhook] Incoming message from ${from} (To: ${to}, MessageSid: ${messageSid})`
        );
      }

      res
        .status(200)
        .type('text/xml')
        .send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
    } catch (error: unknown) {
      console.error('WhatsApp Webhook Error:', error);
      res.status(500).type('text/plain').send('Internal server error');
    }
  }
}
