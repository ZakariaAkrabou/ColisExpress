import { Router } from 'express';
import { ClientController } from '../controllers/client.controller';
import { protect } from '../middlewares/auth.middleware';

const router = Router();

// Every client route needs a logged-in user (admin or ramasseur)
router.use(protect);

router.post('/', ClientController.createClient);
router.get('/', ClientController.getAllClients);
router.get('/:id', ClientController.getClientById);
router.put('/:id', ClientController.updateClient);
router.delete('/:id', ClientController.deleteClient);

export default router;
export { router as clientRouter };

