import assert from 'node:assert/strict';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { runInContext } from 'node:vm';
import { JSDOM } from 'jsdom';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = path => readFile(join(root, path), 'utf8');
const [template, cname, config] = await Promise.all(
    ['index.html', 'CNAME', 'contents/config.yml'].map(read)
);
const canonical = 'https://' + cname.trim() + '/';
// Inline and external scripts in the template are never executed by this build.
// Run only the repository's own rendering code and vendored Markdown/YAML parsers.
const dom = new JSDOM(template, { url: canonical, runScripts: 'outside-only' });
const { window } = dom;
const { document } = window;
try {
    // Registering the browser startup listener after this event keeps the build
    // offline. Rendering is driven explicitly below and every error is fatal.
    if (document.readyState === 'loading') {
        await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
    }
    const context = dom.getInternalVMContext();
    const files = ['static/js/marked.min.js', 'static/js/js-yaml.min.js', 'static/js/scripts.js'];
    const scripts = await Promise.all(files.map(read));
    files.forEach((file, i) => runInContext(scripts[i], context, { filename: file }));
    const sections = Array.from(runInContext('SECTIONS', context));
    const markdown = await Promise.all(sections.map(name => read('contents/' + name + '.md')));
    window.marked.use({ mangle: false, headerIds: false });
    window.renderConfig(config);
    sections.forEach((name, i) => {
        window.renderSection(name, markdown[i]);
        if (markdown[i].trim()) assert(document.getElementById(name + '-md').textContent.trim(), 'Empty ' + name);
    });
    window.prepareContentLinks();
    // Request final counter values synchronously rather than serializing a frame
    // of the browser's animation. Do not run scroll reveals or the activity map.
    window.matchMedia = () => ({ matches: true });
    window.countStats();
    document.documentElement.dataset.prerendered = 'true';

    // Check that all public entries appear in order and hidden groups stay out.
    const source = markdown[sections.indexOf('publications')].split('<div style="display:none" id="bib-store">')[0];
    const expected = [];
    let visible = false;
    for (const line of source.split(/\r?\n/)) {
        if (/^####\s/.test(line)) visible = !/<!--HIDDEN-->/.test(line);
        else if (visible && line.startsWith('- ')) expected.push(line.slice(2).split('|||')[0].trim());
    }
    const actual = Array.from(document.querySelectorAll('.pub-title-line'), el => el.textContent.trim());
    assert(expected.length > 0, 'No public publication entries in the source');
    assert.deepEqual(actual, expected, 'Rendered publication titles disagree with their public groups');
    assert(!document.querySelector('.pub-row[data-cat="review"]'), 'A hidden review group was rendered');
    assert(document.title.trim(), 'Missing page title');
    assert.equal(document.querySelector('link[rel="canonical"]')?.href, canonical, 'CNAME and canonical URL disagree');
    for (const id of ['stat-pubs', 'stat-first', 'stat-awards', 'stat-talks']) {
        assert(/^\d+\+?$/.test(document.getElementById(id).textContent), 'Invalid count: ' + id);
    }

    // _site is an ignored, disposable build directory. Resolve it from this
    // script's location so invoking npm from another directory remains safe.
    const destination = join(root, '_site');
    await rm(destination, { recursive: true, force: true });
    await mkdir(destination);
    await writeFile(join(destination, 'index.html'), dom.serialize() + '\n', 'utf8');
    console.log('Rendered ' + actual.length + ' public entries across ' + sections.length + ' homepage sections.');
} finally {
    window.close();
}
