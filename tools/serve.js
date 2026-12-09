#!/usr/bin/env node
// A tiny static server for playing locally: node tools/serve.js [port]
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const args = process.argv.slice(2);
const watch = args.includes("--watch");
const port = Number(args.find((arg) => !arg.startsWith("--")) || process.env.PORT || 4190);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".webmanifest": "application/manifest+json" };

let revision = 0;
if (watch) {
  for (const [dir, filter] of [
    [root, (name) => ["index.html", "sw.js", "manifest.webmanifest"].includes(name)],
    [path.join(root, "js"), () => true],
    [path.join(root, "css"), () => true]
  ]) {
    const watcher = fs.watch(dir, (event, name) => {
      if (!name || filter(name.toString())) revision++;
    });
    watcher.on("error", (err) => console.error(`Watch error (${dir}):`, err));
  }
}

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (watch && p === "/__watch") {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(String(revision));
  }
  if (p.endsWith("/")) p += "index.html";
  const file = path.normalize(path.join(root, p));
  if (!file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    if (watch && path.basename(file) === "index.html") {
      const script = `<script>(()=>{let last=${revision};setInterval(()=>fetch("/__watch",{cache:"no-store"}).then(r=>r.text()).then(v=>{if(v!==String(last))location.reload()}).catch(e=>console.error("Timmy watch:",e)),500)})();</script>`;
      data = Buffer.from(data.toString().replace("</body>", `${script}</body>`));
    }
    res.end(data);
  });
}).listen(port, "127.0.0.1", () => console.log(`Timmy: http://127.0.0.1:${port}/`));
