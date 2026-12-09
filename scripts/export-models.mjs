// Writes public/models/{brilliant,rough}.obj from the same geometry the site renders.
// Usage: npx esbuild scripts/export-models.mjs --bundle --platform=node --format=esm | node --input-type=module
import { writeFileSync } from "node:fs";
import { buildFaces, createStone } from "../lib/diamond";

const stone = createStone();
for (const [name, planes] of [["brilliant", stone.facets], ["rough", stone.rough]]) {
  const out = ["# AURELLE " + name + " crystal (girdle radius = 1, Y up)"];
  let v = 1;
  for (const f of buildFaces(planes)) {
    for (const p of f.verts) out.push(`v ${p.x.toFixed(6)} ${p.y.toFixed(6)} ${p.z.toFixed(6)}`);
    out.push("f " + f.verts.map(() => v++).join(" "));
  }
  writeFileSync(`public/models/${name}.obj`, out.join("\n") + "\n");
}
