// Fixed text at the top of the template before the form fields

import { nunjucksString, nunjucksText } from './nunjucks-source';
import {
    PrototypeDesignSystemsType,
    QuestionHeaderOptions,
    TemplateData,
} from './types';
import { getHmrcAssetsVersion } from './utils';

// Hidden form field containing the CSRF token, rendered by Nunjucks
const csrfTokenField = `<input type="hidden" name="_csrf" value="{{ csrfToken }}">`;

/**
 * Generate the footer text for the check answers page.
 * @param {string} urlPrefix The URL prefix for the prototype, typically the prototype ID
 * @param {boolean} [includeCsrfToken] Whether to include a hidden CSRF token field in the form
 * @returns {string} The footer HTML text for the check answers page
 */
export function getCheckAnswersFooter(
    urlPrefix: string,
    includeCsrfToken = false
): string {
    return [
        `<h2 class="govuk-heading-m">`,
        `  Now send your answers`,
        `</h2>`,
        ``,
        `<p class="govuk-body">`,
        `  By submitting this form you are confirming that, to the best of your knowledge, the details you are providing are correct.`,
        `</p>`,
        ``,
        `<form action="/${urlPrefix}/confirmation" method="post" novalidate>`,
        ...(includeCsrfToken ? [`  ${csrfTokenField}`] : []),
        ``,
        `  {{ govukButton({`,
        `    text: "Accept and send"`,
        `  }) }}`,
        ``,
        `</form>`,
        ``,
        `</div>`,
        `</div>`,
        `{% endblock %}`,
    ].join('\n');
}

/**
 * Generate the header text for the check answers page.
 * @param {string} title The title of the form
 * @returns {string} The header HTML text for the check answers page
 */
export function getCheckAnswersHeader(title: string): string {
    return [
        `{% extends "form-base.njk" %}`,
        `{% set pageTitle = ${nunjucksString(`Check your answers – ${title}`)} %}`,
        `{% set serviceTitle = ${nunjucksString(title)} %}`,
        ``,
        `{% block containerStart %}`,
        `  {% if backLinkHref is defined %}`,
        `    <section aria-label="Back link">`,
        `      {{ govukBackLink({`,
        `        href: backLinkHref,`,
        `        text: "Back"`,
        `      }) }}`,
        `    </section>`,
        `  {% endif %}`,
        `{% endblock %}`,
        ``,
        `{% block content %}`,
        `  <div class="govuk-grid-row">`,
        `    <div class="govuk-grid-column-two-thirds-from-desktop">`,
        ``,
        `      <h1 class="govuk-heading-xl">`,
        `        Check your answers`,
        `      </h1>`,
    ].join('\n');
}

/**
 * Generate the confirmation page text after form submission.
 * @param {TemplateData} data The template data containing the form details
 * @returns {string} The confirmation page HTML text
 */
export function getConfirmationPage(data: TemplateData): string {
    const formType =
        data.form_type.charAt(0).toUpperCase() +
        data.form_type.slice(1).toLowerCase();
    return [
        `{% extends "form-base.njk" %}`,
        `{% set pageTitle = ${nunjucksString(`${formType} complete – ${data.title}`)} %}`,
        `{% set serviceTitle = ${nunjucksString(data.title)} %}`,
        ``,
        `{% block content %}`,
        `  <div class="govuk-grid-row">`,
        `    <div class="govuk-grid-column-two-thirds">`,
        ``,
        `      {{ govukPanel({`,
        `        titleText: ${nunjucksString(`${formType} complete`)}`,
        `      }) }}`,
        ``,
        `      <h2 class="govuk-heading-m">`,
        `        What happens next`,
        `      </h2>`,
        ``,
        `      {{ ${nunjucksString(data.what_happens_next)} | govukMarkdown | safe }}`,
        ``,
        `      <p class="govuk-body">`,
        `        <a href="#">What did you think of this service?</a> (takes 30 seconds)`,
        `      </p>`,
        ``,
        ``,
        `    </div>`,
        `  </div>`,
        `{% endblock %}`,
    ].join('\n');
}

/**
 * Generate the base template for a multi-page form.
 * @param {string} assetPath The path to the assets
 * @param {PrototypeDesignSystemsType} designSystem The design system to use for the prototype
 * @param {boolean} showDemoWarning Whether to warn the user that this is a demo of a service
 * @returns {string} The base template HTML text for a multi-page form
 */
export function getMultiPageBase(
    assetPath: string,
    designSystem: PrototypeDesignSystemsType,
    showDemoWarning: boolean
): string {
    // Get the version of the HMRC frontend assets
    const hmrcVersion = getHmrcAssetsVersion();
    return [
        `{% extends "govuk/template.njk" %}`,
        `{% set assetPath = '${assetPath}' %}`,
        ``,
        `{% from "govuk/components/button/macro.njk" import govukButton %}`,
        `{% from "govuk/components/header/macro.njk" import govukHeader %}`,
        `{% from "govuk/components/breadcrumbs/macro.njk" import govukBreadcrumbs %}`,
        `{% from "govuk/components/panel/macro.njk" import govukPanel %}`,
        `{% from "govuk/components/date-input/macro.njk" import govukDateInput %}`,
        `{% from "govuk/components/input/macro.njk" import govukInput %}`,
        `{% from "govuk/components/textarea/macro.njk" import govukTextarea %}`,
        `{% from "govuk/components/radios/macro.njk" import govukRadios %}`,
        `{% from "govuk/components/checkboxes/macro.njk" import govukCheckboxes %}`,
        `{% from "govuk/components/summary-list/macro.njk" import govukSummaryList %}`,
        `{% from "govuk/components/service-navigation/macro.njk" import govukServiceNavigation %}`,
        `{% from "govuk/components/file-upload/macro.njk" import govukFileUpload %}`,
        `{% from "govuk/components/phase-banner/macro.njk" import govukPhaseBanner %}`,
        `{% from "govuk/components/select/macro.njk" import govukSelect %}`,
        `{% from "govuk/components/fieldset/macro.njk" import govukFieldset %}`,
        `{% from "govuk/components/back-link/macro.njk" import govukBackLink %}`,
        ...(designSystem === 'HMRC'
            ? [
                  `{% from "hmrc/components/banner/macro.njk" import hmrcBanner %}`,
              ]
            : []),
        ``,
        `{% block head %}`,
        `  <link href="{{ assetPath }}/govuk-frontend.min.css" rel="stylesheet">`,
        ...(designSystem === 'HMRC'
            ? [
                  `  <link href="{{ assetPath }}/hmrc-frontend-${hmrcVersion}.min.css" rel="stylesheet">`,
              ]
            : []),
        `  <style>`,
        `    .demo-warning-tag {`,
        `      background-color: #ffdd00;`,
        `      color: #0b0c0c;`,
        `    }`,
        `    @media (min-width: 40.0625em) {`,
        `      .force-multiline-row {`,
        `        white-space: pre-line;`,
        `      }`,
        `    }`,
        `    @media (max-width: 40.0625em) {`,
        `      .force-multiline-value {`,
        `        white-space: pre-line;`,
        `      }`,
        `    }`,
        `  </style>`,
        `{% endblock %}`,
        ``,
        `{% block headerEnd %}`,
        ...(showDemoWarning ? getDemoWarning() : []),
        `{% endblock %}`,
        ``,
        `{% block pageTitle %}`,
        `  {{ pageTitle }} – GOV.UK`,
        `{% endblock %}`,
        ``,
        `{% block govukHeader %}`,
        `  {{ govukHeader({`,
        `    classes: "govuk-header--full-width-border"`,
        `  }) }}`,
        ...(designSystem === 'HMRC' ? [`{{ hmrcBanner() }}`] : []),
        `{% endblock %}`,
        `{% if serviceTitle is defined %}`,
        `  {% block govukServiceNavigation %}`,
        `    {{ govukServiceNavigation({`,
        `      serviceName: serviceTitle`,
        `    }) }}`,
        `  {% endblock %}`,
        `{% endif %}`,
        ``,
        `{% block bodyEnd %}`,
        `  <script type="module" src="{{ assetPath }}/govuk-frontend.min.js"></script>`,
        ...(designSystem === 'HMRC'
            ? [
                  `  <script type="module" src="{{ assetPath }}/hmrc-frontend-${hmrcVersion}.min.js"></script>`,
              ]
            : []),
        `  <script type="module" src="/assets/js/form.js"></script>`,
        `  <script type="module"{% if cspNonce %} nonce="{{ cspNonce }}"{% endif %}>`,
        `    import { initAll } from '{{ assetPath }}/govuk-frontend.min.js'`,
        `    initAll()`,
        `  </script>`,
        `{% endblock %}`,
    ].join('\n');
}

/**
 * Generate the footer text for a template with one question.
 * @returns {string} The footer HTML text for the template
 */
export function getQuestionFooter(): string {
    return [
        `      {{ govukButton({`,
        `        text: "Continue"`,
        `      }) }}`,
        `    </form>`,
        ``,
        `  </div>`,
        `</div>`,
        ``,
        `{% endblock %}`,
    ].join('\n');
}

/**
 * Generate the header text for the template with one question per page.
 * @param {QuestionHeaderOptions} opts Options for the header
 * @param {ITemplateDetailedExplanation} [opts.detailedExplanation] The detailed explanation for the question, if any
 * @param {string} opts.formAction The form action URL for the multi-page form
 * @param {boolean} [opts.includeCsrfToken] Whether to include a hidden CSRF token field in the form
 * @param {number} opts.questionNumber The question number in the form
 * @param {string} opts.questionTitle The current question title
 * @param {boolean} opts.showProgressIndicators Whether to show progress indicators to the user
 * @param {string} opts.title The title of the form
 * @param {number} opts.totalQuestions The total number of questions in the form
 * @returns {string} The header HTML text for the template
 */
export function getQuestionHeader({
    detailedExplanation,
    formAction,
    includeCsrfToken = false,
    questionNumber,
    questionTitle,
    showProgressIndicators,
    title,
    totalQuestions,
}: QuestionHeaderOptions): string {
    return [
        `{% extends "form-base.njk" %}`,
        `{% set pageTitle = ${nunjucksString(`${questionTitle} – ${title}`)} %}`,
        `{% set serviceTitle = ${nunjucksString(title)} %}`,
        ``,
        `{% block containerStart %}`,
        `  {% if backLinkHref is defined %}`,
        `    <section aria-label="Back link">`,
        `      {{ govukBackLink({`,
        `        href: backLinkHref,`,
        `        text: "Back"`,
        `      }) }}`,
        `    </section>`,
        `  {% endif %}`,
        `{% endblock %}`,
        ``,
        `{% block content %}`,
        `  <div class="govuk-grid-row">`,
        `    <div class="govuk-grid-column-two-thirds">`,
        `      <form action="${formAction}" method="post" novalidate>`,
        ...(includeCsrfToken ? [`        ${csrfTokenField}`] : []),
        ...(showProgressIndicators
            ? [
                  `      <span class="govuk-caption-l">Question ${String(
                      questionNumber
                  )} of ${String(totalQuestions)}</span>\n`,
              ]
            : []),
        ...(detailedExplanation
            ? [
                  `      <h1 class="govuk-heading-l">${nunjucksText(detailedExplanation.question_title)}</h1>`,
                  `      {{ ${nunjucksString(detailedExplanation.explanation_text)} | govukMarkdown | safe }}`,
              ]
            : []),
        ``,
    ].join('\n');
}

/**
 * Generate the start page HTML text for a multi-page form.
 * @param {TemplateData} data The template data containing the form details
 * @param {string} urlPrefix The URL prefix for the prototype, typically the prototype ID
 * @returns {string} The start page HTML text
 */
export function getStartPage(data: TemplateData, urlPrefix: string): string {
    return [
        `{% extends "form-base.njk" %}`,
        `{% set pageTitle = ${nunjucksString(data.title)} %}`,
        ``,
        `{% block containerStart %}`,
        `  {{ govukBreadcrumbs({`,
        `    items: [`,
        `      {`,
        `        text: "Home",`,
        `        href: "#"`,
        `      },`,
        `      {`,
        `        text: "Section",`,
        `        href: "#"`,
        `      },`,
        `      {`,
        `        text: ${nunjucksString(data.title)}`,
        `      }`,
        `    ]`,
        `  }) }}`,
        ``,
        `{% endblock %}`,
        ``,
        `{% block content %}`,
        ``,
        `  <div class="govuk-grid-row">`,
        `    <div class="govuk-grid-column-two-thirds">`,
        ``,
        `      <h1 class="govuk-heading-xl">`,
        `        ${nunjucksText(data.title)}`,
        `      </h1>`,
        ``,
        `      {{ ${nunjucksString(data.description)} | govukMarkdown | safe }}`,
        ``,
        `       <p class="govuk-body">Completing this form takes around ${String(data.duration)} minute${data.duration === 1 ? '' : 's'}.</p>`,
        ``,
        `      <h2 class="govuk-heading-m">`,
        `        Before you start`,
        `      </h2>`,
        ``,
        `      {{ ${nunjucksString(data.before_you_start)} | govukMarkdown | safe }}`,
        ``,
        `      {{ govukButton({`,
        `        text: "Start now",`,
        `        href: "/${urlPrefix}/question-1",`,
        `        isStartButton: true`,
        `      }) }}`,
        ``,
        `    </div>`,
        ``,
        `    <div class="govuk-grid-column-one-third">`,
        ``,
        `      <aside class="govuk-prototype-kit-common-templates-related-items" role="complementary">`,
        `        <h2 class="govuk-heading-m" id="subsection-title">`,
        `          Subsection`,
        `        </h2>`,
        `        <nav role="navigation" aria-labelledby="subsection-title">`,
        `          <ul class="govuk-list govuk-!-font-size-16">`,
        `            <li>`,
        `              <a href="#">`,
        `                Related link`,
        `              </a>`,
        `            </li>`,
        `            <li>`,
        `              <a href="#">`,
        `                Related link`,
        `              </a>`,
        `            </li>`,
        `            <li>`,
        `              <a href="#" class="govuk-!-font-weight-bold">`,
        `                More <span class="govuk-visually-hidden">in Subsection</span>`,
        `              </a>`,
        `            </li>`,
        `          </ul>`,
        `        </nav>`,
        `      </aside>`,
        ``,
        `    </div>`,
        `  </div>`,
        ``,
        `{% endblock %}`,
    ].join('\n');
}

/**
 * Generate the warning text for a demo service.
 * @returns {string[]} The warning text as an array of strings
 */
function getDemoWarning(): string[] {
    return [
        `  <section aria-label="Demo warning">`,
        `    {{ govukPhaseBanner({`,
        `      tag: {`,
        `        text: "Demo",`,
        `        classes: "demo-warning-tag"`,
        `      },`,
        `      text: 'This is a non-functioning prototype of a government service for demonstration purposes only.'`,
        `    }) }}`,
        `  </section>`,
    ];
}
