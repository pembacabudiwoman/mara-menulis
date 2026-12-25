export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname === "/api/ping") {
      return new Response(JSON.stringify({ ok: true, kv: Boolean(env.IALA) }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    if (url.pathname === "/api/logout") {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Set-Cookie": "session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax",
        },
      });
    }

    if (url.pathname === "/api/data") {
      if (!env.IALA) {
        return new Response(JSON.stringify({ ok: false, error: "IALA binding missing" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        });
      }

      const code =
        url.searchParams.get("code") ||
        url.searchParams.get("key") ||
        request.headers.get("X-Sync-Code") ||
        "default";
      const key = `mara:data:${code}`;

      if (request.method === "GET") {
        const raw = await env.IALA.get(key);
        return new Response(raw ?? "null", {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      if (request.method === "POST" || request.method === "PUT") {
        const body = await request.text();
        await env.IALA.put(key, body);
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), {
        status: 405,
        headers: { "Content-Type": "application/json" },
      });
    }

    return env.ASSETS.fetch(request);
  },
};
