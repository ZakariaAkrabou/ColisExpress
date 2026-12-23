import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User } from '../models/user.model';

dotenv.config({ quiet: true });

const seedAdmin = async () => {
  try {
    const mongoURL = process.env.DATABASE_URL || '';
    if (!mongoURL) throw new Error('DATABASE_URL is missing');

    await mongoose.connect(mongoURL);

    // Production: set ADMIN_EMAIL and ADMIN_PASSWORD in .env before running the seed
    const isProduction = process.env.NODE_ENV === 'production';
    const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || '';
    if (isProduction && (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD)) {
      throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env to create the admin in production');
    }

    if (isProduction && adminPassword.length < 12) {
      throw new Error('ADMIN_PASSWORD must be at least 12 characters');
    }

    const adminExists = await User.findOne({ email: adminEmail });
    
    if (adminExists) {
      console.log('Admin account already exists.');
      process.exit(0);
    }

    await User.create({
      name: 'Super Admin',
      email: adminEmail,
      password: adminPassword,
      role: 'admin'
    });

    console.log('Admin account created successfully.');
    console.log(`Email: ${adminEmail}`);
    if (!isProduction) console.log(`Password: ${adminPassword}`);
    process.exit(0);
  } catch (err) {
    console.error('Error seeding admin:', err);
    process.exit(1);
  }
};

seedAdmin();