export function wrap(html: string) {
  // Artifacts are often fragments; make sure there's a full document.
  if (/<html[\s>]/i.test(html)) return html;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${html}</body></html>`;
}

const BADGE = `<a href="https://artisite-nu.vercel.app" target="_blank" rel="noopener" style="position:fixed;right:12px;bottom:12px;z-index:2147483647;background:#0a0a0a;color:#fff;font:600 13px/1 system-ui,sans-serif;padding:10px 14px;border-radius:999px;text-decoration:none;box-shadow:0 2px 10px rgba(0,0,0,.3)">Preview · arti<span style="color:#ff2a1f">site</span></a>`;

export function withBadge(html: string) {
  const doc = wrap(html);
  return /<\/body>/i.test(doc) ? doc.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${BADGE}</body>`) : doc + BADGE;
}

export function htmlResponse(body: string, cache = "public, max-age=60") {
  return new Response(body, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      // Runs the user's page in its own sandboxed origin so it can't touch Artisite itself.
      "content-security-policy": "sandbox allow-scripts allow-forms allow-popups allow-modals allow-downloads",
      "x-content-type-options": "nosniff",
      "cache-control": cache,
    },
  });
}

export function notice(title: string, status: number) {
  return new Response(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0a0a;color:#fff;font:18px system-ui,sans-serif;text-align:center;padding:24px"><div><p style="font:700 28px system-ui;margin:0 0 12px">${title}</p><a href="https://artisite-nu.vercel.app" style="color:#ff2a1f">artisite</a></div></body></html>`,
    { status, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}
