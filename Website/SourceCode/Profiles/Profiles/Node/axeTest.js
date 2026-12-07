const fs = require('fs');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
// usage: node axeTest.js [-v] [-local] [page ...]
//   -v      lists every failing element, not just the counts
//   -local  scans http://localhost:55956 (your IIS Express) instead of the live site;
//           its pages have no /Profiles prefix, eg  node axeTest.js -local /display/38278
// works on the Mac and in Windows (uses Edge or Chrome, whichever it finds)
const path = require('path');
const args = process.argv.slice(2);
const verbose = args.includes('-v');
const local = args.includes('-local');
const pageArgs = args.filter(a => a !== '-v' && a !== '-local');
const B = local ? 'http://localhost:55956' : 'https://connects.catalyst.harvard.edu/Profiles';

const browserCandidates = process.platform === 'win32' ? [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
] : [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
];
const executablePath = browserCandidates.find(f => fs.existsSync(f));
if (!executablePath) { console.log('No Edge or Chrome found in:\n  ' + browserCandidates.join('\n  ')); process.exit(1); }
const pages = pageArgs.length ? pageArgs : local ? ['/search/', '/display/38278'] : [
    '/search/', '/display/Person/32213', '/display/Person/32213/Network/CoAuthors',
    '/display/Person/32213/Network/CoAuthors/details', '/display/Person/32213/Network/SimilarTo',
    '/display/Person/32213/Network/ResearchAreas', '/display/Person/32213/Network/ResearchAreas/details',
];
(async () => { const puppeteer = (await import('puppeteer-core')).default;
    const browser = await puppeteer.launch({ executablePath, headless: 'new' });
    const out = {};
    for (const p of pages) {
        const url = p.startsWith('http') ? p : B + p;
        const page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 900 });
        try {
            await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
            await new Promise(r => setTimeout(r, 4000));
            await page.evaluate(axeSrc);
            const r = await page.evaluate(() => axe.run({ runOnly: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] }));
            out[url] = r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl, n: v.nodes.length,
                nodes: v.nodes.map(n => ({ t: n.target.join(' >> '), html: n.html, why: n.failureSummary || '' })) }));
            console.log(url, out[url].map(v => `${v.id}(${v.n})`).join(' ') || 'clean');
            if (verbose) {
                for (const v of out[url]) {
                    console.log(`\n  ${v.id} [${v.impact}] ${v.help}\n  ${v.helpUrl}`);
                    for (const n of v.nodes) {
                        console.log(`    - ${n.t}\n      ${n.html.slice(0, 300).replace(/\s+/g, ' ')}`);
                        console.log('      ' + n.why.replace(/\n\s*/g, '\n      '));
                    }
                }
                console.log('');
            }
        } catch (e) { console.log(url, 'ERROR', e.message); }
        await page.close();
    }
    fs.writeFileSync(__dirname + '/results.json', JSON.stringify(out, null, 1));
    await browser.close();
})();
