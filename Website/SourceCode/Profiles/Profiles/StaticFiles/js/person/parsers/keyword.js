

function keywordParser(json, moduleTitle, miscInfo, explicitTarget) {
    let innerPayloadDiv = getTargetUntentavizeIfSo(moduleTitle, explicitTarget);

    let sortedJson = sortArrayViaSortLabel(json, "SortOrder");

    for (let i=0; i<sortedJson.length; i++) {
        let elt = sortedJson[i];

        // a real button (a11y Y11), so the keyword search can be reached and run from the keyboard
        let button = $('<button type="button" class="link-ish termSearchButton"></button>').text(elt.Value);
        button.on('click', function() {minimalPeopleSearchByTerm(elt.Value)});
        let div = $('<div class="ps-4"></div>').append(button);

        innerPayloadDiv.append(div);
    }
}
