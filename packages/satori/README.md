# @cf-wasm/satori

Enlightened library to convert HTML and CSS to SVG.

Powered by [satori](https://github.com/vercel/satori).

## Installation

```shell
npm install @cf-wasm/satori       # npm
yarn add @cf-wasm/satori          # yarn
pnpm add @cf-wasm/satori          # pnpm
```

## Usage

Because `package.json` includes conditional exports for `node`, `workerd`, and `edge-light`, you can usually import directly from `@cf-wasm/satori` and let the runtime choose the correct entrypoint:

```ts
import { satori } from "@cf-wasm/satori";
```

If you want to be explicit, import from a submodule instead:

- Cloudflare Workers / Pages (Wrangler):

  ```ts
  import { satori } from "@cf-wasm/satori/workerd";
  ```

- Next.js Edge Runtime:

  ```ts
  import { satori } from "@cf-wasm/satori/edge-light";
  ```

- Node.js (inline):

  ```ts
  import { satori } from "@cf-wasm/satori/node";
  ```

## Examples

Here is an example in which an element is being converted to SVG:

### Cloudflare Workers

If you are using Cloudflare Workers, you can use it as shown below:

```ts
// src/index.ts
import { satori } from "@cf-wasm/satori/workerd";

export default {
  async fetch() {
    // fetch a font, satori supports ttf, otf and woff
    const fontData = await fetch(
      "https://github.com/JetBrains/JetBrainsMono/raw/master/fonts/ttf/JetBrainsMono-Regular.ttf",
    ).then((res) => res.arrayBuffer());

    const svg = await satori(
      {
        type: "div",
        props: {
          style: {
            display: "flex",
            width: "100%",
            height: "100%",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "white",
            fontSize: 48,
          },
          children: "Hello World!",
        },
      },
      {
        width: 1200,
        height: 630,
        fonts: [
          {
            name: "JetBrains Mono",
            data: fontData,
            weight: 400,
            style: "normal",
          },
        ],
      },
    );

    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml",
      },
    });
  },
} satisfies ExportedHandler;
```

## Documentation

Read official documentation at [satori](https://github.com/vercel/satori).
