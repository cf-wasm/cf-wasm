---
"@cf-wasm/og": minor
---

feat!: render png with og's own resvg based wasm instead of `@cf-wasm/resvg`, it is half the size, faster and uses less memory
feat!: rename `resvgOptions` to `rasterOptions` and `RenderResvgOptions` to `RenderRasterOptions`, and remove `ResvgRenderOptions`
feat!: move `includePixels` to `rasterOptions.includePixels`, the pixels are now straight (non-premultiplied) RGBA, same as decoding the png
feat: add `rasterOptions.compression` to choose png compression (`fast`, `default` or `best`)
