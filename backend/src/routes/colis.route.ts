
import { Router } from 'express';
import { ColisController } from '../controllers/colis.controller';
import { upload } from '../middlewares/upload';
import { protect, restrictTo } from '../middlewares/auth.middleware';
import { trackingLimiter } from '../middlewares/rateLimit.middleware';

const router = Router();


router.get('/track/:query', trackingLimiter, ColisController.trackColis);

router.get('/track/:query/live', trackingLimiter, ColisController.trackColisLive);


router.use(protect);


router.post('/', upload.single('image'), ColisController.createColis);

router.get('/', ColisController.getAllColis);

router.patch('/bulk/status', ColisController.updateStatusBulk);
router.put('/bulk/status', ColisController.updateStatusBulk);

router.delete('/bulk', ColisController.deleteColisBulk);

router.delete('/all', restrictTo('admin'), ColisController.deleteAllColis);

router.get('/:id', ColisController.getColisById);
router.put('/:id', upload.single('image'), ColisController.updateColis);
router.delete('/:id', ColisController.deleteColis);

export default router;
export { router as colisRouter };
