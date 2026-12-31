import { rankedGames } from '../../src/ranking';

type Context = { request: Request; env: { POPULAR: D1Database } };

export async function onRequestPost({ request, env }: Context) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return new Response(null, { status: 403 });
  }
  const game = new URL(request.url).searchParams.get('game') ?? '';
  if (!rankedGames.includes(game)) return new Response(null, { status: 400 });

  await env.POPULAR.prepare(`
    INSERT INTO plays (day, game, clicks) VALUES (date('now'), ?, 1)
    ON CONFLICT(day, game) DO UPDATE SET clicks = clicks + 1
  `).bind(game).run();
  return new Response(null, { status: 204 });
}

export async function onRequestGet({ env }: Context) {
  const { results } = await env.POPULAR.prepare(`
    SELECT game FROM plays WHERE day >= date('now', '-6 days')
    GROUP BY game ORDER BY SUM(clicks) DESC, game
  `).all<{ game: string }>();
  const top = results.map(row => row.game).filter(id => rankedGames.includes(id)).slice(0, 5);
  return Response.json(top, { headers: { 'Cache-Control': 'public, max-age=300' } });
}
