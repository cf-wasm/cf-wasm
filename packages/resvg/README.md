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

## Documentation

It is recommended to use `Resvg.async()` async static method instead of `new Resvg()` constructor:

```tsx
import { Resvg } from "@cf-wasm/resvg/node";

// this is recommended
await Resvg.async("<svg...</svg>");

// instead of
new Resvg("<svg...</svg>");
```

For API reference, read official documentation at [resvg-js](https://github.com/thx/resvg-js/tree/main/wasm).
