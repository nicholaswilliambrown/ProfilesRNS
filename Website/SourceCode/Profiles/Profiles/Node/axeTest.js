const fs = require('fs');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
// usage: node axeTest.js [-v | -s] [-just2] [page ...]
//   -v      lists every failing element, not just the counts
//   -s      summary: each failing rule's description, impact and help link, without the elements
//   -just2  scans http://localhost:55956 (your IIS Express) instead of the live site;
//           its pages have no /Profiles prefix, eg  node axeTest.js -just2 /display/38278
// works on the Mac and in Windows (uses Edge or Chrome, whichever it finds)
const path = require('path');
const args = process.argv.slice(2);
const verbose = args.includes('-v');
const summary = args.includes('-s');
const just2 = args.includes('-just2');
const pageArgs = args.filter(a => a !== '-v' && a !== '-s' && a !== '-just2');
const unknown = pageArgs.filter(a => a.startsWith('-'));
if (unknown.length) { console.log(`Unknown option ${unknown.join(' ')}: use -v, -s or -just2`); process.exit(1); }
const B = just2 ? 'http://localhost:55956' : 'https://connects.catalyst.harvard.edu/Profiles';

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
const pages = pageArgs.length ? pageArgs :
                                just2 ? ['/search/', '/display/38278']
                                        : [
                                            '/search/',
                                            '/display/38278',
                                            '/display/Person/32213',
                                            '/display/Person/32213/Network/CoAuthors',
                                            '/display/Person/32213/Network/CoAuthors/details',
                                            '/display/Person/32213/Network/SimilarTo',
                                            '/display/Person/32213/Network/ResearchAreas',
                                            '/display/Person/32213/Network/ResearchAreas/details',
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
            if (verbose || summary) {
                for (const v of out[url]) {
                    console.log(`\n  ${v.id} [${v.impact}] ${v.help}\n  ${v.helpUrl}`);
                    if (!verbose) continue;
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
