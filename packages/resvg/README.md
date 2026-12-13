# @cf-wasm/resvg

A high-performance SVG renderer and toolkit, powered by Rust based resvg.

Powered by [resvg-js](https://github.com/thx/resvg-js).

## Installation

```shell
npm install @cf-wasm/resvg       # npm
yarn add @cf-wasm/resvg          # yarn
pnpm add @cf-wasm/resvg          # pnpm
```

## Usage

Because `package.json` includes conditional exports for `node`, `workerd`, and `edge-light`, you can usually import directly from `@cf-wasm/resvg` and let the runtime choose the correct entrypoint:

```ts
import { Resvg } from "@cf-wasm/resvg";
```

If you want to be explicit, import from a submodule instead:

- Cloudflare Workers / Pages (Wrangler):

  ```ts
  import { Resvg } from "@cf-wasm/resvg/workerd";
  ```

- Next.js Edge Runtime:

  ```ts
  import { Resvg } from "@cf-wasm/resvg/edge-light";
  ```

- Node.js (inline):

  ```ts
  import { Resvg } from "@cf-wasm/resvg/node";
  ```

## Examples

Here is an example in which SVG is being rendered and converted to png format:

### Cloudflare Workers

If you are using Cloudflare Workers, you can use it as shown below:

```ts
// src/index.ts
import { Resvg } from "@cf-wasm/resvg/workerd";

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#F8F5FF" />
  <circle cx="256" cy="256" r="160" fill="#9457F6" />
</svg>`;

export default {
  async fetch() {
    // create a Resvg instance
    const resvg = await Resvg.async(svg, {
      fitTo: {
        mode: "width",
        value: 512,
      },
    });

    // free memory in `finally` blocks, so it is freed even if an error is thrown
    try {
      // render the svg
      const rendered = resvg.render();

      try {
        // get png bytes
        const pngBytes = rendered.asPng();

        return new Response(pngBytes, {
          headers: {
            "Content-Type": "image/png",
          },
        });
      } finally {
        rendered.free();
      }
    } finally {
      resvg.free();
    }
  },
} satisfies ExportedHandler;
```

## Documentation

### Use `Resvg.async`

It is recommended to use `Resvg.async()` async static method instead of `new Resvg()` constructor:

```ts
import { Resvg } from "@cf-wasm/resvg/node";

// this is recommended
const resvg = await Resvg.async("<svg...</svg>");

// instead of
const resvg = new Resvg("<svg...</svg>");
```

The wasm binary is initialized asynchronously when the module is imported. `Resvg.async()` waits for it to be ready, while the constructor throws an error if it is called before that.

### Render to PNG

Call `render()` to render the SVG, then `asPng()` to get the png bytes:

```ts
const rendered = resvg.render();

// get png bytes
const pngBytes = rendered.asPng();
```

### Free memory

A `Resvg` instance and the image returned by `render()` hold WebAssembly memory. The memory of a `Resvg` instance is never released automatically, and the memory of the image only when it is garbage collected, which can happen late or not at all. So free both as soon as they are no longer needed, by calling `free()` in a `finally` block so it also happens if an error is thrown:

```ts
const resvg = await Resvg.async("<svg...</svg>");

try {
  const rendered = resvg.render();

  try {
    return rendered.asPng();
  } finally {
    rendered.free();
  }
} finally {
  resvg.free();
}
```

### API reference

For API reference, read official documentation at [resvg-js](https://github.com/thx/resvg-js/tree/main/wasm).
