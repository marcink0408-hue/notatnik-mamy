const fs = require('fs');
const path = 'c:/Users/Dom/Desktop/notatnik/src/lib/ocr/receiptParser.ts';
let c = fs.readFileSync(path, 'utf8');

// Step 1: Remove isNonProductOcr function entirely
let isNPStart = c.indexOf('function isNonProductOcr');
if (isNPStart >= 0) {
  // Find end of function - closing brace at column 0 followed by newline
  let braceCount = 0;
  let isNPEnd = isNPStart;
  for (let i = isNPStart; i < c.length; i++) {
    if (c[i] === '{') braceCount++;
    if (c[i] === '}') braceCount--;
    if (braceCount === 0 && i > isNPStart) {
      isNPEnd = i + 1;
      // Include trailing blank lines
      while (isNPEnd < c.length && (c[isNPEnd] === '\n' || c[isNPEnd] === '\r')) isNPEnd++;
      break;
    }
  }
  c = c.substring(0, isNPStart) + c.substring(isNPEnd);
  console.log('Removed isNonProductOcr');
}

// Step 2: Remove duplicate constants inside parseOcrSpaceOverlay
// Pattern: from '  const PRODUCT_SEGMENT_RE =' to just before 'function cleanOcrLine'
// But we need to handle that cleanOcrLine may have moved
let dupStart = c.indexOf('  const PRODUCT_SEGMENT_RE =\n  /(?<name>');
if (dupStart >= 0) {
  // Find end - next blank line followed by 'function cleanOcrLine' or 'const' at module level
  // Look for the pattern ending before a function or const declaration at column 0
  let dupEnd = dupStart;
  let found = false;
  // Search forward for a line starting at column 0 with 'function' or 'const' or 'export'
  for (let i = dupStart; i < c.length; i++) {
    if (c[i] === '\n') {
      let lineStart = i + 1;
      // Skip whitespace
      while (lineStart < c.length && (c[lineStart] === ' ' || c[lineStart] === '\t')) lineStart++;
      let rest = c.substring(lineStart, lineStart + 20);
      if (rest.startsWith('function ') || rest.startsWith('const ') || rest.startsWith('export ') || rest.startsWith('}')) {
        dupEnd = lineStart;
        found = true;
        break;
      }
    }
  }
  if (found) {
    c = c.substring(0, dupStart) + c.substring(dupEnd);
    console.log('Removed duplicate constants block');
  }
}

// Step 3: Remove unused lastIndex and foundAny variables
c = c.replace('    let lastIndex = 0;\n    let foundAny = false;\n    let match: RegExpExecArray | null;', '    let match: RegExpExecArray | null;');
c = c.replace('    PRODUCT_SEGMENT_RE.lastIndex = 0;\n    PRODUCT_NO_EQ_RE.lastIndex = 0;\n', '    PRODUCT_SEGMENT_RE.lastIndex = 0;\n');
c = c.replace('      foundAny = true;\n      lastIndex = PRODUCT_SEGMENT_RE.lastIndex;\n', '');
c = c.replace('    if (!foundAny) {\n      PRODUCT_NO_EQ_RE.lastIndex = 0;\n      while ((match = PRODUCT_NO_EQ_RE.exec(line))) {\n        foundAny = true;\n        lastIndex = PRODUCT_NO_EQ_RE.lastIndex;\n', '    while ((match = PRODUCT_NO_EQ_RE.exec(line))) {\n');

fs.writeFileSync(path, c, 'utf8');
console.log('Done');
