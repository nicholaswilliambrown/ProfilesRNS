
function getPersonUriFromLabel() {
    let result = "";

    if (gMapTab.label) {
        gMapTab.label.PreferredPath;
    }
    return result;
}
function trySearchUrlParam(key) {
    let url = new URL(window.location.href);
    let result = decodeURIComponent(url.searchParams.get(key));

    // um...
    if (result == 'null') result = '';

    return result;
}
function tryMatchUrlParam(regex) {
    // returns $1 from regex, so make sure to set up for $1
    let wSearch = window.location.search;
    let match = wSearch.match(regex);

    let result = match ? match[1] : "";
    return result;
}
function tryMatchPathParam(regex) {
    // todo: use tryMatchUrlParam instead!!!
    // returns $1 from regex, so make sure to set up for $1
    let wSearch = window.location.href;
    let match = wSearch.match(regex);

    let result = match ? match[1] : "";
    return result;
}
function myClone(obj) {
    let result;
    if (obj instanceof Node) {
        result = obj.cloneNode(true);
    } else if (obj instanceof $) {
        result = obj.clone(true);
    } else if (Array.isArray(obj)) {
        result = [];
        for (let i = 0; i < obj.length; i++) {
            result[i] = myClone(obj[i]);
        }
    } else if (obj !== Object(obj)) { // atomic primitive
        result = obj;
    } else {
        result = {};
        for (const key of Object.keys(obj)) {
            result[key] = myClone(obj[key]);
        }
    }
    return result;
}
function stringifyJson(json) {
    return JSON.stringify(json, null, 2);
}
function displayJsonFragment(target, json) {
    let diagnostic = $(`<div>${escapeHTML(stringifyJson(json).substring(0,150) + ". . .")}</div>`);
    target.append(diagnostic);
}
function dynamicGetWidth(text, tempTarget) {
    // you don't get width until you are plugged into DOM
    let span = $(`<span>${escapeHTML(text)}</span>`);
    tempTarget.append(span);

    let result = span.width();
    span.detach(); // stop exploiting tempTarget

    return result;
}
function ellipsizeToFit(text, target, extraWidth) {
    let result = text;

    let targetWidth = target.width();

    let dotsWidth = dynamicGetWidth('...', target);
    let textWidth = dynamicGetWidth(text, target);

    if (textWidth + extraWidth > targetWidth) {
        while (textWidth + extraWidth + dotsWidth > targetWidth) {
            text = text.substring(0, text.length - 1);
            textWidth = dynamicGetWidth(text, target);
        }
        result = text + "...";
    }
    return result;
}
// capitalize
function initialCapital(input) {
    return input.charAt(0).toUpperCase() + input.substring(1);
}
function dateStringToDate(dateString) {
    let date = new Date(dateString);
    return date;
}
function dateToNumsYMD(date) {
    let year = date.getFullYear();
    let month = date.getMonth();
    let day = date.getDate();

    let result = [year, month, day];
    // zero-index
    day++;

    return result;
}
function dateStringToMDY_strings(dateString) {
    let date = dateStringToDate(dateString);
    let [year, month, day] = dateToNumsYMD(date);

    // second row of monthNames
    month = gCommon.monthNames[month + 12];

    let result = `${month} ${day}, ${year}`;
    return result;
}
function dateStringToMDY_nums(dateString) {
    let date = dateStringToDate(dateString);
    let [year, month, day] = dateToNumsYMD(date);

    // zero offset
    month++;

    let result = `${pad(month, 2)}/${pad(day, 2)}/${year.toString().replace(/^../, "")}`;
    return result;
}
function orEmptyList(input) {
    let result = [];
    if (input && input.length) {
        result = input;
    }
    return result;
}
function orBlank(input) {
    return orNA(input, "");
}
function orNA(input, na) {
    let result = na;
    if (input) {
        result = input;
    }
    return result;
}
function orNaPropertyList(object, property) {
    return orNaProperty(object, property, []);
}
function orNaProperty(object, property, na) {
    if (!na) {
        na = gCommon.NA;
    }
    let result = na;
    if (object && property && object[property]) {
        result = object[property];
    }
    return result;
}
function toSession(key, object, useLocal) {
    let session = useLocal ? localStorage : sessionStorage;

    let stringy = JSON.stringify(object);
    session.setItem(key, stringy);
}
function fromSession(key, useLocal) {
    let session = useLocal ? localStorage : sessionStorage;
    let stringy = session.getItem(key);

    let result = JSON.parse(stringy);
    return result;
}

// https://stackoverflow.com/questions/33289726/combination-of-async-function-await-settimeout
function waitableTimeout(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}
// useful when combining parts of Url's
function undoubleTheSlash(url) {
    return url.replaceAll("//", "/")
}
function isArray(obj) {
    return Array.isArray(obj); // $.isArray removed in jQuery 4
}
function pad(num, size) {
    num = num.toString();
    while (num.length < size) num = "0" + num;
    return num;
}
function underSpace(input) {
    return input.replace(/\s/g, "_");
}
function addMentorModulesForPerson() {
    // apply in profile.js at end
    g.pageJSON.push(
        {
            DisplayModule: 'Person.CurrentStudentOpportunities',
            ModuleData: [
                {
                    StudentOpportunityId                      : 118,
                    Title                                     : "Hypertension & Blood Pressure",
                    StartDate                                 : "2021-10-01T00:00:00",
                    EndDate                                   : "2026-06-30T00:00:00",
                    Description                               : "Hypertension affects 85% of older adults. Many have blood pressure that differ at home from clinic. Our AHA-certified hypertension clinic is one of the only hypertension centers of excellence in the country that performs 24-hour ambulatory blood pressure monitoring. We are conducting a number of innovative quality improvement projects focused on improved blood pressure measurement in the clinic setting, including home blood pressure monitoring and automated office-based blood pressure monitoring. We are also creating a registry of ambulatory blood pressure measurements, which will be used to characterize blood pressure variability at home in a wide range of general medicine patients, yielding novel and previously uncharacterized insights on blood pressure regulation in a number of understudied populations.   This experience provides students opportunities to: \n(1) Learn the process of registry creation in the context of clinical practice for rigorous quality improvement projects \n(2) Participate in publications related to blood pressure measurement and hypertension diagnosis at home and in clinic \n(3) Collaborate with clinics throughout Harvard (and eventually nationally outside Harvard) to grow the registry \n(4) Work with an innovative team to improve the technologic implementation of blue-tooth enabled home blood pressure monitors in clinical practice"
                },
                {
                    StudentOpportunityId                      : 120,
                    Title                                     : "DASH Groceries for Urban Food Deserts",
                    StartDate                                 : "2021-10-01T00:00:00",
                    EndDate                                   : "2026-09-30T00:00:00",
                    Description                               : "High blood pressure affects nearly 50% of adults in the US. Access to healthful foods is a critical barrier to preventive efforts to prevent hypertension and cardiovascular disease. We are conducting two randomized clinical trials to deliver groceries to Black adults living in Boston food deserts. We will recruit participants through 3 Beth Israel Clinics. Our primary outcome will be blood pressure.  This experience provides students opportunities to:  \n(1) Learn about clinical trial implementation and would emerge with knowledge on how to conduct trials; \n(2) Participate in the publications related nutrition, health access, and blood pressure using data sets including NHANES as well as prior clinical trials. \n(3) Participate in planning novel nutrition interventions involving HUD and other government subsidized meal programs \n(4) Network with institutions throughout the U.S. as part of an American Heart Association Strategic Network focused on health equity"
                },
                {
                    StudentOpportunityId                      : 600,
                    Title                                     : "Equitable Recruitment of Underrepresented Groups into Cardiovascular Trials",
                    StartDate                                 : "2023-02-01T00:00:00",
                    EndDate                                   : "2027-12-31T00:00:00",
                    Description                               : "We are funded by the American Heart Association as part of a Strategically Focused Research Network (SFRN) focused on improving diversity and representation in clinical trials. We are working with a national team of investigators from University of Vermont and Johns Hopkins University to study strategies for improving outreach and enrollment of underrepresented communities. Our team is multidisciplinary and includes cardiologists, general internists, ethicists, computer scientists, and nursing. Students have the opportunity to participate in the design of novel recruitment experiments as well as lead research for presentation at conferences and publication. Through this opportunity students will gain experience in clinical trials, clinical trial recruitment, primary data collection, and experience in scientific data interpretation and communication. Moreover, there are amble opportunities for expanding professional networks through working in a national network. We have an excellent track record of mentorship with students and would be delighted to have you join our team!"
                }
            ]
        });
    g.pageJSON.push(
        {
            DisplayModule: 'Person.CompletedStudentProjects',
            ModuleData:
                [
                    {
                        projecttitle: "Child Mental Health and Health Delivery in Western Aceh, Indonesia",
                        ProgramType: "International",
                        ResearchStart: "2008-03-31T00:00:00",
                        ResearchEnd: "2008-04-26T00:00:00"
                    },
                    {
                        projecttitle: "Promoting Maternal Health in Rural Indonesia",
                        ProgramType: "International",
                        ResearchStart: "2008-01-26T00:00:00",
                        ResearchEnd: "2008-02-29T00:00:00"
                    },
                    {
                        projecttitle: "Getting from here to care:  The potential of bicycles to improve health care delivery in Kisumu, Kenya",
                        ProgramType: "International",
                        ResearchStart: "2010-06-14T00:00:00",
                        ResearchEnd: "2010-08-06T00:00:00"
                    },
                    {
                        projecttitle: "Evaluating Child Mental Health and Health Care Delivery in Aceh, Indonesia",
                        ProgramType: "International",
                        ResearchStart: "2008-03-30T00:00:00",
                        ResearchEnd: "2008-04-26T00:00:00"
                    },
                    {
                        projecttitle: "WHO Call for Innovative Technologies that Address Global Health Concerns",
                        ProgramType: "International",
                        ResearchStart: "2010-06-19T00:00:00",
                        ResearchEnd: "2010-08-15T00:00:00"
                    }
                ]
        });
}

let captchaKey = 'captchad';
function clearCaptchad() {
    toSession(captchaKey, null);
}
async function captchavate(captchaSuccessFn) {
    if (fromSession(captchaKey)) {
        if (captchaSuccessFn) return captchaSuccessFn();
    }
    else {
        let moveableContentDiv = $('#moveableContentDiv');
        let inviteLoginDiv = $('#inviteLoginDiv');
        let captchaDiv = $(`<div class="myCaptcha ms-5 mt-5 bold-ish">
                                    <div class="mb-4">To load this page please verify that you are not a robot.
                                    <div class="mt-4">
                                        <table>
                                            <tr>
                                                <td class="pb-1"><label for="captchaCheck">Verify you are human</label></td>
                                                <td class="ps-2"><input type="checkbox" id="captchaCheck" /></td>
                                            </tr>
                                        </table>
                                    </div>
                                </div>`);

        moveableContentDiv.hide();
        inviteLoginDiv.hide();
        $('#mainDiv').append(captchaDiv);

        $('#captchaCheck').on('click', function () {
            captchaDiv.remove();
            moveableContentDiv.show();
            inviteLoginDiv.show();

            toSession(captchaKey, "true");
            if (captchaSuccessFn) return captchaSuccessFn();
        });
    }
    return; // good for breakpoint
}
function arrayAverage(array, longwoodDefault) {
    let result = longwoodDefault;

    if (array && Array.isArray(array) && array.length) {
        result = array.reduce((a, b) => Number(a) + Number(b)) / array.length;
    }
    return result;
}
function localOnlyEvent(e) {
    e.preventDefault();
    e.stopPropagation();
}

class RowishTable {
    constructor(target, id, label, headerColSpecs, bodyColSpecs, tableClasses) {
        let netTableClasses = mergeClasses('table table-stack align-middle', tableClasses);

        this.id = id;
        this.headerColSpecs = headerColSpecs;
        this.bodyColSpecs = myClone(bodyColSpecs); // new copy, a la scala

        let container = $(`<div class="container-fluid px-0 mx-0 w-100"></div>`);
        target.append(container);

        this.table = $(`<table id="${id}" class="${netTableClasses}" role="table" aria-label="${label}"></table>`);
        this.thead = $('<thead></thead>');
        this.tbody = $('<tbody></tbody>');

        container.append(this.table);
        this.table.append(this.thead);
        this.table.append(this.tbody);

        this.rowStructureClasses = {
            // Header distributed among cells on mobile
            header: "d-none d-md-table-row w-100",
            body: "d-block d-md-table-row w-100"
        };
        this.cellStructureClasses = {
            td:         "d-flex d-md-table-cell",
            mobileHead: "col-4 fw-bold d-md-none text-break",
            value:      "col-8 col-md-auto text-break "
        };

        this.rowStructureMisc = {
            header: 'role="row"',
            body:   'role="row"'
        };
        this.cellStructureMisc = {
            body:       'role="cell"',
            header:     'scope="col" role="columnheader"'
        };
    }
    emitHelper(target, isHeader, rowIndex, bodyColSpecs, rowCustomClasses) {
        let rowType = isHeader ? 'header' : 'body';

        let rowNetClasses = `class="${mergeClasses(rowCustomClasses, this.rowStructureClasses[rowType])}"`;
        let rowStructureMisc = this.rowStructureMisc[rowType];

        let row = $(`<tr id="${this.id}${rowIndex}" ${rowNetClasses} ${rowStructureMisc}></tr>`);

        let tdOrTh = isHeader ? 'th' : 'td';

        for (let i = 0; i < this.headerColSpecs.length; i++) {
            let headerColSpec = this.headerColSpecs[i];
            let headerClasses = headerColSpec.classes;
            let headerValue = headerColSpec.value;
            let columnClasses = isHeader ? ''           : bodyColSpecs[i].classes;
            let value = isHeader         ? headerValue  : bodyColSpecs[i].value;

            let cellNetClasses = isHeader   ? headerClasses
                                            : mergeClasses(columnClasses, this.cellStructureClasses.td);
            let cellStructureMisc = this.cellStructureMisc[rowType];

            let colDefStr = `<${tdOrTh} class="${this.id}${rowIndex}Col${i} ${cellNetClasses}" ${cellStructureMisc}></${tdOrTh}>`;
            let col = $(colDefStr);

            row.append(col);

            if (! isHeader) {
                let mobileDiv = $(`<div class="${this.cellStructureClasses.mobileHead}"></div>`);
                setColSpecContent(mobileDiv, headerValue)
                col.append(mobileDiv);
            }
            let valueClasses = mergeClasses(columnClasses, this.cellStructureClasses.value);
            let valueDiv = $(`<div class="${valueClasses}"></div>`);
            col.append(valueDiv);
            valueDiv.removeClass('bordE'); // bordE already in outer cell-div
            setColSpecContent(valueDiv, value)
        }
        target.append(row);
        return row; // may be useful in caller
    }

    emitHeader(rowClass) {
        let row = this.emitHelper(this.thead, true, 'Header', null, rowClass);
        return row;
    }

    emitRow(rowIndex, vals, rowClass) {
        let colSpecs = this.updateBodyValues(vals);
        let row = this.emitHelper(this.tbody, false, rowIndex, colSpecs, rowClass);
        return row;
    }

    updateBodyValues(vals) {
        if (! Array.isArray(vals) || vals.length != this.bodyColSpecs.length) {
            alert(`Array-size of values (${vals.length})must match number of columns (${this.bodyColSpecs.length})`);
            throw('Mismatch');
        }
        let newColSpecs = myClone(this.bodyColSpecs); // new copy
        for (let i=0; i<vals.length; i++) {
            newColSpecs[i].value = vals[i];
        }
        return newColSpecs;
    }
}
function mergeClasses(some, others) {
    if (!some) some = '';
    if (!others) others = '';

    let result = some + ' ' + others;
    return result;
}
function setColSpecContent(target, value) {
    let cookedValue = myClone(value);
    if (value instanceof Node || value instanceof $) {
        target.append(cookedValue);
    } else {
        target.text(cookedValue == null ? '' : cookedValue);
    }
}
function setupRowishSample(makeSample) {
    let sampleDiv = $('<div></div>');
    $('body').prepend(sampleDiv);
    let target = sampleDiv;

    if (makeSample) {
        target.prepend("<h3>Row-ish Table</h3>");
        let anchorVal = createAnchorElement('jane@exampleeeevasdfasdfasddddddddddfasfdasfas', 'mailto:jane@exampleeeevasdfasdfasddddddddddfasfdasfas', 'fw-bold')
        let anchorHeader = createAnchorElement('support@exampleeeevasdfasdfasddddddddddfasfdasfas', 'mailto:support@exampleeeevasdfasdfasddddddddddfasfdasfas', 'fw-bold')
        let headerColSpecs = [
            newColumnSpec('col-3', anchorHeader),
            newColumnSpec('col-5', "Role"),
            newColumnSpec('col-4', "Dept")
        ];
        // body specs need to omit col-*
        let bodyColSpecs = [
            newColumnSpec('', anchorHeader),
            newColumnSpec('', "Role"),
            newColumnSpec('', "Dept")
        ];
        let myTable = new RowishTable(target, 'employees', "Employees", headerColSpecs, bodyColSpecs, 'mx-1 w-75');

        myTable.emitHeader("bold");
        myTable.emitRow(1, ['Jane Doe', 'jane@exampleeeevasdfasdfasddddddddddfasfdasfas', 'Editor'], '');
        myTable.emitRow(2, ['Johnasdfasdfasdfasfasfasfasfdadfa Doe', anchorVal, 'CEO'], '');
    }
}
function myAlert(modalElement, title, description) {
    makeModal(
        modalElement,
        title,
        description,
        false,
        ()=> {},
        'OK');
}
async function disposeModal(modalElement) {
    function waitForModalToClose() {
        return new Promise((resolve) => {
            modalElement.on('hidden.bs.modal', function handler() {
                modalElement.removeEventListener('hidden.bs.modal', handler);
                resolve();
            });
        });
    }

    let modalDomElement = modalElement[0];
    let modalInstance = bootstrap.Modal.getInstance(modalDomElement);
    if (modalInstance) {
        modalInstance.dispose();
    }
    modalElement.hide();
    await waitForModalToClose();
}
function makeModal(modalElement, titleOfModal, describeAction, lookForInput, submitAction, submitLabel) {
    let submitButton = modalElement.find('#myModalSubmit');

    $('#myModalCancel').toggle(lookForInput); // toggles visibility

    modalElement.find('#myModalLabel').text(titleOfModal);
    let actionContent = lookForInput ? $(`  <label for="myModalInput" class="me-1">${describeAction}</label>
                                            <input type="text" class="m-3" id="myModalInput"/>`)
        : spanify(describeAction);
    let actionDiv = modalElement.find('#describeAndMaybeInput4Action');
    actionDiv.empty();
    actionDiv.append(actionContent);

    let modalDomElement = modalElement[0];
    let modalInstance = bootstrap.Modal.getInstance(modalDomElement);
    if (!modalInstance) {
        modalInstance = new bootstrap.Modal(modalDomElement, {
            backdrop: 'static', // clicking outside does not close
            keyboard: true      // Esc closes
        });
        modalElement.on('hide.bs.modal', () => {
            modalInstance.dispose();
            modalElement.hide();
        });
    }

    let inputElt = modalElement.find('#myModalInput');
    submitButton.prop('disabled', inputElt.length > 0);

    inputElt.on('keydown', function(e) {
        if (e.key === 'Enter' || e.which === 13) {
            e.preventDefault();
            submitButton.trigger('click')
        }
    });
    inputElt.on('input', function(e) {
        if (inputElt.val().trim()) {
            submitButton.removeAttr("disabled");
        } else {
            submitButton.attr("disabled", true);
        }
    });

    submitButton.text(submitLabel);
    submitButton.off('click');
    submitButton.on('click', () => {
        let input = '';
        if (inputElt.length) {
            input = inputElt.val().trim();
        }
        submitAction(input);
        disposeModal(modalElement);
    });

    modalElement.data('opener', document.activeElement);
    // if the modal has no input field, following correctly reduces to no-op
    //modalElement.one('shown.bs.modal', () => modalElement.find('#myModalInput').trigger('focus'));
    modalInstance.show();
    return modalInstance;
}
