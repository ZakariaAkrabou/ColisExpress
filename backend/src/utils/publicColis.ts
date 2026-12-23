import type { IColis } from '../models/colis.model';

/** "0612345642" -> "06 •• •• •• 42", "+212612345642" -> "+212 •• •• •• 42" */
export const maskPhone = (phone?: string): string => {
  const raw = (phone ?? '').trim();
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 8) return digits ? '•• •• ••' : '';

  const international = raw.startsWith('+') || digits.startsWith('00');
  const national = digits.replace(/^00/, '');
  const prefix = international ? `+${national.slice(0, national.startsWith('33') ? 2 : 3)}` : digits.slice(0, 2);
  return `${prefix} •• •• •• ${digits.slice(-2)}`;
};

/**
 * What anyone with a No colis may see on the website.
 * Never add price, payment, description, full phone numbers or the database id here.
 */
export const toPublicColis = (colis: IColis) => ({
  noColis: colis.noColis,
  senderName: colis.senderName,
  senderPhone: maskPhone(colis.senderPhone),
  receiverName: colis.receiverName,
  receiverPhone: maskPhone(colis.receiverPhone),
  fromCity: colis.fromCity,
  toCity: colis.toCity,
  weight: colis.weight,
  quantity: colis.quantity,
  isADomicile: colis.isADomicile,
  status: colis.status,
  date: colis.date,
  image: colis.image,
  direction: colis.direction,
});
