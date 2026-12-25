/** The window has no system title bar: a drag strip plus minimize and close only (spec section 1). */
export function WindowControls() {
  const bridge = window.windowBridge;
  if (!bridge) return null;
  return (
    <>
      <div className="drag-strip" />
      <div className="window-controls">
        <button aria-label="Minimize window" title="Minimize" onClick={() => void bridge.minimize()}>–</button>
        <button aria-label="Close window" title="Close" className="close" onClick={() => void bridge.close()}>✕</button>
      </div>
    </>
  );
}
