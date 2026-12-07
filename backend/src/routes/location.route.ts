import { Router } from 'express';
import { LocationController } from '../controllers/location.controller';
import { protect } from '../middlewares/auth.middleware';

const router = Router();

// Admins and ramasseurs can both manage locations
router.use(protect);

router.post('/create', LocationController.create);
router.put('/update/:id', LocationController.update);
router.delete('/delete/:id', LocationController.delete);

router.get('/list', LocationController.getAll);

export default router;