import { api } from '../../services/api';

export interface GoogleDriveStatusResponse {
  connected: boolean;
}

export interface GoogleAuthUrlResponse {
  authUrl: string;
}

export interface BackupLogItem {
  _id: string;
  userId: string;
  fileName: string;
  fileId: string;
  size: number;
  status: 'success' | 'failed';
  errorMessage?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface BackupHistoryResponse {
  data: BackupLogItem[];
}

export interface BackupActionResponse {
  message: string;
  data?: any;
}

/**
 * Fetch Google OAuth URL to authorize Google Drive
 */
/**
 * @param returnUrl App deep link the backend redirects to after Google sign-in
 */
export const getGoogleAuthUrl = async (returnUrl?: string): Promise<GoogleAuthUrlResponse> => {
  const response = await api.get<GoogleAuthUrlResponse>('/backup/google/auth-url', {
    params: returnUrl ? { returnUrl } : undefined,
  });
  return response.data;
};

/**
 * Force Google to show the account chooser (client-side only, backend URL untouched otherwise).
 */
export const withAccountChooser = (authUrl: string): string => {
  if (/[?&]prompt=/.test(authUrl)) {
    return authUrl.replace(/([?&])prompt=[^&]*/, '$1prompt=select_account%20consent');
  }
  return `${authUrl}${authUrl.includes('?') ? '&' : '?'}prompt=select_account%20consent`;
};

/**
 * Check if the admin is currently connected to Google Drive
 */
export const getGoogleDriveStatus = async (): Promise<GoogleDriveStatusResponse> => {
  const response = await api.get<GoogleDriveStatusResponse>('/backup/google/status');
  return response.data;
};

/**
 * Create a backup of the database and upload to Google Drive
 */
export const createBackup = async (): Promise<BackupActionResponse> => {
  const response = await api.post<BackupActionResponse>('/backup/create');
  return response.data;
};

/**
 * Get backup history logs for current user
 */
export const getBackupHistory = async (): Promise<BackupHistoryResponse> => {
  const response = await api.get<BackupHistoryResponse>('/backup/history');
  return response.data;
};

/**
 * Upload and import a ZIP backup file
 */
export const importBackupFile = async (formData: FormData): Promise<BackupActionResponse> => {
  const response = await api.post<BackupActionResponse>('/backup/import', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    // Keep the FormData as-is (React Native builds the multipart body itself)
    transformRequest: (data) => data,
    timeout: 120000,
  });
  return response.data;
};

/**
 * Restore a backup from Google Drive by fileId
 */
export const restoreBackup = async (fileId: string): Promise<BackupActionResponse> => {
  const response = await api.post<BackupActionResponse>('/backup/restore', { fileId });
  return response.data;
};

/**
 * Reset database (backs up to Google Drive first, then cleans colis)
 */
export const resetDatabase = async (): Promise<BackupActionResponse> => {
  const response = await api.post<BackupActionResponse>('/backup/reset');
  return response.data;
};
