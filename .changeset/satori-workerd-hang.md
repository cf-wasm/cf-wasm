---
"@cf-wasm/satori": patch
---

fix: satori hanging on Cloudflare Workers when imported inside a request (e.g. lazily loaded routes). harfbuzz now wraps its JS callbacks with the precompiled `trampolines.wasm` instead of compiling wasm at runtime, and init errors now reject instead of hanging
