import { Request, Response } from 'express';
import { AuthRequest } from '../middlewares/auth.middleware';
import { BackupService, InvalidBackupError } from '../services/backup.service';

// Only app deep links may be used as OAuth return targets (no open redirect to websites)
const isAllowedAppReturnUrl = (url: string): boolean =>
    /^(colisexpress|exp|exps):\/\//i.test(url);

const appendQuery = (url: string, params: Record<string, string>): string => {
    const qs = new URLSearchParams(params).toString();
    return `${url}${url.includes('?') ? '&' : '?'}${qs}`;
};

export class BackupController {
    static async getAuthUrl(req: AuthRequest, res: Response): Promise<void> {
        try {

            const adminId = req.user!.id.toString();
            const returnUrl = typeof req.query.returnUrl === 'string' ? req.query.returnUrl : undefined;

            if (returnUrl && !isAllowedAppReturnUrl(returnUrl)) {
                res.status(400).json({ message: 'Invalid returnUrl' });
                return;
            }

            const url = await BackupService.getAuthUrl(adminId, returnUrl);
            res.status(200).json({ authUrl: url });
        } catch (error: any) {
            res.status(500).json({ message: 'Error generating auth URL', error: error.message });
        }
    }


    static async googleCallback(req: Request, res: Response): Promise<void> {
        const { code, state } = req.query;
        const parsed = BackupService.parseState(typeof state === 'string' ? state : '');
        if (!parsed) {
            res.status(400).json({ message: 'Lien de connexion Google invalide ou expiré. Réessayez depuis l’application.' });
            return;
        }
        const { userId, returnUrl } = parsed;
        const safeReturnUrl = returnUrl && isAllowedAppReturnUrl(returnUrl) ? returnUrl : undefined;

        try {
            if (!code || typeof code !== 'string' || !userId) {
                throw new Error(typeof req.query.error === 'string' ? req.query.error : 'Missing code or state parameter');
            }

            const result = await BackupService.handleCallback(code, userId);

            // Mobile flow: send the browser back into the app
            if (safeReturnUrl) {
                res.redirect(appendQuery(safeReturnUrl, { status: 'connected' }));
                return;
            }
            res.status(200).json(result);
        } catch (error: any) {
            if (safeReturnUrl) {
                res.redirect(appendQuery(safeReturnUrl, { status: 'error', message: error.message }));
                return;
            }
            res.status(500).json({ message: 'Error during Google callback', error: error.message });
        }
    }

    static async getStatus(req: AuthRequest, res: Response): Promise<void> {
        try {

            const adminId = req.user!.id.toString();

            const connected = await BackupService.isConnected(adminId);
            res.status(200).json({ connected });
        } catch (error: any) {
            res.status(500).json({ message: 'Error checking status', error: error.message });
        }
    }

    static async createBackup(req: AuthRequest, res: Response): Promise<void> {
        try {
            const userId = req.user!.id.toString();
            const log = await BackupService.createBackup(userId);
            res.status(200).json({ message: 'Backup created and uploaded successfully', data: log });
        } catch (error: any) {
            res.status(500).json({ message: 'Backup failed', error: error.message });
        }
    }

    static async getHistory(req: AuthRequest, res: Response): Promise<void> {
        try {
            const userId = req.user!.id.toString();
            const history = await BackupService.getBackupHistory(userId);
            res.status(200).json({ data: history });
        } catch (error: any) {
            res.status(500).json({ message: 'Error fetching history', error: error.message });
        }
    }

    static async restore(req: AuthRequest, res: Response): Promise<void> {
        try {
            const userId = req.user!.id.toString();
            const { fileId } = req.body ?? {};

            if (!fileId || typeof fileId !== 'string') {
                res.status(400).json({ message: 'fileId is required' });
                return;
            }

            const result = await BackupService.restoreBackup(userId, fileId);
            res.status(200).json(result);
        } catch (error: any) {
            if (error instanceof InvalidBackupError) {
                res.status(400).json({ message: error.message });
                return;
            }
            res.status(500).json({ message: 'Restore failed', error: error.message });
        }
    }

    static async reset(req: AuthRequest, res: Response): Promise<void> {
        try {
            const userId = req.user!.id.toString();
            const result = await BackupService.resetDatabase(userId);
            res.status(200).json(result);
        } catch (error: any) {
            res.status(500).json({ message: 'Reset failed', error: error.message });
        }
    }

    static async importFile(req: AuthRequest, res: Response): Promise<void> {
    try {
   
      if (!req.file) {
        res.status(400).json({ message: 'Please upload a ZIP file.' });
        return;
      }

      const userId = req.user!.id.toString();
      const zipPath = req.file.path; 

      const result = await BackupService.importFromLocalZip(userId, zipPath);
      
      res.status(200).json(result);
    } catch (error: any) {
      if (error instanceof InvalidBackupError) {
        res.status(400).json({ message: error.message });
        return;
      }
      res.status(500).json({ message: 'Import failed', error: error.message });
    }
  }
}