// import { defineConfig } from "vite";
// import react from "@vitejs/plugin-react";

// // https://vite.dev/config/
// export default defineConfig({
//   plugins: [react()],
//   build: {
//     rollupOptions: {
//       output: {
//         manualChunks(id) {
//           if (!id.includes("node_modules")) {
//             return;
//           }

//           const packagePath = id.split("node_modules/")[1];
//           const pathParts = packagePath.split("/");
//           const packageName = pathParts[0].startsWith("@")
//             ? `${pathParts[0]}/${pathParts[1]}`
//             : pathParts[0];

//           if (packageName.startsWith("@stream-io/")) {
//             return "stream-video-sdk";
//           }

//           if (["react", "react-dom", "scheduler"].includes(packageName)) {
//             return "react-core";
//           }

//           if (["react-router", "react-router-dom"].includes(packageName)) {
//             return "react-router";
//           }

//           if (
//             [
//               "socket.io-client",
//               "socket.io-parser",
//               "engine.io-client",
//             ].includes(packageName)
//           ) {
//             return "socket-io-client";
//           }

//           if (packageName === "axios") {
//             return "axios";
//           }

//           if (packageName === "react-icons") {
//             return "react-icons";
//           }

//           return `vendor-${packageName.replace("@", "").replace("/", "-")}`;
//         },
//       },
//     },
//   },
// });



import { defineConfig, loadEnv } from "vite";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { localQrPlugin, validateProductionApiUrl } from './scripts/localQrOrigin.js';

// Serve the workspace LED UI during local development while keeping live queue
// and audio requests on the configured backend proxy.
function localLedPreview() {
  const files = { '/led-assets/display.css': ['display.css', 'text/css; charset=utf-8'], '/led-assets/display.js': ['display.js', 'text/javascript; charset=utf-8'], '/led-assets/audio.js': ['audio.js', 'text/javascript; charset=utf-8'] };
  const directory = new URL('../chatbot-backend/src/public/led/', import.meta.url);
  return {
    name: 'local-led-preview',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = new URL(req.url, 'http://localhost').pathname;
        const file = /^\/display\/(?:clinic\/)?[a-zA-Z0-9_-]{1,191}\/?$/.test(path) ? ['index.html', 'text/html; charset=utf-8'] : files[path];
        if (!file) return next();
        try {
          const data = await readFile(fileURLToPath(new URL(file[0], directory)));
          res.setHeader('Content-Type', file[1]);
          res.setHeader('Cache-Control', 'no-store');
          res.end(data);
        } catch {
          res.statusCode = 503;
          res.end('Local LED preview files are unavailable.');
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => {
 const env = loadEnv(mode, process.cwd(), '');
 const apiTarget = (env.VITE_API_BASE_URL || 'https://humaeli-backend-update-production.up.railway.app').replace(/\/+$/, '').replace(/\/api$/, '');
 if (command === 'build' && mode === 'production') {
   if (!env.VITE_API_BASE_URL) throw new Error('Set VITE_API_BASE_URL to the public HTTPS backend URL before building for production');
   validateProductionApiUrl(apiTarget);
 }
 const proxy = { target: apiTarget, changeOrigin: true, cookieDomainRewrite: '' };
 return {
  server: {
    host: '0.0.0.0',
    proxy: { '/api': proxy, '/uploads': proxy, '/display': proxy, '/led-assets': proxy, '/led-control': proxy, '/socket.io': { ...proxy, ws: true } },
  },
  plugins: [
    react({
      jsxRuntime: 'automatic',
      include: "**/*.{js,jsx,ts,tsx}",
    }),
    localQrPlugin(env.VITE_QR_PUBLIC_ORIGIN),
    localLedPreview(),
  ],
  resolve: {
    extensions: ['.js', '.jsx', '.ts', '.tsx', '.json'],
    // This tells Vite to try these extensions in order
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) {
            return;
          }

          const packagePath = id.split("node_modules/")[1];
          const pathParts = packagePath.split("/");
          const packageName = pathParts[0].startsWith("@")
            ? `${pathParts[0]}/${pathParts[1]}`
            : pathParts[0];

          if (packageName.startsWith("@stream-io/")) {
            return "stream-video-sdk";
          }

          if (["react", "react-dom", "scheduler"].includes(packageName)) {
            return "react-core";
          }

          if (["react-router", "react-router-dom"].includes(packageName)) {
            return "react-router";
          }

          if (
            [
              "socket.io-client",
              "socket.io-parser",
              "engine.io-client",
            ].includes(packageName)
          ) {
            return "socket-io-client";
          }

          if (packageName === "axios") {
            return "axios";
          }

          if (packageName === "react-icons") {
            return "react-icons";
          }

          return `vendor-${packageName.replace("@", "").replace("/", "-")}`;
        },
      },
    },
  },
 };
});
