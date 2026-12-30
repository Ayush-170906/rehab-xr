// The app has no login, so it answers only this laptop's own names. A web page on another host name
// that is pointed at 127.0.0.1 would otherwise count as the same site and could read everything.
const OURS = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

export function localOnly(req, res, next) {
  if (OURS.test(req.headers.host ?? "")) return next();
  res.status(403).json({ error: "This app answers only on this computer" });
}
