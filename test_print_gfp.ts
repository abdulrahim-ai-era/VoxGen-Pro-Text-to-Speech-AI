import "./src/globals";
import { createRequire } from "module";
const require = createRequire(import.meta.url);

const Lame = require("./node_modules/lamejs/src/js/Lame.js");
const LameModule = require.cache[require.resolve("./node_modules/lamejs/src/js/Lame.js")];

if (LameModule) {
  const originalLame = LameModule.exports;
  LameModule.exports = function PatchedLame() {
    const inst = new originalLame();
    const origInit = inst.lame_init_params;
    inst.lame_init_params = function (gfp: any) {
      const ret = origInit.call(this, gfp);
      console.log("INSIDE lame_init_params:");
      console.log("  gfp.num_channels =", gfp.num_channels);
      console.log("  gfp.mode =", gfp.mode);
      console.log("  gfc.channels_in =", gfp.internal_flags.channels_in);
      console.log("  gfc.channels_out =", gfp.internal_flags.channels_out);
      return ret;
    };
    return inst;
  };
}

const lamejs = require("./node_modules/lamejs/src/js/index.js");
const encoder = new lamejs.Mp3Encoder(1, 24000, 128);
