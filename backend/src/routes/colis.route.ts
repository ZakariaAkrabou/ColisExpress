
import { Router } from 'express';
import { ColisController } from '../controllers/colis.controller';
import { upload } from '../middlewares/upload';
import { protect, restrictTo } from '../middlewares/auth.middleware';

const router = Router();

// Every colis route needs a logged-in user (admin or ramasseur)
router.use(protect);

// Multer must execute before the controller
router.post('/', upload.single('image'), ColisController.createColis);

router.get('/', ColisController.getAllColis);

// Track by ObjectId OR ncommand — must be before /:id to avoid clash
router.get('/track/:query', ColisController.trackColis);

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
