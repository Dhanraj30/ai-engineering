import { defineConfig } from "vite";
import { readdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "site");

// Every folder under site/ that has an index.html is a page. Adding an
// article never requires touching this file. A folder that also holds a
// `.wip` file is still being written: the dev server serves it, but the
// production build (and so the deploy) leaves it out until the marker goes.
const pages = { home: resolve(root, "index.html"), notFound: resolve(root, "404.html") };
for (const entry of readdirSync(root, { withFileTypes: true })) {
  if (!entry.isDirectory() || ["shared", "public"].includes(entry.name)) continue;
  const html = resolve(root, entry.name, "index.html");
  if (existsSync(html) && !existsSync(resolve(root, entry.name, ".wip"))) pages[entry.name] = html;
}

export default defineConfig({
  root,
  base: "./", // relative URLs, so the build works on GitHub Pages or any sub-path
  publicDir: resolve(root, "public"),
  build: {
    outDir: resolve(import.meta.dirname, "dist"),
    emptyOutDir: true,
    rollupOptions: { input: pages },
  },
  server: { port: 5173, open: false },
});
