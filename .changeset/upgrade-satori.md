---
"@cf-wasm/satori": minor
---

feat: upgrade `satori` to v0.64.3

Breaking changes:

- `initSatori()` now takes an object with the `layout` and `harfbuzz` wasm instead of a single yoga wasm: `initSatori({ layout, harfbuzz })`
- `yogaWasmModule` export is replaced with `layoutWasmModule` and `harfbuzzWasmModule`
- `@cf-wasm/satori/yoga.wasm` export is replaced with `@cf-wasm/satori/layout.wasm` and `@cf-wasm/satori/harfbuzz.wasm`
