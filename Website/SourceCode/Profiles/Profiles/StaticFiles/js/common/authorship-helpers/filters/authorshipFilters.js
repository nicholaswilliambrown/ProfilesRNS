
function consoleAltmetricStats(label) {
    let numPmids = $(gPerson.altPmidSelector).length;
    // console.log(`=====> Invoked: ${label}.
    //     numPmids: ${numPmids}.
    //     numCollectedAltMetScores: ${Object.keys(gPerson.altmetricScores).length}.
    //     altMets followed by <a>: ${$('.altmetric-embed>a').length}
    //     `,
    //     gPerson.altmetricScores);
}

function computeAltmetricScores() {
    let didRecompute = false;

    let numAltPmids = $(gPerson.altPmidSelector).length;
    let numAltScores = gPerson.altmetricScores ?
            Object.keys(gPerson.altmetricScores).length
            :0;

    // Clear any earlier message by class: one is placed next to each copy of the
    // Most Discussed button (wide and narrow rows), and this runs repeatedly.
    $('.altMetricProgress').remove();

    if (numAltPmids != numAltScores) {
        let progressSpan = spanify(`Found ${numAltScores}
                    out of ${numAltPmids} altMetric scores`, 'altMetricProgress ms-1');
        // a class, not an id (there was never an element with id authNavButtonMostDiscussed);
        // placed after the button rather than inside it, so the button's name stays "Most Discussed"
        $('.authNavButtonMostDiscussed').after(progressSpan);
        $(gPerson.altPmidSelector).each(function() {
            let pmid = $(this).attr('data-pmid');
            if (gPerson.altmetricScores[pmid] === undefined) {
                let a = $(this).find('a');
                let image = a.find('img');
                if (image.length > 0) {
                    let score = image.attr("alt").replace(/.*score of /, "");
                    gPerson.altmetricScores[pmid] = score;
                }
            }
        });
        numAltScores = Object.keys(gPerson.altmetricScores).length;
        if (numAltScores == numAltPmids) {
            $('.altMetricProgress').remove();
            gPerson.gotAltmetrics = true;
        }
        didRecompute = true;
    }

    return didRecompute;
}

// "checked" drives the colours (css), aria-pressed tells screen readers the filter is on
function showTransOrFieldChecked(elementClass) {
    $(`.${elementClass}`).attr("checked", "checked").filter("button").attr("aria-pressed", "true");
}
function showTransOrFieldUnchecked(elementClass) {
    $(`.${elementClass}`).removeAttr("checked").filter("button").attr("aria-pressed", "false");
}
function transOrFieldClick(elementClass, fieldFilters) {
    if (fieldFilters.includes(elementClass)) {
        console.log(`${elementClass} started out present`);
        showTransOrFieldUnchecked(elementClass);

        // see https://sentry.io/answers/remove-specific-item-from-array/
        fieldFilters.filter((val, index, arr) => {
            if (val == elementClass) {
                arr.splice(index, 1);
                return true;
            }
            return false;
        });
    }
    else {
        console.log(`${elementClass} started out NOT present`);
        showTransOrFieldChecked(elementClass);

        fieldFilters.push(elementClass);
    }
    applySortsFiltersLimits();
}
function addFields(linkItems, pub) {
    let pubFields = pub.Fields;

    if (pubFields && pubFields.length > 0) {
        let knownFieldClasses = Object.keys(gPerson.etlFieldFilterClasses);

        for (let i=0; i<pubFields.length; i++) {
            let pubField = pubFields[i];
            
            let fieldFullName = pubField.BroadJournalHeading;
            let fieldKey = getCleanFieldHeader(fieldFullName);

            let fieldAbbr;
            let fieldStyleClass;

            // this helps if >1 field uses default class -- they filter separately
            let fieldFilterClass = fieldKey;

            if ( ! knownFieldClasses.includes(fieldKey)) {
                fieldStyleClass = gPerson.defaultFieldClass;
                fieldAbbr = pubField.Abbreviation ?
                    pubField.Abbreviation :
                    fieldKey.substring(0,3);
            }
            else {
                fieldAbbr = gPerson.etlFieldAbbrevs[fieldKey];
                fieldStyleClass = gPerson.etlFieldStyleClasses[fieldKey];
            }

            // the visible text is a 3-letter code (and two fields can share one, eg "Bio"),
            //   so the name adds the same full name the tooltip shows. It starts with the
            //   code itself, so "click Med" works by voice (a11y, WCAG 2.5.3 label in name)
            let fieldButton = $(`<button data-bs-toggle="tooltip" 
                            data-bs-placement="top" 
                            data-bs-custom-class="${fieldStyleClass}" 
                            title="${escapeHTML(fieldFullName)}" 
                            aria-label="${escapeHTML(fieldAbbr)}: filter by ${escapeHTML(fieldFullName)}" 
                            aria-pressed="false" 
                            class="me-2 fieldOrTrans ${fieldFilterClass} ${fieldStyleClass}">${escapeHTML(fieldAbbr)}</button>`);
            fieldButton.on('click', function() {
                transOrFieldClick(fieldFilterClass, gPerson.fieldFilters);
            });

            // prepend label
            if (i == 0) {
                pushStringSpan(linkItems, " Fields: ","pubBadgeField");
            }
            linkItems.push(fieldButton);
        }
    }
}
function addTranslations(linkItems, pub) {
    let translationsAdded = 0;

    for (let i=0; i<gPerson.translations.length; i++) {
            let trans = gPerson.translations[i];

        if ( ! pub[trans.className]) continue;

        translationsAdded++ ;
        let transButton;

        // remove abbreviation formatting
        let transClass = trans.className;
        let transAbbrev = trans.abbr;
        // abbr can be markup (<i><b>PH</b></i>); ttip, when present, is the full name.
        // The name starts with the visible text, eg "PH: filter by Public Health" (WCAG 2.5.3)
        let transAbbrevText = $('<span>').html(transAbbrev).text();
        let transAriaLabel = trans.ttip ?
            `${escapeHTML(transAbbrevText)}: filter by ${escapeHTML(trans.ttip)}` :
            `Filter by ${escapeHTML(transAbbrevText)}`;
        if (trans.ttip) {
            let ttClass = `${transClass}Tt`;
            transButton = $(`<button data-bs-toggle="tooltip" 
                            data-bs-placement="top" 
                            data-bs-custom-class="${ttClass}" 
                            title="${trans.ttip}" 
                            aria-label="${transAriaLabel}" aria-pressed="false" 
                            class="fieldOrTrans ${transClass}">${transAbbrev}</button>`); // include the <i> etc
        }
        else {
            transButton = $(`<button aria-label="${transAriaLabel}" aria-pressed="false" 
                            class="fieldOrTrans me-2 hover_bold ${transClass}">${transAbbrev}</button>`);
        }
        transButton.on('click', function() {
            transOrFieldClick(transClass, gPerson.translationFilters);
        });

        // prepend label
        if (translationsAdded == 1) { // ie, first one added
            pushStringSpan(linkItems, " Translation: ","pubBadgeField");
        }

        linkItems.push(transButton);
    }
}

function passesTransOrFieldFilters(pub) {
    let passes = false; // burden of proof

    if (gPerson.fieldFilters.length == 0) {
        passes = true;
    }
    else {
        for (let i=0; i<gPerson.fieldFilters.length; i++) {
            let fieldFilterClass = gPerson.fieldFilters[i];
            let pubFields = pub.Fields;
            for (let k=0; k<pubFields.length; k++) {
                let pubField = pubFields[k];
                let pubFieldName = getCleanFieldHeader(pubField.BroadJournalHeading);
                // unknown ('default') fields don't filter
                if (   fieldFilterClass == gPerson.defaultFieldClass
                    || fieldFilterClass == pubFieldName) {

                    passes = true;
                    break;
                }
            }
        }
    }
    for (let j=0; passes && j<gPerson.translationFilters.length; j++) {
        let trans = gPerson.translationFilters[j];

        if ( ! pub[trans]) {
            passes = false;
            break;
        }
    }
    return passes;
}
