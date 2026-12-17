import { Router } from 'express';
import { WhatsappController } from '../controllers/whatsapp.controller';

const router = Router();

router.get('/preview', WhatsappController.getPreview);
router.post('/send-bulk', WhatsappController.sendBulk);
router.post('/webhook', WhatsappController.receiveWebhook);

export default router;
export { router as whatsappRouter };
