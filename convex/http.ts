import { httpRouter } from 'convex/server';
import { httpAction } from './_generated/server.js';

const http = httpRouter();

http.route({
  path: '/app-login',
  method: 'GET',
  handler: httpAction(async (_ctx, request) => new Response(null, {
    status: 302,
    headers: { Location: `caratcove://login${new URL(request.url).search}`, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  })),
});

export default http;
