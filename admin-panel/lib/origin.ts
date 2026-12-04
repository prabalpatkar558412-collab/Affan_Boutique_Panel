type OriginEnvironment = {
  APP_URL?: string;
  NODE_ENV?: string;
  VERCEL_ENV?: string;
  VERCEL_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
};

type OriginRequest = Pick<Request, 'headers' | 'url'>;

const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

function parseOrigin(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value.trim());
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function parseOriginHeader(value: string | null) {
  const origin = parseOrigin(value ?? undefined);
  return origin && origin === value ? origin : null;
}

function firstForwarded(value: string | null) {
  return value?.split(',')[0]?.trim() || null;
}

function requestOrigin(request: OriginRequest) {
  let requestUrl: URL;
  try {
    requestUrl = new URL(request.url);
  } catch {
    return null;
  }

  const host =
    firstForwarded(request.headers.get('x-forwarded-host')) ??
    firstForwarded(request.headers.get('host')) ??
    requestUrl.host;
  const protocol =
    firstForwarded(request.headers.get('x-forwarded-proto')) ??
    requestUrl.protocol.slice(0, -1);

  try {
    const url = new URL(`${protocol}://${host}`);
    if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' || url.username || url.password)
      return null;
    return url.origin;
  } catch {
    return null;
  }
}

function originFromVercelHost(host: string | undefined) {
  if (!host) return null;
  const value = host.trim();
  const candidate = value.includes('://') ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    if (
      url.protocol !== 'https:' ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      url.username ||
      url.password
    )
      return null;
    return url.origin;
  } catch {
    return null;
  }
}

function isLocal(origin: string) {
  try {
    return localHosts.has(new URL(origin).hostname);
  } catch {
    return false;
  }
}

function isConfiguredLocalPort(origin: string, request: string, env: OriginEnvironment) {
  if (env.NODE_ENV === 'production' || !isLocal(origin) || !isLocal(request)) return false;
  const appOrigin = parseOrigin(env.APP_URL);
  if (!appOrigin || !isLocal(appOrigin)) return false;

  const expected = new URL(appOrigin);
  const incoming = new URL(origin);
  const server = new URL(request);
  return (
    incoming.protocol === expected.protocol &&
    server.protocol === expected.protocol &&
    incoming.port === expected.port &&
    server.port === expected.port
  );
}

function allowedOrigins(env: OriginEnvironment) {
  const origins = new Set<string>();
  const appOrigin = parseOrigin(env.APP_URL);
  if (appOrigin && !(env.NODE_ENV === 'production' && isLocal(appOrigin))) origins.add(appOrigin);

  const productionOrigin = originFromVercelHost(env.VERCEL_PROJECT_PRODUCTION_URL);
  if (productionOrigin) origins.add(productionOrigin);

  if (env.VERCEL_ENV === 'production') {
    const deploymentOrigin = originFromVercelHost(env.VERCEL_URL);
    if (deploymentOrigin) origins.add(deploymentOrigin);
  }
  return origins;
}

/** Require an Origin that matches the public request host and a configured app origin. */
export function isAllowedAppOrigin(request: OriginRequest, env: OriginEnvironment = process.env) {
  const origin = parseOriginHeader(request.headers.get('origin'));
  const publicRequestOrigin = requestOrigin(request);
  if (!origin || !publicRequestOrigin) return false;

  if (origin === publicRequestOrigin && allowedOrigins(env).has(origin)) return true;
  return isConfiguredLocalPort(origin, publicRequestOrigin, env);
}

/** Canonical base URL for password reset callbacks and other Auth redirects. */
export function getAppBaseUrl(request: OriginRequest, env: OriginEnvironment = process.env) {
  const appOrigin = parseOrigin(env.APP_URL);
  if (appOrigin && !(env.NODE_ENV === 'production' && isLocal(appOrigin))) return appOrigin;

  const productionOrigin = originFromVercelHost(env.VERCEL_PROJECT_PRODUCTION_URL);
  if (productionOrigin) return productionOrigin;

  if (env.VERCEL_ENV === 'production') {
    const deploymentOrigin = originFromVercelHost(env.VERCEL_URL);
    if (deploymentOrigin) return deploymentOrigin;
  }

  const publicOrigin = requestOrigin(request);
  if (publicOrigin && isConfiguredLocalPort(publicOrigin, publicOrigin, env)) return publicOrigin;
  return null;
}
