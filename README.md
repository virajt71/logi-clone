# Logi Options+ recreation

UI recreation of Logi Options+ (spec: `logi-options-plus-ui-reference.md`) with a swappable Flow engine
(`shared/flow/types.ts`). Currently `MockFlowEngine`; a TwinDesk-protocol engine comes next (spec 3.11.1).

- `npm run dev` Electron + Vite (needs the Electron binary: `node node_modules/electron/install.js` if install scripts are blocked)
- `npm test`, `npm run typecheck`, `npm run build`
- Layout: `shared/flow/` engine contract and mock, `electron/` main and preload, `src/` React screens and store
