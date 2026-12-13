
import { createFrame, clearFrame, createFx, composite } from "pixelfx";
import * as hitSpark from "pixelfx/fx/impacts/hit-spark";

const frame = createFrame(136, 80);
const fx = createFx(hitSpark, { x: 68, y: 60, seed: 12345 });
fx.update(0.1);
fx.draw(frame, "back");
fx.draw(frame, "front");
const out = new Uint8ClampedArray(136 * 80 * 4);
composite(frame, out, null);
let nonzero = 0;
for (let i = 3; i < out.length; i += 4) if (out[i] > 0) nonzero++;
console.log("meta:", JSON.stringify(fx.meta));
console.log("non-transparent pixels:", nonzero);
