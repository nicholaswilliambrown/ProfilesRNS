const fs = require('fs');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
// usage: node axeTest.js [-v | -s] [-local] [-all] [page ...]
//   -v      lists every failing element, not just the counts
//   -s      summary: each failing rule's description, impact and help link, without the elements
//   -local  scans http://localhost:55956 (your IIS Express) instead of the live site;
//           its pages have no /Profiles prefix, eg  node axeTest.js -local /display/38278
//   -all    also runs the WCAG 2.2 rules and axe's best practices (not WCAG requirements);
//           those findings are marked [2.2] or [bp], so they stand apart from the 2.1 AA ones
// works on the Mac and in Windows (uses Edge or Chrome, whichever it finds)
const path = require('path');
const args = process.argv.slice(2);
const verbose = args.includes('-v');
const summary = args.includes('-s');
const local = args.includes('-local');
const all = args.includes('-all');
const pageArgs = args.filter(a => !['-v', '-s', '-local', '-all'].includes(a));
const unknown = pageArgs.filter(a => a.startsWith('-'));
if (unknown.length) { console.log(`Unknown option ${unknown.join(' ')}: use -v, -s, -local or -all`); process.exit(1); }
const B = local ? 'http://localhost:55956' : 'https://connects.catalyst.harvard.edu/Profiles';

// the 2.1 AA set is the audit's target; -all adds 2.2 and best practices, labelled by ruleKind
const wcag21Tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const extraTags = ['wcag22a', 'wcag22aa', 'best-practice'];
function ruleKind(tags) {
    if (tags.some(t => wcag21Tags.includes(t))) return '';
    if (tags.some(t => t.startsWith('wcag22'))) return '[2.2]';
    return '[bp]';
}
const griffinUrl = local ? 'display/38278' : 'profiles/display/person/38278/';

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
const pages = pageArgs.length ? pageArgs : [
                                            `/search/`,
                                            `/${griffinUrl}`,
                                            `/${griffinUrl}/Network/CoAuthors`,
                                            `/${griffinUrl}/Network/CoAuthors/details`,
                                            `/${griffinUrl}/Network/SimilarTo`,
                                            `/${griffinUrl}/Network/ResearchAreas`,
                                            `/${griffinUrl}/Network/ResearchAreas/details`,
                                        ];
(async () => { const puppeteer = (await import('puppeteer-core')).default;
    const browser = await puppeteer.launch({ executablePath, headless: 'new' });
    const out = {};
    for (const p of pages) {
        const url = p.startsWith('http') ? p : B + p;
        const page = await browser.newPage();
        await page.setViewport({ width: 1280, height: 900 });
        try {
            // a missing page comes back as an error status (Profiles sends 410 or 404) and axe
            // would happily scan the error page, so report it instead of scanning
            const resp = await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
            const status = resp ? resp.status() : 0;
            const finalUrl = page.url();
            if (status >= 400) {
                out[url] = { status, finalUrl, error: `HTTP ${status}: error page, not scanned` };
                console.log(url, `ERROR PAGE (HTTP ${status}), not scanned`);
                await page.close();
                continue;
            }
            await new Promise(r => setTimeout(r, 4000));
            const title = await page.title();
            await page.evaluate(axeSrc);
            const r = await page.evaluate(tags => axe.run({ runOnly: tags }), all ? [...wcag21Tags, ...extraTags] : wcag21Tags);
            const violations = r.violations.map(v => ({ id: v.id, kind: ruleKind(v.tags), impact: v.impact, help: v.help, helpUrl: v.helpUrl, n: v.nodes.length,
                nodes: v.nodes.map(n => ({ t: n.target.join(' >> '), html: n.html, why: n.failureSummary || '' })) }));
            out[url] = { status, finalUrl, title, violations };
            // the title shows which page was really scanned (eg the wrong person, or a generic page)
            console.log(url, `[${title}]`, violations.map(v => `${v.id}(${v.n})${v.kind}`).join(' ') || 'clean');
            if (finalUrl !== url) {
                console.log(`  (redirected to ${finalUrl})`);
            }
            if (verbose || summary) {
                for (const v of violations) {
                    console.log(`\n  ${v.id}${v.kind} [${v.impact}] ${v.help}\n  ${v.helpUrl}`);
                    if (!verbose) continue;
                    for (const n of v.nodes) {
                        console.log(`    - ${n.t}\n      ${n.html.slice(0, 300).replace(/\s+/g, ' ')}`);
                        console.log('      ' + n.why.replace(/\n\s*/g, '\n      '));
                    }
                }
                console.log('');
            }
        } catch (e) { out[url] = { error: e.message }; console.log(url, 'ERROR', e.message); }
        await page.close();
    }
    fs.writeFileSync(__dirname + '/results.json', JSON.stringify(out, null, 1));
    await browser.close();
})();
