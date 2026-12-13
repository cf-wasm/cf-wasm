import satori from '@cf-wasm/satori';
import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ request }) => {
	const url = new URL(request.url);
	const paramName = url.searchParams.get('name');

	const JetBrainsMonoBuffer = await (
		await fetch(
			'https://github.com/JetBrains/JetBrainsMono/raw/master/fonts/ttf/JetBrainsMono-Regular.ttf',
		)
	).arrayBuffer();

	const svg = await satori(
		{
			key: '0',
			type: 'div',
			props: {
				style: {
					width: '100%',
					height: '100%',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					backgroundColor: 'rgba(253, 243, 255, 1)',
					color: 'rgba(10, 10, 12, 1)',
					fontSize: '40px',
				},
				children: [`Hello ${paramName || 'World'}!`],
			},
		},
		{
			width: 1200,
			height: 630,
			fonts: [
				{
					name: 'JetBrains Mono',
					data: JetBrainsMonoBuffer,
					weight: 400,
					style: 'normal',
				},
			],
		},
	);

	return new Response(svg, {
		headers: {
			'Content-Type': 'image/svg+xml',
		},
	});
};
