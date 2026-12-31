import { moveSlot, setSlot, type RingProfile } from '../../store/ring';
import { ActionIcon } from './ActionIcon';
import { dragged, isRingDrag, startDrag } from './drag';
import { t } from '../../i18n';

const RADIUS = 172;

export function RingCanvas({ profile, scale, selected, onSelect }:
  { profile: RingProfile; scale: number; selected: number | null; onSelect(i: number | null): void }) {
  return (
    <div className="ring" dir="ltr" role="group" aria-label={t('Ring of {name}', { name: profile.name })} style={{ '--k': scale } as React.CSSProperties}>
      <span className="ring-center" aria-hidden="true">×</span>
      {profile.slots.map((action, i) => {
        const angle = (i * Math.PI) / 4;
        const x = Math.round(Math.sin(angle) * RADIUS * scale);
        const y = Math.round(-Math.cos(angle) * RADIUS * scale);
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
            <button {...common} data-anchor={`slot-${i}`} className={`slot ${state}`} style={{ left: x, top: y }} aria-label={`${t('Slot {n}', { n: i + 1 })}: ${name}`} aria-pressed={selected === i}
              title={action === 'Folder' || action === 'Explore AI' ? t('Click to open folder') : undefined}>
              {action ? <ActionIcon name={action} /> : '+'}
            </button>
            <span className="slot-name" style={{ left: x, top: y }} aria-hidden="true">{action ? t(action) : ''}</span>
          </span>
        );
      })}
    </div>
  );
}
