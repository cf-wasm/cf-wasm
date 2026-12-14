---
"@cf-wasm/og": patch
---

feat!: remove `satoriOptions.embedFont`, text is always embedded as paths since resvg can not render `<text>` without the fonts
feat!: remove `resvgOptions.font`, `resvgOptions.textRendering` and `resvgOptions.languages`, they have no effect on satori's svg
