/**
 * A 307 to a path on this site, sent as a relative Location that the browser
 * resolves against the address it asked for.
 *
 * Self-hosted behind the tunnel, request.url in a route handler names the
 * container (http://0.0.0.0:3000), not klyvi.net, so a redirect built from
 * its origin would send people to an address they can't reach.
 *
 * Callers pass a constant or safeNext()'s result. Anything that isn't a plain
 * path still goes to /home, because a Location of `//host` or `/\host` is
 * another site.
 */
export function localRedirect(path: string): Response {
  const safe =
    path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\")
      ? path
      : "/home";
  return new Response(null, { status: 307, headers: { Location: safe } });
}
