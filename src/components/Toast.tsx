import { useEffect } from 'react';
import { create } from 'zustand';
import { t } from '../i18n';

const useToast = create<{ toast: { text: string; undo?: () => void; id: number } | null }>()(() => ({ toast: null }));

/** A short notice at the foot of the window, with Undo where what happened can be taken back. */
export const toast = (text: string, undo?: () => void) => useToast.setState({ toast: { text, undo, id: Date.now() } });

export function ToastHost() {
  const shown = useToast((s) => s.toast);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => useToast.setState({ toast: null }), 5000);
    return () => clearTimeout(timer);
  }, [shown]);
  if (!shown) return null;
  return (
    <div className="toast" role="status">
      <span>{shown.text}</span>
      {shown.undo && <button onClick={() => { shown.undo!(); useToast.setState({ toast: null }); }}>{t('Undo')}</button>}
    </div>
  );
}
