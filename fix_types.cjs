const fs = require('fs');
const p = 'src/lib/types.ts';
let c = fs.readFileSync(p, 'utf8');
const old = '  ocrConfidence?: number;\n}';
const newStr = '  ocrConfidence?: number;\n  status?: "potwierdzony" | "do_uzupelnienia";\n}';
if (c.includes(old)) {
  c = c.replace(old, newStr);
  fs.writeFileSync(p, c, 'utf8');
  console.log('done');
} else {
  console.log('pattern not found');
}
