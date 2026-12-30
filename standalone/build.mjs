import { build } from "esbuild";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

// One file has no folder to load pictures from, so they're built in as data.
const inlinePortraits = {
  name: "inline-portraits",
  setup(b) {
    b.onResolve({ filter: /^\.\/portraits$/ }, () => ({ path: "portraits", namespace: "inline" }));
    b.onLoad({ filter: /.*/, namespace: "inline" }, () => {
      const pictures = (dir) => Object.fromEntries((existsSync(dir) ? readdirSync(dir) : []).filter((f) => f.endsWith(".webp"))
        .map((f) => [f.slice(0, -5), `data:image/webp;base64,${readFileSync(`${dir}/${f}`).toString("base64")}`]));
      return { contents: `const data = ${JSON.stringify(pictures("public/warriors"))}, gods = ${JSON.stringify(pictures("public/gods"))}; export const portrait = (id) => data[id] ?? null; export const godPortrait = (id) => gods[id];` };
    });
  },
};

const { outputFiles } = await build({
  entryPoints: ["standalone/main.tsx"], plugins: [inlinePortraits], bundle: true, minify: true, write: false,
  format: "iife", target: "es2022", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
});
const font = (path) => `url(data:font/woff2;base64,${readFileSync(`node_modules/${path}`).toString("base64")}) format("woff2")`;
const css = `
@font-face{font-family:"Grenze Gotisch Variable";font-weight:100 900;font-display:swap;src:${font("@fontsource-variable/grenze-gotisch/files/grenze-gotisch-latin-wght-normal.woff2")}}
@font-face{font-family:"Cabin Variable";font-weight:400 700;font-display:swap;src:${font("@fontsource-variable/cabin/files/cabin-latin-wght-normal.woff2")}}
${readFileSync("src/app/globals.css", "utf8").replace(/url\("\/((?:home|scenes|field|camp)\/[\w-]+\.webp)"\)/g, (_, f) => `url(data:image/webp;base64,${readFileSync(`public/${f}`).toString("base64")})`)}`;
mkdirSync("dist", { recursive: true });
writeFileSync("dist/index.html", `<!DOCTYPE html>
<html lang="en-GB"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Musterfield</title>
<meta name="claude:search" content="Musterfield, a browser card game for one player against the computer. Deploy warriors from across history, such as a Viking, longbowman, cavalier and king, on a five-lane battlefield and outmatch a rival commander. Normal mode scores once at the end; Weather mode is harder, with rain that turns the middle rows to mud and a score each day. An optional Flags rule lets warriors steal ground. Detailed cartoon warriors on gold, blue and red.">
<style>${css}</style></head><body><div id="root"></div>
<script>${outputFiles[0].text.replaceAll("</script", "<\\/script")}</script></body></html>`);
console.log("dist/index.html written");
