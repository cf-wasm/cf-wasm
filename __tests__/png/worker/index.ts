import { pngWasmModule } from '@cf-wasm/png';

export default {
	async fetch(request: Request): Promise<Response> {
		const { pathname } = new URL(request.url);

		if (pathname === '/module') {
			return Response.json({
				isWasmModule: pngWasmModule instanceof WebAssembly.Module,
				userAgent: navigator.userAgent,
			});
		}

		return new Response('Not found', { status: 404 });
	},
};
