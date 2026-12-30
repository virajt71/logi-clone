/** Sending the mouse and keyboard from one computer to another. */
import { type FlowDevice, type FlowMouse, type FlowSnapshot } from '../../shared/flow/types';
import { type Point } from '../../shared/flow/layout';
import { type Link, DEFAULT_ARRIVAL_MS, RETURN_MS } from './types';
import { FlowArrangement } from './arrangement';

export abstract class FlowHandoff extends FlowArrangement {
  setDevices(devices: FlowDevice[]): void {
    // Only a return counts: a device just sent still reads as here until its link drops.
    for (const d of devices) {
      // Windows takes a Bluetooth device off the list while it is away, so being listed again counts too.
      if (d.online && !this.devices.some((o) => o.id === d.id && o.online)) this.away.delete(d.id);
    }
    const had = this.onlineHere();
    this.devices = devices.map((d) => ({ ...d, channelNames: d.channelNames ?? this.devices.find((o) => o.id === d.id)?.channelNames }));
    // One that has gone from here may be on a computer that has said it has it.
    for (const l of this.links) this.markAway(l);
    // Told before anything waiting on these devices answers, so the other computer is not behind.
    if (JSON.stringify(had) !== JSON.stringify(this.onlineHere())) for (const l of this.links) this.sendHere(l);
    let changed = false;
    for (const d of devices) {
      if (this.channels[d.id] !== d.host) {
        this.channels[d.id] = d.host;
        changed = true;
      }
    }
    if (changed) {
      this.opts.store.saveChannels(this.channels);
      for (const l of this.links) if (l.connected) this.sendMice(l);
    }
    this.watchers.forEach((w) => w());
    this.publish();
  }

  /** Sends the mouse to another computer, and the keyboard with it where that computer can have it. */
  async sendMouse(peerId: string): Promise<string | null> {
    const link = [...this.links].find((l) => l.connected && l.peerId === peerId);
    if (!link) return 'That computer is not connected.';
    const mouse = this.mouseFor(link);
    if (!mouse) return 'No mouse here can be switched.';
    const host = link.mice?.get(mouse.id);
    if (host === undefined) return 'Switch the mouse to that computer once with its button, so its channel is known.';
    if (host === mouse.host) return 'Both computers report the same channel.';
    if (!this.opts.switchHosts) return 'Switching is not available.';
    const keyboard = this.keyboardFor(link);
    const theirs = keyboard && this.keyboardChannel(link, keyboard);
    // The keyboard first: if it refuses, the mouse has not moved and the two stay together.
    const moves = [{ unit: mouse.id, host }];
    if (keyboard && theirs !== undefined) moves.unshift({ unit: keyboard.id, host: theirs });
    // As listed now: the keyboard may be off the list by the time the mouse has been sent.
    const listed = this.devices;
    const { error, moved } = await this.opts.switchHosts(moves);
    if (!moved.includes(mouse.id)) {
      if (!keyboard || !moved.includes(keyboard.id)) return error ?? 'The mouse did not switch.';
      this.send(link, { t: 'moved', units: [keyboard.id] });
      this.send(link, { t: 'return', units: [keyboard.id] });
      return `${error ?? 'The mouse did not switch'}. The keyboard is being sent back; if it does not come, press its Easy-Switch key.`;
    }
    for (const d of listed) {
      if (moved.includes(d.id)) this.away.set(d.id, { kind: d.kind, name: link.peerName ?? '', peer: link.peerId! });
    }
    this.publish();
    // Only a version that can answer is asked whether they arrived.
    if (link.caps?.includes('keyboard')) this.expect(link, moved);
    this.opts.onCrossed?.(peerId);
    if (keyboard && moves.length === 2 && !moved.includes(keyboard.id)) return 'The keyboard could not be reached, so typing stays where it is.';
    return error;
  }

  /**
   * The channel the other computer is for this keyboard, if it is another than ours: as it reports it, else
   * the one the keyboard itself names after that computer. One too old to send the keyboard back gets none.
   */
  protected keyboardChannel(link: Link, keyboard: FlowDevice): number | undefined {
    if (!link.caps?.includes('keyboard')) return undefined;
    const name = link.peerName?.toLowerCase();
    const named = keyboard.channelNames?.findIndex((n) => n !== null && n.toLowerCase() === name);
    const host = link.mice?.get(keyboard.id) ?? (named === undefined || named < 0 ? undefined : named);
    return host === keyboard.host ? undefined : host;
  }

  /** Waits to hear that what was sent has arrived, and says so if it has not. */
  protected expect(link: Link, units: string[]): void {
    clearTimeout(link.awaiting?.late);
    const late = setTimeout(() => this.arrived(link, []), (this.opts.arrivalTimeoutMs ?? DEFAULT_ARRIVAL_MS) + 2000);
    link.awaiting = { units, late };
    this.send(link, { t: 'moved', units });
  }

  protected arrived(link: Link, units: string[]): void {
    const awaiting = link.awaiting;
    if (!awaiting) return;
    clearTimeout(awaiting.late);
    link.awaiting = undefined;
    const missing = awaiting.units.filter((unit) => !units.includes(unit)).flatMap((unit) => {
      const kind = this.away.get(unit)?.kind ?? this.devices.find((d) => d.id === unit)?.kind;
      // What did not get there is not known to be there.
      this.away.delete(unit);
      return kind ? [kind] : [];
    });
    this.publish();
    if (missing.length) {
      this.report(`The ${missing.join(' and ')} did not arrive on ${link.peerName}. Press its Easy-Switch button.`);
    }
  }

  /** Resolves to those of `units` that are here, as soon as all are or when time is up. */
  protected present(units: string[]): Promise<string[]> {
    const here = () => units.filter((u) => this.devices.some((d) => d.id === u && d.online));
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(late);
        this.watchers.delete(check);
        resolve(here());
      };
      const check = () => { if (here().length === units.length) done(); };
      const late = setTimeout(done, this.opts.arrivalTimeoutMs ?? DEFAULT_ARRIVAL_MS);
      this.watchers.add(check);
      check();
    });
  }

  protected async onMoved(link: Link, units: string[]): Promise<void> {
    link.received = { units, at: Date.now() };
    this.opts.onExpect?.();
    this.send(link, { t: 'arrived', units: await this.present(units) });
  }

  /** The other computer could not send its mouse after its keyboard: give the keyboard back. */
  protected async onReturn(link: Link, units: string[]): Promise<void> {
    const sent = link.received;
    // Only what it just sent, so that a device switched by hand is never pulled away.
    if (!sent || Date.now() - sent.at > RETURN_MS) return;
    const wanted = units.filter((u) => sent.units.includes(u));
    link.received = undefined;
    const moves = (await this.present(wanted)).flatMap((unit) => {
      const host = link.mice?.get(unit);
      return host === undefined ? [] : [{ unit, host }];
    });
    if (moves.length) await this.opts.switchHosts?.(moves);
  }

  /**
   * The pointer has been pushed across to another computer: put its pointer in place there, then move the
   * mouse. Nothing changes here unless the other computer says it is ready.
   */
  async handoff(peerId: string, to: Point): Promise<string | null> {
    if (!this.enabled) return 'Flow is off.';
    const link = [...this.links].find((l) => l.connected && l.peerId === peerId);
    const mouse = link && this.mouseFor(link);
    const host = mouse && link.mice?.get(mouse.id);
    // Without a way to move the mouse, the other pointer is left alone.
    if (!link || !mouse || host === undefined || host === mouse.host) return this.report(await this.sendMouse(peerId));
    if (link.entering) return 'A handoff is already under way.';
    this.error = null;
    const id = ++this.handoffs;
    const ready = await new Promise<string | null>((resolve) => {
      const late = setTimeout(() => link.entering?.done('The other computer did not answer.'), this.opts.enterTimeoutMs ?? 1500);
      link.entering = { id, done: (error) => { clearTimeout(late); link.entering = undefined; resolve(error); } };
      this.send(link, { t: 'enter', id, x: to.x, y: to.y });
    });
    return this.report(ready ?? await this.sendMouse(peerId));
  }

  /** A crossing has no button to answer to, so why it failed is shown with the computers. */
  protected report(error: string | null): string | null {
    this.error = error;
    this.publish();
    return error;
  }

  protected async onEnter(link: Link, id: number, to: Point): Promise<void> {
    const inside = this.screens.some((s) => to.x >= s.x && to.x < s.x + s.width && to.y >= s.y && to.y < s.y + s.height);
    let error: string | null = 'This computer cannot place the pointer.';
    if (!this.enabled) error = 'Flow is off on that computer.';
    else if (inside && this.opts.placePointer) {
      // Before the pointer lands, so that it is not sent straight back.
      this.opts.onArrival?.();
      error = await this.opts.placePointer(to).catch((e: Error) => e.message);
    }
    this.send(link, { t: 'entered', id, error });
  }

  /** The mouse here that the other computer knows, else the first one here. */
  protected mouseFor(link?: Link): FlowMouse | undefined {
    const here = this.devices.filter((d) => d.kind === 'mouse' && d.online);
    const found = here.find((m) => link?.mice?.has(m.id)) ?? here[0];
    return found && { id: found.id, name: found.name, host: found.host };
  }

  protected keyboardHere(): FlowSnapshot['keyboard'] {
    const keys = this.devices.filter((d) => d.kind === 'keyboard');
    const found = keys.find((k) => k.online) ?? keys[0];
    return found ? { name: found.name, here: found.online } : null;
  }

  /** The keyboard the other computer knows, else the first. It may be asleep, so it need not be online. */
  protected keyboardFor(link: Link): FlowDevice | undefined {
    const all = this.devices.filter((d) => d.kind === 'keyboard');
    return all.find((k) => link.mice?.has(k.id)) ?? all[0];
  }

  private onlineHere(): { id: string; kind: FlowDevice['kind'] }[] {
    return this.devices.filter((d) => d.online).map(({ id, kind }) => ({ id, kind })).sort((a, b) => a.id.localeCompare(b.id));
  }

  /** Tells a computer which devices are here, if it is one that listens. */
  protected sendHere(link: Link): void {
    if (link.connected && link.caps?.includes('here')) this.send(link, { t: 'here', devices: this.onlineHere().slice(0, 8) });
  }

  /** What that computer has now. A device it had and has no more is no longer known to be there. */
  protected onHere(link: Link, has: Map<string, FlowDevice['kind']>): void {
    for (const id of link.has?.keys() ?? []) {
      if (!has.has(id) && this.away.get(id)?.peer === link.peerId) this.away.delete(id);
    }
    link.has = has;
    this.markAway(link);
    this.publish();
  }

  private markAway(link: Link): void {
    for (const [id, kind] of link.has ?? []) {
      if (!this.devices.some((d) => d.id === id && d.online)) this.away.set(id, { kind, name: link.peerName ?? '', peer: link.peerId! });
    }
  }

  protected sendMice(link: Link): void {
    const mice = Object.entries(this.channels).slice(0, 8).map(([id, host]) => ({ id, host }));
    this.send(link, { t: 'mice', mice });
  }
}
