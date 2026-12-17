
import { Router } from 'express';
import { ColisController } from '../controllers/colis.controller';
import { upload } from '../middlewares/upload';
import { protect, restrictTo } from '../middlewares/auth.middleware';

const router = Router();

// Public tracking for the website (by No colis) — the only route without login.
// Must stay above router.use(protect) and before /:id.
router.get('/track/:query', ColisController.trackColis);
// Live updates for the tracking page (Server-Sent Events)
router.get('/track/:query/live', ColisController.trackColisLive);

// Every other colis route needs a logged-in user (admin or ramasseur)
router.use(protect);

// Multer must execute before the controller
router.post('/', upload.single('image'), ColisController.createColis);

router.get('/', ColisController.getAllColis);

router.patch('/bulk/status', ColisController.updateStatusBulk);
router.put('/bulk/status', ColisController.updateStatusBulk);

router.delete('/bulk', ColisController.deleteColisBulk);
// Wiping every colis is an admin-only action (like the backup reset)
router.delete('/all', restrictTo('admin'), ColisController.deleteAllColis);

router.get('/:id', ColisController.getColisById);
router.put('/:id', upload.single('image'), ColisController.updateColis);
router.delete('/:id', ColisController.deleteColis);

export default router;
export { router as colisRouter };
