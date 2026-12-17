export type Language = 'fr' | 'en';
export type Direction = 'FR_TO_MA' | 'MA_TO_FR';
export type StatusType = 'transit' | 'active' | 'delivered' | 'cancelled' | 'returned';

export type BackendColisStatus =
  | 'Ramassé'
  | 'En entrepôt'
  | 'En transit'
  | 'En bateau'
  | 'Annulé'
  | 'En retour'
  | 'En douane'
  | 'Grand entrepôt'
  | 'Livré';

export interface LocalizedString {
  fr: string;
  en: string;
}

export interface ParcelRecord {
  id: string;
  stepIndex: number;
  statusType: StatusType;
  statusText: LocalizedString;
  headline: LocalizedString;
  eta: LocalizedString;
  isDelivered: boolean;
  isCancelled: boolean;
  isReturned: boolean;
  image: string;
  senderName: string;
  senderPhone: string;
  receiverName: string;
  receiverPhone: string;
  fromCity: string;
  toCity: string;
  weight: string;
  price: string;
  quantity: string;
  direction: Direction;
  isPaid: boolean;
  isADomicile: boolean;
  description: string;
}

export interface ToastMessage {
  id: number;
  text: string;
  type: 'success' | 'warning' | 'info';
}

export interface BackendColis {
  _id?: string;
  id?: string;
  senderName: string;
  senderPhone: string;
  receiverName: string;
  receiverPhone: string;
  fromCity: string;
  toCity: string;
  weight: number;
  price: number;
  quantity?: number;
  ncommand?: string;
  /** Public tracking number ("No colis"), e.g. CM7K4QX9AB */
  noColis?: string;
  isPaid?: boolean;
  isADomicile?: boolean;
  status: BackendColisStatus | 'pending' | 'in_transit' | 'delivered';
  date?: string;
  description?: string;
  image?: string;
  direction?: Direction;
}
