import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
  Image,
  Modal,
  ActivityIndicator,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import * as DocumentPicker from 'expo-document-picker';
import Constants from 'expo-constants';
import {
  Settings as SettingsIcon,
  Shield,
  ChevronRight,
  Upload,
  Trash2,
  LogOut,
  Mail,
  RefreshCw,
  Users,
  Info,
  FolderOpen,
} from 'lucide-react-native';
import type { Colis } from '../colis/colis_page';
import type { Client } from '../../types/clients.types';
import { logout } from '../../features/auth/auth.api';
import { getCurrentUser, CurrentUser } from '../../features/auth/session';
import { storage } from '../../services/storage';
import UserManagement from '../admin/userManagement';
import {
  getGoogleAuthUrl,
  getGoogleDriveStatus,
  createBackup,
  getBackupHistory,
  importBackupFile,
  resetDatabase,
  withAccountChooser,
} from '../../features/admin/backup.api';

/* ------------------------------------------------------------------ */
/* Theme (same palette as the rest of the app)                         */
/* ------------------------------------------------------------------ */
const C = {
  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  primarySoft: '#EFF6FF',
  primaryBorder: '#BFDBFE',
  bg: '#F8FAFC',
  card: '#FFFFFF',
  border: '#E2E8F0',
  divider: '#F1F5F9',
  text: '#0F172A',
  textMuted: '#64748B',
  textSoft: '#94A3B8',
  success: '#16A34A',
  successSoft: '#F0FDF4',
  danger: '#DC2626',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',
};

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Link the backend redirects to after Google sign-in.
 * - Running from the dev server (Expo Go): exp://<metro-host>/--/google-auth
 *   (Expo Go cannot open the custom colisexpress:// scheme)
 * - Installed build: colisexpress://google-auth
 */
const getGoogleReturnUrl = (): string => {
  const hostUri = Constants.expoConfig?.hostUri;
  if (__DEV__ && hostUri) {
    return `exp://${hostUri.replace(/\/$/, '')}/--/google-auth`;
  }
  return Linking.createURL('google-auth');
};

/** Backend sends { message: 'Backup failed', error: '<real reason>' } — show the real reason. */
const getApiErrorMessage = (error: any, fallback: string): string => {
  const data = error?.response?.data;
  if (data?.error && data?.message) return `${data.message} : ${data.error}`;
  return data?.error || data?.message || error?.message || fallback;
};

const isGoogleAuthError = (msg: string) =>
  /invalid_grant|invalid_client|unauthorized_client|invalid_token|invalid credentials|not connected|refresh token|token has been expired|revoked/i.test(
    msg
  );

const isZipFile = (name?: string | null, mime?: string | null) =>
  !!(name && name.toLowerCase().endsWith('.zip')) ||
  mime === 'application/zip' ||
  mime === 'application/x-zip-compressed';

const formatDateTime = (date: Date) =>
  `${date.toLocaleDateString('fr-FR')} à ${String(date.getHours()).padStart(2, '0')}:${String(
    date.getMinutes()
  ).padStart(2, '0')}`;

const getInitials = (name?: string) => {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?';
};

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */
export interface UserProfile {
  name: string;
  email: string;
  role: string;
}

export interface SettingsPageProps {
  direction?: 'FR_TO_MA' | 'MA_TO_FR';
  onChangeDirection?: (newDirection: 'FR_TO_MA' | 'MA_TO_FR') => void;
  onResetDirection?: () => void;
  colisList?: Colis[];
  clientsList?: Client[];
  onUpdateColisList?: (colis: Colis[]) => void;
  onClearAllData?: () => void;
  onRestoreDefaultData?: () => void;
  onLogout?: () => void;
  user?: UserProfile;
}

export const GoogleDriveIcon = ({ size = 24 }: { size?: number }) => (
  <Image
    source={require('../../assets/Google_Drive.png')}
    style={{ width: size, height: size }}
    resizeMode="contain"
  />
);

/* ------------------------------------------------------------------ */
/* Small UI pieces                                                     */
/* ------------------------------------------------------------------ */
const SectionTitle = ({ children }: { children: string }) => (
  <Text style={styles.sectionTitle}>{children}</Text>
);

interface RowProps {
  icon: React.ReactNode;
  iconBg: string;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  loading?: boolean;
  loadingColor?: string;
  danger?: boolean;
  right?: React.ReactNode;
  last?: boolean;
}

const Row = ({
  icon,
  iconBg,
  title,
  subtitle,
  onPress,
  loading,
  loadingColor = C.primary,
  danger,
  right,
  last,
}: RowProps) => (
  <TouchableOpacity
    style={[styles.row, !last && styles.rowDivider]}
    onPress={onPress}
    disabled={!onPress || loading}
    activeOpacity={0.7}
  >
    <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
      {loading ? <ActivityIndicator size="small" color={loadingColor} /> : icon}
    </View>
    <View style={styles.rowText}>
      <Text style={[styles.rowTitle, danger && { color: C.danger }]}>{title}</Text>
      {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
    </View>
    {right !== undefined ? right : onPress ? <ChevronRight size={18} color={danger ? C.danger : C.textSoft} /> : null}
  </TouchableOpacity>
);

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function SettingsPage({
  onClearAllData,
  onUpdateColisList,
  onLogout,
}: SettingsPageProps) {
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  // Logged-in user (GET /auth/me). Shown read-only: nobody edits their info here.
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const isAdmin = currentUser?.role === 'admin';

  // Google Drive
  const [driveAction, setDriveAction] = useState<'connecting' | 'backing_up' | null>(null);
  const isDriveBusy = driveAction !== null;
  const [isDriveConnected, setIsDriveConnected] = useState<boolean | null>(null);
  const [isLoadingDriveStatus, setIsLoadingDriveStatus] = useState(false);
  const [lastDriveBackup, setLastDriveBackup] = useState<string | null>(null);

  // Import / Reset / Logout
  const [isImporting, setIsImporting] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [showImportPermission, setShowImportPermission] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [showUserManagement, setShowUserManagement] = useState(false);

  useEffect(() => {
    (async () => {
      const user = await getCurrentUser();
      if (!isMounted.current) return;
      setCurrentUser(user);
      setIsLoadingUser(false);
      if (user?.role === 'admin') checkDriveStatus();
    })();
  }, []);

  const checkDriveStatus = async () => {
    try {
      setIsLoadingDriveStatus(true);
      const statusRes = await getGoogleDriveStatus();
      if (!isMounted.current) return;
      setIsDriveConnected(statusRes.connected);

      try {
        const historyRes = await getBackupHistory();
        const latest = historyRes.data?.find((b) => b.status === 'success');
        if (latest && isMounted.current) setLastDriveBackup(formatDateTime(new Date(latest.createdAt)));
      } catch (histErr) {
        console.warn('Erreur historique backup:', histErr);
      }
    } catch (err) {
      console.warn('Erreur vérification statut Google Drive:', err);
      if (isMounted.current) setIsDriveConnected(false);
    } finally {
      if (isMounted.current) setIsLoadingDriveStatus(false);
    }
  };

  /* --------------------------- Google Drive --------------------------- */
  /**
   * Native: opens Google's account chooser in an auth session. After sign-in the
   * backend callback redirects to the app link (?status=connected), which closes
   * the browser and brings the user back here.
   * Web: opens a popup and polls /backup/google/status until connected.
   */
  const connectGoogleDrive = async (isReconnect = false): Promise<boolean> => {
    setDriveAction('connecting');
    try {
      let connected = false;

      if (Platform.OS !== 'web') {
        const returnUrl = getGoogleReturnUrl();
        const res = await getGoogleAuthUrl(returnUrl);
        if (!res.authUrl) throw new Error('URL de connexion non disponible.');

        const result = await WebBrowser.openAuthSessionAsync(res.authUrl, returnUrl, {
          showTitle: true,
          toolbarColor: C.primaryDark,
          secondaryToolbarColor: C.primarySoft,
          enableDefaultShareMenuItem: false,
        });

        if (result.type === 'success') {
          const { queryParams } = Linking.parse(result.url);
          if (queryParams?.status === 'error') {
            throw new Error(String(queryParams.message || 'La connexion Google a échoué.'));
          }
          connected = queryParams?.status === 'connected';
        }

        // Confirm with the backend (also covers a browser closed by hand)
        if (!connected && !isReconnect) {
          try {
            connected = (await getGoogleDriveStatus()).connected;
          } catch {
            connected = false;
          }
        }
        if (result.type !== 'success' && !connected) {
          return false; // user closed Google without choosing an account
        }
      } else {
        const res = await getGoogleAuthUrl();
        if (!res.authUrl) throw new Error('URL de connexion non disponible.');
        const popup = window.open(withAccountChooser(res.authUrl), 'google_auth', 'width=500,height=650');
        if (!popup) {
          throw new Error('La fenêtre Google a été bloquée. Autorisez les popups pour ce site.');
        }

        const startedAt = Date.now();
        while (Date.now() - startedAt < 3 * 60 * 1000 && isMounted.current) {
          await new Promise((r) => setTimeout(r, 2500));
          const closed = popup.closed;
          if (!isReconnect || closed) {
            try {
              connected = (await getGoogleDriveStatus()).connected;
            } catch {
              connected = false;
            }
          }
          if ((connected && !isReconnect) || closed) break;
        }
        if (connected && !popup.closed) popup.close();
      }

      if (isMounted.current) setIsDriveConnected(connected);
      if (!connected) {
        Alert.alert(
          'Google Drive non connecté',
          "La connexion à Google n'a pas été confirmée. Réessayez et choisissez votre compte Google."
        );
      }
      return connected;
    } catch (error: any) {
      Alert.alert('Erreur de connexion', getApiErrorMessage(error, 'Impossible de se connecter à Google.'));
      return false;
    } finally {
      if (isMounted.current) setDriveAction(null);
    }
  };

  const runDriveBackup = async (): Promise<void> => {
    setDriveAction('backing_up');
    try {
      const res = await createBackup();
      if (isMounted.current) setLastDriveBackup(formatDateTime(new Date()));
      Alert.alert(
        'Sauvegarde réussie',
        res.message || 'Vos données ont été sauvegardées sur Google Drive avec succès.'
      );
    } catch (error: any) {
      const msg = getApiErrorMessage(error, 'Échec de la sauvegarde sur Google Drive.');
      if (isGoogleAuthError(msg)) {
        // Stored Google token is no longer valid: ask the user to pick an account again
        Alert.alert(
          'Reconnexion Google requise',
          `L'accès à Google Drive a expiré ou a été révoqué.\n\n${msg}`,
          [
            { text: 'Annuler', style: 'cancel' },
            {
              text: 'Choisir un compte',
              onPress: async () => {
                const ok = await connectGoogleDrive(true);
                if (ok) runDriveBackup();
              },
            },
          ]
        );
      } else {
        Alert.alert('Erreur de sauvegarde', msg);
      }
    } finally {
      if (isMounted.current) setDriveAction(null);
    }
  };

  const handleGoogleDriveBackup = async () => {
    if (driveAction) return;
    if (!isDriveConnected) {
      const ok = await connectGoogleDrive(false);
      if (ok) await runDriveBackup();
      return;
    }
    await runDriveBackup();
  };

  const handleChangeGoogleAccount = async () => {
    if (driveAction) return;
    const ok = await connectGoogleDrive(true);
    if (ok) Alert.alert('Google Drive connecté', 'Votre compte Google Drive est connecté.');
  };

  /* ------------------------------ Import ------------------------------ */
  // Step 1: popup asking the user to allow access to their files
  const handleImportZip = () => {
    if (isImporting) return;
    setShowImportPermission(true);
  };

  const uploadZip = async (formData: FormData) => {
    setIsImporting(true);
    try {
      const res = await importBackupFile(formData);
      Alert.alert('Importation réussie', res.message || 'La sauvegarde a été importée avec succès.');
    } catch (error: any) {
      Alert.alert("Erreur d'importation", getApiErrorMessage(error, "Échec de l'importation du fichier ZIP."));
    } finally {
      if (isMounted.current) setIsImporting(false);
    }
  };

  // Step 2: user accepted -> open the system file picker and upload
  const pickAndImportZip = async () => {
    setShowImportPermission(false);
    if (isImporting) return;

    if (Platform.OS === 'web') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.zip,application/zip,application/x-zip-compressed';
      input.onchange = async (e: any) => {
        const file = e.target?.files?.[0];
        if (!file) return;
        if (!isZipFile(file.name, file.type)) {
          Alert.alert('Fichier invalide', 'Veuillez choisir une archive .zip de sauvegarde des colis.');
          return;
        }
        const formData = new FormData();
        formData.append('file', file);
        await uploadZip(formData);
      };
      input.click();
      return;
    }

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/zip', 'application/x-zip-compressed', '*/*'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;

      const asset = result.assets[0];
      if (!isZipFile(asset.name, asset.mimeType)) {
        Alert.alert('Fichier invalide', 'Veuillez choisir une archive .zip de sauvegarde des colis.');
        return;
      }

      const formData = new FormData();
      formData.append('file', {
        uri: asset.uri,
        name: asset.name || 'backup.zip',
        type: asset.mimeType || 'application/zip',
      } as any);
      await uploadZip(formData);
    } catch (error: any) {
      Alert.alert("Erreur d'importation", getApiErrorMessage(error, "Impossible d'ouvrir le fichier."));
    }
  };

  /* ------------------------------ Reset ------------------------------- */
  const handleResetDatabase = async () => {
    if (isResetting) return;

    // The backend backs up to Google Drive before deleting: Drive must be connected
    if (!isDriveConnected) {
      Alert.alert(
        'Google Drive requis',
        "Une sauvegarde sur Google Drive est créée avant la réinitialisation. Connectez d'abord votre compte Google.",
        [
          { text: 'Annuler', style: 'cancel' },
          {
            text: 'Connecter Google',
            onPress: async () => {
              const ok = await connectGoogleDrive(false);
              if (ok) handleResetDatabase();
            },
          },
        ]
      );
      return;
    }

    const confirmTitle = 'Réinitialiser la base de données';
    const confirmMsg =
      'Une sauvegarde complète sera envoyée sur Google Drive, puis tous les colis seront supprimés.\n\nCette opération est irréversible.';

    const executeReset = async () => {
      setIsResetting(true);
      try {
        const res = await resetDatabase();
        Alert.alert(
          'Réinitialisation réussie',
          res.message || 'Toutes les données ont été sauvegardées et réinitialisées avec succès.'
        );
        onClearAllData?.();
        onUpdateColisList?.([]);
        checkDriveStatus();
      } catch (error: any) {
        Alert.alert('Erreur', getApiErrorMessage(error, 'Erreur lors de la réinitialisation de la base de données.'));
      } finally {
        if (isMounted.current) setIsResetting(false);
      }
    };

    if (Platform.OS === 'web') {
      if (window.confirm(`${confirmTitle}\n\n${confirmMsg}`)) await executeReset();
    } else {
      Alert.alert(confirmTitle, confirmMsg, [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Réinitialiser', style: 'destructive', onPress: executeReset },
      ]);
    }
  };

  /* ------------------------------ Logout ------------------------------ */
  const executeLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      const token = await storage.getToken();
      await logout(token || undefined);
    } catch (error: any) {
      console.warn('[SettingsPage] Erreur API logout:', error?.response?.data?.message || error?.message);
    } finally {
      try {
        await storage.removeToken();
      } catch (storageError) {
        console.warn('Error clearing auth store:', storageError);
      }
      setIsLoggingOut(false);
      onLogout?.();
    }
  };

  const handleLogout = () => {
    const message = 'Voulez-vous vraiment vous déconnecter ?';
    if (Platform.OS === 'web') {
      const confirmed =
        typeof window !== 'undefined' && typeof window.confirm === 'function' ? window.confirm(message) : true;
      if (confirmed) executeLogout();
    } else {
      Alert.alert('Déconnexion', message, [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Se déconnecter', style: 'destructive', onPress: executeLogout },
      ]);
    }
  };

  if (showUserManagement) {
    return <UserManagement onBack={() => setShowUserManagement(false)} />;
  }

  const roleLabel = currentUser
    ? currentUser.role === 'admin'
      ? 'Administrateur'
      : 'Ramasseur'
    : '';

  const driveStatusLabel =
    isDriveConnected === null ? 'Vérification...' : isDriveConnected ? 'Connecté' : 'Non connecté';

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* ---------- Page title (inside the page, no second header) ---------- */}
        <View style={styles.pageTitleRow}>
          <View style={styles.pageTitleIcon}>
            <SettingsIcon size={20} color={C.primaryDark} strokeWidth={2.4} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.pageTitle}>Paramètres</Text>
            <Text style={styles.pageSubtitle}>Compte, sauvegarde et données</Text>
          </View>
        </View>

        {/* ---------- Profile ---------- */}
        <View style={styles.card}>
          {isLoadingUser ? (
            <View style={styles.profileLoading}>
              <ActivityIndicator color={C.primary} />
            </View>
          ) : (
            <View style={styles.profileRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{getInitials(currentUser?.name)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {currentUser?.name || roleLabel || 'Utilisateur'}
                </Text>
                {currentUser?.email ? (
                  <View style={styles.profileEmailRow}>
                    <Mail size={13} color={C.textMuted} style={{ marginRight: 5 }} />
                    <Text style={styles.profileEmail} numberOfLines={1}>
                      {currentUser.email}
                    </Text>
                  </View>
                ) : null}
              </View>
              {roleLabel ? (
                <View style={styles.roleBadge}>
                  <Shield size={11} color={C.primaryDark} style={{ marginRight: 4 }} />
                  <Text style={styles.roleBadgeText}>{roleLabel}</Text>
                </View>
              ) : null}
            </View>
          )}
        </View>

        {isAdmin && (
          <>
            {/* ---------- Administration ---------- */}
            <SectionTitle>Administration</SectionTitle>
            <View style={styles.card}>
              <Row
                icon={<Users size={18} color={C.primary} strokeWidth={2.2} />}
                iconBg={C.primarySoft}
                title="Gestion des utilisateurs"
                subtitle="Comptes administrateurs et ramasseurs"
                onPress={() => setShowUserManagement(true)}
                last
              />
            </View>

            {/* ---------- Google Drive ---------- */}
            <SectionTitle>Sauvegarde Google Drive</SectionTitle>
            <View style={styles.card}>
              <View style={styles.driveHeader}>
                <View style={styles.driveIconBox}>
                  <GoogleDriveIcon size={24} />
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.driveTitleRow}>
                    <Text style={styles.rowTitle}>Google Drive</Text>
                    <View
                      style={[
                        styles.statusPill,
                        isDriveConnected ? styles.statusPillOn : styles.statusPillOff,
                      ]}
                    >
                      {isLoadingDriveStatus ? (
                        <ActivityIndicator size={10} color={C.textMuted} style={{ marginRight: 4 }} />
                      ) : (
                        <View
                          style={[
                            styles.statusDot,
                            { backgroundColor: isDriveConnected ? C.success : C.textSoft },
                          ]}
                        />
                      )}
                      <Text
                        style={[
                          styles.statusPillText,
                          { color: isDriveConnected ? C.success : C.textMuted },
                        ]}
                      >
                        {driveStatusLabel}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.rowSubtitle}>
                    Dernière sauvegarde : {lastDriveBackup || 'aucune'}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={checkDriveStatus}
                  style={styles.iconButton}
                  disabled={isLoadingDriveStatus}
                  accessibilityLabel="Actualiser le statut Google Drive"
                >
                  <RefreshCw size={16} color={C.textMuted} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.primaryButton, isDriveBusy && { opacity: 0.85 }]}
                onPress={handleGoogleDriveBackup}
                disabled={isDriveBusy}
                activeOpacity={0.85}
              >
                {isDriveBusy ? (
                  <ActivityIndicator color="#FFFFFF" size="small" style={{ marginRight: 8 }} />
                ) : (
                  <View style={styles.primaryButtonIcon}>
                    <GoogleDriveIcon size={16} />
                  </View>
                )}
                <Text style={styles.primaryButtonText}>
                  {driveAction === 'connecting'
                    ? 'En attente de Google...'
                    : driveAction === 'backing_up'
                    ? 'Sauvegarde en cours...'
                    : 'Sauvegarder sur Google Drive'}
                </Text>
              </TouchableOpacity>

              {isDriveConnected ? (
                <TouchableOpacity
                  onPress={handleChangeGoogleAccount}
                  disabled={isDriveBusy}
                  style={styles.linkButton}
                >
                  <Text style={styles.linkButtonText}>Changer de compte Google</Text>
                </TouchableOpacity>
              ) : null}
            </View>

            {/* ---------- Data ---------- */}
            <SectionTitle>Données</SectionTitle>
            <View style={styles.card}>
              <Row
                icon={<Upload size={18} color={C.success} strokeWidth={2.2} />}
                iconBg={C.successSoft}
                title={isImporting ? 'Importation en cours...' : 'Importer des colis'}
                subtitle="Depuis une archive ZIP de sauvegarde"
                onPress={handleImportZip}
                loading={isImporting}
                loadingColor={C.success}
              />
              <Row
                icon={<Trash2 size={18} color={C.danger} strokeWidth={2.2} />}
                iconBg={C.dangerSoft}
                title={isResetting ? 'Réinitialisation en cours...' : 'Réinitialiser la base de données'}
                subtitle="Sauvegarde sur Drive puis suppression des colis"
                onPress={handleResetDatabase}
                loading={isResetting}
                loadingColor={C.danger}
                danger
                last
              />
            </View>
          </>
        )}

        {/* ---------- App info (admin only: a ramasseur sees only his info + logout) ---------- */}
        {isAdmin && (
          <>
            <SectionTitle>Application</SectionTitle>
            <View style={styles.card}>
              <Row
                icon={<Info size={18} color={C.textMuted} strokeWidth={2.2} />}
                iconBg={C.divider}
                title="Version"
                subtitle="ColisExpress Mobile"
                right={
                  <View style={styles.versionBadge}>
                    <Text style={styles.versionBadgeText}>v{Constants.expoConfig?.version || '1.0.0'}</Text>
                  </View>
                }
                last
              />
            </View>
          </>
        )}

        {/* ---------- Logout ---------- */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.8}
          disabled={isLoggingOut}
        >
          {isLoggingOut ? (
            <ActivityIndicator color={C.danger} size="small" />
          ) : (
            <>
              <LogOut size={18} color={C.danger} strokeWidth={2.2} style={{ marginRight: 8 }} />
              <Text style={styles.logoutButtonText}>Se déconnecter</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* ---------- Import: file access permission popup ---------- */}
      <Modal
        visible={showImportPermission}
        transparent
        animationType="fade"
        onRequestClose={() => setShowImportPermission(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalIcon}>
              <FolderOpen size={26} color={C.primary} strokeWidth={2.2} />
            </View>
            <Text style={styles.modalTitle}>Accès à vos fichiers</Text>
            <Text style={styles.modalText}>
              ColisExpress a besoin d'accéder à vos dossiers pour que vous puissiez choisir
              l'archive ZIP de sauvegarde des colis à importer.{'\n\n'}
              Seul le fichier que vous sélectionnez sera envoyé.
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonSecondary]}
                onPress={() => setShowImportPermission(false)}
              >
                <Text style={styles.modalButtonSecondaryText}>Refuser</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.modalButtonPrimary]}
                onPress={pickAndImportZip}
              >
                <Text style={styles.modalButtonPrimaryText}>Autoriser</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.bg,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },

  /* Page title */
  pageTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  pageTitleIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: C.text,
  },
  pageSubtitle: {
    fontSize: 13,
    color: C.textMuted,
    marginTop: 1,
    fontWeight: '500',
  },

  sectionTitle: {
    color: C.textSoft,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 8,
    marginBottom: 8,
    marginLeft: 4,
  },

  /* Card */
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: 14,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1.5,
  },

  /* Profile */
  profileLoading: {
    paddingVertical: 22,
    alignItems: 'center',
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  profileName: {
    color: C.text,
    fontSize: 16,
    fontWeight: '800',
  },
  profileEmailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 3,
  },
  profileEmail: {
    color: C.textMuted,
    fontSize: 12.5,
    fontWeight: '500',
    flexShrink: 1,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.primarySoft,
    borderWidth: 1,
    borderColor: C.primaryBorder,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    marginLeft: 8,
  },
  roleBadgeText: {
    color: C.primaryDark,
    fontSize: 11,
    fontWeight: '700',
  },

  /* Rows */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: C.divider,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  rowText: {
    flex: 1,
    marginRight: 8,
  },
  rowTitle: {
    color: C.text,
    fontSize: 14,
    fontWeight: '700',
  },
  rowSubtitle: {
    color: C.textMuted,
    fontSize: 12,
    marginTop: 2,
  },

  /* Google Drive */
  driveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 12,
  },
  driveIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: C.bg,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  driveTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
  },
  statusPillOn: {
    backgroundColor: C.successSoft,
    borderColor: '#BBF7D0',
  },
  statusPillOff: {
    backgroundColor: C.divider,
    borderColor: C.border,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  iconButton: {
    padding: 8,
    borderRadius: 10,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primary,
    paddingVertical: 13,
    borderRadius: 12,
    marginBottom: 12,
  },
  primaryButtonIcon: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  linkButton: {
    alignSelf: 'center',
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginTop: -4,
    marginBottom: 10,
  },
  linkButtonText: {
    color: C.primary,
    fontSize: 12.5,
    fontWeight: '600',
  },

  /* Version */
  versionBadge: {
    backgroundColor: C.divider,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  versionBadgeText: {
    color: C.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },

  /* Logout */
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.dangerSoft,
    borderWidth: 1,
    borderColor: C.dangerBorder,
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 4,
  },
  logoutButtonText: {
    color: C.danger,
    fontSize: 14,
    fontWeight: '700',
  },

  /* Modal */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 8,
  },
  modalIcon: {
    alignSelf: 'center',
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    color: C.text,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  modalText: {
    color: C.textMuted,
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 8,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalButtonSecondary: {
    backgroundColor: C.divider,
  },
  modalButtonSecondaryText: {
    color: C.textMuted,
    fontSize: 14,
    fontWeight: '700',
  },
  modalButtonPrimary: {
    backgroundColor: C.primary,
  },
  modalButtonPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
