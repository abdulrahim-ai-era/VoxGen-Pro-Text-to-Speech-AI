import { createRequire } from "module";
const require = createRequire(import.meta.url);

// Define global namespaces for lamejs in Node.js strict mode / ESM
(global as any).MPEGMode = require("lamejs/src/js/MPEGMode.js");
(global as any).Lame = require("lamejs/src/js/Lame.js");
(global as any).BitStream = require("lamejs/src/js/BitStream.js");
