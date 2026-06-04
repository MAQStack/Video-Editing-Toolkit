import fs from "fs";
import path from "path";
import { PNG } from "pngjs";

const src = path.join(process.cwd(), "public", "logo.png");
const png = PNG.sync.read(fs.readFileSync(src));
const { width, height, data } = png;
console.log("native size:", width, "x", height);

let minX = width,
  minY = height,
  maxX = 0,
  maxY = 0;
let rs = 0,
  gs = 0,
  bs = 0,
  cnt = 0;

for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    const lum = (r + g + b) / 3;

    // The mark is dark red (low luminance); background/halo is light.
    // Feather purely on luminance to kill the grey tile AND the light fringe.
    let alpha;
    if (lum <= 95) alpha = 255;
    else if (lum >= 140) alpha = 0;
    else alpha = Math.round((1 - (lum - 95) / 45) * 255);

    data[i + 3] = alpha;
    if (alpha > 0) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (r > g + 20 && r > b + 20) {
        rs += r;
        gs += g;
        bs += b;
        cnt++;
      }
    }
  }
}

const pad = 2;
minX = Math.max(0, minX - pad);
minY = Math.max(0, minY - pad);
maxX = Math.min(width - 1, maxX + pad);
maxY = Math.min(height - 1, maxY + pad);
const cw = maxX - minX + 1;
const ch = maxY - minY + 1;

const out = new PNG({ width: cw, height: ch });
for (let y = 0; y < ch; y++) {
  for (let x = 0; x < cw; x++) {
    const si = ((y + minY) * width + (x + minX)) * 4;
    const di = (y * cw + x) * 4;
    out.data[di] = data[si];
    out.data[di + 1] = data[si + 1];
    out.data[di + 2] = data[si + 2];
    out.data[di + 3] = data[si + 3];
  }
}
fs.writeFileSync(path.join(process.cwd(), "public", "logo-clean.png"), PNG.sync.write(out));

const br = Math.round(rs / cnt),
  bg = Math.round(gs / cnt),
  bb = Math.round(bs / cnt);
const hex = "#" + [br, bg, bb].map((v) => v.toString(16).padStart(2, "0")).join("");
console.log("cropped size:", cw, "x", ch);
console.log("brand red:", hex, `rgb(${br},${bg},${bb})`);
