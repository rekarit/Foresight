/**
 * Foresight Conferences & Exhibitions - Modern Clean Interactive Engine (v10)
 * Refined executive cards + Dual PIN-protected Drag & Drop (Posted & Suitability)
 * + 10-step / 10-minute auto-hiding Undo/Redo (Ctrl+Z / Ctrl+Y + Header Bar).
 */

(function () {
  'use strict';

  const getEvents = () => window.FORESIGHT_EVENTS || (typeof FORESIGHT_EVENTS !== 'undefined' ? FORESIGHT_EVENTS : []);

  let currentLang = localStorage.getItem('foresight_lang') || 'ku';
  let currentTheme = localStorage.getItem('foresight_theme') || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  let activeTab = 'all';
  let postFilter = 'all'; // 'all' | 'posted' | 'unposted'
  let suitFilter = 'all'; // 'all' | 'suitable' | 'unsuitable'
  let selectedCountry = 'all';
  let selectedMonthYear = 'all';
  let sortBy = 'pdf-order';
  let viewMode = 'cards'; // 'cards' | 'table'
  let searchQuery = '';
  let activeModalEventId = null;

  const POSTED_OVERRIDES_KEY = 'foresight_posted_overrides_v1';
  const SUIT_OVERRIDES_KEY = 'foresight_suitability_overrides_v1';
  const ANALYTICS_KEY = 'foresight_site_analytics_v1';
  const PIN_B64 = 'NjY1MA==';
  const MAX_HISTORY_STEPS = 10;
  const HISTORY_TTL_MS = 10 * 60 * 1000; // 10 minutes

  let isAdminUnlocked = false; // Purely in-memory: stays unlocked until page refresh
  let postedOverrides = loadJsonStorage(POSTED_OVERRIDES_KEY);
  let suitOverrides = loadJsonStorage(SUIT_OVERRIDES_KEY);
  let analyticsData = loadAnalyticsData();
  let analyticsChartPeriod = 'daily';
  let analyticsSessionVisibleMs = 0;
  let analyticsVisibleSince = 0;
  let analyticsTickerId = null;
  let analyticsResetArmed = false;
  let pendingPinAction = null;
  let draggedEventId = null;

  let undoStack = [];
  let redoStack = [];
  let historyExpiresAt = 0;
  let historyTimerId = null;

  const i18n = {
    ku: {
      siteTitle: "کۆنفرانس و پێشانگاکانی فۆرسایت | FORESIGHT",
      brandTagline: "ڕاوێژکاریی ڤیزا و خزمەتگوزارییە ئەکادیمییەکان",
      heroBadge: "ڕێبەری کۆنفرانس و پێشانگا نێودەوڵەتییەکان ٢٠٢٦ – ٢٠٢٧",
      heroTitle: "پێرستی گشتیی کۆنفرانس و پێشانگاکان",
      statTotal: "کۆی گشتی",
      statMedical: "پزیشکی",
      statTech: "ئەندازیاری و بازرگانی",
      statCountries: "وڵات",
      searchPlaceholder: "گەڕان بەپێی ناو، وڵات، شار یان بوار...",
      filtersBtn: "فلتەرەکان",
      viewCards: "کارت",
      viewTable: "پێرست",
      tabAll: "هەمووی",
      tabMedical: "پزیشکی",
      tabTech: "ئەندازیاری و بازرگانی",
      tabUpcoming: "بەردەستەکان",
      tabExpired: "بەسەرچووەکان",
      filterCountryLabel: "وڵات",
      filterCountryAll: "هەموو وڵاتەکان",
      filterDateLabel: "مانگ و ساڵ",
      filterDateAll: "هەموو مانگەکان",
      filterSortLabel: "ڕیزبەندی",
      sortPdfOrder: "ڕیزبەندیی فەرمی",
      sortDateAsc: "نزیکترین بەروار",
      sortDateDesc: "دوورترین بەروار",
      sortTitle: "ئەلفوبێ",
      resetFilters: "سڕینەوەی فلتەر",
      resultsCount: "ئەنجام:",
      eventsWord: "کۆنفرانس",
      badgeMedical: "پزیشکی",
      badgeTech: "ئەندازیاری و بازرگانی",
      statusUpcoming: "بەردەستە",
      statusExpired: "بەسەرچووە",
      metaCountryCity: "وڵات و شار",
      metaDate: "بەرواری کۆنفرانس",
      metaVenue: "شوێنی بەڕێوەچوون",
      audienceHeading: "تایبەتە بە کێ؟",
      detailsBtn: "وردەکارییەکان",
      officialSiteBtn: "ماڵپەڕی فەرمی",
      ticketLinkBtn: "تکت / تۆمارکردن",
      shareBtn: "کۆپیکردنی بەستەر",
      copiedNotice: "بەستەری کۆنفرانسەکە کۆپی کرا",
      tableColPage: "#",
      tableColName: "ناوی کۆنفرانس / پێشانگا",
      tableColLocation: "وڵات و شار",
      tableColDate: "بەروار",
      tableColStatus: "دۆخ",
      tableColLinks: "بەستەر",
      tableColPosted: "پۆست",
      tableColSuitability: "گونجاویی وادە",
      postFilterAll: "گشت پۆستەکان",
      postFilterPosted: "پۆستکراو",
      postFilterUnposted: "پۆستنەکراو",
      suitFilterAll: "هەموو وادەکان",
      suitFilterSuitable: "گونجاو بۆ پۆست",
      suitFilterUnsuitable: "نەگونجاو بۆ پۆست بەهۆی نزیکی وادەکەیەوە",
      suitBadgeUnsuitableShort: "نەگونجاو بەهۆی نزیکی وادە",
      statusPosted: "پۆستکراو",
      statusUnposted: "پۆستنەکراو",
      dropGroupPost: "دۆخی پۆستکردن",
      dropGroupSuitability: "گونجاویی وادە بۆ پۆست",
      dropPostedZone: "کارتەکە بخەرە ئێرە بۆ پۆستکراو",
      dropUnpostedZone: "کارتەکە بخەرە ئێرە بۆ پۆستنەکراو",
      dropSuitableZone: "وادەکەی گونجاوە بۆ بڵاوکردنەوە",
      dropUnsuitableZone: "کاتەکەی زۆر نزیکە بۆ پۆستکردن",
      undoBtn: "گەڕانەوە",
      redoBtn: "پێشەوە",
      undoTitle: "گەڕانەوە بۆ دواوە (Ctrl+Z)",
      redoTitle: "چوونەوە پێشەوە (Ctrl+Y)",
      timerTooltip: "ماوەی چالاکبوونی گەڕانەوە و چوونەوەپێش (١٠ خولەک)",
      undoneToast: "گۆڕانکارییەکە گەڕێندرایەوە (Undo)",
      redoneToast: "گۆڕانکارییەکە گەڕێندرایەوە پێشەوە (Redo)",
      pinTitle: "پشتڕاستکردنەوەی ئاسایش",
      pinDesc: "بۆ ئەنجامدانی ئەم کارە، تکایە کۆدی PIN بنووسە:",
      pinWrong: "کۆدی PIN هەڵەیە! تکایە دووبارە هەوڵبدەرەوە.",
      pinCancel: "پاشگەزبوونەوە",
      pinConfirm: "پشتڕاستکردنەوە",
      unlockedToast: "پشتڕاستکرایەوە",
      analyticsBadge: "تۆماری ڕاستەوخۆی وێبگەڕ",
      analyticsTitle: "داشبۆردی ئامار و سەردانیکارانی فۆرسایت",
      analyticsReset: "سڕینەوەی تۆمارە ناوخۆییەکان",
      analyticsResetConfirm: "دڵنیایت؟ جارێکی تر کلیک بکە",
      analyticsResetDone: "تۆمارە ناوخۆییەکان سڕانەوە",
      analyticsClose: "داخستن",
      analyticsNoticeText: "ئامارە ڕۆژانە، مانگانە، کاتی مانەوە، ئامێر و کۆنفرانسە بینراوەکان ڕاستەوخۆ لەم وێبگەڕەدا تۆمار دەکرێن. بەهۆی ئەوەی ماڵپەڕەکە Static (GitHub Pages)ـە بەبێ سێرڤەر، سەردانیکارانی گشتیی هەموو ئامێرەکانی دەرەوە و دیاریکردنی ڕەگەز (پیاو/ئافرەت) پێویستیان بە بەستنەوەی Google Analytics 4 یان Firebase هەیە و هیچ داتایەکی دەستکرد پیشان نادرێت.",
      kpiToday: "سەردانی تۆمارکراوی ئەمڕۆ",
      kpiMonth: "سەردانی تۆمارکراوی ئەم مانگە",
      kpiTotalSub: "کۆی گشتی:",
      kpiDwell: "تێکڕای مانەوە لە سایت",
      kpiLiveSession: "ئەم دانیشتنە:",
      kpiOpens: "کردنەوەی کۆنفرانسەکان",
      kpiUniqueConfs: "کۆنفرانسی بینراو",
      chartTitle: "چالاکی ڕۆژانە و مانگانە",
      chartDaily: "٧ ڕۆژی ڕابردوو",
      chartMonthly: "٦ مانگی ڕابردوو",
      panelDemographics: "ڕەگەز و جۆری ئامێر",
      genderHeading: "دابەشبوونی ڕەگەز",
      genderUnlinked: "پێویستی بە GA4 Signals هەیە",
      genderMale: "پیاو",
      genderFemale: "ئافرەت",
      genderNote: "لەسەر GitHub Pagesـی Static ناتوانرێت ڕەگەزی سەردانیکار بزانرێت تا بە Google Analytics 4 نەبەسترێتەوە.",
      deviceMobile: "مۆبایل / تابلێت",
      deviceDesktop: "کۆمپیوتەر",
      langKuLabel: "ڕووکاری کوردی",
      langEnLabel: "ڕووکاری ئینگلیزی",
      panelTopEvents: "زۆرترین کۆنفرانسی بینراو",
      noViewsYet: "هێشتا هیچ کۆنفرانسێک نەکراوەتەوە.",
      panelCatalog: "دۆخی ناوەڕۆکی ماڵپەڕ",
      viewsWord: "بینین",
      visitsWord: "سەردان",
      markedPostedToast: "کۆنفرانسەکە خرایە لیستی پۆستکراوەکان",
      markedUnpostedToast: "کۆنفرانسەکە کرایەوە بە پۆستنەکراو",
      markedSuitableToast: "کۆنفرانسەکە دیاریکرا وەک: گونجاو بۆ پۆست",
      markedUnsuitableToast: "کۆنفرانسەکە دیاریکرا وەک: نەگونجاو بۆ پۆست بەهۆی نزیکی وادەکەیەوە",
      alreadyInStateToast: "پێشتر لەسەر هەمان دۆخ بوو",
      emptyTitle: "هیچ کۆنفرانسێک نەدۆزرایەوە",
      emptyDesc: "تکایە وشەی گەڕانەکەت بگۆڕە یان فلتەرەکان لابدە."
    },
    en: {
      siteTitle: "FORESIGHT Conferences & Exhibitions",
      brandTagline: "Visa Consultancy & Academic Services",
      heroBadge: "International Conferences & Exhibitions Guide 2026 – 2027",
      heroTitle: "General Directory of Conferences & Exhibitions",
      statTotal: "Total",
      statMedical: "Medical",
      statTech: "Engineering & Trade",
      statCountries: "Countries",
      searchPlaceholder: "Search by name, country, city, or field...",
      filtersBtn: "Filters",
      viewCards: "Cards",
      viewTable: "Index",
      tabAll: "All",
      tabMedical: "Medical",
      tabTech: "Engineering & Trade",
      tabUpcoming: "Active",
      tabExpired: "Expired",
      filterCountryLabel: "Country",
      filterCountryAll: "All Countries",
      filterDateLabel: "Month & Year",
      filterDateAll: "All Months",
      filterSortLabel: "Sort",
      sortPdfOrder: "Official Order",
      sortDateAsc: "Soonest Date",
      sortDateDesc: "Latest Date",
      sortTitle: "Alphabetical",
      resetFilters: "Reset",
      resultsCount: "Showing:",
      eventsWord: "conferences",
      badgeMedical: "Medical",
      badgeTech: "Engineering & Trade",
      statusUpcoming: "Active",
      statusExpired: "Expired",
      metaCountryCity: "Country & City",
      metaDate: "Conference Date",
      metaVenue: "Venue",
      audienceHeading: "Who Should Attend?",
      detailsBtn: "Details",
      officialSiteBtn: "Official Site",
      ticketLinkBtn: "Tickets / Register",
      shareBtn: "Copy Link",
      copiedNotice: "Event link copied",
      tableColPage: "#",
      tableColName: "Conference / Exhibition Name",
      tableColLocation: "Country & City",
      tableColDate: "Date",
      tableColStatus: "Status",
      tableColLinks: "Links",
      tableColPosted: "Post Status",
      tableColSuitability: "Suitability",
      postFilterAll: "All Posts",
      postFilterPosted: "Posted",
      postFilterUnposted: "Not Posted",
      suitFilterAll: "All Dates",
      suitFilterSuitable: "Suitable for Post",
      suitFilterUnsuitable: "Unsuitable — Too Close",
      suitBadgeUnsuitableShort: "Too Close to Post",
      statusPosted: "Posted",
      statusUnposted: "Not Posted",
      dropGroupPost: "Post Status",
      dropGroupSuitability: "Post Timing Suitability",
      dropPostedZone: "Drop card here to mark Posted",
      dropUnpostedZone: "Drop card here to mark Not Posted",
      dropSuitableZone: "Timing is suitable for posting",
      dropUnsuitableZone: "Date is too close for posting",
      undoBtn: "Undo",
      redoBtn: "Redo",
      undoTitle: "Undo (Ctrl+Z)",
      redoTitle: "Redo (Ctrl+Y)",
      timerTooltip: "Undo/Redo active window (10 min)",
      undoneToast: "Change undone",
      redoneToast: "Change redone",
      pinTitle: "Security Verification",
      pinDesc: "Please enter the PIN code to continue:",
      pinWrong: "Incorrect PIN! Please try again.",
      pinCancel: "Cancel",
      pinConfirm: "Verify",
      unlockedToast: "Verified",
      analyticsBadge: "Live Browser Telemetry",
      analyticsTitle: "Foresight Visitors & Engagement Dashboard",
      analyticsReset: "Reset Local Telemetry",
      analyticsResetConfirm: "Click again to confirm reset",
      analyticsResetDone: "Local telemetry cleared",
      analyticsClose: "Close",
      analyticsNoticeText: "Daily/monthly visits, dwell time, device ratios, and conference views are recorded genuinely in this browser. Because this site is pure static GitHub Pages without a backend, cross-visitor global traffic across other people's devices and visitor Gender (Male/Female) require connecting Google Analytics 4 or Firebase — zero mock numbers are fabricated here.",
      kpiToday: "Recorded Visits Today",
      kpiMonth: "Recorded This Month",
      kpiTotalSub: "Total recorded:",
      kpiDwell: "Avg. Dwell Time",
      kpiLiveSession: "Current session:",
      kpiOpens: "Conference Opens",
      kpiUniqueConfs: "unique explored",
      chartTitle: "Daily & Monthly Activity",
      chartDaily: "Last 7 Days",
      chartMonthly: "Last 6 Months",
      panelDemographics: "Gender & Device Split",
      genderHeading: "Visitor Gender",
      genderUnlinked: "Requires GA4 Signals",
      genderMale: "Male",
      genderFemale: "Female",
      genderNote: "Static GitHub Pages cannot identify visitor gender without Google Analytics 4 Signals / Auth.",
      deviceMobile: "Mobile / Tablet",
      deviceDesktop: "Desktop",
      langKuLabel: "Kurdish UI",
      langEnLabel: "English UI",
      panelTopEvents: "Most Viewed Conferences",
      noViewsYet: "No conference details opened yet.",
      panelCatalog: "Catalog & Post Readiness",
      viewsWord: "views",
      visitsWord: "visits",
      markedPostedToast: "Marked as Posted",
      markedUnpostedToast: "Marked as Not Posted",
      markedSuitableToast: "Marked as Suitable for Post",
      markedUnsuitableToast: "Marked as Unsuitable (Too Close)",
      alreadyInStateToast: "Already in this state",
      emptyTitle: "No Matching Conferences Found",
      emptyDesc: "Try adjusting your search or resetting the filters."
    }
  };

  function loadJsonStorage(key) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) {
      return {};
    }
  }

  function saveJsonStorage(key, obj) {
    try {
      localStorage.setItem(key, JSON.stringify(obj));
    } catch (err) {
      // ignore storage quota errors
    }
  }

  function getEventStatus(event) {
    const now = new Date();
    const end = new Date((event.endDate || event.startDate) + 'T23:59:59');
    return { isExpired: end < now };
  }

  function getMonthYearKey(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatMonthYearLabel(key) {
    if (!key) return '';
    const [year, month] = key.split('-');
    const mNum = parseInt(month, 10);
    const monthNames = [
      "January", "February", "March", "April", "May", "June",
      "July", "August", "September", "October", "November", "December"
    ];
    return `${monthNames[mNum - 1]} ${year}`;
  }

  function isEventPosted(event) {
    if (!event) return false;
    if (Object.prototype.hasOwnProperty.call(postedOverrides, event.id)) {
      return Boolean(postedOverrides[event.id]);
    }
    return Boolean(event.posted);
  }

  function isEventSuitable(event) {
    if (!event) return true;
    if (Object.prototype.hasOwnProperty.call(suitOverrides, event.id)) {
      return Boolean(suitOverrides[event.id]);
    }
    return event.suitable !== false;
  }

  function isHistoryActive() {
    return historyExpiresAt > Date.now() && (undoStack.length > 0 || redoStack.length > 0);
  }

  function formatCountdown(ms) {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function expireHistoryWindow() {
    if (historyTimerId) {
      clearInterval(historyTimerId);
      historyTimerId = null;
    }
    undoStack = [];
    redoStack = [];
    historyExpiresAt = 0;
    updateHistoryUi();
  }

  function activateHistoryWindow() {
    historyExpiresAt = Date.now() + HISTORY_TTL_MS;
    if (!historyTimerId) {
      historyTimerId = setInterval(() => {
        if (Date.now() >= historyExpiresAt) {
          expireHistoryWindow();
        } else {
          updateHistoryUi();
        }
      }, 1000);
    }
    updateHistoryUi();
  }

  function updateHistoryUi() {
    if (!elements.historyBar) return;
    const t = i18n[currentLang];
    const remaining = historyExpiresAt - Date.now();
    const visible = remaining > 0 && (undoStack.length > 0 || redoStack.length > 0);

    elements.historyBar.classList.toggle('is-visible', visible);
    elements.historyBar.setAttribute('aria-hidden', visible ? 'false' : 'true');

    if (!visible) return;

    if (elements.undoBtn) {
      elements.undoBtn.disabled = undoStack.length === 0;
      elements.undoBtn.title = t.undoTitle;
    }
    if (elements.redoBtn) {
      elements.redoBtn.disabled = redoStack.length === 0;
      elements.redoBtn.title = t.redoTitle;
    }
    if (elements.undoCountBadge) elements.undoCountBadge.textContent = undoStack.length;
    if (elements.redoCountBadge) elements.redoCountBadge.textContent = redoStack.length;
    if (elements.historyTimerText) elements.historyTimerText.textContent = formatCountdown(remaining);
    if (elements.historyTimerChip) elements.historyTimerChip.title = t.timerTooltip;
  }

  function applyFieldChange(id, field, newVal) {
    const events = getEvents();
    const target = events.find(ev => ev.id === id);
    if (!target) return;

    const boolVal = Boolean(newVal);
    const currentEffective = field === 'posted' ? isEventPosted(target) : isEventSuitable(target);
    const t = i18n[currentLang];

    if (currentEffective === boolVal) {
      showToast(t.alreadyInStateToast);
      return;
    }

    const storeObj = field === 'posted' ? postedOverrides : suitOverrides;
    const storeKey = field === 'posted' ? POSTED_OVERRIDES_KEY : SUIT_OVERRIDES_KEY;
    const hadOverrideBefore = Object.prototype.hasOwnProperty.call(storeObj, id);
    const prevOverrideVal = hadOverrideBefore ? storeObj[id] : undefined;

    storeObj[id] = boolVal;
    saveJsonStorage(storeKey, storeObj);

    undoStack.push({
      id,
      field,
      hadOverrideBefore,
      prevOverrideVal,
      nextVal: boolVal
    });
    if (undoStack.length > MAX_HISTORY_STEPS) {
      undoStack.shift();
    }
    redoStack = [];
    activateHistoryWindow();

    renderStatistics();
    applyFiltersAndRender();
    if (activeModalEventId === id) {
      openModal(id);
    }

    if (field === 'posted') {
      showToast(boolVal ? t.markedPostedToast : t.markedUnpostedToast);
    } else {
      showToast(boolVal ? t.markedSuitableToast : t.markedUnsuitableToast);
    }
  }

  function performUndo() {
    if (!isAdminUnlocked || !isHistoryActive() || undoStack.length === 0) return;

    const entry = undoStack.pop();
    redoStack.push(entry);
    if (redoStack.length > MAX_HISTORY_STEPS) {
      redoStack.shift();
    }

    const storeObj = entry.field === 'posted' ? postedOverrides : suitOverrides;
    const storeKey = entry.field === 'posted' ? POSTED_OVERRIDES_KEY : SUIT_OVERRIDES_KEY;

    if (entry.hadOverrideBefore) {
      storeObj[entry.id] = entry.prevOverrideVal;
    } else {
      delete storeObj[entry.id];
    }
    saveJsonStorage(storeKey, storeObj);

    renderStatistics();
    applyFiltersAndRender();
    if (activeModalEventId === entry.id) {
      openModal(entry.id);
    }
    updateHistoryUi();
    showToast(i18n[currentLang].undoneToast);
  }

  function performRedo() {
    if (!isAdminUnlocked || !isHistoryActive() || redoStack.length === 0) return;

    const entry = redoStack.pop();
    undoStack.push(entry);
    if (undoStack.length > MAX_HISTORY_STEPS) {
      undoStack.shift();
    }

    const storeObj = entry.field === 'posted' ? postedOverrides : suitOverrides;
    const storeKey = entry.field === 'posted' ? POSTED_OVERRIDES_KEY : SUIT_OVERRIDES_KEY;

    storeObj[entry.id] = entry.nextVal;
    saveJsonStorage(storeKey, storeObj);

    renderStatistics();
    applyFiltersAndRender();
    if (activeModalEventId === entry.id) {
      openModal(entry.id);
    }
    updateHistoryUi();
    showToast(i18n[currentLang].redoneToast);
  }

  function renderPostBadgeHtml(event) {
    const t = i18n[currentLang];
    const posted = isEventPosted(event);
    const label = posted ? t.statusPosted : t.statusUnposted;
    return `<span class="table-post-pill ${posted ? 'is-posted' : 'is-unposted'}">${label}</span>`;
  }

  function renderSuitabilityBadgeHtml(event, compact = false) {
    const t = i18n[currentLang];
    const suitable = isEventSuitable(event);
    const label = suitable
      ? t.suitFilterSuitable
      : (compact ? t.suitBadgeUnsuitableShort : t.suitFilterUnsuitable);
    return `<span class="table-post-pill ${suitable ? 'is-suitable' : 'is-unsuitable'}">${label}</span>`;
  }

  const elements = {
    themeBtn: document.getElementById('themeToggleBtn'),
    langBtn: document.getElementById('langToggleBtn'),
    langText: document.getElementById('langText'),
    brandLogoTrigger: document.getElementById('brandLogoTrigger'),
    analyticsModalOverlay: document.getElementById('analyticsModalOverlay'),
    analyticsModalBody: document.getElementById('analyticsModalBody'),
    analyticsCloseBtn: document.getElementById('analyticsCloseBtn'),
    analyticsCloseFooterBtn: document.getElementById('analyticsCloseFooterBtn'),
    analyticsResetBtn: document.getElementById('analyticsResetBtn'),
    historyBar: document.getElementById('historyControlBar'),
    undoBtn: document.getElementById('undoBtn'),
    redoBtn: document.getElementById('redoBtn'),
    undoCountBadge: document.getElementById('undoCountBadge'),
    redoCountBadge: document.getElementById('redoCountBadge'),
    historyTimerChip: document.getElementById('historyTimerChip'),
    historyTimerText: document.getElementById('historyTimerText'),
    postFilterGroup: document.getElementById('postFilterGroup'),
    suitabilityFilterGroup: document.getElementById('suitabilityFilterGroup'),
    dragDropDock: document.getElementById('dragDropDock'),
    pinModalOverlay: document.getElementById('pinModalOverlay'),
    pinDialog: document.getElementById('pinDialog'),
    pinForm: document.getElementById('pinForm'),
    pinInput: document.getElementById('pinInput'),
    pinError: document.getElementById('pinError'),
    pinCloseBtn: document.getElementById('pinCloseBtn'),
    pinCancelBtn: document.getElementById('pinCancelBtn'),
    searchInput: document.getElementById('searchInput'),
    filterToggleBtn: document.getElementById('filterToggleBtn'),
    advancedFiltersRow: document.getElementById('advancedFiltersRow'),
    activeFilterDot: document.getElementById('activeFilterDot'),
    pillsContainer: document.getElementById('pillsContainer'),
    countrySelect: document.getElementById('countrySelect'),
    monthYearSelect: document.getElementById('monthYearSelect'),
    sortSelect: document.getElementById('sortSelect'),
    resetBtn: document.getElementById('resetFiltersBtn'),
    viewModeGroup: document.getElementById('viewModeGroup'),
    eventsGrid: document.getElementById('eventsGrid'),
    tableWrapper: document.getElementById('indexTableWrapper'),
    resultsCount: document.getElementById('resultsCountNumber'),
    resultsTotal: document.getElementById('resultsTotalNumber'),
    emptyState: document.getElementById('emptyState'),
    modalOverlay: document.getElementById('modalOverlay'),
    modalContent: document.getElementById('modalContentArea'),
    toast: document.getElementById('toastNotice'),
    backToTop: document.getElementById('backToTopBtn')
  };

  function openPinModal(action) {
    pendingPinAction = action || null;
    if (!elements.pinModalOverlay) return;
    if (elements.pinError) elements.pinError.style.display = 'none';
    if (elements.pinInput) elements.pinInput.value = '';
    elements.pinModalOverlay.classList.add('active');
    setTimeout(() => {
      if (elements.pinInput) elements.pinInput.focus();
    }, 60);
  }

  function closePinModal() {
    if (!elements.pinModalOverlay) return;
    elements.pinModalOverlay.classList.remove('active');
    pendingPinAction = null;
  }

  function executePinAction(action) {
    if (!action) return;
    if (action.type === 'set-field') {
      applyFieldChange(action.id, action.field, action.value);
    } else if (action.type === 'open-analytics') {
      openAnalyticsModal();
    }
  }

  function requireUnlockFor(action) {
    if (isAdminUnlocked) {
      executePinAction(action);
      return;
    }
    openPinModal(action);
  }

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getCurrentMonthKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function createEmptyAnalytics() {
    return {
      totalVisits: 0,
      totalDwellSeconds: 0,
      totalEventOpens: 0,
      daily: {},
      monthly: {},
      devices: { desktop: 0, mobile: 0 },
      langs: { ku: 0, en: 0 },
      themes: { light: 0, dark: 0 },
      eventViews: {}
    };
  }

  function loadAnalyticsData() {
    const base = createEmptyAnalytics();
    const saved = loadJsonStorage(ANALYTICS_KEY);
    return {
      ...base,
      ...saved,
      daily: saved.daily || {},
      monthly: saved.monthly || {},
      devices: { ...base.devices, ...(saved.devices || {}) },
      langs: { ...base.langs, ...(saved.langs || {}) },
      themes: { ...base.themes, ...(saved.themes || {}) },
      eventViews: saved.eventViews || {}
    };
  }

  function saveAnalyticsData() {
    saveJsonStorage(ANALYTICS_KEY, analyticsData);
  }

  function flushDwellTime() {
    if (!analyticsVisibleSince) return;
    const now = Date.now();
    const deltaMs = now - analyticsVisibleSince;
    if (deltaMs < 1000) return;

    const wholeSec = Math.floor(deltaMs / 1000);
    analyticsVisibleSince += wholeSec * 1000;
    analyticsSessionVisibleMs += wholeSec * 1000;

    const dayKey = getTodayKey();
    const monthKey = getCurrentMonthKey();

    if (!analyticsData.daily[dayKey]) analyticsData.daily[dayKey] = { visits: 0, dwellSeconds: 0 };
    if (!analyticsData.monthly[monthKey]) analyticsData.monthly[monthKey] = { visits: 0, dwellSeconds: 0 };

    analyticsData.totalDwellSeconds += wholeSec;
    analyticsData.daily[dayKey].dwellSeconds += wholeSec;
    analyticsData.monthly[monthKey].dwellSeconds += wholeSec;
    saveAnalyticsData();
  }

  function initAnalyticsTracking() {
    const dayKey = getTodayKey();
    const monthKey = getCurrentMonthKey();
    const isMobile = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || window.innerWidth < 768;

    if (!analyticsData.daily[dayKey]) analyticsData.daily[dayKey] = { visits: 0, dwellSeconds: 0 };
    if (!analyticsData.monthly[monthKey]) analyticsData.monthly[monthKey] = { visits: 0, dwellSeconds: 0 };

    analyticsData.totalVisits += 1;
    analyticsData.daily[dayKey].visits += 1;
    analyticsData.monthly[monthKey].visits += 1;
    analyticsData.devices[isMobile ? 'mobile' : 'desktop'] += 1;
    analyticsData.langs[currentLang === 'en' ? 'en' : 'ku'] += 1;
    analyticsData.themes[currentTheme === 'dark' ? 'dark' : 'light'] += 1;
    saveAnalyticsData();

    analyticsVisibleSince = document.visibilityState === 'visible' ? Date.now() : 0;

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        flushDwellTime();
        analyticsVisibleSince = 0;
      } else {
        analyticsVisibleSince = Date.now();
      }
    });

    window.addEventListener('pagehide', flushDwellTime);
    setInterval(() => {
      if (document.visibilityState === 'visible') {
        flushDwellTime();
      }
    }, 5000);
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.round(sec));
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function init() {
    setTheme(currentTheme);
    setLanguage(currentLang, false);
    initAnalyticsTracking();
    populateFilterDropdowns();
    renderStatistics();
    bindEvents();
    applyFiltersAndRender();
    updateHistoryUi();
    checkUrlHash();
  }

  function setTheme(theme) {
    currentTheme = theme;
    localStorage.setItem('foresight_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
  }

  function setLanguage(lang, rerender = true) {
    currentLang = lang;
    localStorage.setItem('foresight_lang', lang);
    document.documentElement.lang = lang;
    document.body.dir = lang === 'ku' ? 'rtl' : 'ltr';

    if (elements.langText) {
      elements.langText.textContent = lang === 'ku' ? 'EN' : 'کوردی';
    }

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (i18n[lang] && i18n[lang][key]) {
        el.innerHTML = i18n[lang][key];
      }
    });

    if (elements.searchInput) {
      elements.searchInput.placeholder = i18n[lang].searchPlaceholder;
    }

    if (rerender) {
      populateFilterDropdowns();
      applyFiltersAndRender();
      updateHistoryUi();
      if (activeModalEventId) openModal(activeModalEventId);
    }
  }

  function populateFilterDropdowns() {
    const events = getEvents();
    if (!events.length) return;
    const t = i18n[currentLang];

    const countriesMap = new Map();
    events.forEach(e => {
      const name = currentLang === 'ku' ? e.country_ku : e.country_en;
      const count = (countriesMap.get(e.country_en)?.count || 0) + 1;
      countriesMap.set(e.country_en, { name, count });
    });

    const prevCountry = elements.countrySelect.value || 'all';
    elements.countrySelect.innerHTML = `<option value="all">${t.filterCountryAll} · ${events.length}</option>`;
    Array.from(countriesMap.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .forEach(([key, val]) => {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = `${val.name} · ${val.count}`;
        elements.countrySelect.appendChild(opt);
      });
    elements.countrySelect.value = prevCountry;

    const monthCounts = new Map();
    events.forEach(e => {
      const k = getMonthYearKey(e.startDate);
      if (k) monthCounts.set(k, (monthCounts.get(k) || 0) + 1);
    });

    const prevMonth = elements.monthYearSelect.value || 'all';
    elements.monthYearSelect.innerHTML = `<option value="all">${t.filterDateAll}</option>`;

    const yearsMap = new Map();
    Array.from(monthCounts.keys())
      .sort()
      .forEach(k => {
        const year = k.split('-')[0];
        if (!yearsMap.has(year)) yearsMap.set(year, []);
        yearsMap.get(year).push(k);
      });

    yearsMap.forEach((keys, year) => {
      const group = document.createElement('optgroup');
      group.label = year;
      keys.forEach(k => {
        const count = monthCounts.get(k);
        const label = formatMonthYearLabel(k);
        const opt = document.createElement('option');
        opt.value = k;
        if (currentLang === 'ku') {
          opt.textContent = `\u2066${label}\u2069  ·  ${count} کۆنفرانس`;
        } else {
          opt.textContent = `${label}  ·  ${count} ${count === 1 ? 'event' : 'events'}`;
        }
        group.appendChild(opt);
      });
      elements.monthYearSelect.appendChild(group);
    });
    elements.monthYearSelect.value = prevMonth;
  }

  function renderStatistics() {
    const events = getEvents();
    if (!events.length) return;

    const total = events.length;
    const medical = events.filter(e => e.category === 'medical').length;
    const tech = events.filter(e => e.category === 'non-medical').length;
    const countries = new Set(events.map(e => e.country_en)).size;
    const upcoming = events.filter(e => !getEventStatus(e).isExpired).length;
    const expired = events.filter(e => getEventStatus(e).isExpired).length;
    const postedTotal = events.filter(e => isEventPosted(e)).length;
    const unpostedTotal = total - postedTotal;
    const suitableTotal = events.filter(e => isEventSuitable(e)).length;
    const unsuitableTotal = total - suitableTotal;

    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    setEl('statTotalNum', total);
    setEl('statMedNum', medical);
    setEl('statTechNum', tech);
    setEl('statCountriesNum', countries);

    setEl('badgeCountAll', total);
    setEl('badgeCountMed', medical);
    setEl('badgeCountTech', tech);
    setEl('badgeCountActive', upcoming);
    setEl('badgeCountExpired', expired);

    setEl('badgePostAll', total);
    setEl('badgePostPosted', postedTotal);
    setEl('badgePostUnposted', unpostedTotal);

    setEl('badgeSuitAll', total);
    setEl('badgeSuitSuitable', suitableTotal);
    setEl('badgeSuitUnsuitable', unsuitableTotal);
  }

  function updateActiveFilterIndicator() {
    if (!elements.activeFilterDot) return;
    const hasFilter = selectedCountry !== 'all' || selectedMonthYear !== 'all' || sortBy !== 'pdf-order' || postFilter !== 'all' || suitFilter !== 'all';
    elements.activeFilterDot.style.display = hasFilter ? 'block' : 'none';
  }

  function applyFiltersAndRender() {
    const events = getEvents();
    let list = [...events];

    if (activeTab === 'medical') {
      list = list.filter(e => e.category === 'medical');
    } else if (activeTab === 'non-medical') {
      list = list.filter(e => e.category === 'non-medical');
    } else if (activeTab === 'upcoming') {
      list = list.filter(e => !getEventStatus(e).isExpired);
    } else if (activeTab === 'expired') {
      list = list.filter(e => getEventStatus(e).isExpired);
    }

    if (postFilter === 'posted') {
      list = list.filter(e => isEventPosted(e));
    } else if (postFilter === 'unposted') {
      list = list.filter(e => !isEventPosted(e));
    }

    if (suitFilter === 'suitable') {
      list = list.filter(e => isEventSuitable(e));
    } else if (suitFilter === 'unsuitable') {
      list = list.filter(e => !isEventSuitable(e));
    }

    if (selectedCountry !== 'all') {
      list = list.filter(e => e.country_en === selectedCountry);
    }

    if (selectedMonthYear !== 'all') {
      list = list.filter(e => getMonthYearKey(e.startDate) === selectedMonthYear);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(e => {
        const fields = [
          e.title_ku, e.title_en, e.headline_ku, e.headline_en,
          e.field_ku, e.field_en, e.city_ku, e.city_en,
          e.country_ku, e.country_en, e.venue,
          e.overview_ku, e.overview_en,
          ...(e.audience_ku || []), ...(e.audience_en || [])
        ];
        return fields.some(f => (f || '').toLowerCase().includes(q));
      });
    }

    list.sort((a, b) => {
      if (activeTab !== 'expired') {
        const expDiff = (getEventStatus(a).isExpired ? 1 : 0) - (getEventStatus(b).isExpired ? 1 : 0);
        if (expDiff !== 0) return expDiff;
      }
      if (sortBy === 'pdf-order') {
        return (a.pdfPage || 999) - (b.pdfPage || 999);
      } else if (sortBy === 'date-asc') {
        return new Date(a.startDate) - new Date(b.startDate);
      } else if (sortBy === 'date-desc') {
        return new Date(b.startDate) - new Date(a.startDate);
      } else if (sortBy === 'title') {
        const tA = currentLang === 'ku' ? a.title_ku : a.title_en;
        const tB = currentLang === 'ku' ? b.title_ku : b.title_en;
        return tA.localeCompare(tB);
      }
      return 0;
    });

    updateActiveFilterIndicator();

    if (elements.resultsCount) elements.resultsCount.textContent = list.length;
    if (elements.resultsTotal) elements.resultsTotal.textContent = events.length;

    if (list.length === 0) {
      elements.eventsGrid.style.display = 'none';
      elements.tableWrapper.style.display = 'none';
      elements.emptyState.style.display = 'block';
      return;
    }

    elements.emptyState.style.display = 'none';

    if (viewMode === 'table') {
      elements.eventsGrid.style.display = 'none';
      elements.tableWrapper.style.display = 'block';
      renderIndexTable(list);
    } else {
      elements.tableWrapper.style.display = 'none';
      elements.eventsGrid.style.display = 'grid';
      renderCleanCards(list);
    }
  }

  function showDragDock() {
    if (elements.dragDropDock) {
      elements.dragDropDock.classList.add('visible');
      elements.dragDropDock.setAttribute('aria-hidden', 'false');
    }
  }

  function hideDragDock() {
    if (elements.dragDropDock) {
      elements.dragDropDock.classList.remove('visible');
      elements.dragDropDock.setAttribute('aria-hidden', 'true');
    }
    document.querySelectorAll('.drop-target.drag-over').forEach(el => el.classList.remove('drag-over'));
  }

  function renderCleanCards(events) {
    const t = i18n[currentLang];
    elements.eventsGrid.innerHTML = '';

    events.forEach(e => {
      const { isExpired } = getEventStatus(e);
      const posted = isEventPosted(e);
      const suitable = isEventSuitable(e);
      const country = currentLang === 'ku' ? e.country_ku : e.country_en;
      const city = currentLang === 'ku' ? e.city_ku : e.city_en;
      const title = currentLang === 'ku' ? e.title_ku : e.title_en;
      const headline = currentLang === 'ku' ? e.headline_ku : e.headline_en;
      const categoryLabel = e.category === 'medical' ? t.badgeMedical : t.badgeTech;
      const statusLabel = isExpired ? t.statusExpired : t.statusUpcoming;
      const statusClass = isExpired ? 'status-expired' : 'status-active';

      const bottomRibbons = [
        posted ? `<span class="card-ribbon is-posted">✓ ${t.statusPosted}</span>` : '',
        !suitable ? `<span class="card-ribbon is-unsuitable" title="${t.suitFilterUnsuitable}">⏱ ${t.suitBadgeUnsuitableShort}</span>` : ''
      ].filter(Boolean).join('');

      const card = document.createElement('article');
      card.className = `event-card ${isExpired ? 'is-expired' : ''}`;
      card.id = `card-${e.id}`;
      card.setAttribute('draggable', 'true');
      card.dataset.eventId = e.id;

      card.addEventListener('dragstart', (ev) => {
        draggedEventId = e.id;
        card.classList.add('is-dragging');
        if (ev.dataTransfer) {
          ev.dataTransfer.effectAllowed = 'move';
          ev.dataTransfer.setData('text/plain', e.id);
        }
        showDragDock();
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('is-dragging');
        hideDragDock();
      });

      card.innerHTML = `
        <div class="card-media open-modal-trigger" data-id="${e.id}">
          <img src="${e.image}" alt="${title}" loading="lazy" draggable="false" />
          <div class="card-media-badges">
            <span class="glass-badge cat">${categoryLabel}</span>
            <span class="glass-badge ${statusClass}">${statusLabel}</span>
          </div>
          ${bottomRibbons ? `<div class="card-media-bottom-badges">${bottomRibbons}</div>` : ''}
        </div>

        <div class="card-body">
          <div class="card-meta-line">
            <div class="card-location-pill">
              <img src="${e.flagImg}" alt="${country}" class="country-flag-img" loading="lazy" draggable="false" />
              <span>${country} — ${city}</span>
            </div>
            <span class="card-date-text">${e.dateText_en}</span>
          </div>

          <h3 class="card-title open-modal-trigger" data-id="${e.id}">${title}</h3>
          <p class="card-headline">${headline}</p>

          <div class="card-venue-line">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
              <circle cx="12" cy="10" r="3"></circle>
            </svg>
            <span>${e.venue}</span>
          </div>

          <div class="card-footer">
            <button class="btn-card-details open-modal-trigger" data-id="${e.id}">
              ${t.detailsBtn}
            </button>
            <a href="${e.officialUrl}" target="_blank" rel="noopener noreferrer" class="btn-card-official">
              <span>${t.officialSiteBtn}</span>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                <polyline points="15 3 21 3 21 9"></polyline>
                <line x1="10" y1="14" x2="21" y2="3"></line>
              </svg>
            </a>
          </div>
        </div>
      `;

      elements.eventsGrid.appendChild(card);
    });
  }

  function renderIndexTable(events) {
    const t = i18n[currentLang];
    const rowsHtml = events.map((e, idx) => {
      const { isExpired } = getEventStatus(e);
      const title = currentLang === 'ku' ? e.title_ku : e.title_en;
      const country = currentLang === 'ku' ? e.country_ku : e.country_en;
      const city = currentLang === 'ku' ? e.city_ku : e.city_en;
      const statusHtml = isExpired
        ? `<span class="table-status-badge expired">${t.statusExpired}</span>`
        : `<span class="table-status-badge active">${t.statusUpcoming}</span>`;

      return `
        <tr draggable="true" data-drag-row-id="${e.id}">
          <td><strong>${e.pdfPage || (idx + 1)}</strong></td>
          <td>
            <div style="font-weight: 700; color: var(--text-primary); cursor: pointer;" class="open-modal-trigger" data-id="${e.id}">${title}</div>
          </td>
          <td>
            <div class="table-flag-cell">
              <img src="${e.flagImg}" alt="${country}" class="country-flag-img" draggable="false" />
              <span>${country} — ${city}</span>
            </div>
          </td>
          <td dir="ltr" style="font-weight: 600; font-variant-numeric: tabular-nums;">${e.dateText_en}</td>
          <td>${statusHtml}</td>
          <td>${renderPostBadgeHtml(e)}</td>
          <td>${renderSuitabilityBadgeHtml(e, true)}</td>
          <td>
            <div style="display:flex; gap:0.4rem;">
              <a href="${e.officialUrl}" target="_blank" rel="noopener noreferrer" class="table-link-btn">
                ${t.officialSiteBtn}
              </a>
              <button class="btn-card-details open-modal-trigger" style="padding:0 0.65rem; height:30px; flex:none;" data-id="${e.id}">
                ${t.detailsBtn}
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    elements.tableWrapper.innerHTML = `
      <table class="pdf-index-table">
        <thead>
          <tr>
            <th>${t.tableColPage}</th>
            <th>${t.tableColName}</th>
            <th>${t.tableColLocation}</th>
            <th>${t.tableColDate}</th>
            <th>${t.tableColStatus}</th>
            <th>${t.tableColPosted}</th>
            <th>${t.tableColSuitability}</th>
            <th>${t.tableColLinks}</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    `;

    elements.tableWrapper.querySelectorAll('tr[data-drag-row-id]').forEach(row => {
      const id = row.getAttribute('data-drag-row-id');
      row.addEventListener('dragstart', (ev) => {
        draggedEventId = id;
        if (ev.dataTransfer) {
          ev.dataTransfer.effectAllowed = 'move';
          ev.dataTransfer.setData('text/plain', id);
        }
        showDragDock();
      });
      row.addEventListener('dragend', hideDragDock);
    });
  }

  function openModal(id) {
    const events = getEvents();
    const e = events.find(ev => ev.id === id);
    if (!e) return;

    analyticsData.eventViews[id] = (analyticsData.eventViews[id] || 0) + 1;
    analyticsData.totalEventOpens = (analyticsData.totalEventOpens || 0) + 1;
    saveAnalyticsData();

    activeModalEventId = id;
    window.location.hash = `event=${id}`;

    const t = i18n[currentLang];
    const { isExpired } = getEventStatus(e);
    const country = currentLang === 'ku' ? e.country_ku : e.country_en;
    const city = currentLang === 'ku' ? e.city_ku : e.city_en;
    const title = currentLang === 'ku' ? e.title_ku : e.title_en;
    const headline = currentLang === 'ku' ? e.headline_ku : e.headline_en;
    const overview = currentLang === 'ku' ? e.overview_ku : e.overview_en;
    const audience = currentLang === 'ku' ? e.audience_ku : e.audience_en;
    const foresightTitle = currentLang === 'ku' ? e.foresight_title_ku : e.foresight_title_en;
    const foresightText = currentLang === 'ku' ? e.foresight_ku : e.foresight_en;
    const statusLabel = isExpired ? t.statusExpired : t.statusUpcoming;

    const audienceBullets = (audience || []).map(item => `<li><span>${item}</span></li>`).join('');

    elements.modalContent.innerHTML = `
      <div class="modal-header">
        <div class="modal-header-tag" style="display:flex; align-items:center; gap:0.4rem; flex-wrap:wrap;">
          <span>${country} — ${city} ·</span>
          <span class="table-status-badge ${isExpired ? 'expired' : 'active'}">${statusLabel}</span>
          ${renderPostBadgeHtml(e)}
          ${renderSuitabilityBadgeHtml(e, false)}
        </div>
        <button class="modal-close-btn" id="modalCloseBtnInner" aria-label="Close">✕</button>
      </div>

      <div class="modal-body">
        <div class="modal-photo">
          <img src="${e.image}" alt="${title}" />
        </div>

        <div class="modal-titles">
          <div class="modal-sub">${title}</div>
          <h2>${headline}</h2>
        </div>

        <p class="modal-overview">${overview}</p>

        <div class="modal-meta-grid">
          <div class="modal-meta-col">
            <span class="modal-meta-label">${t.metaCountryCity}</span>
            <span class="modal-meta-val">${country} — ${city}</span>
          </div>
          <div class="modal-meta-col">
            <span class="modal-meta-label">${t.metaDate}</span>
            <span class="modal-meta-val" dir="ltr" style="text-align: start;">${e.dateText_en}</span>
          </div>
          <div class="modal-meta-col">
            <span class="modal-meta-label">${t.metaVenue}</span>
            <span class="modal-meta-val">${e.venue}</span>
          </div>
        </div>

        <div class="modal-audience-box">
          <div class="modal-audience-title">${t.audienceHeading}</div>
          <ul class="modal-audience-list">
            ${audienceBullets}
          </ul>
        </div>

        <div class="modal-foresight-box">
          <div class="modal-foresight-title">${foresightTitle}</div>
          <div class="modal-foresight-text">${foresightText}</div>
        </div>
      </div>

      <div class="modal-footer">
        <button class="btn-card-details" id="shareEventBtn">${t.shareBtn}</button>
        ${e.ticketUrl && e.ticketUrl !== e.officialUrl ? `
          <a href="${e.ticketUrl}" target="_blank" rel="noopener noreferrer" class="btn-card-details">
            ${t.ticketLinkBtn}
          </a>
        ` : ''}
        <a href="${e.officialUrl}" target="_blank" rel="noopener noreferrer" class="btn-card-official">
          <span>${t.officialSiteBtn}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
            <polyline points="15 3 21 3 21 9"></polyline>
            <line x1="10" y1="14" x2="21" y2="3"></line>
          </svg>
        </a>
      </div>
    `;

    elements.modalOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';

    const closeBtn = document.getElementById('modalCloseBtnInner');
    if (closeBtn) closeBtn.addEventListener('click', closeModal);

    const shareBtn = document.getElementById('shareEventBtn');
    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        const url = window.location.origin + window.location.pathname + `#event=${e.id}`;
        if (navigator.clipboard) {
          navigator.clipboard.writeText(url).then(() => showToast(t.copiedNotice));
        } else {
          showToast(t.copiedNotice);
        }
      });
    }
  }

  function openAnalyticsModal() {
    if (!elements.analyticsModalOverlay) return;
    flushDwellTime();
    analyticsResetArmed = false;
    if (elements.analyticsResetBtn) {
      elements.analyticsResetBtn.textContent = i18n[currentLang].analyticsReset;
    }
    renderAnalyticsDashboard();
    elements.analyticsModalOverlay.classList.add('active');
    document.body.style.overflow = 'hidden';

    if (analyticsTickerId) clearInterval(analyticsTickerId);
    analyticsTickerId = setInterval(() => {
      const liveEl = document.getElementById('analyticsLiveSessionVal');
      if (liveEl) {
        const extraSec = analyticsVisibleSince ? Math.floor((Date.now() - analyticsVisibleSince) / 1000) : 0;
        const curSec = Math.floor(analyticsSessionVisibleMs / 1000) + extraSec;
        liveEl.textContent = formatDuration(curSec);
      }
    }, 1000);
  }

  function closeAnalyticsModal() {
    if (!elements.analyticsModalOverlay) return;
    elements.analyticsModalOverlay.classList.remove('active');
    document.body.style.overflow = '';
    if (analyticsTickerId) {
      clearInterval(analyticsTickerId);
      analyticsTickerId = null;
    }
  }

  function renderAnalyticsDashboard() {
    if (!elements.analyticsModalBody) return;
    const t = i18n[currentLang];
    const events = getEvents();
    const dayKey = getTodayKey();
    const monthKey = getCurrentMonthKey();

    const todayVisits = analyticsData.daily[dayKey]?.visits || 0;
    const monthVisits = analyticsData.monthly[monthKey]?.visits || 0;
    const totalVisits = analyticsData.totalVisits || 0;

    const avgDwellSec = totalVisits > 0 ? Math.round((analyticsData.totalDwellSeconds || 0) / totalVisits) : 0;
    const extraSec = analyticsVisibleSince ? Math.floor((Date.now() - analyticsVisibleSince) / 1000) : 0;
    const currentSessionSec = Math.floor(analyticsSessionVisibleMs / 1000) + extraSec;

    const totalOpens = analyticsData.totalEventOpens || 0;
    const uniqueViewed = Object.keys(analyticsData.eventViews || {}).filter(k => analyticsData.eventViews[k] > 0).length;

    const series = [];
    const now = new Date();
    if (analyticsChartPeriod === 'daily') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const label = `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`;
        const val = analyticsData.daily[k]?.visits || 0;
        const dwell = analyticsData.daily[k]?.dwellSeconds || 0;
        series.push({ label, val, dwell });
      }
    } else {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = formatMonthYearLabel(k).slice(0, 3) + ' ' + String(d.getFullYear()).slice(2);
        const val = analyticsData.monthly[k]?.visits || 0;
        const dwell = analyticsData.monthly[k]?.dwellSeconds || 0;
        series.push({ label, val, dwell });
      }
    }

    const maxChartVal = Math.max(1, ...series.map(item => item.val));
    const barsHtml = series.map(item => {
      const pct = Math.max(item.val > 0 ? 12 : 4, Math.round((item.val / maxChartVal) * 100));
      return `
        <div class="chart-bar-col" title="${item.label}: ${item.val} ${t.visitsWord} · ${formatDuration(item.dwell)}">
          <span class="chart-bar-num">${item.val}</span>
          <div class="chart-bar-track">
            <div class="chart-bar-fill" style="height: ${pct}%"></div>
          </div>
          <span class="chart-bar-label">${item.label}</span>
        </div>
      `;
    }).join('');

    const devTotal = Math.max(1, (analyticsData.devices.mobile || 0) + (analyticsData.devices.desktop || 0));
    const mobilePct = Math.round(((analyticsData.devices.mobile || 0) / devTotal) * 100);
    const desktopPct = 100 - mobilePct;

    const langTotal = Math.max(1, (analyticsData.langs.ku || 0) + (analyticsData.langs.en || 0));
    const kuPct = Math.round(((analyticsData.langs.ku || 0) / langTotal) * 100);
    const enPct = 100 - kuPct;

    const topEvents = Object.entries(analyticsData.eventViews || {})
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([id, count]) => {
        const ev = events.find(x => x.id === id);
        if (!ev) return '';
        const name = currentLang === 'ku' ? ev.title_ku : ev.title_en;
        return `
          <div class="top-event-row">
            <div class="top-event-left">
              <img src="${ev.flagImg}" alt="" class="country-flag-img" />
              <span class="top-event-name">${name}</span>
            </div>
            <span class="top-event-count">${count} ${t.viewsWord}</span>
          </div>
        `;
      })
      .filter(Boolean)
      .join('');

    const totalEvents = events.length || 1;
    const postedCount = events.filter(e => isEventPosted(e)).length;
    const suitableCount = events.filter(e => isEventSuitable(e)).length;
    const medCount = events.filter(e => e.category === 'medical').length;
    const postedPct = Math.round((postedCount / totalEvents) * 100);
    const suitablePct = Math.round((suitableCount / totalEvents) * 100);
    const medPct = Math.round((medCount / totalEvents) * 100);

    elements.analyticsModalBody.innerHTML = `
      <div class="analytics-notice">
        <svg class="analytics-notice-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="16" x2="12" y2="12"></line>
          <line x1="12" y1="8" x2="12.01" y2="8"></line>
        </svg>
        <span>${t.analyticsNoticeText}</span>
      </div>

      <div class="analytics-kpi-grid">
        <div class="analytics-kpi-card">
          <span class="kpi-label">${t.kpiToday}</span>
          <span class="kpi-value">${todayVisits}</span>
          <span class="kpi-sub" dir="ltr">${dayKey}</span>
        </div>
        <div class="analytics-kpi-card">
          <span class="kpi-label">${t.kpiMonth}</span>
          <span class="kpi-value">${monthVisits}</span>
          <span class="kpi-sub">${t.kpiTotalSub} ${totalVisits}</span>
        </div>
        <div class="analytics-kpi-card">
          <span class="kpi-label">${t.kpiDwell}</span>
          <span class="kpi-value">${formatDuration(avgDwellSec)}</span>
          <span class="kpi-sub">${t.kpiLiveSession} <span id="analyticsLiveSessionVal" dir="ltr">${formatDuration(currentSessionSec)}</span></span>
        </div>
        <div class="analytics-kpi-card">
          <span class="kpi-label">${t.kpiOpens}</span>
          <span class="kpi-value">${totalOpens}</span>
          <span class="kpi-sub">${uniqueViewed} / ${events.length} ${t.kpiUniqueConfs}</span>
        </div>
      </div>

      <div class="analytics-main-grid">
        <div class="analytics-panel">
          <div class="panel-header">
            <h3 class="panel-title">${t.chartTitle}</h3>
            <div class="chart-period-tabs" id="analyticsChartTabs">
              <button type="button" class="chart-tab-btn ${analyticsChartPeriod === 'daily' ? 'active' : ''}" data-chart-period="daily">${t.chartDaily}</button>
              <button type="button" class="chart-tab-btn ${analyticsChartPeriod === 'monthly' ? 'active' : ''}" data-chart-period="monthly">${t.chartMonthly}</button>
            </div>
          </div>
          <div class="analytics-bar-chart" style="grid-template-columns: repeat(${series.length}, minmax(0, 1fr));">
            ${barsHtml}
          </div>
        </div>

        <div class="analytics-panel">
          <div class="panel-header">
            <h3 class="panel-title">${t.panelDemographics}</h3>
          </div>

          <div class="gender-status-box">
            <div class="gender-status-top">
              <strong style="font-size:0.84rem;">${t.genderHeading}</strong>
              <span class="gender-badge-unlinked">${t.genderUnlinked}</span>
            </div>
            <div class="gender-pair-row">
              <div class="gender-pill-box"><span>${t.genderMale}</span><span>—</span></div>
              <div class="gender-pill-box"><span>${t.genderFemale}</span><span>—</span></div>
            </div>
            <div class="gender-note">${t.genderNote}</div>
          </div>

          <div class="metric-bars-list">
            <div class="metric-bar-item">
              <div class="metric-bar-head"><span>${t.deviceMobile}</span><span class="metric-bar-val">${mobilePct}% (${analyticsData.devices.mobile || 0})</span></div>
              <div class="metric-bar-rail"><div class="metric-bar-progress" style="width:${mobilePct}%"></div></div>
            </div>
            <div class="metric-bar-item">
              <div class="metric-bar-head"><span>${t.deviceDesktop}</span><span class="metric-bar-val">${desktopPct}% (${analyticsData.devices.desktop || 0})</span></div>
              <div class="metric-bar-rail"><div class="metric-bar-progress" style="width:${desktopPct}%"></div></div>
            </div>
            <div class="metric-bar-item">
              <div class="metric-bar-head"><span>${t.langKuLabel} / ${t.langEnLabel}</span><span class="metric-bar-val">${kuPct}% / ${enPct}%</span></div>
              <div class="metric-bar-rail"><div class="metric-bar-progress is-green" style="width:${kuPct}%"></div></div>
            </div>
          </div>
        </div>
      </div>

      <div class="analytics-bottom-grid">
        <div class="analytics-panel">
          <div class="panel-header">
            <h3 class="panel-title">${t.panelTopEvents}</h3>
          </div>
          <div class="top-events-list">
            ${topEvents || `<p style="font-size:0.83rem; color:var(--text-muted);">${t.noViewsYet}</p>`}
          </div>
        </div>

        <div class="analytics-panel">
          <div class="panel-header">
            <h3 class="panel-title">${t.panelCatalog}</h3>
          </div>
          <div class="metric-bars-list">
            <div class="metric-bar-item">
              <div class="metric-bar-head"><span>${t.postFilterPosted}</span><span class="metric-bar-val">${postedCount} / ${events.length} (${postedPct}%)</span></div>
              <div class="metric-bar-rail"><div class="metric-bar-progress is-green" style="width:${postedPct}%"></div></div>
            </div>
            <div class="metric-bar-item">
              <div class="metric-bar-head"><span>${t.suitFilterSuitable}</span><span class="metric-bar-val">${suitableCount} / ${events.length} (${suitablePct}%)</span></div>
              <div class="metric-bar-rail"><div class="metric-bar-progress" style="width:${suitablePct}%"></div></div>
            </div>
            <div class="metric-bar-item">
              <div class="metric-bar-head"><span>${t.badgeMedical} / ${t.badgeTech}</span><span class="metric-bar-val">${medCount} / ${events.length - medCount}</span></div>
              <div class="metric-bar-rail"><div class="metric-bar-progress is-amber" style="width:${medPct}%"></div></div>
            </div>
          </div>
        </div>
      </div>
    `;

    const tabsContainer = document.getElementById('analyticsChartTabs');
    if (tabsContainer) {
      tabsContainer.addEventListener('click', (ev) => {
        const btn = ev.target.closest('.chart-tab-btn[data-chart-period]');
        if (!btn) return;
        analyticsChartPeriod = btn.getAttribute('data-chart-period');
        renderAnalyticsDashboard();
      });
    }
  }

  function closeModal() {
    elements.modalOverlay.classList.remove('active');
    document.body.style.overflow = '';
    activeModalEventId = null;
    history.replaceState(null, null, ' ');
  }

  let toastTimeoutId = null;
  function showToast(msg) {
    if (!elements.toast) return;
    if (toastTimeoutId) clearTimeout(toastTimeoutId);
    elements.toast.textContent = msg;
    elements.toast.classList.add('show');
    toastTimeoutId = setTimeout(() => elements.toast.classList.remove('show'), 2500);
  }

  function checkUrlHash() {
    const hash = window.location.hash;
    if (hash && hash.startsWith('#event=')) {
      const id = hash.replace('#event=', '');
      setTimeout(() => openModal(id), 200);
    }
  }

  function isTypingInField(target) {
    if (!target) return false;
    const tag = (target.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
  }

  function bindEvents() {
    if (elements.themeBtn) {
      elements.themeBtn.addEventListener('click', () => {
        setTheme(currentTheme === 'light' ? 'dark' : 'light');
      });
    }

    if (elements.langBtn) {
      elements.langBtn.addEventListener('click', () => {
        setLanguage(currentLang === 'ku' ? 'en' : 'ku');
        if (elements.analyticsModalOverlay && elements.analyticsModalOverlay.classList.contains('active')) {
          renderAnalyticsDashboard();
        }
      });
    }

    if (elements.brandLogoTrigger) {
      let lastLogoTap = 0;
      const triggerAnalyticsCheck = (e) => {
        e.preventDefault();
        e.stopPropagation();
        requireUnlockFor({ type: 'open-analytics' });
      };

      elements.brandLogoTrigger.addEventListener('dblclick', triggerAnalyticsCheck);
      elements.brandLogoTrigger.addEventListener('touchend', (e) => {
        const now = Date.now();
        if (now - lastLogoTap > 0 && now - lastLogoTap < 340) {
          lastLogoTap = 0;
          triggerAnalyticsCheck(e);
        } else {
          lastLogoTap = now;
        }
      });
    }

    if (elements.analyticsCloseBtn) elements.analyticsCloseBtn.addEventListener('click', closeAnalyticsModal);
    if (elements.analyticsCloseFooterBtn) elements.analyticsCloseFooterBtn.addEventListener('click', closeAnalyticsModal);
    if (elements.analyticsModalOverlay) {
      elements.analyticsModalOverlay.addEventListener('click', (e) => {
        if (e.target === elements.analyticsModalOverlay) closeAnalyticsModal();
      });
    }
    if (elements.analyticsResetBtn) {
      elements.analyticsResetBtn.addEventListener('click', () => {
        const t = i18n[currentLang];
        if (!analyticsResetArmed) {
          analyticsResetArmed = true;
          elements.analyticsResetBtn.textContent = t.analyticsResetConfirm;
          return;
        }
        analyticsResetArmed = false;
        analyticsData = createEmptyAnalytics();
        saveAnalyticsData();
        analyticsSessionVisibleMs = 0;
        analyticsVisibleSince = Date.now();
        elements.analyticsResetBtn.textContent = t.analyticsReset;
        renderAnalyticsDashboard();
        showToast(t.analyticsResetDone);
      });
    }

    if (elements.undoBtn) {
      elements.undoBtn.addEventListener('click', performUndo);
    }

    if (elements.redoBtn) {
      elements.redoBtn.addEventListener('click', performRedo);
    }

    if (elements.filterToggleBtn && elements.advancedFiltersRow) {
      elements.filterToggleBtn.addEventListener('click', () => {
        const isOpen = elements.advancedFiltersRow.classList.toggle('mobile-open');
        elements.filterToggleBtn.classList.toggle('is-open', isOpen);
        elements.filterToggleBtn.setAttribute('aria-expanded', isOpen);
      });
    }

    if (elements.searchInput) {
      elements.searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        applyFiltersAndRender();
      });
    }

    if (elements.viewModeGroup) {
      elements.viewModeGroup.addEventListener('click', (e) => {
        const btn = e.target.closest('.view-mode-btn');
        if (!btn) return;
        document.querySelectorAll('.view-mode-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        viewMode = btn.getAttribute('data-view');
        applyFiltersAndRender();
      });
    }

    if (elements.pillsContainer) {
      elements.pillsContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.pill-btn');
        if (!btn) return;
        document.querySelectorAll('.pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeTab = btn.getAttribute('data-tab');
        applyFiltersAndRender();
      });
    }

    if (elements.postFilterGroup) {
      elements.postFilterGroup.addEventListener('click', (e) => {
        const btn = e.target.closest('.post-seg-btn');
        if (!btn) return;
        elements.postFilterGroup.querySelectorAll('.post-seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        postFilter = btn.getAttribute('data-post-filter') || 'all';
        applyFiltersAndRender();
      });
    }

    if (elements.suitabilityFilterGroup) {
      elements.suitabilityFilterGroup.addEventListener('click', (e) => {
        const btn = e.target.closest('.post-seg-btn');
        if (!btn) return;
        elements.suitabilityFilterGroup.querySelectorAll('.post-seg-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        suitFilter = btn.getAttribute('data-suit-filter') || 'all';
        applyFiltersAndRender();
      });
    }

    if (elements.pinForm) {
      elements.pinForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const entered = (elements.pinInput ? elements.pinInput.value : '').trim();
        let encoded = '';
        try {
          encoded = btoa(entered);
        } catch (err) {
          encoded = '';
        }
        if (encoded === PIN_B64) {
          const actionToRun = pendingPinAction;
          isAdminUnlocked = true;
          closePinModal();
          if (actionToRun) {
            executePinAction(actionToRun);
          } else {
            showToast(i18n[currentLang].unlockedToast);
          }
        } else {
          if (elements.pinError) elements.pinError.style.display = 'block';
          if (elements.pinDialog) {
            elements.pinDialog.classList.remove('shake');
            void elements.pinDialog.offsetWidth;
            elements.pinDialog.classList.add('shake');
          }
          if (elements.pinInput) {
            elements.pinInput.focus();
            elements.pinInput.select();
          }
        }
      });
    }

    if (elements.pinCloseBtn) elements.pinCloseBtn.addEventListener('click', closePinModal);
    if (elements.pinCancelBtn) elements.pinCancelBtn.addEventListener('click', closePinModal);
    if (elements.pinModalOverlay) {
      elements.pinModalOverlay.addEventListener('click', (e) => {
        if (e.target === elements.pinModalOverlay) closePinModal();
      });
    }

    document.querySelectorAll('.drop-target[data-drop-field]').forEach(zone => {
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        zone.classList.add('drag-over');
      });
      zone.addEventListener('dragenter', (e) => {
        e.preventDefault();
        zone.classList.add('drag-over');
      });
      zone.addEventListener('dragleave', () => {
        zone.classList.remove('drag-over');
      });
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        hideDragDock();
        const transferredId = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
        const dropId = transferredId || draggedEventId;
        draggedEventId = null;
        if (!dropId) return;
        const field = zone.getAttribute('data-drop-field');
        const targetVal = zone.getAttribute('data-drop-value') === 'true';
        if (field === 'posted' || field === 'suitable') {
          requireUnlockFor({ type: 'set-field', id: dropId, field, value: targetVal });
        }
      });
    });

    if (elements.countrySelect) {
      elements.countrySelect.addEventListener('change', (e) => {
        selectedCountry = e.target.value;
        applyFiltersAndRender();
      });
    }

    if (elements.monthYearSelect) {
      elements.monthYearSelect.addEventListener('change', (e) => {
        selectedMonthYear = e.target.value;
        applyFiltersAndRender();
      });
    }

    if (elements.sortSelect) {
      elements.sortSelect.addEventListener('change', (e) => {
        sortBy = e.target.value;
        applyFiltersAndRender();
      });
    }

    if (elements.resetBtn) {
      elements.resetBtn.addEventListener('click', () => {
        activeTab = 'all';
        postFilter = 'all';
        suitFilter = 'all';
        selectedCountry = 'all';
        selectedMonthYear = 'all';
        sortBy = 'pdf-order';
        searchQuery = '';
        if (elements.searchInput) elements.searchInput.value = '';
        if (elements.countrySelect) elements.countrySelect.value = 'all';
        if (elements.monthYearSelect) elements.monthYearSelect.value = 'all';
        if (elements.sortSelect) elements.sortSelect.value = 'pdf-order';
        document.querySelectorAll('.pill-btn').forEach(b => {
          b.classList.toggle('active', b.getAttribute('data-tab') === 'all');
        });
        if (elements.postFilterGroup) {
          elements.postFilterGroup.querySelectorAll('.post-seg-btn').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-post-filter') === 'all');
          });
        }
        if (elements.suitabilityFilterGroup) {
          elements.suitabilityFilterGroup.querySelectorAll('.post-seg-btn').forEach(b => {
            b.classList.toggle('active', b.getAttribute('data-suit-filter') === 'all');
          });
        }
        applyFiltersAndRender();
      });
    }

    document.addEventListener('click', (e) => {
      const trigger = e.target.closest('.open-modal-trigger[data-id]');
      if (trigger) {
        openModal(trigger.getAttribute('data-id'));
      }
    });

    if (elements.modalOverlay) {
      elements.modalOverlay.addEventListener('click', (e) => {
        if (e.target === elements.modalOverlay) closeModal();
      });
    }

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (elements.pinModalOverlay && elements.pinModalOverlay.classList.contains('active')) {
          closePinModal();
        } else if (elements.analyticsModalOverlay && elements.analyticsModalOverlay.classList.contains('active')) {
          closeAnalyticsModal();
        } else if (elements.modalOverlay.classList.contains('active')) {
          closeModal();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey && !isTypingInField(e.target)) {
        const lowerKey = (e.key || '').toLowerCase();
        const isZ = e.code === 'KeyZ' || lowerKey === 'z';
        const isY = e.code === 'KeyY' || lowerKey === 'y';

        if (isZ && !e.shiftKey) {
          if (isAdminUnlocked && isHistoryActive() && undoStack.length > 0) {
            e.preventDefault();
            performUndo();
          }
        } else if (isY || (isZ && e.shiftKey)) {
          if (isAdminUnlocked && isHistoryActive() && redoStack.length > 0) {
            e.preventDefault();
            performRedo();
          }
        }
      }
    });

    window.addEventListener('scroll', () => {
      if (window.scrollY > 400) {
        elements.backToTop.classList.add('visible');
      } else {
        elements.backToTop.classList.remove('visible');
      }
    });

    if (elements.backToTop) {
      elements.backToTop.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
