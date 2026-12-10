import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const home = read('index.html');
const pages = [
  [home, 'https://trilho.me/'],
  [read('privacidade.html'), 'https://trilho.me/privacidade'],
];
const meta = (html, key) => html.match(new RegExp(`(?:name|property)="${key}"\\s+content="([^"]*)"`))?.[1];
const clean = (html) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

test('title, description, canonical and social tags on both pages', () => {
  for (const [html, url] of pages) {
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    assert.ok(title.length >= 30 && title.length <= 60, `title ${title.length}: ${title}`);
    const description = meta(html, 'description') ?? '';
    assert.ok(description.length >= 120 && description.length <= 160, `description ${description.length}`);
    assert.ok(html.includes(`<link rel="canonical" href="${url}" />`));
    assert.equal(meta(html, 'og:url'), url);
    assert.ok(meta(html, 'og:title') && meta(html, 'og:description'));
    assert.equal(meta(html, 'og:image'), 'https://trilho.me/og.png');
  }
});

test('structured data says exactly what the page says', () => {
  const graph = JSON.parse(home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
  const app = graph.find((node) => node['@type'] === 'SoftwareApplication');
  assert.equal(app.offers.price, '0');
  assert.equal(app.offers.priceCurrency, 'BRL');
  const faq = graph.find((node) => node['@type'] === 'FAQPage').mainEntity;
  const visible = [...home.matchAll(/<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => [clean(m[1]), clean(m[2])]);
  assert.equal(visible.length, 5);
  assert.deepEqual(faq.map((q) => [q.name, q.acceptedAnswer.text]), visible);
});

test('crawlers are welcome and can find both pages', () => {
  const robots = read('public/robots.txt');
  assert.match(robots, /User-agent: \*\nAllow: \//);
  assert.doesNotMatch(robots, /Disallow: \S/);
  assert.match(robots, /Sitemap: https:\/\/trilho\.me\/sitemap\.xml/);
  const sitemap = read('public/sitemap.xml');
  for (const [, url] of pages) assert.ok(sitemap.includes(`<loc>${url}</loc>`));
  assert.ok(existsSync(new URL('../public/og.png', import.meta.url)));
});
