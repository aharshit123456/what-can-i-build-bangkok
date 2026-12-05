// One message at a time, with an optional action and auto-dismiss (undo-bin-rotate spec §3.3).
import { useCallback, useEffect, useRef, useState } from 'react';

export interface ToastMsg { text: string; action?: { label: string; run: () => void }; ms?: number; id: number }

export function useToast() {
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const n = useRef(0);
  const show = useCallback((text: string, action?: ToastMsg['action'], ms = action ? 8000 : 3500) => setMsg({ text, action, ms, id: ++n.current }), []);
  const hide = useCallback(() => setMsg(null), []);
  return { msg, show, hide };
}

export function Toast({ msg, onClose }: { msg: ToastMsg | null; onClose: () => void }) {
  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(onClose, msg.ms ?? 3500);
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => { clearTimeout(t); window.removeEventListener('keydown', k); };
  }, [msg, onClose]);
  return (
    <div className="toast-region" aria-live="polite">
      {msg && (
        <div className="toast" key={msg.id} role="status">
          <span>{msg.text}</span>
          {msg.action && <button className="toast-act" onClick={() => { msg.action!.run(); onClose(); }}>{msg.action.label}</button>}
          <button className="toast-x" aria-label="Dismiss" onClick={onClose}>×</button>
        </div>
      )}
    </div>
  );
}
