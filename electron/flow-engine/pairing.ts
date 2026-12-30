/** Becoming paired: the hello, the code and both answers. */
import { computeSas, commitmentTo } from './identity';
import { type Reason, type Link, HEX32, HEX64, PAIR_WINDOW_MS } from './types';
import { FlowHandoff } from './handoff';

export abstract class FlowPairing extends FlowHandoff {
  protected abstract closeLink(link: Link, reason: Reason): void;
  protected abstract markConnected(link: Link): void;
  abstract cancelDiscovery(): void;

  confirmPairing(accept: boolean): void {
    const link = this.pairingLink;
    if (!link || !link.sas || link.myDecision !== undefined) return;
    link.myDecision = accept;
    this.send(link, { t: 'pair.decision', ok: accept });
    this.clearPairingPrompt(link);
    this.evaluate(link);
  }

  protected onHandshake(link: Link, msg: Record<string, unknown>, replyWelcome: boolean): void {
    const nonce = typeof msg.nonce === 'string' && HEX32.test(msg.nonce) ? msg.nonce : undefined;
    const commit = replyWelcome && typeof msg.commit === 'string' && HEX64.test(msg.commit) ? msg.commit : undefined;
    if (typeof msg.id !== 'string' || typeof msg.name !== 'string' || (!nonce && !commit)) return this.closeLink(link, 'protocol');
    link.peerId = msg.id;
    link.peerName = msg.name.slice(0, 64);
    link.peerNonce = nonce;
    link.peerCommit = commit;
    if ([...this.links].some((l) => l !== link && l.peerId === link.peerId)) return this.closeLink(link, 'busy');
    link.caps = Array.isArray(msg.caps) ? msg.caps.slice(0, 8).filter((c): c is string => typeof c === 'string') : [];
    if (replyWelcome) this.send(link, { t: 'welcome', v: 2, id: this.identity.id, name: this.identity.name, nonce: link.nonce, caps: this.caps() });

    const pin = this.pinned.get(link.peerId);
    if (pin) {
      if (pin.fp !== link.peerFp) return this.closeLink(link, 'certificate-mismatch');
      link.mode = 'known';
      this.send(link, { t: 'ready' });
      return this.evaluate(link);
    }
    // It thinks we are paired and we are not: asking to pair again and again would only nag.
    if (msg.known === true) return this.closeLink(link, 'pairing-mismatch');
    if (replyWelcome) {
      if (!commit) return this.closeLink(link, 'outdated');
      // Nobody on the network can make this computer ask to pair unless it is looking for one.
      if (!this.discovering || Date.now() - this.searchingSince > PAIR_WINDOW_MS) return this.closeLink(link, 'not-searching');
    } else if (Number(msg.v) < 2) {
      return this.closeLink(link, 'outdated');
    }
    if (this.pairingLink) return this.closeLink(link, 'busy');
    link.mode = 'pair';
    this.pairingLink = link;
    this.pairingTimer = setTimeout(() => this.closeLink(link, 'pairing-timeout'), this.opts.pairingTimeoutMs ?? 60_000);
    if (!replyWelcome) {
      this.send(link, { t: 'reveal', nonce: link.nonce });
      this.showCode(link, link.nonce, nonce!);
    }
  }

  /** The dialler's nonce, which has to be the one it promised. */
  protected onReveal(link: Link, nonce: unknown): void {
    if (link.role !== 'host' || link.mode !== 'pair' || link.sas) return;
    if (typeof nonce !== 'string' || !HEX32.test(nonce) || commitmentTo(nonce) !== link.peerCommit) return this.closeLink(link, 'protocol');
    link.peerNonce = nonce;
    this.showCode(link, nonce, link.nonce);
  }

  protected showCode(link: Link, guestNonce: string, hostNonce: string): void {
    link.sas = computeSas(this.identity.fp, link.peerFp, guestNonce, hostNonce);
    this.publish();
  }

  protected evaluate(link: Link): void {
    if (link.connected || !link.peerId) return;
    if (link.mode === 'known' && link.peerReady) return this.markConnected(link);
    if (link.mode === 'pair') {
      if (link.myDecision === false || link.theirDecision === false) return this.closeLink(link, 'pairing-declined');
      if (link.myDecision && link.theirDecision) {
        this.pinned.set(link.peerId, { id: link.peerId, name: link.peerName ?? '', fp: link.peerFp });
        this.opts.store.savePinned([...this.pinned.values()]);
        this.send(link, { t: 'ready' });
        // Paired: the search has found what it was for, and no further computer may ask.
        this.cancelDiscovery();
        this.markConnected(link);
      }
    }
  }

  protected clearPairingPrompt(link: Link): void {
    if (this.pairingLink !== link) return;
    this.pairingLink = null;
    if (this.pairingTimer) clearTimeout(this.pairingTimer);
    this.pairingTimer = null;
    this.publish();
  }
}
