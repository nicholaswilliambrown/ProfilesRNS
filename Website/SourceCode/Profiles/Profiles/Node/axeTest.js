const fs = require('fs');
const axeSrc = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
// usage: node axeTest.js [-v | -s] [-local] [-all] [-pages] [-flows] [page ...]
//   -v      lists every failing element, not just the counts
//   -s      summary: each failing rule's description, impact and help link, without the elements
//   -local  scans http://localhost:55956 (your IIS Express) instead of the live site;
//           its pages have no /Profiles prefix, eg  node axeTest.js -local /display/38278
//   -all    also runs the WCAG 2.2 rules and axe's best practices (not WCAG requirements);
//           those findings are marked [2.2] or [bp], so they stand apart from the 2.1 AA ones
//   -pages  scans the default page list below (naming pages scans those instead)
//   -flows  runs the scripted flows (see flows below): pages that need the page before them,
//           eg search results, which a plain URL shows empty
//           with both, pages then flows; with neither, just the pages
// works on the Mac and in Windows (uses Edge or Chrome, whichever it finds)
const path = require('path');
const args = process.argv.slice(2);
const verbose = args.includes('-v');
const summary = args.includes('-s');
const local = args.includes('-local');
const all = args.includes('-all');
const runFlows = args.includes('-flows');
const pageArgs = args.filter(a => !['-v', '-s', '-local', '-all', '-pages', '-flows'].includes(a));
const runPages = args.includes('-pages') || !runFlows || pageArgs.length > 0; // naming pages means scan them
const unknown = pageArgs.filter(a => a.startsWith('-'));
if (unknown.length) { console.log(`Unknown option ${unknown.join(' ')}: use -v, -s, -local, -all, -pages or -flows`); process.exit(1); }
const httpThroughPrefix = local ? 'http://localhost:55956' : 'https://connects.catalyst.harvard.edu/Profiles';

// the 2.1 AA set is the audit's target; -all adds 2.2 and best practices, labelled by ruleKind
const wcag21Tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const extraTags = ['wcag22a', 'wcag22aa', 'best-practice'];
function ruleKind(tags) {
    if (tags.some(t => wcag21Tags.includes(t))) return '';
    if (tags.some(t => t.startsWith('wcag22'))) return '[2.2]';
    return '[bp]';
}
const griffinDisplayId = local ? '38278' : 'person/38278';
const pubDisplayId = local ? '273186' : '801383';
const conceptDisplayId = local ? '17262' : 'Concept/Keloid';
const groupDisplayId = local ? '179407' : '122370647';
const groupDisplayId2 = local ? '424' : '143';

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
const pages = !runPages ? [] : pageArgs.length ? pageArgs : [
                                            `/search/`,
                                            `/display/${griffinDisplayId}`,
                                            `/display/${griffinDisplayId}/Network/CoAuthors`,
                                            `/display/${griffinDisplayId}/Network/CoAuthors/details`,
                                            `/display/${griffinDisplayId}/Network/SimilarTo`,
                                            `/display/${griffinDisplayId}/Network/ResearchAreas`,
                                            `/display/${griffinDisplayId}/Network/ResearchAreas/details`,
                                        `/about/default.aspx?type=Help`,
                                        `/about/default.aspx?type=About`,
                                        `/about/default.aspx?type=OpenSourceSoftware`,
                                        `/display/${conceptDisplayId}`,
                                        `/display/${pubDisplayId}`                              /* pub */,
                                        `/display/${groupDisplayId}`                            /* group */,
                                        `/display/${groupDisplayId}/${groupDisplayId2}/byname`,
                                        `/display/${groupDisplayId}/${groupDisplayId2}/map`,
                                        `/display/${groupDisplayId}/${groupDisplayId2}/coauthors`,
                                        ];
// -flows: each flow runs in one tab, step by step, the way a person would get there. The search
// page hands its results to the results page in sessionStorage, which belongs to one tab, so
// those pages (and the Why page after them) can't be scanned by URL alone.
//   goto: path      open a page          type: selector + text   type into a field
//   click: selector clicks the first match; nav: true waits for the next page to load
//   scan: label     runs axe on the page the step ends on, reported as "flow name: label"
const searchTerm = 'informatics';
// the first "Why?": a button in the current code; the live site's older span until it's updated
const whySelector = '.whyButton, span.link-ish::-p-text(Why?)';
const flows = [
    { name: 'people search', steps: [
        { goto: '/search/' },
        { type: '#peopleSearchInput', text: searchTerm },
        { click: '#peopleSearchButton', nav: true, scan: 'results' },
        { click: whySelector, nav: true, scan: 'why' },
    ] },
    { name: 'everything search', steps: [
        { goto: '/search/' },
        { click: '#all-tab' },
        { type: '#allSearchInput', text: searchTerm },
        { click: '#allSearchButton', nav: true, scan: 'results' },
        { click: whySelector, nav: true, scan: 'why' },
    ] },
    // a connection page first shows a "Verify you are human" check and hides its content until a
    // person ticks it, so these flows scan that check screen; scan the content by hand (eg axe
    // DevTools after ticking it)
    { name: 'co-author connection', steps: [
        { goto: `/display/${griffinDisplayId}/Network/CoAuthors/details` },
        { click: 'a[href*="/display/"]', nav: true, scan: 'connection (robot check)' },
    ] },
    { name: 'research area connection', steps: [
        { goto: `/display/${griffinDisplayId}/Network/ResearchAreas/details` },
        { click: 'a[href*="/display/"]', nav: true, scan: 'connection (robot check)' },
    ] },
];

const out = {};
const fullUrl = p => p.startsWith('http') ? p : httpThroughPrefix + p;

// a missing page comes back as an error status (Profiles sends 410 or 404) and axe would
// happily scan the error page, so report it instead; returns true for an error page
function isErrorPage(resp, page, key) {
    const status = resp ? resp.status() : 0;
    if (status < 400) return false;
    out[key] = { status, finalUrl: page.url(), error: `HTTP ${status}: error page, not scanned` };
    console.log(key, `ERROR PAGE (HTTP ${status}), not scanned`);
    return true;
}

// runs axe on the page as it is now and reports it under key (the URL, or "flow: step")
async function scan(page, key, requestedUrl, status) {
    await new Promise(r => setTimeout(r, 4000));
    const finalUrl = page.url();
    const title = await page.title();
    await page.evaluate(axeSrc);
    const r = await page.evaluate(tags => axe.run({ runOnly: tags }), all ? [...wcag21Tags, ...extraTags] : wcag21Tags);
    const violations = r.violations.map(v => ({ id: v.id, kind: ruleKind(v.tags), impact: v.impact, help: v.help, helpUrl: v.helpUrl, n: v.nodes.length,
        nodes: v.nodes.map(n => ({ t: n.target.join(' >> '), html: n.html, why: n.failureSummary || '' })) }));
    out[key] = { status, finalUrl, title, violations };
    // the title shows which page was really scanned (eg the wrong person, or a generic page)
    console.log(key, `[${title}]`, violations.map(v => `${v.id}(${v.n})${v.kind}`).join(' ') || 'clean');
    if (requestedUrl && finalUrl !== requestedUrl) {
        console.log(`  (redirected to ${finalUrl})`);
    } else if (!requestedUrl) {
        console.log(`  (${finalUrl})`);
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
}

async function newPage(browser) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    return page;
}

// each flow gets its own browser context (its own cookies, so its own ASP.NET session): requests
// in one session are served one at a time, so a slow request left over from the flow before
// (eg a Why lookup on the local server) would otherwise hold up this flow's pages
async function runFlow(browser, flow) {
    const context = await browser.createBrowserContext();
    const page = await newPage(context);
    let stepNo = 0;
    try {
        for (const step of flow.steps) {
            stepNo++;
            const key = `${flow.name}: ${step.scan || 'step ' + stepNo}`;
            let resp = null;
            if (step.goto) {
                // 'load', not 'networkidle2': the steps after wait for the elements they need
                resp = await page.goto(fullUrl(step.goto), { waitUntil: 'load', timeout: 60000 });
            } else {
                const sel = step.type || step.click;
                await page.waitForSelector(sel, { visible: true, timeout: 30000 });
                if (step.type) {
                    await page.type(sel, step.text);
                } else if (step.nav) {
                    // a search or Why click first posts to the server, which can be slow (a Why
                    // lookup has taken over a minute), then loads the next page
                    [resp] = await Promise.all([
                        page.waitForNavigation({ waitUntil: 'load', timeout: 120000 }),
                        page.click(sel),
                    ]);
                } else {
                    await page.click(sel);
                }
            }
            if (resp && isErrorPage(resp, page, key)) break;
            if (resp) {
                // let the page's own data requests finish, but don't fail if something keeps polling
                await page.waitForNetworkIdle({ idleTime: 500, timeout: 30000 }).catch(() => {});
            }
            if (step.scan) await scan(page, key, null, resp ? resp.status() : 0);
        }
    } catch (e) {
        const key = `${flow.name}: step ${stepNo}`;
        out[key] = { finalUrl: page.url(), error: e.message };
        console.log(key, 'ERROR', e.message);
    }
    await context.close();
}

(async () => { const puppeteer = (await import('puppeteer-core')).default;
    const browser = await puppeteer.launch({ executablePath, headless: 'new' });
    for (const p of pages) {
        const url = fullUrl(p);
        const page = await newPage(browser);
        try {
            const resp = await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
            if (!isErrorPage(resp, page, url)) {
                await scan(page, url, url, resp ? resp.status() : 0);
            }
        } catch (e) { out[url] = { error: e.message }; console.log(url, 'ERROR', e.message); }
        await page.close();
    }
    if (runFlows) {
        for (const flow of flows) {
            await runFlow(browser, flow);
        }
    }
    fs.writeFileSync(__dirname + '/results.json', JSON.stringify(out, null, 1));
    await browser.close();
})();
