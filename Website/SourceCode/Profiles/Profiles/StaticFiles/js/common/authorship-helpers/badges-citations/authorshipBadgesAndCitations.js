function addBadgeSpans(linkItems, pub) {
    let bibo = pub.bibo_pmid;
    if (bibo) {
        let badgeSpan = $(`<span class="ms-4 me-4"><a class="__dimensions_badge_embed__" 
                                                        data-hide-zero-citations="true" 
                                                        data-style="small_rectangle" 
                                                        data-pmid="${escapeHTML(bibo)}"
                                                        href="#"
                                                        aria-label="dimensions for ${escapeHTML(bibo)}"></a></span>`);

        let embedSpan = $(`<a class='altmetric-embed me-2' data-link-target='_blank' 
                                                            data-badge-popover='bottom' 
                                                            data-badge-type='4'     
                                                            data-hide-no-mentions='true' 
                                                            data-pmid="${escapeHTML(bibo)}"
                                                            href="#"
                                                            aria-label="altmetric for ${escapeHTML(bibo)}"></a>`);

        linkItems.push(badgeSpan);
        linkItems.push(embedSpan);
    }
}
async function addDimensionsBadgesAndCheckLabel() {
    $.when(window.__dimensions_embed.addBadges()).done(async function () {
        await waitableTimeout(gPerson.waitForDimensions);

        $(".__dimensions_Badge_Image svg").remove();
        $(".__dimensions_Badge_Image .__cits__").remove(); // dup prevented for 'mostDiscussed' / 'showAll'

        $(".__dimensions_Badge_Image").prepend(`<img alt="dimensions citations" class="__cits__" 
                src=${gBrandingConstants.jsPersonImageFiles}citations.png>`);

        $(".__db_score.__db_score_normal").css("font-size", "10px");
        $(".__db_score.__db_score_normal").css("font-family", "arial");

        $('.__dimensions_badge_embed__').each(function () {
            if ($(this).attr('data-dimensions-badge-installed') === undefined) {
                // $(this).remove(); // would break 'Citations' on MostDiscussed tab
            }
        });
        $('[id*="spnHideOnNoAltmetric"]').each(function () {
            $(this).css("margin-left", "5px");
        });

        possiblyShowCitationsCategory();

        // now that it has been generated, style the
        //    'inner' <a> of altmetric
        $('a.altmetric-embed').find('a').addClass('showFocusAndHover');
        $('a.__dimensions_badge_embed__').find('a.__dimensions_Link').addClass('showFocusAndHover');
        $('a.__dimensions_badge_embed__').find('.__cits__').addClass('wrap3');
        $('a.__dimensions_badge_embed__').find('.__db_score').addClass('wrap3');
        $('a.__dimensions_badge_embed__').find('.__dimensions_png').hide();
    });
}

function possiblyShowCitationsCategory() {
    let categoryLabels = $('.citations-category');

    categoryLabels.each(function() {
        let parent = $(this).parent();
        let myCitationsLabel = parent.find('.citations-category');

        // two bangs turns undef into false, leaves T/F as they were
        if (    !!(parent.find('.altmetric-embed').html())
            ||  !!(parent.find('.__dimensions_badge_embed__').html())
            ||  !!(parent.find('.pmc_citation').html())) {
            myCitationsLabel.show();
        }
        else {
            myCitationsLabel.parent().hide();
            console.log("citations, altmetric and dimensions are missing");
        }
    });
}

async function digestInjectedBadges() {
    try {
        await $.getScript("https://d1bxh8uas1mnw7.cloudfront.net/assets/embed.js", async function () {
            await waitableTimeout(gPerson.waitForAltmetric);

            //console.log('Reloaded embedded altmetric');
            $('.altmetric-embed.altmetric-hidden').each(function() {
                $(this).remove();
            });

            await addDimensionsBadgesAndCheckLabel();

            consoleAltmetricStats("About to maybeComputeAltmetricScores");

            // now that the embed.js had a chance to emit them...
            if (   mostDiscussedTabIsActive()
                && !gPerson.gotAltmetrics) {
                computeAltmetricScores();
                await applySortsFiltersLimits(); // this time more altmetric val's will help the sort
            }
        });
    }
    catch (e) {
        console.log('ERROR in digestInjectedBadges');
    }
}
function pmids(pub) {
    let pmcid = (pub.vivo_pmcid) ? `PMCID: <a href="${escapeHTML(gPerson.pmcUrlStart + pub.vivo_pmcid)}">${escapeHTML(pub.vivo_pmcid)}</a>` : "";
    let pmid = (pub.bibo_pmid) ? `PMID: <a href="${escapeHTML(gPerson.pmUrlStart + pub.bibo_pmid)}">${escapeHTML(pub.bibo_pmid)}</a>` : "";

    let idsArray = [];
    if (pmid) idsArray.push(pmid);
    if (pmcid) idsArray.push(pmcid);

    let result = idsArray.join("; ");
    return result;
}

function addPmcAndRcrCitations(linkItems, pub) {
    let pmcCitations = pub.PMCCitations;
    let rcrValue = pub.RelativeCitationRatio;
    let pmid = pub.bibo_pmid;
    let url = gPerson.pmcUrlCitedByTemplate + pmid;

    if (pmcCitations) {
        let graphic = $(`<a target="_blank" href="${escapeHTML(url)}" class="showFocusAndHover pmc_citation ms-0 me-2 pe-2"
                aria-label="Cited by ${escapeHTML(pmcCitations)} ${pmcCitations == 1 ? 'article' : 'articles'} in PubMed Central">${escapeHTML(pmcCitations)}</a>`);
        graphic.css("background-image",
            `url("${gBrandingConstants.jsPersonImageFiles}PMC-citations.jpg")`);

        linkItems.push(graphic);
    }
    if (rcrValue > 0) {
        let rcrSpan = $(`<span class="me-2 ms-1 p-0 RCR-citations"><span class="visually-hidden">Relative Citation Ratio: </span><span class='RCR-count'>${escapeHTML(rcrValue)}</span></span>`);
        linkItems.push(rcrSpan);
    }
}

// display bottom-items we have collected for a given publication
function harvestBottomlinkItems(target, linkItems, prefixItem) {
    if (linkItems.length > 0) {
        // private copy. see https://stackoverflow.com/questions/7486085/copy-array-by-value
        let myLinkItems = linkItems.slice();

        if (prefixItem) {
            myLinkItems.unshift(prefixItem);
        }

        let div = $('<div class="wrap2 mt-1 me-1"></div>')
        target.append(div);
        for (let j=0; j<myLinkItems.length; j++) {
            div.append(myLinkItems[j]);
            div.append($('<span> </span>'));
        }
    }
}
function harvestBottomlinkFieldsTranslations(target, fields, translations) {
    if (fields.length > 0 || translations.length > 0) {
        // private copy. see https://stackoverflow.com/questions/7486085/copy-array-by-value
        let myFields = fields.slice();
        let myTranslations = translations.slice();

        let div = $('<div class="wrap2 mt-1 me-1"></div>')
        target.append(div);
        for (let j = 0; j < myFields.length; j++) {
            div.append(myFields[j]);
            div.append($('<span> </span>'));
        }
        for (let j = 0; j < myTranslations.length; j++) {
            div.append(myTranslations[j]);
            div.append($('<span> </span>'));
        }
    }
}