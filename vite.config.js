import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { handleVisits, handleWall, memoryStore } from "./netlify/lib/handlers.mjs";

/**
 * Serves the wall and the visitor counter during `npm run dev`, using the
 * same handlers as the Netlify functions with an in-memory store (it starts
 * empty each time the dev server starts).
 */
const devFunctions = (env) => ({
  name: "dev-netlify-functions",
  configureServer(server) {
    const routes = {
      "/.netlify/functions/wall": { handle: handleWall, store: memoryStore() },
      "/.netlify/functions/visits": { handle: handleVisits, store: memoryStore() },
    };
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url, "http://localhost");
      const route = routes[url.pathname];
      if (!route) return next();
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const headers = {};
      ["content-type", "authorization", "cookie", "user-agent"].forEach((name) => {
        if (req.headers[name]) headers[name] = req.headers[name];
      });
      const request = new Request(url, {
        method: req.method,
        headers,
        body: ["GET", "HEAD"].includes(req.method) ? undefined : Buffer.concat(chunks),
      });
      const response = await route.handle(request, { store: route.store, ip: req.socket.remoteAddress, env });
      res.statusCode = response.status;
      response.headers.forEach((value, name) => res.setHeader(name, value));
      res.end(Buffer.from(await response.arrayBuffer()));
    });
  },
});

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), devFunctions(loadEnv(mode, process.cwd(), ""))],
}));
