// Package the public site beside the generated index. Keep build tooling and
// repository notes outside the directory uploaded to Pages.
import { copyFile, lstat, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, '_site');
if (!(await lstat(join(output, 'index.html'))).isFile()) {
  throw new Error('The homepage renderer must produce _site/index.html before packaging.');
}

async function copyPublicPath(name) {
  const source = join(root, name);
  const target = join(output, name);
  const info = await lstat(source);
  if (info.isDirectory()) {
    await mkdir(target, { recursive: true });
    for (const entry of await readdir(source)) {
      if (!entry.startsWith('.')) await copyPublicPath(join(name, entry));
    }
  } else if (info.isFile()) {
    await copyFile(source, target);
  } else {
    throw new Error(`Expected a regular public file or directory: ${name}`);
  }
}

const verificationFiles = (await readdir(root)).filter(name => /^google[0-9a-f]+\.html$/.test(name));
if (verificationFiles.length === 0) throw new Error('Google site verification file is missing.');
for (const name of verificationFiles) {
  const token = (await readFile(join(root, name), 'utf8')).trim();
  if (token !== `google-site-verification: ${name}`) throw new Error(`Invalid verification file: ${name}`);
}
for (const name of ['contents', 'static', 'CNAME', 'robots.txt', 'sitemap.xml', 'LICENSE',
                    'screenshot_full.png', ...verificationFiles]) {
  await copyPublicPath(name);
}

// Jekyll used to turn each section's Markdown file into a standalone page.
// Keep those public bookmarks working without rendering a second copy.
const oldSections = {
  home: 'Profile',
  news: 'News',
  publications: 'Publications',
  awards: 'Awards',
  talks: 'Talks',
  funding: 'Funding',
  service: 'Service',
  activities: 'Activities',
  books: 'Reading',
  collaborators: 'Collaborators',
};
const homepage = await readFile(join(output, 'index.html'), 'utf8');
const host = (await readFile(join(root, 'CNAME'), 'utf8')).trim();
const canonical = new URL('/', `https://${host}`).href;
for (const [section, label] of Object.entries(oldSections)) {
  if (!homepage.includes(` id="${section}"`)) throw new Error(`Missing section anchor: ${section}`);
  const target = `/#${section}`;
  await writeFile(join(output, 'contents', `${section}.html`), `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<title>${label} | Mingxuan Liu</title>
<link rel="canonical" href="${canonical}">
<meta http-equiv="refresh" content="0; url=${target}">
</head><body><p>Continue to <a href="${target}">${label} on Mingxuan Liu’s homepage</a>.</p></body></html>
`);
}
