function similarsListParser(data) {
    let resultDiv = $('<div></div>');

    let blurbDiv = $(`<div class="blurbDiv mb-3 mt-3 pb-2">
        The people in this list are ordered by decreasing similarity. 
        (* These people are also co-authors.)</div>`);
    resultDiv.append(blurbDiv);

    let rowId = "listItems";
    let colSpecs = [
        // <li>s need a <ul> around them (a11y, axe listitem); ps-0 mb-0 keeps the old look
        newColumnSpec(`${gCommon.cols4or12}`, $('<ul class="ps-0 mb-0"></ul>')),
        newColumnSpec(`${gCommon.cols8or12}`, $('<ul class="ps-0 mb-0"></ul>')),
    ];
    let bigRow = makeRowWithColumns(resultDiv, rowId, colSpecs, "ps-4");

    let firstHalf = bigRow.find(`#${rowId}Col0 > ul`);
    let secondHalf = bigRow.find(`#${rowId}Col1 > ul`);
    let size = data.length;

    data = reverseSortArrayByWeight(data);

    for (let i=0; i<size; i++) {
        let datum = data[i];

        let asterisk = datum.CoAuthor ? "*" : "";

        let target = i < size/2 ? firstHalf : secondHalf;
        let url = `${datum.URL}`;
        let entry = ($(`<li ><a class="link-ish target24" href="${escapeHTML(safeUrl(url))}">
            ${escapeHTML(datum.Name)}${asterisk}</a></li>`));
        target.append(entry);
    }

    return resultDiv;
}
