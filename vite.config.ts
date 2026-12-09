import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import {build as viteBuild, defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      // Packages each production build into two standalone offline-ready HTML files
      // (ratna_ledger_owner.html & ratna_ledger_viewer.html) plus a clean downloads
      // presentation page (downloads.html) inside both dist/ and public/.
      {
        name: 'build-standalone-software-html',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const indexPath = path.join(distDir, 'index.html');
          if (!fs.existsSync(indexPath)) {
            return;
          }

          let baseHtml = fs.readFileSync(indexPath, 'utf-8');

          // Inline all stylesheet <link> tags pointing to local /assets/*.css
          baseHtml = baseHtml.replace(
            /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["'][^>]*\/?>/gi,
            (match, href: string) => {
              const relPath = href.replace(/^\//, '');
              const cssPath = path.join(distDir, relPath);
              if (!fs.existsSync(cssPath)) return match;
              const css = fs.readFileSync(cssPath, 'utf-8').replace(/<\/style/gi, '<\\/style');
              return `<style>\n${css}\n</style>`;
            }
          );

          // Collect and convert local <script type="module" src="..."> tags to inline IIFE
          const inlinedScripts: string[] = [];
          baseHtml = baseHtml.replace(
            /<script\s+[^>]*type=["']module["'][^>]*src=["']([^"']+)["'][^>]*><\/script>/gi,
            (match, src: string) => {
              const relPath = src.replace(/^\//, '');
              const jsPath = path.join(distDir, relPath);
              if (!fs.existsSync(jsPath)) return match;
              const rawJs = fs.readFileSync(jsPath, 'utf-8');
              const transformed = esbuild.transformSync(rawJs, {
                loader: 'js',
                format: 'iife',
                minify: true,
              });
              inlinedScripts.push(
                transformed.code.replace(/<\/script/gi, '<\\/script')
              );
              return '';
            }
          );

          const buildVariantHtml = (mode: 'owner' | 'viewer') => {
            let variant = baseHtml;
            if (mode === 'viewer') {
              variant = variant.replace(
                /<title>.*?<\/title>/i,
                () => '<title>Ratna Traders — Square Ledger (Viewer)</title>'
              );
            }
            const modeScript = `<script>window.__RATNA_MODE__="${mode}";</script>`;
            const scriptBlock = [
              modeScript,
              ...inlinedScripts.map((code) => `<script>\n${code}\n</script>`),
            ].join('\n');
            return variant.replace(/<\/body>/i, () => `${scriptBlock}\n</body>`);
          };

          const ownerHtml = buildVariantHtml('owner');
          const viewerHtml = buildVariantHtml('viewer');

          const downloadsHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Ratna Traders — Presented 2 files</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      background: #141517;
      color: #f3f4f6;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px;
    }
    .panel {
      width: 100%;
      max-width: 560px;
    }
    .heading {
      font-size: 14px;
      font-weight: 500;
      color: #9ca3af;
      margin-bottom: 14px;
    }
    .list {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-bottom: 14px;
    }
    .card {
      background: #1d1e22;
      border: 1px solid #2b2d33;
      border-radius: 12px;
      padding: 14px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      text-decoration: none;
      color: inherit;
      cursor: pointer;
      transition: border-color 0.15s ease, background 0.15s ease;
    }
    .card:hover {
      border-color: #3b3e47;
      background: #222429;
    }
    .card-left {
      display: flex;
      align-items: center;
      gap: 14px;
      min-width: 0;
    }
    .icon-box {
      width: 38px;
      height: 38px;
      border-radius: 9px;
      background: rgba(245, 158, 11, 0.1);
      border: 1px solid rgba(245, 158, 11, 0.18);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: #f59e0b;
    }
    .icon-box svg {
      width: 19px;
      height: 19px;
    }
    .title {
      font-size: 15px;
      font-weight: 600;
      color: #f3f4f6;
      line-height: 1.3;
    }
    .meta {
      font-size: 12.5px;
      color: #9ca3af;
      margin-top: 2px;
    }
    .dl-icon-btn {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      border: 1px solid transparent;
      background: transparent;
      color: #d1d5db;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: background 0.15s ease, color 0.15s ease;
      flex-shrink: 0;
    }
    .card:hover .dl-icon-btn {
      background: #2b2d33;
      color: #ffffff;
    }
    .dl-icon-btn svg, .dl-all-btn svg {
      width: 17px;
      height: 17px;
    }
    .dl-all-btn {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: #27292e;
      border: 1px solid #35373e;
      color: #f3f4f6;
      font-size: 13.5px;
      font-weight: 500;
      padding: 8px 14px;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .dl-all-btn:hover {
      background: #32343b;
      border-color: #464952;
    }
  </style>
</head>
<body>
  <div class="panel">
    <div class="heading">Presented 2 files</div>
    <div class="list">
      <a
        class="card"
        href="/download-owner.html"
        download="ratna_ledger_owner.html"
        title="Download Ratna ledger owner"
      >
        <div class="card-left">
          <div class="icon-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
          </div>
          <div>
            <div class="title">Ratna ledger owner</div>
            <div class="meta">Code &middot; HTML</div>
          </div>
        </div>
        <span class="dl-icon-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </span>
      </a>

      <a
        class="card"
        href="/download-viewer.html"
        download="ratna_ledger_viewer.html"
        title="Download Ratna ledger viewer"
      >
        <div class="card-left">
          <div class="icon-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
          </div>
          <div>
            <div class="title">Ratna ledger viewer</div>
            <div class="meta">Code &middot; HTML</div>
          </div>
        </div>
        <span class="dl-icon-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </span>
      </a>
    </div>

    <button class="dl-all-btn" type="button" onclick="downloadAll()">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="7 10 12 15 17 10" />
        <line x1="12" y1="15" x2="12" y2="3" />
      </svg>
      Download all
    </button>
    <div id="dl-status" style="margin-top: 10px; font-size: 12px; color: #9ca3af;"></div>
  </div>

  <script>
    async function downloadOne(endpoint, filename) {
      const statusEl = document.getElementById('dl-status');
      try {
        const res = await fetch(endpoint, { credentials: 'same-origin' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        return true;
      } catch (err) {
        if (statusEl) statusEl.textContent = 'Download failed (' + (err && err.message ? err.message : 'error') + '). Try clicking the single file download icon.';
        return false;
      }
    }
    async function downloadAll() {
      const statusEl = document.getElementById('dl-status');
      if (statusEl) statusEl.textContent = 'Downloading Owner & Viewer files...';
      const ok1 = await downloadOne('/download-owner.html', 'ratna_ledger_owner.html');
      await new Promise((r) => setTimeout(r, 400));
      const ok2 = await downloadOne('/download-viewer.html', 'ratna_ledger_viewer.html');
      if (ok1 && ok2 && statusEl) {
        statusEl.textContent = 'Both files downloaded.';
        setTimeout(() => { statusEl.textContent = ''; }, 3000);
      }
    }
  </script>
</body>
</html>`;

          const publicDir = path.resolve(__dirname, 'public');
          if (!fs.existsSync(publicDir)) {
            fs.mkdirSync(publicDir, {recursive: true});
          }

          fs.writeFileSync(path.join(distDir, 'ratna_ledger_owner.html'), ownerHtml, 'utf-8');
          fs.writeFileSync(path.join(distDir, 'ratna_ledger_viewer.html'), viewerHtml, 'utf-8');
          fs.writeFileSync(path.join(distDir, 'downloads.html'), downloadsHtml, 'utf-8');

          fs.writeFileSync(path.join(publicDir, 'ratna_ledger_owner.html'), ownerHtml, 'utf-8');
          fs.writeFileSync(path.join(publicDir, 'ratna_ledger_viewer.html'), viewerHtml, 'utf-8');
          fs.writeFileSync(path.join(publicDir, 'downloads.html'), downloadsHtml, 'utf-8');

          // Remove legacy single-file artifact if present
          for (const dir of [distDir, publicDir]) {
            const legacyPath = path.join(dir, 'ratna_traders_ledger.html');
            if (fs.existsSync(legacyPath)) {
              fs.unlinkSync(legacyPath);
            }
          }
        },
      },
      {
        name: 'serve-standalone-software-download',
        apply: 'serve',
        configureServer(server) {
          let pendingBuild: Promise<void> | null = null;
          const ensureArtifactsBuilt = async () => {
            const ownerFile = path.resolve(__dirname, 'public/ratna_ledger_owner.html');
            const viewerFile = path.resolve(__dirname, 'public/ratna_ledger_viewer.html');
            const downloadsFile = path.resolve(__dirname, 'public/downloads.html');
            if (
              fs.existsSync(ownerFile) &&
              fs.existsSync(viewerFile) &&
              fs.existsSync(downloadsFile)
            ) {
              return;
            }
            if (!pendingBuild) {
              pendingBuild = (async () => {
                try {
                  await viteBuild({
                    configFile: path.resolve(__dirname, 'vite.config.ts'),
                    logLevel: 'silent',
                  });
                } finally {
                  pendingBuild = null;
                }
              })();
            }
            await pendingBuild;
          };

          const serveAttachment = (filename: string) => async (_req: unknown, res: any) => {
            try {
              await ensureArtifactsBuilt();
              const filePath = path.resolve(__dirname, 'public', filename);
              if (fs.existsSync(filePath)) {
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
                res.setHeader('Cache-Control', 'no-store');
                res.end(fs.readFileSync(filePath));
                return;
              }
            } catch {
              // fall through to 500
            }
            res.statusCode = 500;
            res.end('Failed to build standalone HTML.');
          };

          server.middlewares.use('/download-owner.html', serveAttachment('ratna_ledger_owner.html'));
          server.middlewares.use('/download-viewer.html', serveAttachment('ratna_ledger_viewer.html'));
          server.middlewares.use('/downloads', async (_req, res) => {
            try {
              await ensureArtifactsBuilt();
              const filePath = path.resolve(__dirname, 'public/downloads.html');
              if (fs.existsSync(filePath)) {
                res.setHeader('Content-Type', 'text/html; charset=utf-8');
                res.setHeader('Cache-Control', 'no-store');
                res.end(fs.readFileSync(filePath));
                return;
              }
            } catch {
              // fall through to 500
            }
            res.statusCode = 500;
            res.end('Failed to build downloads page.');
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
