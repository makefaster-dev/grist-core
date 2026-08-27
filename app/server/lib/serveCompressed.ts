import * as express from "express";
import * as fse from "fs-extra";
import * as path from "path";

// Only these types get precompressed siblings (see buildtools/precompress_assets.js).
const COMPRESSIBLE = /\.(js|css|json|svg|txt)$/i;

/**
 * Middleware that serves precompressed .br/.gz siblings of files under
 * rootDir when the client accepts those encodings. Falls through to the next
 * handler (typically express.static on the same directory) when no sibling
 * exists, so it is always safe to install in front of a static handler.
 */
export function servePrecompressed(rootDir: string): express.RequestHandler {
  const root = path.resolve(rootDir);
  return function precompressedStatic(req, res, next) {
    if (req.method !== "GET" && req.method !== "HEAD") { return next(); }
    if (!COMPRESSIBLE.test(req.path)) { return next(); }
    const acceptEncoding = String(req.headers["accept-encoding"] || "");
    const encodings: Array<{ encoding: string, ext: string }> = [];
    if (/\bbr\b/.test(acceptEncoding)) { encodings.push({ encoding: "br", ext: ".br" }); }
    if (/\bgzip\b/.test(acceptEncoding)) { encodings.push({ encoding: "gzip", ext: ".gz" }); }
    if (encodings.length === 0) { return next(); }

    let relPath: string;
    try {
      relPath = decodeURIComponent(req.path);
    } catch {
      return next();
    }
    const basePath = path.normalize(path.join(root, relPath));
    if (!basePath.startsWith(root + path.sep)) { return next(); }

    (async () => {
      for (const { encoding, ext } of encodings) {
        const compressedPath = basePath + ext;
        if (!(await fse.pathExists(compressedPath))) { continue; }
        return res.sendFile(compressedPath, {
          headers: {
            "Content-Type": express.static.mime.lookup(basePath, "application/octet-stream"),
            "Content-Encoding": encoding,
            "Vary": "Accept-Encoding",
            "Access-Control-Allow-Origin": "*",
          },
        });
      }
      next();
    })().catch(next);
  };
}
