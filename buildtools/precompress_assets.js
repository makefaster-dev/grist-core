#!/usr/bin/env node

/**
 * Precompress static assets: write .br (brotli) and .gz (gzip) siblings next
 * to compressible text assets, so the server can serve them without
 * compressing on the fly. Skips siblings that are already up to date, and
 * drops siblings that do not save space.
 *
 * Usage: node buildtools/precompress_assets.js <dir> [<dir> ...]
 */

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const COMPRESSIBLE = /\.(js|css|json|svg|txt)$/i;
// Below this size, compression savings can't outweigh a header, and the
// serving overhead of an extra stat is not worth it.
const MIN_SIZE = 1024;
// Skip source maps: they are large, fetched only by devtools, and slow the
// build down for no user-facing benefit.
const SKIP = /\.map$/i;

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walk(full);
    } else if (entry.isFile()) {
      yield full;
    }
  }
}

function compressFile(file, ext, compress) {
  const out = file + ext;
  try {
    const srcStat = fs.statSync(file);
    const outStat = fs.existsSync(out) ? fs.statSync(out) : null;
    if (outStat && outStat.mtimeMs >= srcStat.mtimeMs) { return 0; }
    const data = fs.readFileSync(file);
    const compressed = compress(data);
    if (compressed.length >= data.length) {
      if (outStat) { fs.unlinkSync(out); }
      return 0;
    }
    fs.writeFileSync(out, compressed);
    return data.length - compressed.length;
  } catch (err) {
    console.warn(`precompress: skipping ${file}: ${err.message}`);
    return 0;
  }
}

function main(dirs) {
  const brotli = (data) => zlib.brotliCompressSync(data, {
    params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length,
    },
  });
  const gzip = (data) => zlib.gzipSync(data, { level: 9 });

  let count = 0;
  let saved = 0;
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) { continue; }
    for (const file of walk(dir)) {
      if (!COMPRESSIBLE.test(file) || SKIP.test(file)) { continue; }
      if (file.endsWith(".br") || file.endsWith(".gz")) { continue; }
      if (fs.statSync(file).size < MIN_SIZE) { continue; }
      const savedBr = compressFile(file, ".br", brotli);
      const savedGz = compressFile(file, ".gz", gzip);
      if (savedBr || savedGz) {
        count++;
        saved += savedBr;
      }
    }
  }
  console.log(`precompress: wrote siblings for ${count} files (brotli saves ${(saved / 1024 / 1024).toFixed(1)}MB)`);
}

main(process.argv.slice(2).length ? process.argv.slice(2) : ["static", "bower_components"]);
