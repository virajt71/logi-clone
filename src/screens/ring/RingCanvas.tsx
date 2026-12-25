import { moveSlot, setSlot, type RingProfile } from '../../store/ring';
import { ActionIcon } from './ActionIcon';
import { dragged, isRingDrag, startDrag } from './drag';

const RADIUS = 74;

/** Label placement: centred above and below the end slots, outside all the others (spec 4.2). */
function labelStyle(i: number, x: number, y: number) {
  if (i === 0) return { left: x, top: y - 36, transform: 'translate(-50%, -100%)' };
  if (i === 4) return { left: x, top: y + 36, transform: 'translate(-50%, 0)' };
  return i < 4 ? { left: x + 36, top: y, transform: 'translate(0, -50%)' } : { left: x - 36, top: y, transform: 'translate(-100%, -50%)' };
}

export function RingCanvas({ profile, selected, onSelect }: { profile: RingProfile; selected: number | null; onSelect(i: number | null): void }) {
  return (
    <div className="ring" role="group" aria-label={`Ring of ${profile.name}`}>
      <span className="ring-center" aria-hidden="true">×</span>
      {profile.slots.map((action, i) => {
        const angle = (i * Math.PI) / 4;
        const x = Math.round(Math.sin(angle) * RADIUS);
        const y = Math.round(-Math.cos(angle) * RADIUS);
        const name = action ?? 'Add an action';
        const drop = {
          onDragOver: (e: React.DragEvent) => { if (isRingDrag(e)) e.preventDefault(); },
          onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            const data = dragged(e);
            if (!data) return;
            if ('action' in data) setSlot(profile.id, i, data.action);
            else moveSlot(profile.id, data.slot, i);
          }
        };
        const common = {
          ...drop,
          draggable: action !== null,
          onDragStart: (e: React.DragEvent) => startDrag(e, { slot: i }),
          onClick: () => onSelect(selected === i ? null : i),
          // Removal is a deliberate addition (spec 4.4).
          onKeyDown: (e: React.KeyboardEvent) => {
            if (action && (e.key === 'Delete' || e.key === 'Backspace')) { setSlot(profile.id, i, null); onSelect(null); }
          }
        };
        const state = `${action ? 'filled' : 'empty'}${selected === i ? ' selected' : ''}`;
        return (
          <span key={i}>
            <button {...common} className={`slot ${state}`} style={{ left: x, top: y }} aria-label={`Slot ${i + 1}: ${name}`} aria-pressed={selected === i}
              title={action === 'Folder' || action === 'Explore AI' ? 'Click to open folder' : undefined}>
              {action ? <ActionIcon name={action} /> : '+'}
            </button>
            <button {...common} className={`chip ${state}`} style={labelStyle(i, x, y)} tabIndex={-1} aria-hidden="true">{name}</button>
          </span>
        );
      })}
    </div>
  );
}
