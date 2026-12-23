import { Router } from 'express';
import { WhatsappController } from '../controllers/whatsapp.controller';
import { protect } from '../middlewares/auth.middleware';

const router = Router();


router.post('/webhook', WhatsappController.receiveWebhook);


router.use(protect);

router.get('/preview', WhatsappController.getPreview);
router.post('/send-bulk', WhatsappController.sendBulk);

export default router;
export { router as whatsappRouter };
