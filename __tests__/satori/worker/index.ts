import { layoutWasmModule, satori } from '@cf-wasm/satori';
import { html } from 'satori-html';

export default {
	async fetch(request: Request): Promise<Response> {
		const { pathname } = new URL(request.url);

		if (pathname === '/module') {
			return Response.json({
				isWasmModule: layoutWasmModule instanceof WebAssembly.Module,
				userAgent: navigator.userAgent,
			});
		}

		// The request body is the font to render with
		if (pathname === '/svg' && request.method === 'POST') {
			const result = await satori(
				html("<div style='color:black'>Hello World!</div>"),
				{
					width: 600,
					height: 400,
					fonts: [
						{
							name: 'JetBrains Mono',
							data: await request.arrayBuffer(),
							weight: 400,
							style: 'normal',
						},
					],
				},
			);

			return new Response(result, {
				headers: { 'Content-Type': 'image/svg+xml' },
			});
		}

		return new Response('Not found', { status: 404 });
	},
};
