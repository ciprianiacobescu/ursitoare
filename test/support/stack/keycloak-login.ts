type Method = "GET" | "POST" | "PUT" | "DELETE";

export class StackLoginError extends Error {
  readonly code: "STACK_LOGIN_TWO_STEP" | "STACK_LOGIN_FAILED";

  constructor(code: StackLoginError["code"], message: string) {
    super(message);
    this.name = "StackLoginError";
    this.code = code;
  }
}

export interface StackSession {
  cookie: string;
  csrfToken: string;
  capabilities: readonly string[];
  request(
    method: Method,
    path: string,
    body?: unknown,
    headers?: Record<string, string>,
  ): Promise<{ status: number; body: unknown }>;
}

type CookieJar = Map<string, Map<string, string>>;

interface Page {
  url: string;
  html: string;
}

const MAX_REDIRECTS = 5;

function failed(message: string): StackLoginError {
  return new StackLoginError("STACK_LOGIN_FAILED", message);
}

function originOf(url: string): string {
  return new URL(url).origin;
}

function cookiesFor(jar: CookieJar, origin: string): Map<string, string> {
  const existing = jar.get(origin);
  if (existing !== undefined) {
    return existing;
  }
  const created = new Map<string, string>();
  jar.set(origin, created);
  return created;
}

function storeCookies(jar: CookieJar, url: string, response: Response): void {
  const cookies = cookiesFor(jar, originOf(url));
  for (const header of response.headers.getSetCookie()) {
    const pair = header.split(";")[0] ?? "";
    const separator = pair.indexOf("=");
    if (separator <= 0) {
      continue;
    }
    const name = pair.slice(0, separator).trim();
    const value = pair.slice(separator + 1).trim();
    const expired = /(?:^|;)\s*max-age\s*=\s*0\b/i.test(header);
    if (value === "" || expired) {
      cookies.delete(name);
    } else {
      cookies.set(name, value);
    }
  }
}

function cookieHeader(jar: CookieJar, url: string): string | undefined {
  const cookies = jar.get(originOf(url));
  if (cookies === undefined || cookies.size === 0) {
    return undefined;
  }
  return [...cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
}

function cookiePair(jar: CookieJar, origin: string, name: string): string | undefined {
  const value = jar.get(origin)?.get(name);
  return value === undefined ? undefined : `${name}=${value}`;
}

async function send(
  fetchImpl: typeof fetch,
  jar: CookieJar,
  url: string,
  init: RequestInit,
): Promise<Response> {
  const headers = new Headers(init.headers);
  const cookie = cookieHeader(jar, url);
  if (cookie !== undefined) {
    headers.set("cookie", cookie);
  }
  const response = await fetchImpl(url, { ...init, headers, redirect: "manual" });
  storeCookies(jar, url, response);
  return response;
}

function isRedirect(status: number): boolean {
  return status >= 300 && status < 400;
}

async function followToPage(
  fetchImpl: typeof fetch,
  jar: CookieJar,
  startUrl: string,
): Promise<Page> {
  let current = startUrl;
  for (let redirects = 0; ; redirects += 1) {
    const response = await send(fetchImpl, jar, current, {
      method: "GET",
      headers: { accept: "text/html" },
    });
    if (isRedirect(response.status)) {
      const location = response.headers.get("location");
      if (location === null || redirects >= MAX_REDIRECTS) {
        break;
      }
      current = new URL(location, current).toString();
      continue;
    }
    if (response.status === 200) {
      return { url: current, html: await response.text() };
    }
    break;
  }
  throw failed("the provider page has no login form");
}

function parseAttributes(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const pattern = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(tag)) !== null) {
    const name = (match[1] ?? "").toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    attributes[name] = value;
  }
  return attributes;
}

function inputNames(html: string): string[] {
  const names: string[] = [];
  const pattern = /<input\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    const name = parseAttributes(match[0])["name"];
    if (name !== undefined) {
      names.push(name.toLowerCase());
    }
  }
  return names;
}

function findLoginForm(page: Page): { action: string } {
  const pattern = /<form\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(page.html)) !== null) {
    const tag = match[0];
    const attributes = parseAttributes(tag);
    if (attributes["id"] !== "kc-form-login") {
      continue;
    }
    const rest = page.html.slice(match.index + tag.length);
    const end = rest.search(/<\/form\s*>/i);
    const inner = end === -1 ? rest : rest.slice(0, end);
    if (!inputNames(inner).includes("password")) {
      throw new StackLoginError("STACK_LOGIN_TWO_STEP", "the login form has no password field");
    }
    const action = attributes["action"] ?? page.url;
    return { action: new URL(action.replaceAll("&amp;", "&"), page.url).toString() };
  }
  throw failed("the provider page has no login form");
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function stringField(value: unknown, key: string): string | undefined {
  if (typeof value !== "object" || value === null || !(key in value)) {
    return undefined;
  }
  const field = (value as Record<string, unknown>)[key];
  return typeof field === "string" ? field : undefined;
}

function capabilitiesOf(value: unknown): readonly string[] {
  if (typeof value !== "object" || value === null || !("capabilities" in value)) {
    return [];
  }
  const field = (value as Record<string, unknown>)["capabilities"];
  if (!Array.isArray(field)) {
    return [];
  }
  return field.filter((item): item is string => typeof item === "string");
}

export async function signInThroughKeycloak(opts: {
  engineOrigin: string;
  username: string;
  password: string;
  fetch?: typeof fetch;
}): Promise<StackSession> {
  const fetchImpl = opts.fetch ?? fetch;
  const engineOrigin = originOf(opts.engineOrigin);
  const jar: CookieJar = new Map();
  const loginUrl = new URL("/auth/oidc/login?return_to=%2F", opts.engineOrigin).toString();

  let page: Page;
  try {
    page = await followToPage(fetchImpl, jar, loginUrl);
  } catch (error) {
    if (error instanceof StackLoginError) {
      throw error;
    }
    throw failed("sign-in step login could not be sent");
  }

  const form = findLoginForm(page);

  let loginResponse: Response;
  try {
    loginResponse = await send(fetchImpl, jar, form.action, {
      method: "POST",
      headers: {
        accept: "text/html",
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        username: opts.username,
        password: opts.password,
      }).toString(),
    });
  } catch {
    throw failed("sign-in step login could not be sent");
  }

  if (!isRedirect(loginResponse.status)) {
    throw failed("the provider refused the credentials");
  }

  const location = loginResponse.headers.get("location");
  if (location === null) {
    throw failed("the provider refused the credentials");
  }
  const callbackUrl = new URL(location, form.action);
  if (callbackUrl.origin !== engineOrigin) {
    throw failed("the provider redirected outside the engine");
  }

  let callbackResponse: Response;
  try {
    callbackResponse = await send(fetchImpl, jar, callbackUrl.toString(), {
      method: "GET",
      headers: { accept: "text/html" },
    });
  } catch {
    throw failed("sign-in step login could not be sent");
  }

  if (isRedirect(callbackResponse.status)) {
    const redirect = callbackResponse.headers.get("location");
    if (redirect !== null) {
      const target = new URL(redirect, callbackUrl);
      if (target.origin === engineOrigin && target.pathname.startsWith("/sign-in")) {
        throw failed("the engine refused the sign-in");
      }
    }
  } else {
    throw failed("the engine refused the sign-in");
  }

  const sessionCookie = cookiePair(jar, engineOrigin, "ursitoare_session");
  if (sessionCookie === undefined) {
    throw failed("the engine refused the sign-in");
  }

  const meUrl = new URL("/api/v1/me", opts.engineOrigin).toString();
  const meResponse = await send(fetchImpl, jar, meUrl, {
    method: "GET",
    headers: { accept: "application/json" },
  });
  if (meResponse.status !== 200) {
    throw failed("the engine refused the sign-in");
  }
  const me = parseJson(await meResponse.text());
  const csrfToken = stringField(me, "csrfToken");
  if (csrfToken === undefined) {
    throw failed("the engine refused the sign-in");
  }

  const session: StackSession = {
    cookie: sessionCookie,
    csrfToken,
    capabilities: capabilitiesOf(me),
    async request(
      method: Method,
      path: string,
      body?: unknown,
      headers?: Record<string, string>,
    ): Promise<{ status: number; body: unknown }> {
      const target = new URL(path, opts.engineOrigin).toString();
      const requestHeaders: Record<string, string> = {
        accept: "application/json",
        ...(headers ?? {}),
      };
      if (method !== "GET") {
        requestHeaders["x-csrf-token"] = session.csrfToken;
      }
      let payload: string | undefined;
      if (body !== undefined) {
        requestHeaders["content-type"] = "application/json";
        payload = JSON.stringify(body);
      }
      const response = await fetchImpl(target, {
        method,
        headers: { ...requestHeaders, cookie: session.cookie },
        ...(payload === undefined ? {} : { body: payload }),
        redirect: "manual",
      });
      const parsed = parseJson(await response.text());
      if (method === "GET" && new URL(target).pathname === "/api/v1/me") {
        const nextToken = stringField(parsed, "csrfToken");
        if (nextToken !== undefined) {
          session.csrfToken = nextToken;
        }
      }
      return { status: response.status, body: parsed };
    },
  };

  return session;
}
