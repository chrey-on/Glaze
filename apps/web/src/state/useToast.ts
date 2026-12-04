import { useCallback, useEffect, useRef, useState } from 'react';

export interface ToastItem {
  id: string;
  kind: 'info' | 'success' | 'error';
  message: string;
}

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [politeMsg, setPoliteMsg] = useState('');
  const [alertMsg, setAlertMsg] = useState('');
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const t of timers.values()) clearTimeout(t);
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    const t = timersRef.current.get(id);
    if (t) {
      clearTimeout(t);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (kind: ToastItem['kind'], message: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, kind, message }]);

      if (kind === 'error') setAlertMsg(message);
      else setPoliteMsg(message);

      const timer = setTimeout(() => dismissToast(id), 4000);
      timersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  return {
    toasts,
    politeMsg,
    alertMsg,
    pushToast,
    dismissToast,
  };
}
