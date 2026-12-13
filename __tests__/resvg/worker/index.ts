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
			const rendered = resvg.render();

			const result = {
				pixelsByteLength: rendered.pixels.byteLength,
				pngByteLength: rendered.asPng().byteLength,
			};

			rendered.free();
			resvg.free();

			return Response.json(result);
		}

		return new Response('Not found', { status: 404 });
	},
};
