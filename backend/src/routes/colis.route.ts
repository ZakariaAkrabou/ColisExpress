
import { Router } from 'express';
import { ColisController } from '../controllers/colis.controller';
import { upload } from '../middlewares/upload';

const router = Router();

// Multer must execute before the controller
router.post('/', upload.single('image'), ColisController.createColis);

router.get('/', ColisController.getAllColis);

// Track by ObjectId OR ncommand — must be before /:id to avoid clash
router.get('/track/:query', ColisController.trackColis);

router.patch('/bulk/status', ColisController.updateStatusBulk);
router.put('/bulk/status', ColisController.updateStatusBulk);

router.delete('/bulk', ColisController.deleteColisBulk);
router.delete('/all', ColisController.deleteAllColis);

router.get('/:id', ColisController.getColisById);
router.put('/:id', upload.single('image'), ColisController.updateColis);
router.delete('/:id', ColisController.deleteColis);

export default router;
export { router as colisRouter };
