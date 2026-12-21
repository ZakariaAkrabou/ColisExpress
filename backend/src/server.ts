import 'dotenv/config';
import http from 'http';
import createApp from './app';
import {connectDB} from './config/database';
import { ensureColisNumbers } from './models/colis.model';

const PORT = process.env.PORT || '5000';
const MONGO_URL = process.env.DATABASE_URL || '';
const NODE_ENV = process.env.NODE_ENV || 'development';

if (!MONGO_URL) {
  console.error('DATABASE_URL is not defined in environment. Exiting.');
  process.exit(1);
}


if (NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  console.error('JWT_SECRET must be set (at least 32 characters) in production. Exiting.');
  process.exit(1);
}

const app = createApp();
const server = http.createServer(app);

const start = async () => {
  try {
    await connectDB(MONGO_URL);

   
    const filled = await ensureColisNumbers();
    if (filled > 0) console.info(`Assigned a No colis to ${filled} existing colis.`);

    server.listen(PORT, () => {
      console.info(`Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Server startup failed:', err);
    process.exit(1);
  }
};

start();

const gracefulShutdown = (signal: string) => {
  console.info(`Received ${signal}. Shutting down gracefully...`);
  server.close(() => {
    console.info('HTTP server closed.');
    import('mongoose').then(mongoose => {
      mongoose.connection.close(false).then(() => {
        console.info('MongoDB connection closed.');
        process.exit(0);
      });
    });
  });

  setTimeout(() => {
    console.error('Forcing shutdown.');
    process.exit(1);
  }, 10_000);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));