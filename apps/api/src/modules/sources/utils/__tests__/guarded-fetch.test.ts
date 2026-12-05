import { afterEach, expect, spyOn, test } from "bun:test";
import { guardedFetch } from "../guarded-fetch";
import { dnsResolver } from "../private-address";

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

const stubFetch = (responses: Response[], methods: (string | undefined)[] = []) => {
  const calls: string[] = [];
  globalThis.fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit) => {
      calls.push(String(input));
      methods.push(init?.method);
      return responses.shift() ?? new Response("fim");
    },
    { preconnect: realFetch.preconnect },
  );
  return calls;
};

test("blocks a redirect that points to the internal network", async () => {
  const calls = stubFetch([
    new Response(null, { status: 302, headers: { location: "http://169.254.169.254/latest" } }),
  ]);
  await expect(guardedFetch("http://93.184.215.14/start")).rejects.toThrow("rede interna");
  expect(calls).toEqual(["http://93.184.215.14/start"]);
});

test("follows a redirect between public addresses", async () => {
  stubFetch([new Response(null, { status: 302, headers: { location: "http://8.8.8.8/next" } }), new Response("ok")]);
  const response = await guardedFetch("http://93.184.215.14/start");
  expect(await response.text()).toBe("ok");
});

test("blocks private addresses before any request", async () => {
  const calls = stubFetch([]);
  await expect(guardedFetch("http://10.0.0.5/admin")).rejects.toThrow("rede interna");
  expect(calls).toEqual([]);
});

test("switches to GET after a 303 and after a 301 or 302 on POST", async () => {
  const methods: (string | undefined)[] = [];
  stubFetch(
    [
      new Response(null, { status: 302, headers: { location: "/a" } }),
      new Response(null, { status: 307, headers: { location: "/b" } }),
      new Response(null, { status: 303, headers: { location: "/c" } }),
      new Response("ok"),
    ],
    methods,
  );
  const response = await guardedFetch("http://93.184.215.14/start", { method: "POST", body: "x" });
  expect(await response.text()).toBe("ok");
  expect(methods).toEqual(["POST", "GET", "GET", "GET"]);
});

test("keeps the method on a 302 for non POST requests", async () => {
  const methods: (string | undefined)[] = [];
  stubFetch([new Response(null, { status: 302, headers: { location: "/a" } }), new Response("ok")], methods);
  await guardedFetch("http://93.184.215.14/start", { method: "PUT" });
  expect(methods).toEqual(["PUT", "PUT"]);
});

test("returns a redirect response without location as is", async () => {
  stubFetch([new Response(null, { status: 302 })]);
  const response = await guardedFetch("http://93.184.215.14/start");
  expect(response.status).toBe(302);
});

test("rejects non http protocols", async () => {
  await expect(guardedFetch("ftp://93.184.215.14/file")).rejects.toThrow("Protocolo");
});

test("gives up after too many redirects", async () => {
  stubFetch(Array.from({ length: 10 }, () => new Response(null, { status: 302, headers: { location: "/loop" } })));
  await expect(guardedFetch("http://93.184.215.14/start")).rejects.toThrow("Redirecionamentos demais");
});

const stubWithInit = (responses: Response[]) => {
  const seen: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = Object.assign(
    async (input: string | URL | Request, init?: RequestInit) => {
      seen.push({ url: String(input), init });
      return responses.shift() ?? new Response("fim");
    },
    { preconnect: realFetch.preconnect },
  );
  return seen;
};

test("returns the redirect untouched when the caller asked for manual redirects", async () => {
  const seen = stubWithInit([new Response(null, { status: 307, headers: { location: "https://8.8.8.8/x" } })]);
  const response = await guardedFetch("https://93.184.215.14/start", { redirect: "manual" });
  expect(response.status).toBe(307);
  expect(seen).toHaveLength(1);
  stubWithInit([new Response(null, { status: 302, headers: { location: "/x" } })]);
  await expect(guardedFetch("https://93.184.215.14/start", { redirect: "error" })).rejects.toThrow("recusado");
});

test("drops credentials on a cross-origin redirect and keeps them on the same origin", async () => {
  const seen = stubWithInit([
    new Response(null, { status: 302, headers: { location: "/same" } }),
    new Response(null, { status: 302, headers: { location: "https://8.8.8.8/other" } }),
    new Response("ok"),
  ]);
  await guardedFetch("https://93.184.215.14/start", {
    headers: { authorization: "Bearer t", "x-api-key": "k", cookie: "c=1", accept: "application/json" },
  });
  const headersAt = (index: number) => new Headers(seen[index]?.init?.headers);
  expect(headersAt(1).get("authorization")).toBe("Bearer t");
  expect(headersAt(2).get("authorization")).toBeNull();
  expect(headersAt(2).get("x-api-key")).toBeNull();
  expect(headersAt(2).get("cookie")).toBeNull();
  expect(headersAt(2).get("accept")).toBe("application/json");
});

test("refuses an https to http downgrade and a cross-origin redirect that keeps a body", async () => {
  stubWithInit([new Response(null, { status: 302, headers: { location: "http://93.184.215.14/plain" } })]);
  await expect(guardedFetch("https://93.184.215.14/start")).rejects.toThrow("https para http");
  stubWithInit([new Response(null, { status: 307, headers: { location: "https://8.8.8.8/token" } })]);
  await expect(
    guardedFetch("https://93.184.215.14/token", { method: "POST", body: "client_secret=s" }),
  ).rejects.toThrow("outra origem");
});

test("blocks an ipv4-mapped ipv6 literal of the metadata service", async () => {
  const seen = stubWithInit([]);
  await expect(guardedFetch("http://[::ffff:169.254.169.254]/latest")).rejects.toThrow("rede interna");
  expect(seen).toEqual([]);
});

test("connects to the address it checked and keeps the original host for tls", async () => {
  const { lookup } = dnsResolver;
  const answers = [[{ address: "93.184.215.14", family: 4 }], [{ address: "169.254.169.254", family: 4 }]];
  dnsResolver.lookup = (async () => answers.shift() ?? []) as unknown as typeof lookup;
  try {
    const seen = stubWithInit([new Response("ok")]);
    await guardedFetch("https://rebind.example.com:8443/path");
    expect(seen[0]?.url).toBe("https://93.184.215.14:8443/path");
    expect(new Headers(seen[0]?.init?.headers).get("host")).toBe("rebind.example.com:8443");
    const init = seen[0]?.init as { tls?: { serverName?: string } } | undefined;
    expect(init?.tls?.serverName).toBe("rebind.example.com");
    await expect(guardedFetch("https://rebind.example.com/path")).rejects.toThrow("rede interna");
  } finally {
    dnsResolver.lookup = lookup;
  }
});

test("aborts when the server does not send headers in time", async () => {
  globalThis.fetch = Object.assign(
    (_input: string | URL | Request, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      }),
    { preconnect: realFetch.preconnect },
  );
  const timer = spyOn(globalThis, "setTimeout").mockImplementation(((callback: () => void) => {
    queueMicrotask(callback);
    return 0;
  }) as unknown as typeof setTimeout);
  try {
    await expect(guardedFetch("http://93.184.215.14/slow")).rejects.toThrow("demorou demais");
  } finally {
    timer.mockRestore();
  }
});
