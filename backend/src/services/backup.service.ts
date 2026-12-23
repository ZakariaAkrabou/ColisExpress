import { createOAuthClient, SCOPES } from '../utils/googleClient';
import { BackupAuth, BackupLog } from '../models/backup.model';
import { User } from '../models/user.model';
import { Location } from '../models/location.model';
import { Client } from '../models/client.model';
import { Colis } from '../models/colis.model';

import { google } from 'googleapis';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import AdmZip from 'adm-zip';
import jwt from 'jsonwebtoken';
import { Readable } from 'stream';

/** Separate from the login token secret, so a state can never be used as a login. */
const stateSecret = (): string => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not defined in environment');
  return `${process.env.JWT_SECRET}:google-state`;
};

const MAX_BACKUP_JSON_BYTES = 100 * 1024 * 1024;

/** The backup file itself is wrong (not a server problem). */
export class InvalidBackupError extends Error {}

const BACKUP_FIELDS = [
  'senderName', 'senderPhone', 'receiverName', 'receiverPhone', 'fromCity', 'toCity',
  'weight', 'price', 'quantity', 'orderInCommand', 'ncommand', 'noColis', 'isPaid',
  'isADomicile', 'status', 'date', 'description', 'image', 'direction', 'createdAt', 'updatedAt',
] as const;

/** Reads the JSON inside a backup ZIP without writing its files to disk. */
const readBackupZip = (zipPath: string): any => {
  let entry;
  try {
    entry = new AdmZip(zipPath).getEntries().find((e) => !e.isDirectory && e.entryName.endsWith('.json'));
  } catch {
    throw new InvalidBackupError('The file is not a valid ZIP.');
  }
  if (!entry) throw new InvalidBackupError('No JSON file found in the backup ZIP.');
  if (entry.header.size > MAX_BACKUP_JSON_BYTES) throw new InvalidBackupError('The backup file is too large.');
  try {
    return JSON.parse(entry.getData().toString('utf-8'));
  } catch {
    throw new InvalidBackupError('The backup file is damaged.');
  }
};

/** Checks every colis first, then writes: a bad file changes nothing. */
const restoreColis = async (data: any): Promise<void> => {
  const list = data?.colis;
  if (list === undefined || list === null) return;
  if (!Array.isArray(list)) throw new InvalidBackupError('The backup file is damaged.');

  const ops: any[] = [];
  for (const [index, item] of list.entries()) {
    const label = `Colis ${index + 1}`;
    if (!item || typeof item !== 'object' || !mongoose.isObjectIdOrHexString(item._id)) {
      throw new InvalidBackupError(`${label}: invalid id`);
    }

    // Only known fields, checked with the same rules as a normal colis
    const present = BACKUP_FIELDS.filter((f) => item[f] !== undefined && item[f] !== null);
    const doc = new Colis(Object.fromEntries(present.map((f) => [f, item[f]])));
    try {
      await doc.validate();
    } catch (error: any) {
      throw new InvalidBackupError(`${label}: ${error.message}`);
    }

    const clean = doc.toObject() as Record<string, any>;
    const set = Object.fromEntries(present.map((f) => [f, clean[f]]));
    // Backups made before No colis existed: number new colis, keep the number of existing ones
    const now = new Date();
    const setOnInsert = Object.fromEntries(
      Object.entries({ noColis: clean.noColis, createdAt: now, updatedAt: now }).filter(([f]) => set[f] === undefined)
    );
    ops.push({
      updateOne: {
        filter: { _id: new mongoose.Types.ObjectId(String(item._id)) },
        update: { $set: set, ...(Object.keys(setOnInsert).length ? { $setOnInsert: setOnInsert } : {}) },
        upsert: true,
      },
    });
  }

  // Direct driver call: mongoose would replace the original createdAt (values are already checked above)
  if (ops.length > 0) await Colis.collection.bulkWrite(ops);
};

export class BackupService {

  static async getAuthUrl(userId: string, returnUrl?: string) {
    const oauth2Client = createOAuthClient();

    // Signed and short-lived, so nobody can link their own Drive to an admin account
    const state = jwt.sign({ uid: userId, returnUrl }, stateSecret(), { expiresIn: '15m' });

    const url = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'select_account consent',
      scope: SCOPES,
      state,
    });

    return url;
  }

  /** Reads the state created by getAuthUrl; null when forged or expired. */
  static parseState(state: string): { userId: string; returnUrl?: string } | null {
    try {
      const data = jwt.verify(state, stateSecret(), { algorithms: ['HS256'] }) as { uid?: string; returnUrl?: string };
      return data.uid ? { userId: data.uid, returnUrl: data.returnUrl } : null;
    } catch {
      return null;
    }
  }


  static async handleCallback(code: string, userId: string) {
    const oauth2Client = createOAuthClient();
    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.refresh_token) {
      throw new Error('No refresh token received. Try revoking access and authorizing again.');
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);

    await BackupAuth.findOneAndUpdate(
      { userId: userObjectId },
      { refreshToken: tokens.refresh_token },
      { upsert: true, new: true }
    );

    return { message: 'Google Drive connected successfully' };
  }


  static async isConnected(userId: string) {
    const auth = await BackupAuth.findOne({ userId: new mongoose.Types.ObjectId(userId) });
    return !!auth;
  }

    static async createBackup(userId: string) {
    let filePath = '';
    let zipPath = '';

    try {
      
      const auth = await BackupAuth.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (!auth) throw new Error('Google Drive is not connected.');

     
      const data = {
        // users: await User.find({}),
        // locations: await Location.find({}),
        // clients: await Client.find({}),
        colis: await Colis.find({}),
        exportedAt: new Date(),
      };

    
      const jsonString = JSON.stringify(data, null, 2);
      const tempDir = path.join(process.cwd(), 'temp');
      if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
      }

      const dateStr = new Date().toISOString().split('T')[0];
      const fileName = `colisexpress_backup_${dateStr}.json`;
      filePath = path.join(tempDir, fileName);
      fs.writeFileSync(filePath, jsonString);

      const zip = new AdmZip();
      zip.addLocalFile(filePath);
      const zipFileName = `colisexpress_backup_${dateStr}.zip`;
      zipPath = path.join(tempDir, zipFileName);
      zip.writeZip(zipPath);

      const fileSize = fs.statSync(zipPath).size;

    
      const oauth2Client = createOAuthClient();
      oauth2Client.setCredentials({ refresh_token: auth.refreshToken });
      const drive = google.drive({ version: 'v3', auth: oauth2Client });

     
      let folderId;
      const folderRes = await drive.files.list({
        q: "name='ColisExpress Backups' and mimeType='application/vnd.google-apps.folder' and trashed=false",
        fields: 'files(id)',
      });

      if (folderRes.data.files && folderRes.data.files.length > 0) {
        folderId = folderRes.data.files[0].id;
      } else {
        const folder = await drive.files.create({
          requestBody: { name: 'ColisExpress Backups', mimeType: 'application/vnd.google-apps.folder' },
          fields: 'id',
        });
        folderId = folder.data.id;
      }

      
      const fileBuffer = fs.readFileSync(zipPath);
      const bufferStream = new Readable();
      bufferStream.push(fileBuffer);
      bufferStream.push(null); 

      const fileMetadata = { name: zipFileName, parents: folderId ? [folderId] : [] };
      const media = { mimeType: 'application/zip', body: bufferStream };

      const driveResponse = await drive.files.create({
        requestBody: fileMetadata,
        media: media,
        fields: 'id, name, size',
      });

      
      const log = await BackupLog.create({
        userId: new mongoose.Types.ObjectId(userId),
        fileName: driveResponse.data.name || zipFileName,
        fileId: driveResponse.data.id || 'unknown-id',
        size: fileSize,
        status: 'success',
      });

      return log;

    } catch (error: any) {
    
      await BackupLog.create({
        userId: new mongoose.Types.ObjectId(userId),
        fileName: `failed_backup_${new Date().toISOString()}`,
        fileId: 'none',
        size: 0,
        status: 'failed',
        errorMessage: error.message,
      }).catch(err => console.error("Could not save backup log:", err));

      throw new Error(`Backup failed: ${error.message}`);
      
    } finally {
      
      if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
      if (zipPath && fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
    }
  }

  static async getBackupHistory(userId: string) {
    return await BackupLog.find({ userId: new mongoose.Types.ObjectId(userId) }).sort({ createdAt: -1 });
  }

  static async restoreBackup(userId: string, fileId: string) {
    let zipPath = '';

    try {
    
      const auth = await BackupAuth.findOne({ userId: new mongoose.Types.ObjectId(userId) });
      if (!auth) throw new Error('Google Drive is not connected.');

      const oauth2Client = createOAuthClient();
      oauth2Client.setCredentials({ refresh_token: auth.refreshToken });
      const drive = google.drive({ version: 'v3', auth: oauth2Client });

    
      const tempDir = path.join(process.cwd(), 'temp');
      if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

      const res = await drive.files.get(
        { fileId: fileId, alt: 'media' },
        { responseType: 'stream' }
      );

      zipPath = path.join(tempDir, `restore_${Date.now()}.zip`);
      const dest = fs.createWriteStream(zipPath);
      
      await new Promise((resolve, reject) => {
        res.data
          .on('end', () => resolve(true))
          .on('error', (err: any) => reject(err))
          .pipe(dest);
      });


      await restoreColis(readBackupZip(zipPath));

      return { message: 'Backup restored successfully', restoredAt: new Date() };

    } catch (error: any) {
      if (error instanceof InvalidBackupError) throw error;
      throw new Error(`Restore failed: ${error.message}`);
    } finally {
     
      if (zipPath && fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
    }
  }

   static async resetDatabase(userId: string) {
    try {
      await this.createBackup(userId);

    
      // await Location.deleteMany({});
      // await Client.deleteMany({});
      await Colis.deleteMany({});
      
    

      return { message: 'All data has been backed up and successfully reset.' };
    } catch (error: any) {
      throw new Error(`Reset failed (Backup was not completed): ${error.message}`);
    }
  }

  static async importFromLocalZip(userId: string, zipPath: string) {
    try {
      await restoreColis(readBackupZip(zipPath));

      return { message: 'Data imported successfully from uploaded file' };

    } catch (error: any) {
      if (error instanceof InvalidBackupError) throw error;
      throw new Error(`Import failed: ${error.message}`);
    } finally {
      
      if (fs.existsSync(zipPath)) {
        fs.unlinkSync(zipPath);
      }
    }
  }

}