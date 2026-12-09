const fs = require('fs');
const path = require('path');
// usage: node lighthouse.js [-v] [-local] [-a] [-mobile] [-html] [-pages] [-flows] [page ...]
//   -v       lists the failing audits under each score, not just the scores
//   -local   tests http://localhost:55956 (your IIS Express) instead of the live site;
//            its pages have no /Profiles prefix, eg  node lighthouse.js -local /display/38278
//   -a       also scores accessibility (axeTest.js covers it more fully)
//   -mobile  emulates a phone on a throttled network (Lighthouse's default); without it, desktop
//   -html    also saves Lighthouse's full report for each page (one per flow) in lighthouse-reports/
//   -pages   tests the default page list in testTargets.js (naming pages tests those instead)
//   -flows   runs the scripted flows in testTargets.js, eg a search and its results page
//            with both, pages then flows; with neither, just the pages
// results go to local_lighthouse.json or prod_lighthouse.json; works on the Mac and in Windows (uses Edge or Chrome)
const args = process.argv.slice(2);
const options = ['-v', '-local', '-a', '-mobile', '-html', '-pages', '-flows'];
const verbose = args.includes('-v');
const local = args.includes('-local');
const outputPrefix = local ? 'local_' : 'prod_';
const withA11y = args.includes('-a');
const mobile = args.includes('-mobile');
const html = args.includes('-html');
const runFlows = args.includes('-flows');
const pageArgs = args.filter(a => !options.includes(a));
const runPages = args.includes('-pages') || !runFlows || pageArgs.length > 0; // naming pages means test them
const unknown = pageArgs.filter(a => a.startsWith('-'));
if (unknown.length) { console.log(`Unknown option ${unknown.join(' ')}: use ${options.join(', ')}`); process.exit(1); }

// server, default pages and flows: see testTargets.js (shared with axeTest.js)
const { testTargets, findBrowser, rowName } = require('./testTargets');
const { fullUrl, pages: defaultPages, flows } = testTargets(local);
const executablePath = findBrowser();
const pages = !runPages ? [] : pageArgs.length ? pageArgs : defaultPages;
const categories = ['performance', 'seo', 'best-practices', ...(withA11y ? ['accessibility'] : [])];

// a score is 0-1 in the report; show it as 0-100 the way the DevTools panel does
const pct = s => s == null ? '--' : Math.round(s * 100);
const shortName = { 'performance': 'perf', 'seo': 'seo', 'best-practices': 'bp', 'accessibility': 'a11y' };
const reportsDir = path.join(__dirname, 'lighthouse-reports');
const fileName = s => s.replace(/^https?:\/\//, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const out = {};

// records and prints one report under key (the URL, or "flow name: step")
function summarize(lhr, key) {
    // Lighthouse won't score an error page (Profiles sends 410 or 404 for a missing one)
    if (lhr.runtimeError) {
        out[key] = { error: `${lhr.runtimeError.code}: ${lhr.runtimeError.message}` };
        console.log(key, `NOT SCORED: ${lhr.runtimeError.message}`);
        return;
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
    out[key] = { finalUrl, scores, metrics, failing };
    console.log(key, categories.map(c => `${shortName[c]} ${scores[c]}`).join('  '));
    if (key.startsWith('http')) {
        if (finalUrl !== key) console.log(`  (redirected to ${finalUrl})`);
    } else {
        console.log(`  (${finalUrl})`);
    }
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
}

// A flow runs in its own browser context (its own cookies, so its own ASP.NET session, whose
// requests are served one at a time), as one Lighthouse "user flow": each step with a scan label
// is measured as a real navigation, from the click to the next page being ready.
async function runFlow(browser, flow, startFlow, config) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    const lhFlow = await startFlow(page, { config, flags: { logLevel: 'error' }, name: flow.name });
    const keys = []; // report key for each measured step, in order
    let stepNo = 0;
    try {
        for (const step of flow.steps) {
            stepNo++;
            let key = `${flow.name}: ${step.scan || 'step ' + stepNo}`;
            if (step.goto) {
                if (step.scan) {
                    await lhFlow.navigate(fullUrl(step.goto), { name: key });
                    keys.push(key);
                } else {
                    await page.goto(fullUrl(step.goto), { waitUntil: 'load', timeout: 60000 });
                }
                continue;
            }
            const sel = step.type || step.click;
            await page.waitForSelector(sel, { visible: true, timeout: 30000 });
            if (step.rowName) {
                const name = await rowName(page, sel);
                if (name) key += ` - ${name}`;
            }
            if (step.type) {
                await page.type(sel, step.text);
            } else if (!step.nav) {
                await page.click(sel);
            } else {
                // a search or Why click first posts to the server, which can be slow (a Why lookup
                // has taken over a minute), then loads the next page
                const clickAndLoad = () => Promise.all([
                    page.waitForNavigation({ waitUntil: 'load', timeout: 120000 }),
                    page.click(sel),
                ]);
                if (step.scan) {
                    await lhFlow.navigate(clickAndLoad, { name: key });
                    keys.push(key);
                } else {
                    await clickAndLoad();
                }
            }
        }
    } catch (e) {
        const key = `${flow.name}: step ${stepNo}`;
        out[key] = { finalUrl: page.url(), error: e.message };
        console.log(key, 'ERROR', e.message);
    }
    if (keys.length) {
        const result = await lhFlow.createFlowResult();
        result.steps.forEach((s, i) => summarize(s.lhr, keys[i]));
        if (html) {
            fs.writeFileSync(path.join(reportsDir, outputPrefix + 'flow_' + fileName(flow.name) + '.html'), await lhFlow.generateReport());
        }
    }
    await context.close();
}

(async () => {
    const puppeteer = (await import('puppeteer-core')).default;
    const { default: lighthouse, startFlow, desktopConfig } = await import('lighthouse');
    const config = mobile ?
        { extends: 'lighthouse:default', settings: { onlyCategories: categories } } :
        { ...desktopConfig, settings: { ...desktopConfig.settings, onlyCategories: categories } };
    if (html) fs.mkdirSync(reportsDir, { recursive: true });

    // a desktop-sized window (Lighthouse's desktop size), so a flow's steps between measurements
    // see the desktop layout (a narrow one hides some links); defaultViewport null leaves the
    // screen size to Lighthouse while it measures
    const browser = await puppeteer.launch({ executablePath, headless: 'new', defaultViewport: null, args: ['--window-size=1350,940'] });
    console.log(`${mobile ? 'mobile' : 'desktop'}: ${categories.map(c => shortName[c] + ' = ' + c).join(', ')}`);
    try {
        for (const p of pages) {
            const url = fullUrl(p);
            const page = await browser.newPage();
            try {
                const result = await lighthouse(url, { output: 'html', logLevel: 'error' }, config, page);
                summarize(result.lhr, url);
                if (html && !result.lhr.runtimeError) {
                    fs.writeFileSync(path.join(reportsDir, fileName(url) + '.html'), result.report);
                }
            } catch (e) { out[url] = { error: e.message }; console.log(url, 'ERROR', e.message); }
            await page.close();
        }
        if (runFlows) {
            for (const flow of flows) {
                await runFlow(browser, flow, startFlow, config);
            }
        }
    } finally {
        fs.writeFileSync(path.join(__dirname, `${outputPrefix}lighthouse.json`), JSON.stringify(out, null, 1));
        await browser.close();
    }
})();
