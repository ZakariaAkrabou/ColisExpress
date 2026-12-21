import express, { Application} from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import path from 'path';
import authRoutes from './routes/auth.route';
import clientRoutes from './routes/client.route';
import colisRoutes from './routes/colis.route';
import locationRoutes from './routes/location.route';
import adminRoutes from './routes/admin.route';
import backupRoutes from './routes/backup.route';
import whatsappRoutes from './routes/whatsapp.routes';


const createApp = (): Application => {
  const app = express();
  const isProduction = process.env.NODE_ENV === 'production';

  
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );


  const allowedOrigins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  app.use(cors({
    origin: allowedOrigins.length ? allowedOrigins : '*',
  }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use(morgan(isProduction ? 'combined' : 'dev'));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // const limiter = rateLimit({
  //   windowMs: 15 * 60 * 1000,
  //   max: 100,
  // });
  // app.use(limiter);
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));


  app.use('/api/auth', authRoutes);
  app.use('/api/clients', clientRoutes);
  app.use('/api/colis', colisRoutes);
  app.use('/api/locations', locationRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/backup', backupRoutes);
  app.use('/api/whatsapp', whatsappRoutes);



  return app;
};

export default createApp;
