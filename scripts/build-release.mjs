import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, 'prototype-02/dist');
const kora = path.join(root, 'prototype-02/audit/kora-work-v1');
const output = path.join(root, '_site');
// Only replace the disposable build output. The approved source stays untouched.
rmSync(output, { recursive: true, force: true });
cpSync(source, output, { recursive: true });
// Browsers may request this fallback even when the approved inline SVG is set.
cpSync(path.join(root, 'release/cora-v1.0/favicon.ico'), path.join(output, 'favicon.ico'));
let html = readFileSync(path.join(source, 'index.html'), 'utf8');
const legacyKoraRefs = (html.match(/\.\.\/audit\/kora-work-v1\//g) || []).length;
if (legacyKoraRefs) {
  assert.equal(legacyKoraRefs, 3);
  mkdirSync(path.join(output, 'kora/assets'), { recursive: true });
  for (const file of ['kora-motion.js', 'kora-desk-pet.js', 'kora-desk-pet.css',
    'assets/time-states-v2.png', 'assets/environment-v3.png']) {
    cpSync(path.join(kora, file), path.join(output, 'kora', file));
  }
  html = html.replaceAll('../audit/kora-work-v1/', './kora/');
  let pet = readFileSync(path.join(kora, 'kora-desk-pet.js'), 'utf8');
  assert(pet.includes("base='../audit/kora-work-v1/assets/'"));
  pet = pet.replace("base='../audit/kora-work-v1/assets/'", "base='./kora/assets/'");
  // Review-clock and reset hooks are not part of the visitor runtime.
  const reviewHooks = /reviewClock\(fn\)\{cancelDrag\(\);clearHover\(\);nowSource=fn;wake\(\);\},reset\(\)\{cancelDrag\(\);clearHover\(\);s=create\(nowSource\(\)\);events=\[\];log\('reset'\);wake\(\);\},/g;
  assert.equal([...pet.matchAll(reviewHooks)].length, 1);
  pet = pet.replace(reviewHooks, '');
  writeFileSync(path.join(output, 'kora/kora-desk-pet.js'), pet);
} else {
  // AP035: the verified integrated source already has visitor-safe Kora paths.
  assert.equal((html.match(/(?:src|href)="\.\/kora\//g) || []).length, 3);
  const pet = readFileSync(path.join(output, 'kora/kora-desk-pet.js'), 'utf8');
  // AP058: approved Halloween runtime loads local assets directly. Review
  // controls are guarded by an attribute absent from the visitor document.
  if (pet.includes("img.src='./kora/assets/'+file;")) {
    assert(pet.includes("const isReview=document.body.hasAttribute('data-kora-review')"));
    assert(pet.includes("if(isReview)host.KoraReview="));
    assert(!html.includes('data-kora-review'));
  } else {
    assert(pet.includes("base='./kora/assets/'"));
  }
  assert(!/reviewClock|\.\.\/audit\//.test(pet));
  for (const file of ['kora-motion.js', 'kora-desk-pet.css',
    'assets/time-states-v2.png', 'assets/environment-v3.png']) {
    readFileSync(path.join(output, 'kora', file));
  }
}

// Vercel supplies its actual assigned production domain. An explicit origin can
// also be supplied after verifying the public deployment; never invent one.
const supplied = process.env.CORA_PRODUCTION_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
if (supplied) {
  const url = new URL(supplied);
  assert.equal(url.protocol, 'https:');
  assert(!['localhost', '127.0.0.1'].includes(url.hostname));
  const origin = url.origin;
  html = html.replace('    <!-- Final domain NOT READY: set canonical, og:url and absolute social image URLs at deployment. -->',
    `    <link rel="canonical" href="${origin}/" />\n    <meta property="og:url" content="${origin}/" />`);
  html = html.replaceAll('content="./assets/content-v1/cora-helmet-og.png"',
    `content="${origin}/assets/content-v1/cora-helmet-og.png"`);
  writeFileSync(path.join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>\n`);
  writeFileSync(path.join(output, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
} else {
  writeFileSync(path.join(output, 'robots.txt'), 'User-agent: *\nAllow: /\n');
}
writeFileSync(path.join(output, 'index.html'), html);
console.log(`CORA static release built at ${output}; canonical origin: ${supplied || 'pending real deployment'}`);
