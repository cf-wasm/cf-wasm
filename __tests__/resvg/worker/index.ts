import { Resvg, resvgWasmModule } from '@cf-wasm/resvg';

export default {
	async fetch(request: Request): Promise<Response> {
		const { pathname } = new URL(request.url);

		if (pathname === '/module') {
			return Response.json({
				isWasmModule: resvgWasmModule instanceof WebAssembly.Module,
				userAgent: navigator.userAgent,
			});
		}

		if (pathname === '/render' && request.method === 'POST') {
			const resvg = await Resvg.async(await request.text());

			// Free rust memory explicitly, even if rendering fails
			try {
				const rendered = resvg.render();

				try {
					return Response.json({
						pixelsByteLength: rendered.pixels.byteLength,
						pngByteLength: rendered.asPng().byteLength,
					});
				} finally {
					rendered.free();
				}
			} finally {
				resvg.free();
			}
		}

		return new Response('Not found', { status: 404 });
	},
};
