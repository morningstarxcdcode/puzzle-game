import type { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import {
  buildDevGuestSessionPayload,
  buildDevSeedEnvelopeEntries,
  DEV_API_PROXY_TARGET,
  parseDevSeedWindowQuery
} from "./devApiFallback";

const HEALTH_CHECK_TTL_MS = 750;
const HEALTH_CHECK_TIMEOUT_MS = 180;

let backendHealthCache = {
  checkedAt: 0,
  reachable: false
};

const writeJson = (res: ServerResponse, statusCode: number, payload: unknown): void => {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(payload));
};

const isBackendReachable = async (): Promise<boolean> => {
  const now = Date.now();
  if (now - backendHealthCache.checkedAt < HEALTH_CHECK_TTL_MS) {
    return backendHealthCache.reachable;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), HEALTH_CHECK_TIMEOUT_MS);

  try {
    const response = await fetch(`${DEV_API_PROXY_TARGET}/health`, {
      signal: controller.signal
    });
    backendHealthCache = {
      checkedAt: now,
      reachable: response.ok
    };
  } catch {
    backendHealthCache = {
      checkedAt: now,
      reachable: false
    };
  } finally {
    clearTimeout(timeout);
  }

  return backendHealthCache.reachable;
};

const shouldHandleDevFallback = (req: IncomingMessage): boolean => {
  if (req.method !== "GET" || !req.url) {
    return false;
  }

  const url = new URL(req.url, "http://localhost:5173");
  return url.pathname === "/api/v1/auth/session" || url.pathname === "/api/v1/puzzle-seeds";
};

export default defineConfig({
  plugins: [
    {
      name: "dev-guest-api-fallback",
      enforce: "pre",
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (!shouldHandleDevFallback(req)) {
            next();
            return;
          }

          if (await isBackendReachable()) {
            next();
            return;
          }

          const url = new URL(req.url ?? "/", "http://localhost:5173");

          if (url.pathname === "/api/v1/auth/session") {
            writeJson(res, 200, buildDevGuestSessionPayload());
            return;
          }

          const parsed = parseDevSeedWindowQuery(url.searchParams);
          if (!parsed) {
            writeJson(res, 400, { error: "Invalid query" });
            return;
          }

          writeJson(res, 200, {
            entries: buildDevSeedEnvelopeEntries(parsed.start, parsed.days)
          });
        });
      }
    },
    react()
  ],
  server: {
    proxy: {
      "/api": {
        target: DEV_API_PROXY_TARGET,
        changeOrigin: true
      }
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-redux", "react-router", "react-router-dom", "@reduxjs/toolkit"],
          "ui-vendor": ["framer-motion", "styled-components"],
          "data-vendor": ["crypto-js", "dayjs", "idb"]
        }
      }
    }
  }
});
