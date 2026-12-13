# @cf-wasm/og

Generate Open Graph Images dynamically from HTML/CSS without a browser.

Powered by [satori](https://github.com/vercel/satori) and [resvg-js](https://github.com/thx/resvg-js).

> [!WARNING]
> Breaking changes may be introduced without following semantic versioning.  
> Please note that this package may undergo breaking changes between versions without adhering strictly to semantic versioning (SemVer). While efforts will be made to minimize disruptions, it's recommended to review release notes carefully before upgrading to a new version. We apologize for any inconvenience this may cause and appreciate your understanding.

## Installation

```shell
npm install @cf-wasm/og       # npm
yarn add @cf-wasm/og          # yarn
pnpm add @cf-wasm/og          # pnpm
```

## Usage

Because `package.json` includes conditional exports for `node`, `workerd`, and `edge-light`, you can usually import directly from `@cf-wasm/og` and let the runtime choose the correct entrypoint:

```ts
import { ImageResponse } from "@cf-wasm/og";
```

If you want to be explicit, import from a submodule instead:

- Cloudflare Workers / Pages (Wrangler):

  ```ts
  import { ImageResponse } from "@cf-wasm/og/workerd";
  ```

- Next.js Edge Runtime:

  ```ts
  import { ImageResponse } from "@cf-wasm/og/edge-light";
  ```

- Node.js (inline):

  ```ts
  import { ImageResponse } from "@cf-wasm/og/node";
  ```

## Documentation

### Use `ImageResponse.async`

It is recommended to use `ImageResponse.async()` async static method instead of `new ImageResponse()` constructor:

```tsx
import React from "react";
import { ImageResponse } from "@cf-wasm/og/node";

// this is recommended
await ImageResponse.async(<>Hello World!</>);

// instead of
new ImageResponse(<>Hello World!</>);
```

### Cloudflare Workers/Pages

If you are using Cloudflare Workers/Pages, pass the execution context using `executionCtx` option, so that the fonts and emojis loaded during rendering can be cached:

```tsx
import React from "react";
import { ImageResponse } from "@cf-wasm/og/workerd";

export default {
  async fetch(req, env, ctx) {
    return await ImageResponse.async(<>Hello World!</>, {
      // Pass execution context
      executionCtx: ctx,
    });
  },
} satisfies ExportedHandler;
```

### Caching

The fonts and emojis downloaded during rendering are cached using the [Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/) by default. You can use `cache` option to cache them somewhere else, for example in [Workers KV](https://developers.cloudflare.com/kv/):

```tsx
import React from "react";
import { ImageResponse, type CacheStore } from "@cf-wasm/og/workerd";

export default {
  async fetch(req, env, ctx) {
    const store: CacheStore = {
      get: async (key) => (await env.KV.get(key, "arrayBuffer")) ?? undefined,
      set: (key, value) => env.KV.put(key, value),
    };

    return await ImageResponse.async(<>Hello World!</>, {
      executionCtx: ctx,
      // Set cache store, or `false` to disable caching
      cache: store,
    });
  },
} satisfies ExportedHandler<{ KV: KVNamespace }>;
```

You can use `cacheApiStore` function to change the name of the cache or the `Cache-Control` header of the cached assets:

```tsx
import React from "react";
import { ImageResponse, cacheApiStore } from "@cf-wasm/og/workerd";

const store = cacheApiStore({
  name: "my-og-cache",
  cacheControl: "public, max-age=86400",
});

export default {
  async fetch(req, env, ctx) {
    return await ImageResponse.async(<>Hello World!</>, {
      executionCtx: ctx,
      cache: store,
    });
  },
} satisfies ExportedHandler;
```

### Custom `fetch`

You can use `fetch` option to provide a function which is used instead of `fetch` for all the requests made during rendering (i.e. for loading fonts and emojis):

```tsx
import React from "react";
import { ImageResponse } from "@cf-wasm/og/workerd";

export default {
  async fetch(req, env, ctx) {
    return await ImageResponse.async(<>Hello World!</>, {
      executionCtx: ctx,
      // Set fetch function
      fetch: (input, init) => {
        console.log(`Fetching ${input}`);
        return fetch(input, init);
      },
    });
  },
} satisfies ExportedHandler;
```

### Font Loaders

You can load Google fonts and Custom fonts with ease using `GoogleFont` and `CustomFont` classes respectively:

```tsx
import React from "react";
import {
  ImageResponse,
  GoogleFont,
  CustomFont,
} from "@cf-wasm/og/workerd";

export default {
  async fetch(req, env, ctx) {
    return await ImageResponse.async(
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          height: "100%",
        }}
      >
        <p>Text with Default font</p>
        <p style={{ fontFamily: "Inclusive Sans" }}>Text with Google font</p>
        <p style={{ fontFamily: "JetBrains Mono" }}>Text with Custom font</p>
      </div>,
      {
        executionCtx: ctx,
        fonts: [
          // Using Google font loader
          new GoogleFont("Inclusive Sans"),
          // Using Custom font loader
          new CustomFont("JetBrains Mono", () =>
            fetch(
              "https://github.com/JetBrains/JetBrainsMono/raw/master/fonts/ttf/JetBrainsMono-Regular.ttf",
            ).then((res) => res.arrayBuffer()),
          ),
        ],
      },
    );
  },
} satisfies ExportedHandler;
```

### Default font

The bundled `Noto Sans` font is used as the default font. You can set a different default font using `defaultFont` option:

```tsx
import React from "react";
import { ImageResponse, GoogleFont } from "@cf-wasm/og/workerd";

export default {
  async fetch(req, env, ctx) {
    return await ImageResponse.async(<>Hello World!</>, {
      executionCtx: ctx,
      // Set default font
      defaultFont: new GoogleFont("Merriweather"),
    });
  },
} satisfies ExportedHandler;
```

### SVG format

By default `ImageResponse` renders to `PNG` but you can use `format` option to render to `SVG`:

```tsx
import React from "react";
import { ImageResponse } from "@cf-wasm/og/workerd";

export default {
  async fetch(req, env, ctx) {
    return await ImageResponse.async(<>Hello World!</>, {
      executionCtx: ctx,
      // Set format
      format: "svg",
    });
  },
} satisfies ExportedHandler;
```

### Render HTML

The `@cf-wasm/og/html-to-react` submodule provides a function `t` which can be used to transform html to `ReactElement` making it possible to render html as well:

```tsx
import { ImageResponse } from "@cf-wasm/og/workerd";
import { t } from "@cf-wasm/og/html-to-react";

export default {
  async fetch(req, env, ctx) {
    const html = `<div style="display: flex; flex-direction: column; align-items: center; justify-content: center; width: 100%; height: 100%;">
        <p>Renders HTML</p>
        <p>Hello World!</p>
      </div>`;

    return await ImageResponse.async(t(html), { executionCtx: ctx });
  },
} satisfies ExportedHandler;
```

### `render` function

You can also use `render` function instead of `ImageResponse` to catch errors or for other use cases:

```tsx
import React from "react";
import { render } from "@cf-wasm/og/workerd";

export default {
  async fetch(req, env, ctx) {
    try {
      const { image } = await render(<>Hello World!</>, { executionCtx: ctx }).asPng();

      return new Response(image, {
        headers: {
          "Content-Type": "image/png",
        },
      });
    } catch {
      return new Response("Not found", {
        status: 404,
      });
    }
  },
} satisfies ExportedHandler;
```

### Tailwind CSS

Satori has experimental support for Tailwind CSS, you can use it by passing Tailwind CSS classes to `tw` prop of `ReactElement`.

```tsx
import React from "react";
import { ImageResponse } from "@cf-wasm/og/workerd";

export default {
  async fetch(req, env, ctx) {
    return await ImageResponse.async(
      <div tw="flex w-full h-full items-center justify-center">
        Hello World!
      </div>,
      { executionCtx: ctx },
    );
  },
} satisfies ExportedHandler;
```

## Examples

Following are some examples for using this library:

### Cloudflare Workers

If you are using Cloudflare Workers, you can use it as shown below:

```tsx
// src/index.tsx
import React from "react";
import { ImageResponse, GoogleFont } from "@cf-wasm/og/workerd";

export default {
  async fetch(req, env, ctx) {
    const { searchParams } = new URL(req.url);
    const parameters = Object.fromEntries(searchParams.entries());

    return await ImageResponse.async(
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#6f90ab",
          fontSize: "2rem",
          color: "#fff",
        }}
      >
        <span>Noto Sans (Default Font)</span>
        <span
          style={{
            fontFamily: "JetBrains Mono",
          }}
        >
          JetBrains Mono (using GoogleFont class)
        </span>
        <span>These are emojis: 😎🌩️</span>
        <span
          style={{
            fontFamily: "JetBrains Mono",
          }}
        >
          Parameters: {JSON.stringify(parameters)}
        </span>
      </div>,
      {
        executionCtx: ctx,
        fonts: [new GoogleFont("JetBrains Mono")],
        emoji: "fluent",
      },
    );
  },
} satisfies ExportedHandler;
```

> [!WARNING]
> If you are using `@cf-wasm/og` on `Cloudflare Workers/Pages`, you may hit the [CPU time limit](https://developers.cloudflare.com/workers/platform/limits/#cpu-time), [128 MB Memory limit](https://developers.cloudflare.com/workers/platform/limits/#memory) or `3 MB` script size limit (Workers Free Plan).  
> Avoid loading multiple fonts and assets in memory.

### Next.js (App Router)

If you are using Next.js (App router) with edge runtime, you can use it as shown below:

```tsx
// (src/)app/api/og/route.tsx
import React from "react";
import { type NextRequest } from "next/server";
import { ImageResponse, GoogleFont } from "@cf-wasm/og/edge-light";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const parameters = Object.fromEntries(searchParams.entries());

  return await ImageResponse.async(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#6f90ab",
        fontSize: "2rem",
        color: "#fff",
      }}
    >
      <span>Noto Sans (Default Font)</span>
      <span
        style={{
          fontFamily: "JetBrains Mono",
        }}
      >
        JetBrains Mono (using GoogleFont class)
      </span>
      <span>These are emojis: 😎🌩️</span>
      <span
        style={{
          fontFamily: "JetBrains Mono",
        }}
      >
        Parameters: {JSON.stringify(parameters)}
      </span>
    </div>,
    {
      fonts: [new GoogleFont("JetBrains Mono")],
      emoji: "fluent",
    },
  );
}
```

### Next.js (Pages Router)

If you are using Next.js (Pages router) with edge runtime, you can use it as shown below:

```tsx
// (src/)pages/api/og.tsx
import React from "react";
import { type NextRequest } from "next/server";
import { ImageResponse, GoogleFont } from "@cf-wasm/og/edge-light";

export const config = {
  runtime: "edge",
};

export default async function handler(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const parameters = Object.fromEntries(searchParams.entries());

  return await ImageResponse.async(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#6f90ab",
        fontSize: "2rem",
        color: "#fff",
      }}
    >
      <span>Noto Sans (Default Font)</span>
      <span
        style={{
          fontFamily: "JetBrains Mono",
        }}
      >
        JetBrains Mono (using GoogleFont class)
      </span>
      <span>These are emojis: 😎🌩️</span>
      <span
        style={{
          fontFamily: "JetBrains Mono",
        }}
      >
        Parameters: {JSON.stringify(parameters)}
      </span>
    </div>,
    {
      fonts: [new GoogleFont("JetBrains Mono")],
      emoji: "fluent",
    },
  );
}
```
