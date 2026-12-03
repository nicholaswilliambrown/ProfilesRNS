// A chart is a picture: screen readers only got its axis ticks (a11y Y13, WCAG 1.1.1).
// One sentence for the chart's name, built from the same numbers it draws.
//   aboutWhat, eg ' about "Fish Oils"', is optional
function timelineSummary(yearArray, aboutWhat) {
    let years = (yearArray || []).filter(item => item && item.y);
    if (years.length == 0) {
        return `Bar chart of publications${aboutWhat || ''} by year: no data.`;
    }
    years = years.slice().sort((a, b) => a.y - b.y);
    let total = years.reduce((sum, item) => sum + Number(item.t || 0), 0);
    let peak = years.reduce((best, item) => Number(item.t) > Number(best.t) ? item : best);
    let pubs = n => `${n} publication${n == 1 ? '' : 's'}`;
    return `Bar chart of publications${aboutWhat || ''} by year, ${years[0].y} to ${years[years.length-1].y}: `
        + `${pubs(total)} in all, the most in ${peak.y} (${peak.t}).`;
}
// The chart's numbers as a real table, closed until asked for (a11y Y13)
function timelineDataTable(yearArray, caption) {
    let years = (yearArray || []).filter(item => item && item.y)
        .slice().sort((a, b) => a.y - b.y);

    let table = $('<table class="table table-sm table-bordered w-auto caption-top mt-2 timelineDataTable"></table>');
    table.append($('<caption></caption>').text(caption));
    table.append($('<thead><tr><th scope="col">Year</th><th scope="col">Publications</th></tr></thead>'));
    let tbody = $('<tbody></tbody>');
    for (let item of years) {
        let row = $('<tr></tr>');
        row.append($('<th scope="row"></th>').text(item.y));
        row.append($('<td></td>').text(item.t));
        tbody.append(row);
    }
    table.append(tbody);

    let details = $('<details class="ms-2 mt-2"></details>');
    details.append($('<summary class="link-ish"></summary>').text('Show the data as a table'));
    details.append(table);
    return details;
}

// width is a MAXIMUM (a11y O4, WCAG 1.4.10 Reflow): the chart fills its column up to that width,
// so phones don't scroll sideways and tablets don't overlap the next column.
//   summary: the chart's spoken name (defaults to timelineSummary of the data)
async function populateTimelineGraph(target, yearArray, height, width, summary) {
    if (!height) {
        height = 200;
    }
    if (!width) {
        width = 2*height;
    }

    // Chart will not load into a dynamic div create by $(), but works with document.createElement... !**&^*&@#!
    // https://stackoverflow.com/questions/45947003/how-can-a-google-chart-be-created-within-a-new-element-ive-just-appended-using
    let newDiv = document.createElement('div');
    newDiv.style.width = '100%';
    newDiv.style.maxWidth = `${width}px`;
    // role=img makes the drawn svg one picture, named by the summary, instead of a run of axis ticks
    newDiv.setAttribute('role', 'img');
    newDiv.setAttribute('aria-label', summary || timelineSummary(yearArray));
    target.append(newDiv);
    let arrayData = [];
    let dataLength = yearArray.length;
    for (let i=0; i<dataLength; i++) {
        let year = yearArray[i];
        arrayData.unshift([String(year.y).replace(/^../g, "\'"), year.t]);
        if (i == dataLength - 1) {
            arrayData.unshift(['Year', 'Publications']);
        }
    }
    let data = await google.visualization.arrayToDataTable(arrayData);

    let options = {
        bars: 'vertical',
        vAxis: {format: 'decimal'},
        height: height,
        colors: ['#80B1D3']
    };

    let chart = await new google.charts.Bar(newDiv);

    // Draw at the container's current width. A hidden container (a tab not yet shown, or the
    // wide/narrow copy for the other screen size) has width 0: it is drawn when it appears.
    let drawnWidth = 0;
    let drawAtCurrentWidth = async () => {
        let currentWidth = Math.floor(newDiv.clientWidth);
        if (currentWidth > 0 && currentWidth != drawnWidth) {
            drawnWidth = currentWidth;
            await chart.draw(data, google.charts.Bar.convertOptions({...options, width: currentWidth}));
        }
    };
    if (typeof ResizeObserver !== 'undefined') {
        // fires when the container is first shown and whenever the window resizes it
        new ResizeObserver(() => drawAtCurrentWidth()).observe(newDiv);
    }
    else {
        window.addEventListener('resize', () => drawAtCurrentWidth());
    }
    await drawAtCurrentWidth();
}
function populateAuthorTimelineGraph(target) {
    populateAuthorTimelineGraphResponsive(target, true);
    populateAuthorTimelineGraphResponsive(target);
}
function populateAuthorTimelineGraphResponsive(target, wideVsNarrow) {
    let yearArray = gPerson.timeline;

    let classes = wideVsNarrow ? gCommon.hideXsSmallShowOthers :
        gCommon.showXsSmallHideOthers;
    let responsiveTarget = $(`<div class="${classes}"></div>`);
    target.append(responsiveTarget);

    let chartHeight = wideVsNarrow ? 200 : 100;
    let chartWidth = wideVsNarrow ? 800 : 400;
    populateTimelineGraph(responsiveTarget, yearArray, chartHeight, chartWidth);
}
function authAddTextForTimeline(target) {
    let authorshipJson = gPerson.authorshipJson;
    let timelineArray = authorshipJson.Timeline;

    for (let i=0; i<timelineArray.length; i++) {
        if (i == 0) {
            let row = addTimelineTextRow(target, "Year", "Publications");
            row.addClass("bold");
        }
        let timelineData = timelineArray[i];
        addTimelineTextRow(target, timelineData.y, timelineData.t);
    }
}
function addTimelineTextRow(target, left, right) {
    let tlRow = $(`<div" class="row timeline-row"></div>`);
    target.append(tlRow);

    let tlLeft = $(`<div class="border border-secondary ${gCommon.cols6} d-flex justify-content-center"></div>`);
    let tlRight = $(`<div class="border border-secondary ${gCommon.cols6} d-flex justify-content-center"></div>`);

    tlRow.append(tlLeft).append(tlRight);

    tlLeft.html(escapeHTML(left));
    tlRight.html(escapeHTML(right));

    return tlRow;
}
