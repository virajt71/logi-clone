/** Where the screens of the computers are, and moving monitors. */
import { type Arrangement } from '../../shared/flow/types';
import { parseDisplays, type Display, type Point } from '../../shared/flow/layout';
import { type Layout } from './store';
import { parseChanges } from '../../shared/flow/arrange';
import { type Link, KEEP_MS } from './types';
import { FlowBase } from './base';

export abstract class FlowArrangement extends FlowBase {
  setScreens(screens: Display[]): void {
    this.screens = parseDisplays(screens);
    for (const l of this.links) if (l.connected) this.send(l, { t: 'screens', screens: this.screens });
    this.publish();
    void this.readMonitors();
  }

  protected async readMonitors(): Promise<void> {
    if (!this.opts.arranger) return;
    this.monitors = await this.opts.arranger.read();
    for (const l of this.links) if (l.connected) this.sendMonitors(l);
    this.publish();
  }

  protected sendMonitors(link: Link): void {
    if (link.caps?.includes('arrange')) this.send(link, { t: 'monitors', monitors: this.monitors ?? [] });
  }

  async arrange({ changes, offsets }: Arrangement): Promise<string | null> {
    if (this.arranging) return 'Another change of the monitors is waiting.';
    const owners = Object.keys(changes).filter((o) => changes[o]!.length);
    const links = owners.filter((o) => o !== '').map((o) => [...this.links].find((l) => l.connected && l.peerId === o));
    if (links.some((l) => !l)) return 'That computer is not connected.';
    if (!owners.length) {
      for (const [peerId, at] of Object.entries(offsets)) this.setLayout(peerId, at);
      return null;
    }
    const done: string[] = [];
    for (const owner of owners) {
      const error = owner === ''
        ? (this.opts.arranger ? await this.opts.arranger.apply(changes[owner]!) : 'This desktop does not let its monitors be moved.')
        : await this.askArrange(links[owners.filter((o) => o !== '').indexOf(owner)]!, changes[owner]!);
      if (error) {
        this.undo(done);
        return error;
      }
      done.push(owner);
    }
    const keepMs = this.opts.keepMs ?? KEEP_MS;
    this.arranging = { until: Date.now() + keepMs, owners, offsets, timer: setTimeout(() => this.revertArrangement(), keepMs) };
    await this.readMonitors();
    return null;
  }

  protected askArrange(link: Link, changes: unknown): Promise<string | null> {
    return new Promise((resolve) => {
      const late = setTimeout(() => done('The other computer did not answer.'), this.opts.timeoutMs ?? 15_000);
      const done = (error: string | null) => {
        clearTimeout(late);
        link.arranged = undefined;
        resolve(error);
      };
      link.arranged = done;
      this.send(link, { t: 'arrange', changes });
    });
  }

  /** Puts back the monitors of these computers. */
  protected undo(owners: string[]): void {
    for (const owner of owners) {
      if (owner === '') void this.opts.arranger?.revert().then(() => this.readMonitors());
      else for (const l of this.links) if (l.connected && l.peerId === owner) this.send(l, { t: 'revert' });
    }
  }

  keepArrangement(): void {
    const pending = this.arranging;
    if (!pending) return;
    clearTimeout(pending.timer);
    this.arranging = null;
    for (const owner of pending.owners) {
      if (owner === '') this.opts.arranger?.keep();
      else for (const l of this.links) if (l.connected && l.peerId === owner) this.send(l, { t: 'keep' });
    }
    for (const [peerId, at] of Object.entries(pending.offsets)) this.setLayout(peerId, at);
    this.publish();
  }

  revertArrangement(): void {
    const pending = this.arranging;
    if (!pending) return;
    clearTimeout(pending.timer);
    this.arranging = null;
    this.undo(pending.owners);
    this.publish();
  }

  /** Another computer asks for this one's monitors to be moved. It keeps or undoes it, else they go back. */
  protected async onArrange(link: Link, changes: unknown): Promise<void> {
    const error = this.opts.arranger ? await this.opts.arranger.apply(parseChanges(changes)) : 'This desktop does not let its monitors be moved.';
    if (!error) link.arrangedHere = true;
    this.send(link, { t: 'arranged', error });
    if (!error) await this.readMonitors();
  }

  setLayout(peerId: string, at: Point): void {
    if (!this.pinned.has(peerId) || !Number.isFinite(at?.x) || !Number.isFinite(at?.y)) return;
    this.keepLayout(peerId, { offset: { x: Math.round(at.x), y: Math.round(at.y) }, at: Date.now() });
    for (const l of this.links) if (l.connected && l.peerId === peerId) this.sendLayout(l);
  }

  protected keepLayout(peerId: string, change: Partial<Layout>): void {
    this.layouts[peerId] = { ...(this.layouts[peerId] ?? { screens: [], offset: null, at: 0 }), ...change };
    this.opts.store.saveLayouts(this.layouts);
    this.publish();
  }

  /** Where the other computer is from here; to it, we are the same distance the other way. */
  protected sendLayout(link: Link): void {
    const layout = this.layouts[link.peerId!];
    if (layout?.offset) this.send(link, { t: 'layout', x: layout.offset.x, y: layout.offset.y, at: layout.at });
  }
}
