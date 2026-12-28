/**
 * Every button or key set to "Show Actions Ring" has a ring profile of its own, linked by device, input and
 * application profile. A new one starts as a copy of the general ring, which is also how remaps made
 * before this keep the actions they had.
 */
import { ringLink } from '../../shared/ring/bridge';
import { CONTROLS, type Control } from '../../shared/catalog/buttons';
import { DEVICES } from '../devices';
import { KEYS } from '../../shared/catalog/keyboard';
import { GLOBAL, keyboardKeys, mouseButtons, type Assignment, type AssignmentState } from './buttons';
import { addLinkedProfile, renameGenerated, useHistory, useRing } from './ring';
import { t } from '../i18n';

const RING = 'Show Actions Ring';

const opensRing = (a: Assignment) => a.action === RING || (a.action === 'Gestures' && a.preset === 'Custom' && !!a.custom?.includes(RING));

/** What a link stands for. Throws only if called directly with a non-matching link; callers validating untrusted strings use `tryDescribeLink`. */
export function describeLink(link: string) {
  const match = /^(mouse|keyboard):([^@]+)(?:@(.*))?$/.exec(link);
  if (!match) throw new Error(`Invalid ring link: ${link}`);
  const [, device, input, app] = match as unknown as [string, 'mouse' | 'keyboard', string, string?];
  const control = (device === 'mouse' ? CONTROLS : KEYS).find((c) => c.id === input);
  if (!control) throw new Error(`Unknown ring control: ${device}:${input}`);
  const suffix = app ? ` (${app})` : '';
  const opener = device === 'keyboard' ? `${control.name} key` : control.name;
  return {
    device, input, control,
    profile: app ?? GLOBAL,
    /** For tabs: "F5", "Back". */
    name: `${control.name.replace(/ button$/, '')}${suffix}`,
    /** Enough to tell two rings with a similar name apart. */
    details: t(app ? '{control} on {device}, in {app}' : '{control} on {device}, in all applications', {
      control: device === 'keyboard' ? t('{name} key', { name: t(control.name) }) : t(control.name), device: DEVICES[device].name, app: app ?? ''
    }),
    /** What these were called before the names were shortened. */
    formerName: `${opener}${suffix}`
  };
}

export function tryDescribeLink(link: string) {
  try {
    return describeLink(link);
  } catch {
    return null;
  }
}

function linksOf(device: 'mouse' | 'keyboard', controls: readonly Control[], state: AssignmentState): string[] {
  return Object.entries(state.profiles)
    .filter(([profile]) => profile === GLOBAL || state.apps.includes(profile))
    .flatMap(([profile, assignments]) =>
      controls.filter((c) => assignments[c.id] && opensRing(assignments[c.id]!)).map((c) => ringLink(device, c.id, profile)));
}

/** The rings in use now. */
export const ringLinks = (): string[] => [
  ...linksOf('mouse', CONTROLS, mouseButtons.use.getState()),
  ...linksOf('keyboard', KEYS, keyboardKeys.use.getState())
];

/** A generated name in its old long form becomes the short one; one the user chose is left alone. */
function shortenNames(): void {
  for (const p of useRing.getState().profiles) {
    if (!p.link || p.renamed) continue;
    const desc = tryDescribeLink(p.link);
    if (!desc) continue;
    const { name, formerName } = desc;
    if (name !== formerName && p.name.replace(/ \(\d+\)$/, '') === formerName) renameGenerated(p.id, name);
  }
}

/**
 * Deletes a button's or key's ring and releases what opened it, which goes back to its own function (in
 * custom gestures, only the directions that opened the ring are cleared). Nothing changes if saving fails.
 */
export async function deleteLinkedRing(link: string): Promise<void> {
  const { device, input, profile } = describeLink(link);
  const store = device === 'mouse' ? mouseButtons : keyboardKeys;
  const assignments = store.use.getState();
  const { profiles } = useRing.getState();
  const history = useHistory.getState();
  try {
    const current = assignments.profiles[profile]?.[input];
    if (current && opensRing(current)) {
      const { [input]: _cleared, ...others } = assignments.profiles[profile]!;
      const kept = current.action === 'Gestures'
        ? { ...others, [input]: { ...current, custom: current.custom!.map((a) => (a === RING ? 'Do nothing' : a)) } }
        : others;
      store.use.setState({ profiles: { ...assignments.profiles, [profile]: kept } });
    }
    const gone = profiles.filter((p) => p.link === link).map((p) => p.id);
    useRing.setState({ profiles: profiles.filter((p) => p.link !== link) });
    useHistory.setState({ past: history.past.filter((e) => !gone.includes(e.id)), future: history.future.filter((e) => !gone.includes(e.id)) });
  } catch (error) {
    // The ring first, so that restoring the assignment does not make a new one. Each may be refused again.
    try { useRing.setState({ profiles }); } catch { /* the first error is reported */ }
    try { store.use.setState(assignments); } catch { /* the first error is reported */ }
    useHistory.setState(history);
    throw error;
  }
}

/** Creates the profiles that are missing. One that is no longer in use is kept, for when it is mapped again. */
export function ensureRings(): void {
  shortenNames();
  for (const link of ringLinks()) {
    const desc = tryDescribeLink(link);
    if (desc && !useRing.getState().profiles.some((p) => p.link === link)) addLinkedProfile(link, desc.name);
  }
}

/** Only the main window writes: the pop-up reads what is stored. */
export function keepRingsLinked(): void {
  mouseButtons.use.subscribe(ensureRings);
  keyboardKeys.use.subscribe(ensureRings);
  ensureRings();
}
