import { build } from "esbuild";
import { readFileSync, writeFileSync } from "fs";

await build({
  entryPoints: ["src/main.jsx"],
  bundle: true,
  minify: true,
  format: "iife",
  outfile: "dist/bundle.js",
  define: { "process.env.NODE_ENV": '"production"' },
});

const js = readFileSync("dist/bundle.js", "utf8").replace(/<\/script>/g, "<\\/script>");

const page = `<title>Sproutling</title>
<style>
  html, body { height: 100%; }
  body {
    margin: 0;
    background: #FFF8E8;
    overflow: hidden;
    display: grid;
    place-items: center;
  }
  #root { width: min(100vw, 100vh); height: min(100vw, 100vh); }
  #root svg { display: block; width: 100%; height: 100%; }
</style>
<div id="root"></div>
<script>${js}</script>
`;

writeFileSync("page.html", page);
console.log("page.html written,", (page.length / 1024).toFixed(1), "KB");
