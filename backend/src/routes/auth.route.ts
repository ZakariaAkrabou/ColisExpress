import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import {protect} from "../middlewares/auth.middleware";
import { loginAccountLimiter, loginIpLimiter } from '../middlewares/rateLimit.middleware';

const router = Router();

router.post('/login', loginIpLimiter, loginAccountLimiter, AuthController.login);
router.post('/logout', protect, AuthController.logout);
router.get('/me', protect, AuthController.me);
export default router;