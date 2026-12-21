// A small stand-in for Google Gemini and the Nominatim geocoder, used only by the tests.
// The app talks to it through GEMINI_API_BASE and GEOCODE_BASE, so the real code paths run.
// Modes let a test make the "model" misbehave: ok | fail | invent | bad | slow-less.

import http from "node:http";

export function startFake(port) {
  const state = { mode: "ok", geoMode: "ok", geoPostcode: "411001", calls: [], geoCalls: [], summaryText: "Clients praise the clear drawings and the calm, quick replies. Several say the design fitted their plot well." };

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${port}`);
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const send = (status, obj) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(obj)); };

      if (url.pathname === "/_state") {
        if (req.method === "POST") Object.assign(state, JSON.parse(body || "{}"));
        return send(200, { ok: true });
      }

      if (url.pathname === "/reverse") {
        state.geoCalls.push({ lat: url.searchParams.get("lat"), lon: url.searchParams.get("lon"), ua: req.headers["user-agent"] });
        if (state.geoMode === "fail") return send(500, { error: "down" });
        if (state.geoMode === "nocity") return send(200, { address: { state: "Maharashtra" } });
        return send(200, { address: { city: "Pune", postcode: state.geoPostcode, state: "Maharashtra" } });
      }

      if (req.method === "POST" && /^\/v1beta\/models\/[^/]+:generateContent$/.test(url.pathname)) {
        const parsed = JSON.parse(body || "{}");
        const system = parsed.systemInstruction?.parts?.[0]?.text ?? "";
        const prompt = parsed.contents?.[0]?.parts?.[0]?.text ?? "";
        state.calls.push({ key: req.headers["x-goog-api-key"], urlHasKey: url.search.includes("key="), system, prompt, body });
        if (state.mode === "fail") return send(500, { error: { message: "boom" } });
        const reply = (obj) => send(200, { candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] } }] });

        if (system.includes("one short, plain sentence")) {
          const plot = /Client's plot: (\S+) feet/.exec(prompt)?.[1] ?? "";
          const yes = prompt.includes("it suits this plot");
          if (state.mode === "invent") return reply({ reason: `This also works for a 35x45 plot, and ${plot} is fine.` });
          if (state.mode === "bad") return reply({ nope: true });
          return reply({ reason: yes ? `It is drawn for ${plot} plots, so it fits your plot well.` : `It is not drawn for ${plot} plots, so it would need changes.` });
        }
        if (system.includes("summarise client reviews")) {
          if (state.mode === "bad") return reply({ summary: "One sentence only.", tags: ["Communication: great"] });
          return reply({ summary: state.summaryText, tags: ["Communication: great", "Drawings: clear", "Timing: prompt"] });
        }
        return send(400, { error: "unknown" });
      }
      send(404, { error: "not found" });
    });
  });

  return new Promise((resolve) => server.listen(port, () => resolve({
    state,
    set: (patch) => Object.assign(state, patch),
    reset: () => { state.calls.length = 0; state.geoCalls.length = 0; state.mode = "ok"; state.geoMode = "ok"; state.geoPostcode = "411001"; },
    close: () => server.close(),
  })));
}
