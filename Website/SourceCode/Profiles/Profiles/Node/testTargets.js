// What axeTest.js and lighthouse.js test: the server, the default pages and the scripted flows.
// Edit pages, display ids or flows here and both scripts pick them up.
const fs = require('fs');
const path = require('path');

// local: your IIS Express (pages have no /Profiles prefix), else the live site.
// The two databases number things differently, hence a local and a live id for each.
function testTargets(local) {
    const httpThroughPrefix = local ? 'http://localhost:55956' : 'https://connects.catalyst.harvard.edu/Profiles';

    const griffinDisplayId = local ? '38278' : 'person/32213';
    const pubDisplayId = local ? '273186' : '801383';
    const conceptDisplayId = local ? '17262' : 'Concept/Keloid';
    const groupDisplayId = local ? '179407' : '122370647';
    const groupDisplayId2 = local ? '424' : '143';

    const pages = [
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

    // flows: each runs in one tab, step by step, the way a person would get there. The search
    // page hands its results to the results page in sessionStorage, which belongs to one tab, so
    // those pages (and the Why page after them) can't be reached by URL alone.
    //   goto: path      open a page          type: selector + text   type into a field
    //   click: selector clicks the first match; nav: true waits for the next page to load
    //   scan: label     tests the page the step ends on, reported as "flow name: label"
    //   rowName: true   adds the name in the clicked element's row to that label, eg which
    //                   co-author or search result a "Why?" leads to
    const searchTerm = 'informatics';
    // the first "Why?": a button in the current code; the live site's older span until it's updated
    const whySelector = '.whyButton, span.link-ish::-p-text(Why?)';
    const flows = [
        { name: 'people search', steps: [
            { goto: '/search/' },
            { type: '#peopleSearchInput', text: searchTerm },
            { click: '#peopleSearchButton', nav: true, scan: 'results' },
            { click: whySelector, nav: true, scan: 'why', rowName: true },
        ] },
        { name: 'everything search', steps: [
            { goto: '/search/' },
            { click: '#all-tab' },
            { type: '#allSearchInput', text: searchTerm },
            { click: '#allSearchButton', nav: true, scan: 'results' },
            { click: whySelector, nav: true, scan: 'why', rowName: true },
        ] },
        // a connection page is reached by a "Why?" link in the details table (a[href*="/display/"]
        // would match the person's own profile link first). It first shows a "Verify you are
        // human" check and hides its content until a person ticks it, so these flows test that
        // check screen; test the content by hand (eg axe DevTools after ticking it)
        { name: 'co-author connection', steps: [
            { goto: `/display/${griffinDisplayId}/Network/CoAuthors/details` },
            { click: 'a.link-ish::-p-text(Why?)', nav: true, scan: 'connection (robot check)', rowName: true },
        ] },
        { name: 'research area connection', steps: [
            { goto: `/display/${griffinDisplayId}/Network/ResearchAreas/details` },
            { click: 'a.link-ish::-p-text(Why?)', nav: true, scan: 'connection (robot check)', rowName: true },
        ] },
    ];

    const fullUrl = p => p.startsWith('http') ? p : httpThroughPrefix + p;
    return { httpThroughPrefix, fullUrl, pages, flows };
}

// Edge or Chrome, whichever is installed (Mac or Windows)
function findBrowser() {
    const candidates = process.platform === 'win32' ? [
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
    ] : [
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    ];
    const found = candidates.find(f => fs.existsSync(f));
    if (!found) { console.log('No Edge or Chrome found in:\n  ' + candidates.join('\n  ')); process.exit(1); }
    return found;
}

// the name a click is about: a search result's "Why did <name> match?" label, else the first
// link in the clicked element's row (a details table's person or concept); '' if neither
async function rowName(page, sel) {
    const el = await page.$(sel);
    if (!el) return '';
    return el.evaluate(e => {
        const m = (e.getAttribute('aria-label') || '').match(/^Why did (.+) match\?$/);
        if (m) return m[1];
        const row = e.closest('tr, [role=row], .row');
        const a = row && row.querySelector('a');
        return a ? a.textContent.trim() : '';
    });
}

module.exports = { testTargets, findBrowser, rowName };
