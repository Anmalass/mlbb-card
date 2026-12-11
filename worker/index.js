const API_BASE = "https://api.jerexd.my.id";
const API_PATH = "/api/mlbb/stalk";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": "*"
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    if (url.pathname !== "/api/card") return json({error: "Not found"}, 404);
    if (request.method !== "POST") return json({error: "Method not allowed"}, 405);
    if (!env.JERE_API_KEY) return json({error: "Server belum dikonfigurasi: JERE_API_KEY belum diatur."}, 500);

    let body;
    try { body = await request.json(); } catch { return json({error: "JSON body tidak valid."}, 400); }

    const id = String(body.id || "").trim();
    if (!/^\d{5,20}$/.test(id)) return json({error: "ID harus berupa angka 5–20 digit."}, 400);

    // The public docs confirm POST /api/mlbb/stalk, but do not expose the exact
    // request schema in the readable catalog. This initial integration tries {id}.
    // If JERE specifies a different property (e.g. userId), update this body.
    const upstreamUrl = new URL(API_PATH, API_BASE);
    upstreamUrl.searchParams.set("apikey", env.JERE_API_KEY);

    let upstream;
    try {
      upstream = await fetch(upstreamUrl.toString(), {
        method: "POST",
        headers: {"Content-Type": "application/json", "Accept": "application/json"},
        body: JSON.stringify({id}),
        signal: AbortSignal.timeout(45000)
      });
    } catch (error) {
      return json({error: "Tidak dapat menghubungi JERE-API.", detail: error.message}, 502);
    }

    const contentType = upstream.headers.get("content-type") || "";
    const payload = await upstream.arrayBuffer();
    return new Response(payload, {
      status: upstream.status,
      headers: {
        "Content-Type": contentType || "application/octet-stream",
        "Cache-Control": "no-store"
      }
    });
  }
};
