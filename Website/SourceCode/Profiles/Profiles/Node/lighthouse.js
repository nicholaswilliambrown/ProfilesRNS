const fs = require('fs');
const path = require('path');
// usage: node lighthouse.js [-v] [-local] [-a] [-mobile] [-html] [page ...]
//   -v       lists the failing audits under each score, not just the scores
//   -local   tests http://localhost:55956 (your IIS Express) instead of the live site;
//            its pages have no /Profiles prefix, eg  node lighthouse.js -local /display/38278
//   -a       also scores accessibility (axeTest.js covers it more fully)
//   -mobile  emulates a phone on a throttled network (Lighthouse's default); without it, desktop
//   -html    also saves Lighthouse's full report for each page in lighthouse-reports/
// results go to lighthouse.json; works on the Mac and in Windows (uses Edge or Chrome)
const args = process.argv.slice(2);
const options = ['-v', '-local', '-a', '-mobile', '-html'];
const verbose = args.includes('-v');
const local = args.includes('-local');
const withA11y = args.includes('-a');
const mobile = args.includes('-mobile');
const html = args.includes('-html');
const pageArgs = args.filter(a => !options.includes(a));
const unknown = pageArgs.filter(a => a.startsWith('-'));
if (unknown.length) { console.log(`Unknown option ${unknown.join(' ')}: use ${options.join(', ')}`); process.exit(1); }
const B = local ? 'http://localhost:55956' : 'https://connects.catalyst.harvard.edu/Profiles';
const categories = ['performance', 'seo', 'best-practices', ...(withA11y ? ['accessibility'] : [])];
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
const chromePath = browserCandidates.find(f => fs.existsSync(f));
if (!chromePath) { console.log('No Edge or Chrome found in:\n  ' + browserCandidates.join('\n  ')); process.exit(1); }
const pages = pageArgs.length ? pageArgs : [
                                            `/search/`,
                                            `/${griffinUrl}`,
                                            `/${griffinUrl}/Network/CoAuthors`,
                                            `/${griffinUrl}/Network/CoAuthors/details`,
                                            `/${griffinUrl}/Network/SimilarTo`,
                                            `/${griffinUrl}/Network/ResearchAreas`,
                                            `/${griffinUrl}/Network/ResearchAreas/details`,
                                        ];

// a score is 0-1 in the report; show it as 0-100 the way the DevTools panel does
const pct = s => s == null ? '--' : Math.round(s * 100);
const shortName = { 'performance': 'perf', 'seo': 'seo', 'best-practices': 'bp', 'accessibility': 'a11y' };

(async () => {
    const lighthouse = (await import('lighthouse')).default;
    const chromeLauncher = await import('chrome-launcher');
    const desktopConfig = (await import('lighthouse/core/config/desktop-config.js')).default;
    const config = mobile ?
        { extends: 'lighthouse:default', settings: { onlyCategories: categories } } :
        { ...desktopConfig, settings: { ...desktopConfig.settings, onlyCategories: categories } };
    if (html) fs.mkdirSync(path.join(__dirname, 'lighthouse-reports'), { recursive: true });

    const chrome = await chromeLauncher.launch({ chromePath, chromeFlags: ['--headless=new'] });
    const out = {};
    console.log(`${mobile ? 'mobile' : 'desktop'}: ${categories.map(c => shortName[c] + ' = ' + c).join(', ')}`);
    try {
        for (const p of pages) {
            const url = p.startsWith('http') ? p : B + p;
            try {
                const result = await lighthouse(url, { port: chrome.port, output: 'html', logLevel: 'error' }, config);
                const lhr = result.lhr;
                // Lighthouse won't score an error page (Profiles sends 410 or 404 for a missing one)
                if (lhr.runtimeError) {
                    out[url] = { error: `${lhr.runtimeError.code}: ${lhr.runtimeError.message}` };
                    console.log(url, `NOT SCORED: ${lhr.runtimeError.message}`);
                    continue;
                }
                const scores = {};
                for (const c of categories) scores[c] = pct(lhr.categories[c]?.score);
                // failing audits: scored under 90 and either count toward the score or (performance)
                // are listed under Diagnostics; the 'hidden' group repeats those as newer "insights"
                const failing = {};
                for (const c of categories) {
                    failing[c] = lhr.categories[c].auditRefs
                        .filter(ref => ref.weight > 0 || (c === 'performance' && ref.group === 'diagnostics'))
                        .map(ref => lhr.audits[ref.id])
                        .filter(a => a && a.score !== null && a.score < 0.9 && a.scoreDisplayMode !== 'informative')
                        .map(a => ({ id: a.id, title: a.title, score: pct(a.score), value: a.displayValue || '' }));
                }
                const finalUrl = lhr.finalDisplayedUrl;
                const metrics = {};
                for (const m of ['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index']) {
                    if (lhr.audits[m]) metrics[m] = lhr.audits[m].displayValue;
                }
                out[url] = { finalUrl, scores, metrics, failing };
                console.log(url, categories.map(c => `${shortName[c]} ${scores[c]}`).join('  '));
                if (finalUrl !== url) console.log(`  (redirected to ${finalUrl})`);
                if (verbose) {
                    if (categories.includes('performance')) {
                        console.log('  ' + Object.entries(metrics).map(([k, v]) => `${k} ${v}`).join(', '));
                    }
                    for (const c of categories) {
                        for (const a of failing[c]) {
                            console.log(`    ${shortName[c]}: ${a.title} (${a.score})${a.value ? ' ' + a.value : ''}`);
                        }
                    }
                    console.log('');
                }
                if (html) {
                    const name = url.replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/_+$/, '');
                    fs.writeFileSync(path.join(__dirname, 'lighthouse-reports', name + '.html'), result.report);
                }
            } catch (e) { out[url] = { error: e.message }; console.log(url, 'ERROR', e.message); }
        }
    } finally {
        fs.writeFileSync(path.join(__dirname, 'lighthouse.json'), JSON.stringify(out, null, 1));
        chrome.kill();
    }
})();
