// colisEvents.ts
// In-process notifications so the public tracking page updates live (Server-Sent Events).
import { EventEmitter } from 'events';
import type { IColis } from '../models/colis.model';

export type ColisLiveEvent =
  | { type: 'updated'; colis: IColis }
  | { type: 'deleted'; noColis: string };

const emitter = new EventEmitter();
// One listener per open tracking page — don't warn when many customers are watching
emitter.setMaxListeners(0);

const channel = (noColis: string) => `colis:${noColis}`;

/** Call after a colis is saved (status or any other field changed). */
export const notifyColisUpdated = (colis: IColis | null | undefined): void => {
  if (!colis?.noColis) return;
  const plain = typeof (colis as any).toObject === 'function' ? (colis as any).toObject() : colis;
  emitter.emit(channel(colis.noColis), { type: 'updated', colis: plain } as ColisLiveEvent);
};

/** Call after a colis is deleted. */
export const notifyColisDeleted = (colis: Pick<IColis, 'noColis'> | null | undefined): void => {
  if (!colis?.noColis) return;
  emitter.emit(channel(colis.noColis), { type: 'deleted', noColis: colis.noColis } as ColisLiveEvent);
};

/** Listen to one colis; returns the function that stops listening. */
export const subscribeToColis = (
  noColis: string,
  listener: (event: ColisLiveEvent) => void
): (() => void) => {
  emitter.on(channel(noColis), listener);
  return () => {
    emitter.off(channel(noColis), listener);
  };
};
