import { useState, useCallback, useEffect, useRef } from 'react';
import type { Language, ParcelRecord, ToastMessage } from '../types/tracking.types';
import { i18n } from '../translations/i18n';
import {
  findParcelByTrackingCode,
  subscribeToParcel,
  type LiveState,
} from '../services/trackingService';

/** Keep the loading animation on screen at least this long, so it never just flickers. */
const MIN_LOADING_MS = 900;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const useTracking = () => {
  const [lang, setLang] = useState<Language>('fr');
  const [inputValue, setInputValue] = useState<string>('');
  const [activeParcel, setActiveParcel] = useState<ParcelRecord | null>(null);
  const [notFoundCode, setNotFoundCode] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [liveState, setLiveState] = useState<LiveState>('offline');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const t = i18n[lang];
  // Latest values for the live listener without re-subscribing on every render
  const tRef = useRef(t);
  tRef.current = t;
  const langRef = useRef(lang);
  langRef.current = lang;
  // Ignore answers of an older search when the user searches again quickly
  const searchIdRef = useRef(0);
  const activeParcelRef = useRef<ParcelRecord | null>(null);
  activeParcelRef.current = activeParcel;

  const showToast = useCallback(
    (text: string, type: 'success' | 'warning' | 'info' = 'info') => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, text, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3000);
    },
    []
  );

  const searchParcel = useCallback(
    async (code: string): Promise<boolean> => {
      const normalized = code.trim().toUpperCase();
      if (!normalized) {
        showToast(t.toastEmptyInput, 'warning');
        return false;
      }

      const searchId = ++searchIdRef.current;
      setLoading(true);
      setActiveParcel(null);
      setNotFoundCode(null);

      try {
        const [found] = await Promise.all([
          findParcelByTrackingCode(normalized),
          wait(MIN_LOADING_MS),
        ]);
        if (searchId !== searchIdRef.current) return false;

        if (!found) {
          setNotFoundCode(normalized);
          return false;
        }

        setActiveParcel(found);
        return true;
      } catch {
        if (searchId !== searchIdRef.current) return false;
        // Server down / wrong API address: not the same as "parcel not found"
        showToast(t.toastServerError, 'warning');
        return false;
      } finally {
        if (searchId === searchIdRef.current) setLoading(false);
      }
    },
    [showToast, t.toastEmptyInput, t.toastServerError]
  );

  // Live tracking: while a parcel is shown, apply every change pushed by the backend
  const activeId = activeParcel?.id ?? '';
  useEffect(() => {
    if (!activeId) {
      setLiveState('offline');
      return;
    }

    return subscribeToParcel(activeId, {
      onStateChange: setLiveState,
      onUpdate: (next) => {
        const prev = activeParcelRef.current;
        if (prev && prev.statusText.fr !== next.statusText.fr) {
          showToast(
            `${tRef.current.toastStatusUpdated} ${next.statusText[langRef.current]}`,
            'success'
          );
        }
        setActiveParcel(next);
      },
      onDeleted: () => {
        setActiveParcel(null);
        setNotFoundCode(activeId);
      },
    });
  }, [activeId, showToast]);

  const resetTracking = useCallback(() => {
    searchIdRef.current++;
    setLoading(false);
    setActiveParcel(null);
    setNotFoundCode(null);
    setInputValue('');
  }, []);

  return {
    lang,
    setLang,
    t,
    inputValue,
    setInputValue,
    activeParcel,
    notFoundCode,
    loading,
    liveState,
    toasts,
    showToast,
    searchParcel,
    resetTracking,
  };
};
