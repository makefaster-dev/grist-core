/**
 *
 * Dynamic imports from js work fine with webpack; from typescript we need to upgrade
 * our "module" setting, which has a lot of knock-on effects.  To work around that for
 * the moment, importing can be done from this js file.
 *
 */
/* global document */

exports.loadAccountPage = () => import("app/client/ui/AccountPage" /* webpackChunkName: "AccountPage" */);
exports.loadActivationPage = () => import("app/client/ui/ActivationPage" /* webpackChunkName: "ActivationPage" */);
exports.loadAirtableImportUI = () => import("app/client/lib/airtable/AirtableImportUI" /* webpackChunkName: "AirtableImport" */);
exports.loadAuditLogsPage = () => import("app/client/ui/AuditLogsPage" /* webpackChunkName: "AuditLogsPage" */);
exports.loadBillingPage = () => import("app/client/ui/BillingPage" /* webpackChunkName: "BillingModule" */);
exports.loadBootPage = () => import("app/client/ui/BootPage" /* webpackChunkName: "BootPage" */);
exports.loadAdminPanel = () => import("app/client/ui/AdminPanel" /* webpackChunkName: "AdminPanel" */);
// Legacy jQuery-plugin dependencies (jQuery UI, bootstrap-datepicker) are only
// used by document-view UI, so they are injected on demand rather than loaded
// as blocking tags in the HTML shell. URLs are relative, resolved against the
// document's <base href>, like the other static assets.
const loadScript = (src) => new Promise((resolve, reject) => {
  const script = document.createElement("script");
  script.src = src;
  script.crossOrigin = "anonymous";
  script.onload = resolve;
  script.onerror = reject;
  document.head.appendChild(script);
});
const loadStylesheet = (href) => new Promise((resolve, reject) => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = href;
  link.onload = resolve;
  link.onerror = reject;
  document.head.appendChild(link);
});
let _legacyDocDeps = null;
exports.loadLegacyDocDeps = () => {
  return _legacyDocDeps || (_legacyDocDeps = Promise.all([
    loadStylesheet("jquery-ui/dist/themes/smoothness/jquery-ui.css"),
    loadStylesheet("bootstrap-datepicker/dist/css/bootstrap-datepicker3.min.css"),
    // bootstrap-datepicker registers itself on jQuery, and jQuery UI must be
    // present before doc-view modules run (some patch $.ui on load).
    loadScript("jquery-ui/dist/jquery-ui.min.js")
      .then(() => loadScript("bootstrap-datepicker/dist/js/bootstrap-datepicker.min.js")),
  ]));
};

const withLegacyDocDeps = (loadModule) =>
  Promise.all([loadModule, exports.loadLegacyDocDeps()]).then(([m]) => m);

exports.loadDocPagePanels = () =>
  withLegacyDocDeps(import("app/client/ui/DocPagePanels" /* webpackChunkName: "DocPagePanels" */));
exports.loadGristDoc = () =>
  withLegacyDocDeps(import("app/client/components/GristDoc" /* webpackChunkName: "GristDoc" */));
// When importing this way, the module is under the "default" member, not sure why (maybe
// esbuild-loader's doing).
exports.loadAce = () => import("ace-builds")
  .then(async (m) => {
    await Promise.all([
      import("ace-builds/src-noconflict/ext-static_highlight"),
      import("ace-builds/src-noconflict/mode-python"),
      import("ace-builds/src-noconflict/theme-chrome"),
      import("ace-builds/src-noconflict/theme-dracula"),
    ]);

    return m.default;
  });
exports.loadEmojiPicker = () => import("app/client/ui/EmojiPicker" /* webpackChunkName: "emojipicker" */);
// The telemetry contracts are a large documentation object needed only when an
// event is actually logged, so they stay out of the entry bundle.
exports.loadTelemetryContracts = () => import("app/common/Telemetry" /* webpackChunkName: "telemetry" */);
exports.loadMomentTimezone = () => import("moment-timezone").then(m => m.default);
exports.loadPlotly = () => import("plotly.js-basic-dist" /* webpackChunkName: "plotly" */);
exports.loadSearch = () => import("app/client/ui2018/search" /* webpackChunkName: "search" */);
exports.loadUserManager = () => import("app/client/ui/UserManager" /* webpackChunkName: "usermanager" */);
exports.loadViewPane = () =>
  withLegacyDocDeps(import("app/client/components/ViewPane" /* webpackChunkName: "viewpane" */));
