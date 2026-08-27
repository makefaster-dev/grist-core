import * as express from "express";
import * as fse from "fs-extra";
import * as path from "path";

import * as serveStatic from "serve-static";

// Only these types get precompressed siblings (see buildtools/precompress_assets.js).
const COMPRESSIBLE = /\.(js|css|json|svg|txt)$/i;

/**
 * Middleware that serves precompressed .br/.gz siblings of files under
 * rootDir when the client accepts those encodings. Falls through to the next
 * handler (typically express.static on the same directory) when no sibling
 * exists, so it is always safe to install in front of a static handler.
 *
 * The options mirror the express.static handler it fronts, so both serve the
 * same caching headers: maxAge/immutable set Cache-Control, and setHeaders
 * (called with the uncompressed file's path) may override any of it.
 */
export function servePrecompressed(
  rootDir: string, options: serveStatic.ServeStaticOptions = {},
): express.RequestHandler {
  const root = path.resolve(rootDir);
  const maxAgeSec = typeof options.maxAge === "string" ?
    // Only "1y" is used in practice; parse conservatively.
    (options.maxAge === "1y" ? 365 * 24 * 3600 : 0) :
    Math.floor((options.maxAge || 0) / 1000);
  const cacheControl = `public, max-age=${maxAgeSec}${options.immutable ? ", immutable" : ""}`;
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
        const stat = await fse.stat(compressedPath).catch(() => null);
        if (!stat) { continue; }
        res.setHeader("Content-Type", express.static.mime.lookup(basePath, "application/octet-stream"));
        res.setHeader("Content-Encoding", encoding);
        res.setHeader("Vary", "Accept-Encoding");
        res.setHeader("Cache-Control", cacheControl);
        options.setHeaders?.(res, compressedPath, stat);
        return res.sendFile(compressedPath);
      }
      next();
    })().catch(next);
  };
}
