import type {
  BackendColis,
  BackendColisStatus,
  ParcelRecord,
  StatusType,
} from '../types/tracking.types';
import { API_URL, ApiError, apiGet, resolveAssetUrl } from './api';

// ─── Status map — mirrors backend colis.model.ts COLIS_STATUSES ──────────────
// Progression steps (0..6):
// 0=Ramassé, 1=En entrepôt, 2=En transit, 3=En bateau, 4=En douane, 5=Grand entrepôt, 6=Livré
// Exception statuses: 'Annulé', 'En retour'

interface StatusMeta {
  stepIndex: number;
  statusType: StatusType;
  statusText: { fr: string; en: string };
  headline: (toCity: string) => { fr: string; en: string };
  isDelivered: boolean;
  isCancelled: boolean;
  isReturned: boolean;
}

const STATUS_MAP: Record<BackendColisStatus, StatusMeta> = {
  Ramassé: {
    stepIndex: 0,
    statusType: 'active',
    statusText: { fr: 'Ramassé', en: 'Picked Up' },
    headline: () => ({
      fr: 'Colis ramassé et enregistré par notre équipe',
      en: 'Parcel picked up and registered by our team',
    }),
    isDelivered: false,
    isCancelled: false,
    isReturned: false,
  },
  'En entrepôt': {
    stepIndex: 1,
    statusType: 'active',
    statusText: { fr: 'En entrepôt', en: 'At Warehouse' },
    headline: () => ({
      fr: 'Colis réceptionné et trié dans notre entrepôt',
      en: 'Parcel received and sorted at our warehouse',
    }),
    isDelivered: false,
    isCancelled: false,
    isReturned: false,
  },
  'En transit': {
    stepIndex: 2,
    statusType: 'transit',
    statusText: { fr: 'En transit', en: 'In Transit' },
    headline: (toCity) => ({
      fr: `En transit vers ${toCity}`,
      en: `In transit to ${toCity}`,
    }),
    isDelivered: false,
    isCancelled: false,
    isReturned: false,
  },
  'En bateau': {
    stepIndex: 3,
    statusType: 'transit',
    statusText: { fr: 'En bateau', en: 'By Sea' },
    headline: (toCity) => ({
      fr: `Traversée maritime en cours vers ${toCity}`,
      en: `Sea freight crossing in progress to ${toCity}`,
    }),
    isDelivered: false,
    isCancelled: false,
    isReturned: false,
  },
  'En douane': {
    stepIndex: 4,
    statusType: 'transit',
    statusText: { fr: 'En douane', en: 'At Customs' },
    headline: () => ({
      fr: 'Colis en cours de contrôle douanier',
      en: 'Parcel undergoing customs clearance',
    }),
    isDelivered: false,
    isCancelled: false,
    isReturned: false,
  },
  'Grand entrepôt': {
    stepIndex: 5,
    statusType: 'active',
    statusText: { fr: 'Grand entrepôt', en: 'Main Hub' },
    headline: (toCity) => ({
      fr: `Arrivé au grand entrepôt régional pour ${toCity}`,
      en: `Arrived at regional main hub for ${toCity}`,
    }),
    isDelivered: false,
    isCancelled: false,
    isReturned: false,
  },
  Livré: {
    stepIndex: 6,
    statusType: 'delivered',
    statusText: { fr: 'Livré', en: 'Delivered' },
    headline: () => ({
      fr: 'Colis livré avec succès au destinataire',
      en: 'Parcel successfully delivered to recipient',
    }),
    isDelivered: true,
    isCancelled: false,
    isReturned: false,
  },
  Annulé: {
    stepIndex: 0,
    statusType: 'cancelled',
    statusText: { fr: 'Annulé', en: 'Cancelled' },
    headline: () => ({
      fr: 'Expédition annulée',
      en: 'Shipment cancelled',
    }),
    isDelivered: false,
    isCancelled: true,
    isReturned: false,
  },
  'En retour': {
    stepIndex: 0,
    statusType: 'returned',
    statusText: { fr: 'En retour', en: 'Returning' },
    headline: () => ({
      fr: "Colis en cours de retour vers l'expéditeur",
      en: 'Parcel being returned to sender',
    }),
    isDelivered: false,
    isCancelled: false,
    isReturned: true,
  },
};

const LEGACY_STATUS_ALIAS: Record<string, BackendColisStatus> = {
  pending: 'Ramassé',
  in_transit: 'En transit',
  delivered: 'Livré',
};

const resolveStatusMeta = (rawStatus: BackendColis['status']): StatusMeta => {
  if (rawStatus in STATUS_MAP) {
    return STATUS_MAP[rawStatus as BackendColisStatus];
  }
  const alias = LEGACY_STATUS_ALIAS[rawStatus];
  return alias ? STATUS_MAP[alias] : STATUS_MAP['Ramassé'];
};

// ─── Map a backend Colis document → frontend ParcelRecord ────────────────────

const mapBackendColisToParcel = (colis: BackendColis): ParcelRecord => {
  const meta = resolveStatusMeta(colis.status);
  // The public number shown to customers is the No colis (never the database id)
  const trackingId = colis.noColis || '';

  return {
    id: trackingId,
    stepIndex: meta.stepIndex,
    statusType: meta.statusType,
    statusText: meta.statusText,
    headline: meta.headline(colis.toCity),
    eta: {
      fr: colis.date || '3 à 5 jours ouvrés',
      en: colis.date || '3 to 5 business days',
    },
    isDelivered: meta.isDelivered,
    isCancelled: meta.isCancelled,
    isReturned: meta.isReturned,
    image: resolveAssetUrl(colis.image),
    senderName: colis.senderName,
    senderPhone: colis.senderPhone,
    receiverName: colis.receiverName,
    receiverPhone: colis.receiverPhone,
    fromCity: colis.fromCity,
    toCity: colis.toCity,
    weight: String(colis.weight ?? 0),
    price: String(colis.price ?? 0),
    quantity: String(colis.quantity ?? 1),
    direction: colis.direction || 'FR_TO_MA',
    isPaid: colis.isPaid !== false,
    isADomicile: colis.isADomicile !== false,
    description: colis.description || '',
  };
};

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Find a colis by its No colis (e.g. CM7K4QX9AB; spaces, dashes and case are ignored).
 * Calls the public GET /api/colis/track/:query.
 * Returns null when the No colis does not exist; throws when the server can't be reached.
 */
export const findParcelByTrackingCode = async (
  rawCode: string
): Promise<ParcelRecord | null> => {
  const trimmed = rawCode.trim();
  if (!trimmed) return null;

  try {
    const res = await apiGet<{ colis: BackendColis }>(
      `/colis/track/${encodeURIComponent(trimmed)}`
    );
    return res?.colis ? mapBackendColisToParcel(res.colis) : null;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
};

// ─── Live updates (Server-Sent Events) ────────────────────────────────────────

export type LiveState = 'connecting' | 'live' | 'offline';

interface LiveHandlers {
  onUpdate: (parcel: ParcelRecord) => void;
  onDeleted: () => void;
  onStateChange: (state: LiveState) => void;
}

/**
 * Keeps a parcel up to date: the backend pushes the colis every time it changes
 * (status updated in the mobile app, etc.). The browser reconnects by itself.
 * Returns the function that stops listening.
 */
export const subscribeToParcel = (noColis: string, handlers: LiveHandlers): (() => void) => {
  if (typeof EventSource === 'undefined' || !noColis) return () => {};

  handlers.onStateChange('connecting');
  const source = new EventSource(`${API_URL}/colis/track/${encodeURIComponent(noColis)}/live`);

  source.onopen = () => handlers.onStateChange('live');
  source.onerror = () => {
    // CONNECTING = the browser is retrying; CLOSED = it gave up (e.g. 404)
    handlers.onStateChange(source.readyState === EventSource.CLOSED ? 'offline' : 'connecting');
  };

  source.addEventListener('colis', (event) => {
    try {
      const { colis } = JSON.parse((event as MessageEvent<string>).data) as { colis: BackendColis };
      if (colis) handlers.onUpdate(mapBackendColisToParcel(colis));
    } catch {
      /* ignore a malformed message */
    }
  });

  source.addEventListener('deleted', () => {
    source.close();
    handlers.onDeleted();
  });

  return () => source.close();
};
