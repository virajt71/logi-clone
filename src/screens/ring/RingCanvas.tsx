import { moveSlot, setSlot, type RingProfile } from '../../store/ring';
import { ActionIcon } from './ActionIcon';
import { dragged, isRingDrag, startDrag } from './drag';
import { t } from '../../i18n';

const RADIUS = 74;

/**
 * Where each label sits from its slot, measured from the original (spec 4.2): centred above and below the end
 * slots, beside the side ones, and off the outer corner of the diagonal ones. Clockwise from the top.
 */
const LABELS: readonly [dx: number, dy: number, transform: string][] = [
  [0, -45, 'translate(-50%, -100%)'],
  [20, -21, 'translate(0, -100%)'],
  [38, 0, 'translate(0, -50%)'],
  [20, 21, 'translate(0, 0)'],
  [0, 43, 'translate(-50%, 0)'],
  [-20, 21, 'translate(-100%, 0)'],
  [-32, 0, 'translate(-100%, -50%)'],
  [-20, -21, 'translate(-100%, -100%)']
];

function labelStyle(i: number, x: number, y: number) {
  const [dx, dy, transform] = LABELS[i]!;
  return { left: x + dx, top: y + dy, transform };
}

export function RingCanvas({ profile, selected, onSelect }: { profile: RingProfile; selected: number | null; onSelect(i: number | null): void }) {
  return (
    <div className="ring" role="group" aria-label={t('Ring of {name}', { name: profile.name })}>
      <span className="ring-center" aria-hidden="true">×</span>
      {profile.slots.map((action, i) => {
        const angle = (i * Math.PI) / 4;
        const x = Math.round(Math.sin(angle) * RADIUS);
        const y = Math.round(-Math.cos(angle) * RADIUS);
        const name = t(action ?? 'Add an action');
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
            <button {...common} className={`slot ${state}`} style={{ left: x, top: y }} aria-label={`${t('Slot {n}', { n: i + 1 })}: ${name}`} aria-pressed={selected === i}
              title={action === 'Folder' || action === 'Explore AI' ? t('Click to open folder') : undefined}>
              {action ? <ActionIcon name={action} /> : '+'}
            </button>
            <button {...common} className={`chip ${state}`} style={labelStyle(i, x, y)} tabIndex={-1} aria-hidden="true">{name}</button>
          </span>
        );
      })}
    </div>
  );
}
