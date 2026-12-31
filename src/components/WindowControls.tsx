import { t } from '../i18n';
/** The window has no system title bar: a drag strip plus minimize and close only (spec section 1). */
export function WindowControls() {
  const bridge = window.windowBridge;
  if (!bridge) return null;
  return (
    <>
      <div className="drag-strip" />
      <div className="window-controls" dir="ltr">
        <button aria-label={t('Minimize window')} title={t('Minimize')} onClick={() => void bridge.minimize()}>–</button>
        <button aria-label={t('Close window')} title={t('Close')} className="close" onClick={() => void bridge.close()}>✕</button>
      </div>
    </>
  );
}
