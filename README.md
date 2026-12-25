# Logi Options+ recreation

UI recreation of Logi Options+ (spec: `logi-options-plus-ui-reference.md`) with a swappable Flow engine
(`shared/flow/types.ts`). Currently `MockFlowEngine`; a TwinDesk-protocol engine comes next (spec 3.11.1).

- `npm run dev` Electron + Vite (needs the Electron binary: `node node_modules/electron/install.js` if install scripts are blocked)
- `npm test`, `npm run typecheck`, `npm run build`
- Layout: `shared/flow/` engine contract and mock, `electron/` main and preload, `src/` React screens and store

## Arch Linux

Build and install the package (uses the system `electron43`):

```bash
cd packaging/arch && makepkg -si
```

Then run `logi-clone` or start "Logi Clone" from the app menu. If `node` and `npm` come from somewhere other than pacman
(Homebrew, asdf), build with `makepkg -d` and install the result with `sudo pacman -U logi-clone-*.pkg.tar.zst`.

Flow needs UDP 47801 (discovery) and TCP 47800 (sessions) open between the two computers. With firewalld running:

```bash
sudo firewall-cmd --permanent --add-port=47801/udp --add-port=47800/tcp && sudo firewall-cmd --reload
```
