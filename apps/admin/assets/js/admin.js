const config = window.PRJ008_ADMIN_CONFIG || {};
const apiBaseUrl = config.apiBaseUrl || 'http://localhost:8001';
const tokenKey = 'prj008AdminToken';
let apiReadyAfterLogin = false;
const shiftPageSize = 20;

const $ = id => document.getElementById(id);

const loginView = $('login-view');
const dashboardView = $('dashboard-view');
// The task dialog is declared inside the Tasks section for markup locality, but
// it must live outside that hidden section to be usable from Project details.
// A hidden ancestor otherwise keeps showModal() from rendering the dialog.
const taskDialog = $('task-dialog');
if (taskDialog) dashboardView.append(taskDialog);
const loginForm = $('login-form');
const emailInput = $('admin-email');
const passwordInput = $('admin-password');
const loginStatus = $('login-status');
const loginSubmit = $('login-submit');
const logoutButton = $('logout-button');
const refreshStatusButton = $('refresh-status');
const apiStatusValue = $('api-status-value');
const apiStatusDetail = $('api-status-detail');
const blogCountValue = $('blog-count-value');
const blogCountDetail = $('blog-count-detail');
const leadCountValue = $('lead-count-value');
const leadCountDetail = $('lead-count-detail');
const siteCountValue = $('site-count-value');
const siteCountDetail = $('site-count-detail');
const apiBaseUrlValue = $('api-base-url');
const globalSearchTrigger = $('global-search-trigger');
const globalSearchDialog = $('global-search-dialog');
const globalSearchClose = $('global-search-close');
const globalSearchInput = $('global-search-input');
const globalSearchResults = $('global-search-results');
const globalSearchStatus = $('global-search-status');
const sections = [...document.querySelectorAll('[data-section]')];
const navItems = [...document.querySelectorAll('.nav-item')];
const stockTabs = [...document.querySelectorAll('[data-stock-tab]')];
const stockPanels = [...document.querySelectorAll('[data-stock-panel]')];
const portfolioTabs = [...document.querySelectorAll('[data-portfolio-tab]')];
const portfolioPanels = [...document.querySelectorAll('[data-portfolio-panel]')];
const projectList = $('portfolio-project-list');
const projectEditor = $('portfolio-project-editor');
const projectsJsonField = $('portfolio-projects-json-field');
const projectsJsonToggle = $('portfolio-toggle-json');
const portfolioDirtyStatus = $('portfolio-dirty-status');
const portfolioPreview = $('portfolio-preview');
const shiftForm = $('shift-form');
const shiftAddressInput = $('shift-address');
const shiftAddressSuggestions = $('shift-address-suggestions');
const shiftFilter = $('shift-filter');
const shiftTaxRate = $('shift-tax-rate');
const shiftSearch = $('shift-search');
const shiftSort = $('shift-sort');
const shiftPaymentFilter = $('shift-payment-filter');
const shiftViewTabs = [...document.querySelectorAll('[data-shift-view]')];
const shiftViewPanels = [...document.querySelectorAll('[data-shift-view-panel]')];
const moneyPeriodFilter = $('money-period-filter');
const moneyCurrencyFilter = $('money-currency-filter');
const moneyTransactionSearchInput = $('money-transaction-search');
const moneyTransactionTypeFilter = $('money-transaction-type-filter');
const moneyTransactionWalletFilter = $('money-transaction-wallet-filter');
const moneyTransactionCategoryFilter = $('money-transaction-category-filter');
const moneyTransactionSort = $('money-transaction-sort');
const moneyTransactionReset = $('money-transaction-reset');
const moneyTransactionCount = $('money-transaction-count');
const portfolioDraftKey = 'prj008PortfolioDraft';
const portfolioVersionsKey = 'prj008PortfolioVersions';

let blogPosts = [];
let stockState = { portfolio: null, journals: {}, auditLogs: [] };
let portfolioContent = null;
let portfolioProjects = [];
let selectedProjectIndex = 0;
let serviceLeads = [];
let leadActivities = {};
let selectedLeadId = null;
let siteChecks = {};
let blogImageUploadTarget = 'cover';
let cleaningShifts = [];
let weeklyPayments = [];
let shiftAddressResults = [];
let shiftAddressSearchTimer = null;
let shiftAddressSearchController = null;
let shiftsLoaded = false;
let shiftCurrentPage = 1;
let shiftSearchTimer = null;
let shiftActiveView = 'payroll';
let payrollStatusFilter = 'needs_attention';
let payrollExpanded = false;
let expandedPayrollWeek = null;
let taskState = { tasks: [], fields: [], loaded: false, filter: 'today', view: 'table', returnProjectId: null };
let taskMemberIds = new Set();
let projectMemberIds = new Set();
let companyMemberIds = new Set();
let draggedTaskId = null;
let peopleState = { people: [], fields: [], selectedId: null, loaded: false, pageBlocks: [], pageSaveTimer: null, pagePreview: false };
let companyState = { companies: [], fields: [], selectedId: null, loaded: false };
let projectState = { projects: [], fields: [], selectedId: null, loaded: false };
let businessState = { activeView: 'overview', loaded: false };
let moneyState = { wallets: [], categories: [], transactions: [], loans: [], loaded: false };
const moneyExpandedCategories = new Set();
let moneyPendingCleaningPaymentId = null;
let moneyActiveView = 'overview';
let moneyPeriod = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
let moneyCategorySearch = '';
let moneyTransactionSearch = '';
let moneyTransactionType = 'all';
let moneyTransactionWallet = 'all';
let moneyTransactionCategory = 'all';
let moneyTransactionSortOrder = 'date_desc';
let moneyTransactionPage = 1;
let globalSearchIndex = [];
let globalSearchLoaded = false;
let globalSearchLoading = null;
let globalSearchActiveIndex = 0;
const foodState = { loaded: false, ingredients: [], recipes: [], pantry: new Set(), activeTab: 'recipes' };

const leadStatuses = ['new', 'contacted', 'proposal_sent', 'booked', 'closed'];
const jobStages = ['awaiting_files', 'editing', 'review', 'revision', 'delivered', 'paid'];
const publicBaseUrl = new URL('../../', window.location.href);

const fallbackSiteRegistry = [
  {
    name: 'Root redirect',
    category: 'redirect',
    visibility: 'public',
    route: '/',
    owner: 'Portfolio',
    description: 'Redirects visitors to the personal portfolio home.',
    url: publicBaseUrl.href,
  },
  {
    name: 'Portfolio home',
    category: 'portfolio',
    visibility: 'public',
    route: '/apps/personal-site/',
    owner: 'Portfolio CMS',
    description: 'Main public profile, product studio positioning, and selected work.',
    url: publicUrl('/apps/personal-site/'),
  },
  {
    name: 'Notes',
    category: 'portfolio',
    visibility: 'public',
    route: '/apps/personal-site/blog.html',
    owner: 'Blog CMS',
    description: 'Public learning notes and database-backed posts.',
    url: publicUrl('/apps/personal-site/blog.html'),
  },
  {
    name: 'Investment Dashboard case study',
    category: 'case-study',
    visibility: 'public',
    route: '/apps/personal-site/case-studies/investment-dashboard.html',
    owner: 'Portfolio CMS',
    description: 'Case study for the stocks dashboard product demo.',
    url: publicUrl('/apps/personal-site/case-studies/investment-dashboard.html'),
  },
  {
    name: 'Fame Lux Nails case study',
    category: 'case-study',
    visibility: 'public',
    route: '/apps/personal-site/case-studies/fame-lux-nails.html',
    owner: 'Portfolio CMS',
    description: 'Case study for the service landing-page demo.',
    url: publicUrl('/apps/personal-site/case-studies/fame-lux-nails.html'),
  },
  {
    name: 'Personal AI Agent case study',
    category: 'case-study',
    visibility: 'public',
    route: '/apps/personal-site/case-studies/personal-ai-agent.html',
    owner: 'Portfolio CMS',
    description: 'Case study for the AI assistant workflow.',
    url: publicUrl('/apps/personal-site/case-studies/personal-ai-agent.html'),
  },
  {
    name: 'Service Business Kit case study',
    category: 'case-study',
    visibility: 'public',
    route: '/apps/personal-site/case-studies/service-business-kit.html',
    owner: 'Portfolio CMS',
    description: 'Case study for reusable booking-ready service websites.',
    url: publicUrl('/apps/personal-site/case-studies/service-business-kit.html'),
  },
  {
    name: 'Photography Studio case study',
    category: 'case-study',
    visibility: 'public',
    route: '/apps/personal-site/case-studies/photography-studio.html',
    owner: 'Portfolio CMS',
    description: 'Case study for wedding, baby, and maternity studio positioning.',
    url: publicUrl('/apps/personal-site/case-studies/photography-studio.html'),
  },
  {
    name: 'Wedding Planner case study',
    category: 'case-study',
    visibility: 'public',
    route: '/apps/personal-site/case-studies/wedding-planner.html',
    owner: 'Portfolio CMS',
    description: 'Case study for inquiry and proposal planning workflow.',
    url: publicUrl('/apps/personal-site/case-studies/wedding-planner.html'),
  },
  {
    name: 'Photoshop Retouching',
    category: 'redirect',
    visibility: 'public',
    route: '/apps/photoshop-retouching/',
    owner: 'Robin Retouch Studio',
    description: 'Market selector redirect for Photoshop service pages.',
    url: publicUrl('/apps/photoshop-retouching/'),
  },
  {
    name: 'Photoshop Vietnam',
    category: 'service',
    visibility: 'public',
    route: '/apps/photoshop-retouching/vi/',
    owner: 'Robin Retouch Studio',
    description: 'Vietnamese Photoshop quote page with VND pricing.',
    url: publicUrl('/apps/photoshop-retouching/vi/'),
  },
  {
    name: 'Photoshop Australia',
    category: 'service',
    visibility: 'public',
    route: '/apps/photoshop-retouching/au/',
    owner: 'Robin Retouch Studio',
    description: 'English Photoshop quote page with AUD pricing.',
    url: publicUrl('/apps/photoshop-retouching/au/'),
  },
  {
    name: 'Service Business Kit',
    category: 'service',
    visibility: 'public',
    route: '/apps/service-business-kit/',
    owner: 'Service demos',
    description: 'Reusable service-business landing page and inquiry pattern.',
    url: publicUrl('/apps/service-business-kit/'),
  },
  {
    name: 'Photography Studio Demo',
    category: 'service',
    visibility: 'public',
    route: '/apps/photography-studio-demo/',
    owner: 'Service demos',
    description: 'Photography studio demo for wedding, baby, and maternity clients.',
    url: publicUrl('/apps/photography-studio-demo/'),
  },
  {
    name: 'Wedding Planner Demo',
    category: 'service',
    visibility: 'public',
    route: '/apps/wedding-planner-demo/',
    owner: 'Service demos',
    description: 'Wedding planning inquiry and proposal demo.',
    url: publicUrl('/apps/wedding-planner-demo/'),
  },
  {
    name: 'Nail Landing Page',
    category: 'demo',
    visibility: 'public',
    route: '/apps/nail-landing-page/',
    owner: 'Service demos',
    description: 'Fame Lux Nails landing-page demo.',
    url: publicUrl('/apps/nail-landing-page/'),
  },
  {
    name: 'Stocks dashboard',
    category: 'admin',
    visibility: 'private',
    route: '/apps/stocks-app/',
    owner: 'Stocks operations',
    description: 'Private stock dashboard opened from the Admin Console with the admin session token.',
    url: publicUrl('/apps/stocks-app/'),
  },
  {
    name: 'Stocks journal',
    category: 'admin',
    visibility: 'private',
    route: '/apps/stocks-app/journal.html',
    owner: 'Stocks operations',
    description: 'Private stock journal opened from the Admin Console with the admin session token.',
    url: publicUrl('/apps/stocks-app/journal.html'),
  },
  {
    name: 'Stocks portfolio',
    category: 'admin',
    visibility: 'private',
    route: '/apps/stocks-app/portfolio.html',
    owner: 'Stocks operations',
    description: 'Private stock portfolio opened from the Admin Console with the admin session token.',
    url: publicUrl('/apps/stocks-app/portfolio.html'),
  },
  {
    name: 'Admin Console',
    category: 'admin',
    visibility: 'private',
    route: '/apps/admin/',
    owner: 'Admin',
    description: 'Private operator surface for content, leads, stocks, and site structure.',
    url: publicUrl('/apps/admin/'),
  },
  {
    name: 'API health',
    category: 'api',
    visibility: 'system',
    route: '/health',
    owner: 'FastAPI',
    description: 'Render backend health endpoint.',
    url: `${apiBaseUrl}/health`,
    method: 'GET',
  },
  {
    name: 'OpenAPI schema',
    category: 'api',
    visibility: 'system',
    route: '/openapi.json',
    owner: 'FastAPI',
    description: 'Machine-readable API contract.',
    url: `${apiBaseUrl}/openapi.json`,
    method: 'GET',
  },
  {
    name: 'Lead intake API',
    category: 'api',
    visibility: 'system',
    route: '/api/v1/leads',
    owner: 'FastAPI',
    description: 'Public write endpoint used by service booking forms.',
    url: `${apiBaseUrl}/api/v1/leads`,
    checkMode: 'contract',
  },
  {
    name: 'Admin leads API',
    category: 'api',
    visibility: 'private',
    route: '/api/v1/admin/leads',
    owner: 'FastAPI',
    description: 'Authenticated lead management endpoint.',
    url: `${apiBaseUrl}/api/v1/admin/leads`,
    method: 'GET',
    requiresAuth: true,
  },
];
let siteRegistry = [...fallbackSiteRegistry];

const leadStatusLabels = {
  new: 'New',
  contacted: 'Contacted',
  proposal_sent: 'Proposal sent',
  booked: 'Booked',
  closed: 'Closed',
};

const jobStageLabels = {
  awaiting_files: 'Awaiting files',
  editing: 'Editing',
  review: 'Client review',
  revision: 'Revision',
  delivered: 'Delivered',
  paid: 'Paid',
};

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    "'": '&#39;',
    '"': '&quot;',
  }[char]));
}

function semanticClass(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
}

function formatDateLabel(value) {
  if (!value) return 'Not set';
  return String(value).slice(0, 10);
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function publicUrl(route) {
  return new URL(String(route || '').replace(/^\//, ''), publicBaseUrl).href;
}

function siteUrl(site) {
  if (site.url) return site.url;
  if (site.urlType === 'api') return `${apiBaseUrl}${site.route}`;
  return publicUrl(site.route);
}

function normalizeSite(site) {
  return {
    ...site,
    url: siteUrl(site),
  };
}

async function loadSiteRegistry() {
  try {
    const response = await fetch('data/site-registry.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Registry returned ${response.status}`);
    const payload = await response.json();
    if (!Array.isArray(payload.sites)) throw new Error('Registry has no sites array.');
    siteRegistry = payload.sites.map(normalizeSite);
    setStatus($('sites-status'), `Loaded ${siteRegistry.length} generated site entries.`, 'success');
  } catch (error) {
    siteRegistry = fallbackSiteRegistry.map(normalizeSite);
    setStatus($('sites-status'), `Using fallback site map: ${error.message}`, 'warning');
  }
  renderSites();
}

function moneyLabel(amount, currency) {
  if (amount === null || amount === undefined || amount === '') return 'No quote';
  return `${Number(amount).toLocaleString('en-US')} ${currency || ''}`.trim();
}

function normalizePhone(value) {
  return String(value || '').replace(/[^\d+]/g, '');
}

function setStatus(element, message, type = 'muted') {
  if (!element) return;
  element.textContent = message;
  element.dataset.type = type;
}

function setPortfolioDirty(isDirty) {
  setStatus(
    portfolioDirtyStatus,
    isDirty ? 'Unsaved changes' : 'No unsaved changes',
    isDirty ? 'warning' : 'success',
  );
}

function labelFromKey(value) {
  return String(value || '')
    .split('-')
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function siteBadge(value, prefix = '') {
  const label = prefix ? `${prefix}${labelFromKey(value)}` : labelFromKey(value);
  return `<span class="site-badge ${semanticClass(value)}">${escapeHtml(label)}</span>`;
}

function siteStatusBadge(site) {
  const check = siteChecks[site.name];
  if (site.checkMode === 'contract') {
    return '<span class="site-badge system">OpenAPI contract</span>';
  }
  if (!check) {
    return '<span class="site-badge unchecked">Not checked</span>';
  }
  if (check.ok) {
    return `<span class="site-badge online">${escapeHtml(check.label)}</span>`;
  }
  return `<span class="site-badge offline">${escapeHtml(check.label)}</span>`;
}

function filteredSites() {
  const category = $('site-category-filter')?.value || 'all';
  const visibility = $('site-visibility-filter')?.value || 'all';
  return siteRegistry.filter(site => {
    const categoryMatches = category === 'all' || site.category === category;
    const visibilityMatches = visibility === 'all' || site.visibility === visibility;
    return categoryMatches && visibilityMatches;
  });
}

function renderSiteMetrics(sites = siteRegistry) {
  const metrics = $('site-metrics');
  if (!metrics) return;
  const publicCount = sites.filter(site => site.visibility === 'public').length;
  const privateCount = sites.filter(site => site.visibility === 'private').length;
  const apiCount = sites.filter(site => site.category === 'api').length;
  const checkedCount = sites.filter(site => siteChecks[site.name] || site.checkMode === 'contract').length;
  metrics.innerHTML = [
    ['Visible surfaces', sites.length],
    ['Public', publicCount],
    ['Private', privateCount],
    ['API', apiCount],
    ['Checked', checkedCount],
  ].map(([label, value]) => `
    <article class="site-metric-card">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
    </article>
  `).join('');
}

function renderSites() {
  const sites = filteredSites();
  const body = $('sites-body');
  const cards = $('sites-cards');
  if (siteCountValue) siteCountValue.textContent = String(siteRegistry.length);
  if (siteCountDetail) {
    const publicCount = siteRegistry.filter(site => site.visibility === 'public').length;
    const privateCount = siteRegistry.filter(site => site.visibility === 'private').length;
    siteCountDetail.textContent = `${publicCount} public, ${privateCount} private, ${siteRegistry.length} total tracked.`;
  }
  renderSiteMetrics(sites);
  if (!body || !cards) return;
  if (!sites.length) {
    body.innerHTML = '<tr><td colspan="7" class="empty-cell">No sites match this filter.</td></tr>';
    cards.innerHTML = '<p class="empty-note">No sites match this filter.</p>';
    return;
  }

  body.innerHTML = sites.map(site => `
    <tr>
      <td><strong>${escapeHtml(site.name)}</strong><br><span class="empty-note">${escapeHtml(site.description)}</span></td>
      <td>${siteBadge(site.category)}</td>
      <td>${siteBadge(site.visibility)}</td>
      <td><code class="route-code">${escapeHtml(site.route)}</code></td>
      <td>${escapeHtml(site.owner)}</td>
      <td>${siteStatusBadge(site)}</td>
      <td><a class="module-action compact-action" href="${escapeHtml(site.url)}" target="_blank" rel="noreferrer">Open</a></td>
    </tr>
  `).join('');

  cards.innerHTML = sites.map(site => `
    <article class="site-card">
      <div class="site-card-header">
        <div>
          <h4>${escapeHtml(site.name)}</h4>
          <p>${escapeHtml(site.owner)} / ${escapeHtml(site.route)}</p>
        </div>
        ${siteStatusBadge(site)}
      </div>
      <p>${escapeHtml(site.description)}</p>
      <div class="site-card-meta">
        ${siteBadge(site.category)}
        ${siteBadge(site.visibility)}
      </div>
      <a class="module-action compact-action" href="${escapeHtml(site.url)}" target="_blank" rel="noreferrer">Open</a>
    </article>
  `).join('');
}

function adminToken() {
  return sessionStorage.getItem(tokenKey) || '';
}

// Prevent rapid double-clicks (or repeated Enter presses) from creating
// duplicate records while the first request is still in flight.
function bindFormSubmit(form, handler) {
  form.addEventListener('submit', async event => {
    if (form.dataset.submitting === 'true') {
      event.preventDefault();
      return;
    }

    form.dataset.submitting = 'true';
    form.setAttribute('aria-busy', 'true');
    const submitter = event.submitter || form.querySelector('button[type="submit"]');
    const originalLabel = submitter?.textContent;
    if (submitter) {
      submitter.disabled = true;
      submitter.setAttribute('aria-disabled', 'true');
      submitter.textContent = 'Saving…';
    }

    try {
      await handler(event);
    } finally {
      form.dataset.submitting = 'false';
      form.removeAttribute('aria-busy');
      if (submitter) {
        submitter.disabled = false;
        submitter.removeAttribute('aria-disabled');
        if (originalLabel !== undefined) submitter.textContent = originalLabel;
      }
    }
  });
}

function wait(milliseconds) {
  return new Promise(resolve => window.setTimeout(resolve, milliseconds));
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 20000) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('The API did not respond in time.');
    if (!navigator.onLine) throw new Error('The device is offline.');
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

function apiError(response, body = {}) {
  if (response.status === 429) {
    return new Error('The backend is waking up. Please wait; the system will retry automatically.');
  }
  return new Error(body.detail || `API returned ${response.status}`);
}

async function ensureApiReady(onProgress = () => {}) {
  const delays = [0, 4000, 8000, 12000];
  let lastError = new Error('The backend is not ready.');
  for (let index = 0; index < delays.length; index += 1) {
    if (delays[index]) await wait(delays[index]);
    onProgress(index + 1, delays.length);
    try {
      const timeout = index === delays.length - 1 ? 30000 : 18000;
      const response = await fetchWithTimeout(`${apiBaseUrl}/health`, { cache: 'no-store' }, timeout);
      const body = await response.json().catch(() => ({}));
      if (response.ok && body.status === 'ok') return body;
      lastError = apiError(response, body);
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`Unable to connect to the backend after multiple attempts. ${lastError.message}`);
}

function authHeaders(withJson = false) {
  return {
    ...(withJson ? { 'Content-Type': 'application/json' } : {}),
    Authorization: `Bearer ${adminToken()}`,
  };
}

async function requestJson(path, options = {}) {
  const { timeoutMs = 20000, ...requestOptions } = options;
  const response = await fetchWithTimeout(`${apiBaseUrl}${path}`, requestOptions, timeoutMs);
  if (response.status === 204) return null;

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw apiError(response, body);
  }
  return body;
}

async function checkSite(site) {
  if (site.checkMode === 'contract') {
    const contract = await fetch(`${apiBaseUrl}/openapi.json`).then(response => response.json());
    const exists = Boolean(contract.paths && contract.paths[site.route]);
    return {
      ok: exists,
      label: exists ? 'Contract OK' : 'Missing contract',
    };
  }

  const response = await fetch(site.url, {
    method: site.method || 'HEAD',
    headers: site.requiresAuth ? authHeaders() : {},
  });
  return {
    ok: response.ok,
    label: response.ok ? `HTTP ${response.status}` : `HTTP ${response.status}`,
  };
}

async function checkSitesStatus() {
  const button = $('sites-check');
  if (button) button.disabled = true;
  setStatus($('sites-status'), 'Checking site and API status...');
  const checks = await Promise.allSettled(siteRegistry.map(async site => {
    try {
      return [site.name, await checkSite(site)];
    } catch (error) {
      return [site.name, { ok: false, label: error.message || 'Check failed' }];
    }
  }));
  siteChecks = checks.reduce((nextChecks, result) => {
    if (result.status === 'fulfilled') {
      const [name, check] = result.value;
      nextChecks[name] = check;
    }
    return nextChecks;
  }, {});
  renderSites();
  const failed = Object.values(siteChecks).filter(check => !check.ok).length;
  setStatus(
    $('sites-status'),
    failed ? `${failed} surface checks need attention.` : 'All checked surfaces are reachable.',
    failed ? 'warning' : 'success',
  );
  if (button) button.disabled = false;
}

async function adminRequest(path, options = {}) {
  if (!adminToken()) {
    sessionStorage.removeItem(tokenKey);
    showLogin('Please sign in before loading admin data.');
    throw new Error('Admin session is missing.');
  }
  const hasBody = Boolean(options.body);
  try {
    return await requestJson(path, {
      ...options,
      headers: {
        ...authHeaders(hasBody),
        ...(options.headers || {}),
      },
    });
  } catch (error) {
    if (/401|403|Not authenticated|Invalid|expired/i.test(error.message)) {
      sessionStorage.removeItem(tokenKey);
      showLogin('Session expired. Sign in again.');
    }
    throw error;
  }
}

function showSection(name) {
  const target = sections.some(section => section.dataset.section === name) ? name : 'overview';
  sections.forEach(section => {
    section.hidden = section.dataset.section !== target;
    section.classList.toggle('is-active', section.dataset.section === target);
  });
  navItems.forEach(item => {
    const isActive = item.getAttribute('href') === `#${target}`;
    item.classList.toggle('active', isActive);
    if (isActive) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });

  if (target === 'stocks' && !stockState.portfolio && adminToken()) {
    loadStockData();
  }
  if (target === 'shifts' && !shiftsLoaded && adminToken()) {
    loadCleaningShifts();
  }
  if (target === 'tasks' && !taskState.loaded && adminToken()) {
    loadTasks();
  }
  if (target === 'people' && adminToken()) {
    const route = currentHashRoute();
    const personId = route.section === 'people' ? route.id : null;
    if (!peopleState.loaded) loadPeople(personId);
    else if (personId && peopleState.selectedId !== personId) selectPerson(personId);
    else showPeopleIndex();
  }
  if (target === 'companies' && !companyState.loaded && adminToken()) loadCompanies();
  if (target === 'projects' && !projectState.loaded && adminToken()) loadProjects();
  if (target === 'business' && adminToken()) loadBusiness();
  if (target === 'money' && !moneyState.loaded && adminToken()) loadMoney();
  if (target === 'food' && !foodState.loaded && adminToken()) loadFood();
}

async function loadFood() {
  setStatus($('food-status'), 'Loading food database…');
  try {
    const pantry = [...foodState.pantry].join(',');
    const data = await adminRequest(`/api/v1/admin/food${pantry ? `?pantry=${encodeURIComponent(pantry)}` : ''}`, { timeoutMs: 45000 });
    foodState.ingredients = data.ingredients || [];
    foodState.recipes = data.recipes || [];
    foodState.loaded = true;
    renderFood();
    setStatus($('food-status'), 'Food database is ready.', 'success');
  } catch (error) { setStatus($('food-status'), error.message, 'error'); }
}

function renderFood() {
  const query = ($('food-search').value || '').trim().toLowerCase();
  const filter = $('food-view-filter').value;
  const activeTab = foodState.activeTab;
  const recipes = foodState.recipes.filter(recipe => {
    const text = [recipe.name, recipe.description, recipe.cuisine, ...(recipe.tags || []), ...(recipe.ingredients || []).map(item => item.name)].join(' ').toLowerCase();
    if (query && !text.includes(query)) return false;
    if (filter === 'ready' && !recipe.can_cook) return false;
    if (filter === 'almost' && (recipe.can_cook || recipe.missing_ingredient_ids.length > 2)) return false;
    return true;
  });
  const ingredients = foodState.ingredients.filter(item => !query || [item.name, item.category, item.unit].filter(Boolean).join(' ').toLowerCase().includes(query));
  $('food-recipes-panel').hidden = activeTab !== 'recipes';
  $('food-ingredients-panel').hidden = activeTab !== 'ingredients';
  $('food-view-filter').hidden = activeTab !== 'recipes';
  $('food-search').placeholder = activeTab === 'recipes' ? 'Search recipes, ingredients, cuisine…' : 'Search ingredients…';
  document.querySelectorAll('[data-food-tab]').forEach(tab => { const selected = tab.dataset.foodTab === activeTab; tab.classList.toggle('is-active', selected); tab.setAttribute('aria-selected', String(selected)); });
  $('food-count').textContent = activeTab === 'recipes' ? `${recipes.length} recipe${recipes.length === 1 ? '' : 's'}` : `${ingredients.length} ingredient${ingredients.length === 1 ? '' : 's'}`;
  $('food-recipes').innerHTML = recipes.length ? recipes.map(recipe => `<article class="food-recipe-card ${recipe.can_cook ? 'is-ready' : ''}"><div class="food-recipe-image ${recipe.image_url ? '' : 'is-placeholder'}">${recipe.image_url ? `<img src="${escapeHtml(recipe.image_url)}" alt="${escapeHtml(recipe.name)} food photo" loading="lazy" onerror="this.closest('.food-recipe-image').classList.add('is-placeholder');this.remove()">` : ''}<span aria-hidden="true">${escapeHtml((recipe.name || 'Meal').slice(0, 1).toUpperCase())}</span></div><div class="food-recipe-card-head"><div><span class="food-match-pill">${recipe.can_cook ? '✓ Ready to cook' : `${recipe.match_percent}% match`}</span><h4>${escapeHtml(recipe.name)}</h4><p>${escapeHtml([recipe.cuisine, recipe.meal_type, `${recipe.servings} servings`].filter(Boolean).join(' · '))}</p></div><div class="food-card-actions"><button class="module-action compact-action" type="button" data-food-edit-recipe="${recipe.id}">Edit</button><button class="module-action compact-action" type="button" data-food-delete-recipe="${recipe.id}">Archive</button></div></div><div class="food-recipe-ingredients">${recipe.ingredients.map(item => `<span class="food-ingredient-chip ${foodState.pantry.has(item.id) ? 'is-owned' : ''}">${escapeHtml(item.name)} <small>${escapeHtml(String(item.quantity))}${escapeHtml(item.unit)}</small></span>`).join('')}</div><div class="food-nutrition"><span><strong>${recipe.nutrition_per_serving.calories}</strong> kcal</span><span><strong>${recipe.nutrition_per_serving.protein}g</strong> protein</span><span><strong>${recipe.nutrition_per_serving.carbs}g</strong> carbs</span><span><strong>${recipe.nutrition_per_serving.fat}g</strong> fat</span></div>${recipe.missing_ingredient_ids.length ? `<p class="food-missing">Missing: ${recipe.ingredients.filter(item => recipe.missing_ingredient_ids.includes(item.id)).map(item => escapeHtml(item.name)).join(', ')}</p>` : ''}</article>`).join('') : '<p class="empty-cell">No matching recipes. Add a recipe or change the filters.</p>';
  $('food-ingredients').innerHTML = ingredients.length ? ingredients.map(item => `<div class="food-ingredient-row ${foodState.pantry.has(item.id) ? 'is-selected' : ''}" role="button" tabindex="0" data-food-pantry="${item.id}"><span><strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.category || 'General')} · ${item.calories_per_100g} kcal / 100g</small></span><span class="food-nutrition-mini">P ${item.protein_per_100g}g · C ${item.carbs_per_100g}g · F ${item.fat_per_100g}g</span><button class="module-action compact-action" type="button" data-food-edit-ingredient="${item.id}">Edit</button></div>`).join('') : '<p class="empty-cell">No matching ingredients.</p>';
  $('food-pantry-picker').innerHTML = foodState.ingredients.map(item => `<button class="food-pantry-pill ${foodState.pantry.has(item.id) ? 'is-selected' : ''}" type="button" data-food-pantry="${item.id}">${escapeHtml(item.name)} ${foodState.pantry.has(item.id) ? '✓' : '+'}</button>`).join('');
}

function addFoodRecipeIngredientRow(item = {}) {
  const row = document.createElement('div'); row.className = 'food-recipe-ingredient-row';
  const ingredientId = Number(item.ingredient_id ?? item.id);
  row.innerHTML = `<select class="food-recipe-ingredient-id"><option value="">Choose ingredient…</option>${foodState.ingredients.map(ingredient => `<option value="${ingredient.id}" ${ingredientId === ingredient.id ? 'selected' : ''}>${escapeHtml(ingredient.name)}</option>`).join('')}</select><input class="food-recipe-ingredient-quantity" type="number" min="0.1" step="0.1" placeholder="Qty" value="${item.quantity || ''}" required><input class="food-recipe-ingredient-unit" maxlength="20" value="${escapeHtml(item.unit || 'g')}" aria-label="Unit"><button class="module-action compact-action" type="button" aria-label="Remove ingredient">×</button>`;
  row.querySelector('button').addEventListener('click', () => row.remove());
  $('food-recipe-ingredient-rows').append(row);
}

function openFoodIngredientDialog(ingredient = null) {
  $('food-ingredient-form').reset(); $('food-ingredient-form').dataset.id = ingredient?.id || ''; $('food-ingredient-name').value = ingredient?.name || ''; $('food-ingredient-category').value = ingredient?.category || ''; $('food-ingredient-unit').value = ingredient?.unit || 'g'; $('food-ingredient-calories').value = ingredient?.calories_per_100g ?? 0; $('food-ingredient-protein').value = ingredient?.protein_per_100g ?? 0; $('food-ingredient-carbs').value = ingredient?.carbs_per_100g ?? 0; $('food-ingredient-fat').value = ingredient?.fat_per_100g ?? 0; $('food-ingredient-notes').value = ingredient?.notes || ''; $('food-ingredient-dialog').querySelector('h4').textContent = ingredient ? 'Edit ingredient' : 'Add ingredient'; $('food-ingredient-dialog').showModal();
}

function openFoodRecipeDialog(recipe = null) {
  $('food-recipe-form').reset(); $('food-recipe-form').dataset.id = recipe?.id || ''; $('food-recipe-servings').value = recipe?.servings || 2; $('food-recipe-image-url').value = recipe?.image_url || ''; updateFoodImagePreview(); $('food-recipe-name').value = recipe?.name || ''; $('food-recipe-cuisine').value = recipe?.cuisine || ''; $('food-recipe-meal').value = recipe?.meal_type || ''; $('food-recipe-prep').value = recipe?.prep_minutes || ''; $('food-recipe-cook').value = recipe?.cook_minutes || ''; $('food-recipe-tags').value = (recipe?.tags || []).join(', '); $('food-recipe-description').value = recipe?.description || ''; $('food-recipe-instructions').value = recipe?.instructions || ''; $('food-recipe-ingredient-rows').innerHTML = ''; (recipe ? recipe.ingredients || [] : []).forEach(addFoodRecipeIngredientRow); $('food-recipe-dialog').querySelector('h4').textContent = recipe ? 'Edit recipe' : 'Create recipe'; $('food-recipe-dialog').showModal();
}

function updateFoodImagePreview(message = '') {
  const preview = $('food-recipe-image-preview');
  const url = $('food-recipe-image-url').value.trim();
  if (!url) { preview.innerHTML = message ? `<span class="food-image-preview-message">${escapeHtml(message)}</span>` : ''; return; }
  preview.innerHTML = `<img src="${escapeHtml(url)}" alt="Recipe image preview"><span class="food-image-preview-message">Loading preview…</span>`;
  const image = preview.querySelector('img');
  image.addEventListener('load', () => preview.querySelector('.food-image-preview-message')?.remove(), { once: true });
  image.addEventListener('error', () => { image.remove(); const status = preview.querySelector('.food-image-preview-message'); if (status) status.textContent = 'This URL does not return an image. Use the Upload image button or paste the original image.'; }, { once: true });
}

async function uploadFoodRecipeImage(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) { setStatus($('food-status'), 'Please choose an image file.', 'error'); return; }
  if (file.size > 8 * 1024 * 1024) { setStatus($('food-status'), 'Image must be 8MB or smaller.', 'error'); return; }
  try {
    setStatus($('food-status'), 'Preparing image upload…');
    const payload = await adminRequest('/api/v1/admin/uploads/cloudinary-signature', { method: 'POST', body: JSON.stringify({ folder: 'prj008/food' }) });
    const upload = payload.upload; const formData = new FormData();
    formData.append('file', file); formData.append('api_key', upload.api_key); formData.append('timestamp', upload.timestamp); formData.append('signature', upload.signature); formData.append('asset_folder', upload.asset_folder);
    setStatus($('food-status'), 'Uploading recipe image…');
    const response = await fetch(`https://api.cloudinary.com/v1_1/${upload.cloud_name}/image/upload`, { method: 'POST', body: formData });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error?.message || `Image upload failed (${response.status})`);
    $('food-recipe-image-url').value = result.secure_url || ''; updateFoodImagePreview(); setStatus($('food-status'), 'Recipe image uploaded. Save the recipe to keep it.', 'success');
  } catch (error) { setStatus($('food-status'), error.message, 'error'); }
  finally { $('food-recipe-image-upload').value = ''; }
}

async function saveFoodIngredient(event) {
  event.preventDefault();
  try { const id = $('food-ingredient-form').dataset.id; await adminRequest(id ? `/api/v1/admin/food/ingredients/${id}` : '/api/v1/admin/food/ingredients', { method: id ? 'PATCH' : 'POST', body: JSON.stringify({ name: $('food-ingredient-name').value.trim(), category: $('food-ingredient-category').value.trim() || null, unit: $('food-ingredient-unit').value.trim() || 'g', calories_per_100g: Number($('food-ingredient-calories').value || 0), protein_per_100g: Number($('food-ingredient-protein').value || 0), carbs_per_100g: Number($('food-ingredient-carbs').value || 0), fat_per_100g: Number($('food-ingredient-fat').value || 0), notes: $('food-ingredient-notes').value.trim() || null }) }); $('food-ingredient-dialog').close(); await loadFood(); } catch (error) { setStatus($('food-status'), error.message, 'error'); }
}

async function saveFoodRecipe(event) {
  event.preventDefault();
  const ingredients = [...document.querySelectorAll('.food-recipe-ingredient-row')].map(row => ({ ingredient_id: Number(row.querySelector('.food-recipe-ingredient-id').value), quantity: Number(row.querySelector('.food-recipe-ingredient-quantity').value), unit: row.querySelector('.food-recipe-ingredient-unit').value.trim() || 'g' })).filter(item => item.ingredient_id && item.quantity > 0);
  try { const id = $('food-recipe-form').dataset.id; await adminRequest(id ? `/api/v1/admin/food/recipes/${id}` : '/api/v1/admin/food/recipes', { method: id ? 'PATCH' : 'POST', body: JSON.stringify({ name: $('food-recipe-name').value.trim(), image_url: $('food-recipe-image-url')?.value.trim() || null, cuisine: $('food-recipe-cuisine').value.trim() || null, meal_type: $('food-recipe-meal').value || null, servings: Number($('food-recipe-servings').value || 1), prep_minutes: Number($('food-recipe-prep').value || 0) || null, cook_minutes: Number($('food-recipe-cook').value || 0) || null, tags: $('food-recipe-tags').value.split(',').map(value => value.trim()).filter(Boolean), description: $('food-recipe-description').value.trim() || null, instructions: $('food-recipe-instructions').value.trim() || null, ingredients }) }); $('food-recipe-dialog').close(); await loadFood(); } catch (error) { setStatus($('food-status'), error.message, 'error'); }
}

function showStockPanel(name) {
  const target = stockPanels.some(panel => panel.dataset.stockPanel === name) ? name : 'holdings';
  stockPanels.forEach(panel => {
    panel.hidden = panel.dataset.stockPanel !== target;
  });
  stockTabs.forEach(tab => {
    const isActive = tab.dataset.stockTab === target;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });
}

function showPortfolioPanel(name) {
  const target = portfolioPanels.some(panel => panel.dataset.portfolioPanel === name) ? name : 'hero';
  portfolioPanels.forEach(panel => {
    panel.hidden = panel.dataset.portfolioPanel !== target;
  });
  portfolioTabs.forEach(tab => {
    const isActive = tab.dataset.portfolioTab === target;
    tab.classList.toggle('active', isActive);
    tab.setAttribute('aria-selected', String(isActive));
  });
}

function currentHashSection() {
  return currentHashRoute().section;
}

function currentHashRoute() {
  const route = (window.location.hash || '#overview').slice(1).split('/').filter(Boolean);
  return { section: route[0] || 'overview', id: route[1] ? Number(route[1]) || null : null };
}

function showDashboard() {
  loginView.hidden = true;
  dashboardView.hidden = false;
  showSection(currentHashSection());
  loadDashboard();
}

function showLogin(message = '') {
  dashboardView.hidden = true;
  loginView.hidden = false;
  passwordInput.value = '';
  setStatus(loginStatus, message);
  emailInput.focus();
}

async function checkHealth() {
  setStatus(apiStatusValue, 'Checking');
  setStatus(apiStatusDetail, 'Calling /health...');
  try {
    const payload = await requestJson('/health');
    setStatus(apiStatusValue, 'Online', 'success');
    setStatus(apiStatusDetail, `${payload.service || 'API'} returned ${payload.status || 'ok'}.`, 'success');
  } catch (error) {
    setStatus(apiStatusValue, 'Offline', 'error');
    setStatus(apiStatusDetail, error.message, 'error');
  }
}

async function loginAdmin(email, password) {
  await ensureApiReady((attempt, total) => {
    setStatus(loginStatus, `Connecting to backend (${attempt}/${total})…`, 'warning');
  });
  setStatus(loginStatus, 'Backend is ready. Signing in…');
  const response = await fetchWithTimeout(`${apiBaseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw apiError(response, body);
  }
  apiReadyAfterLogin = true;
  return response.json();
}

async function validateSession() {
  await adminRequest('/api/v1/auth/me');
}

async function loadDashboard() {
  apiBaseUrlValue.textContent = apiBaseUrl;
  const healthCheck = apiReadyAfterLogin
    ? Promise.resolve(setStatus(apiStatusValue, 'Online', 'success'))
    : checkHealth();
  await Promise.all([healthCheck, loadAdminSummary()]);
}

async function loadAdminSummary() {
  setStatus(blogCountValue, '-');
  setStatus(leadCountValue, '-');
  setStatus(blogCountDetail, 'Loading authenticated admin summary...');
  setStatus(leadCountDetail, 'Loading authenticated admin summary...');
  try {
    const payload = await adminRequest('/api/v1/admin/summary');
    setStatus(blogCountValue, String(payload.blog_posts ?? 0), 'success');
    setStatus(blogCountDetail, 'Loaded lightweight admin summary.', 'success');
    setStatus(leadCountValue, String(payload.service_leads ?? 0), 'success');
    setStatus(leadCountDetail, 'Loaded lightweight admin summary.', 'success');
  } catch (error) {
    setStatus(blogCountValue, 'Blocked', 'error');
    setStatus(blogCountDetail, error.message, 'error');
    setStatus(leadCountValue, 'Blocked', 'error');
    setStatus(leadCountDetail, error.message, 'error');
  }
}

function tagsFromInput(value) {
  return value.split(',').map(tag => tag.trim()).filter(Boolean);
}

function linesFromTextarea(id) {
  return $(id).value.split('\n').map(line => line.trim()).filter(Boolean);
}

function splitRows(id, expectedParts) {
  return linesFromTextarea(id).map((line, index) => {
    const parts = line.split('|').map(part => part.trim());
    if (parts.length < expectedParts || parts.some(part => !part)) {
      throw new Error(`Line ${index + 1} in ${id} must use ${expectedParts} pipe-separated values.`);
    }
    return parts;
  });
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function renderBlogList() {
  const list = $('blog-list');
  if (!blogPosts.length) {
    list.innerHTML = '<p class="empty-note">No blog posts in the database.</p>';
    return;
  }
  list.innerHTML = blogPosts.map(post => `
    <button class="item-button" type="button" data-blog-id="${post.id}">
      <strong>${escapeHtml(post.title)}</strong>
      <span class="item-meta"><span class="content-status-badge ${semanticClass(post.status)}">${escapeHtml(post.status)}</span><span>${escapeHtml(post.slug)}</span></span>
    </button>
  `).join('');
}

function fillBlogForm(post = null) {
  $('blog-id').value = post?.id || '';
  $('blog-slug').value = post?.slug || '';
  $('blog-post-status').value = post?.status || 'draft';
  $('blog-title-field').value = post?.title || '';
  $('blog-summary').value = post?.summary || '';
  $('blog-cover-image-url').value = post?.cover_image_url || '';
  $('blog-cover-image-alt').value = post?.cover_image_alt || '';
  $('blog-category').value = post?.category || 'build-log';
  $('blog-published-at').value = post?.published_at || '';
  $('blog-tags').value = (post?.tags || []).join(', ');
  $('blog-content').value = post?.content || '';
  $('blog-delete').hidden = !post?.id;
}

function blogPayload() {
  return {
    slug: $('blog-slug').value,
    title: $('blog-title-field').value,
    summary: $('blog-summary').value,
    cover_image_url: $('blog-cover-image-url').value || null,
    cover_image_alt: $('blog-cover-image-alt').value || null,
    content: $('blog-content').value,
    category: $('blog-category').value,
    tags: tagsFromInput($('blog-tags').value),
    status: $('blog-post-status').value,
    published_at: $('blog-published-at').value || null,
  };
}

function fileAltText(file) {
  return file.name
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function insertAtCursor(field, value) {
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? field.value.length;
  const before = field.value.slice(0, start);
  const after = field.value.slice(end);
  const prefix = before && !before.endsWith('\n\n') ? '\n\n' : '';
  const suffix = after && !after.startsWith('\n\n') ? '\n\n' : '';
  field.value = `${before}${prefix}${value}${suffix}${after}`;
  const nextCursor = `${before}${prefix}${value}`.length;
  field.focus();
  field.setSelectionRange(nextCursor, nextCursor);
}

async function uploadBlogImage(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    setStatus($('blog-status'), 'Please choose an image file.', 'error');
    return;
  }
  if (file.size > 8 * 1024 * 1024) {
    setStatus($('blog-status'), 'Image must be 8MB or smaller.', 'error');
    return;
  }

  try {
    setStatus($('blog-status'), 'Preparing Cloudinary upload...');
    const payload = await adminRequest('/api/v1/admin/uploads/cloudinary-signature', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    const upload = payload.upload;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', upload.api_key);
    formData.append('timestamp', upload.timestamp);
    formData.append('signature', upload.signature);
    formData.append('asset_folder', upload.asset_folder);

    setStatus($('blog-status'), 'Uploading image to Cloudinary...');
    const response = await fetch(`https://api.cloudinary.com/v1_1/${upload.cloud_name}/image/upload`, {
      method: 'POST',
      body: formData,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(result.error?.message || `Cloudinary returned ${response.status}`);
    }

    const imageUrl = result.secure_url;
    const altText = $('blog-cover-image-alt').value.trim() || fileAltText(file);
    if (blogImageUploadTarget === 'inline') {
      insertAtCursor($('blog-content'), `![${altText}](${imageUrl})`);
      setStatus($('blog-status'), 'Inline image uploaded and inserted.', 'success');
      return;
    }

    $('blog-cover-image-url').value = imageUrl;
    if (!$('blog-cover-image-alt').value.trim()) $('blog-cover-image-alt').value = altText;
    setStatus($('blog-status'), 'Cover image uploaded.', 'success');
  } catch (error) {
    setStatus($('blog-status'), error.message, 'error');
  } finally {
    $('blog-image-upload').value = '';
  }
}

async function loadBlogPosts() {
  try {
    setStatus($('blog-status'), 'Loading blog posts...');
    const payload = await adminRequest('/api/v1/admin/blog/posts');
    blogPosts = payload.posts || [];
    renderBlogList();
    const total = payload.total ?? blogPosts.length;
    setStatus($('blog-status'), `Loaded ${total} database posts.`, 'success');
    setStatus(blogCountValue, String(total), 'success');
    setStatus(blogCountDetail, 'Updated from the loaded blog list.', 'success');
  } catch (error) {
    setStatus($('blog-status'), error.message, 'error');
  }
}

async function saveBlogPost(event) {
  event.preventDefault();
  const postId = $('blog-id').value;
  try {
    setStatus($('blog-status'), 'Saving post...');
    const payload = await adminRequest(
      postId ? `/api/v1/admin/blog/posts/${postId}` : '/api/v1/admin/blog/posts',
      {
        method: postId ? 'PATCH' : 'POST',
        body: JSON.stringify(blogPayload()),
      },
    );
    fillBlogForm(payload.post);
    await loadBlogPosts();
    setStatus($('blog-status'), 'Post saved.', 'success');
  } catch (error) {
    setStatus($('blog-status'), error.message, 'error');
  }
}

async function deleteBlogPost() {
  const postId = $('blog-id').value;
  if (!postId || !confirm('Delete this blog post from the database?')) return;
  try {
    setStatus($('blog-status'), 'Deleting post...');
    await adminRequest(`/api/v1/admin/blog/posts/${postId}`, { method: 'DELETE' });
    fillBlogForm(null);
    await loadBlogPosts();
    setStatus($('blog-status'), 'Post deleted.', 'success');
  } catch (error) {
    setStatus($('blog-status'), error.message, 'error');
  }
}

async function loadStockData() {
  try {
    setStatus($('stocks-status'), 'Loading stocks data...');
    const [portfolio, journals, audit] = await Promise.all([
      adminRequest('/api/v1/stocks/portfolio'),
      adminRequest('/api/v1/stocks/journals'),
      adminRequest('/api/v1/stocks/audit-logs'),
    ]);
    stockState = { portfolio, journals, auditLogs: audit.logs || [] };
    renderStockViews();
    setStatus($('stocks-status'), 'Loaded from FastAPI / Neon PostgreSQL.', 'success');
  } catch (error) {
    setStatus($('stocks-status'), error.message, 'error');
  }
}

function stockFilterValues() {
  return {
    ticker: $('stock-filter-ticker').value.trim().toUpperCase(),
    type: $('stock-filter-type').value,
    from: $('stock-filter-from').value,
    to: $('stock-filter-to').value,
  };
}

function filteredTrades(journals) {
  const filter = stockFilterValues();
  return allTrades(journals).filter(trade => (
    (!filter.ticker || trade.ticker === filter.ticker)
    && (filter.type === 'all' || trade.type === filter.type)
    && (!filter.from || trade.date >= filter.from)
    && (!filter.to || trade.date <= filter.to)
  ));
}

function renderStockSummary() {
  const holdings = stockState.portfolio?.holdings || [];
  const active = holdings.filter(holding => holding.quantity > 0);
  const invested = active.reduce((total, holding) => total + (holding.quantity * holding.avg_cost), 0);
  const coveredByStop = active.filter(holding => holding.stop_loss !== null && holding.stop_loss !== undefined).length;
  const trades = allTrades(stockState.journals || {});
  $('stock-summary').innerHTML = [
    ['Invested cost', invested.toLocaleString()],
    ['Open positions', active.length],
    ['Open quantity', active.reduce((total, holding) => total + holding.quantity, 0).toLocaleString()],
    ['Stop-loss coverage', `${coveredByStop}/${active.length}`],
    ['Trade records', trades.length],
  ].map(([label, value]) => `<article class="stock-summary-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`).join('');
}

function renderStockViews() {
  const filter = stockFilterValues();
  const portfolio = stockState.portfolio || {};
  const holdings = (portfolio.holdings || []).filter(holding => !filter.ticker || holding.ticker === filter.ticker);
  const watchlist = (portfolio.watchlist || []).filter(ticker => !filter.ticker || ticker === filter.ticker);
  const journals = Object.fromEntries(Object.entries(stockState.journals || {}).filter(([ticker]) => !filter.ticker || ticker === filter.ticker));
  renderStockSummary();
  renderHoldings(holdings);
  renderWatchlist(watchlist);
  renderJournals(journals);
  renderTrades(filteredTrades(stockState.journals || {}));
  renderStockAudit(stockState.auditLogs || [], filter);
}

function renderHoldings(holdings) {
  const body = $('holdings-body');
  if (!holdings.length) {
    body.innerHTML = '<tr><td colspan="7" class="empty-cell">No holdings.</td></tr>';
    return;
  }
  body.innerHTML = holdings.map(holding => `
    <tr>
      <td><span class="ticker-badge">${escapeHtml(holding.ticker)}</span></td>
      <td>${Number(holding.quantity).toLocaleString()}</td>
      <td>${Number(holding.avg_cost).toLocaleString()}</td>
      <td>${escapeHtml(holding.entry_date)}</td>
      <td><span class="holding-status-badge ${semanticClass(holding.status)}">${escapeHtml(holding.status)}</span></td>
      <td>${(holding.targets || []).map(Number).map(value => value.toLocaleString()).join(', ') || '-'}</td>
      <td class="row-actions">
        <button type="button" data-holding-edit="${holding.id}">Edit</button>
        <button type="button" data-holding-delete="${holding.id}" class="danger-link">Close</button>
      </td>
    </tr>
  `).join('');
}

function holdingPayload() {
  const targets = $('holding-targets').value.split(',').map(value => value.trim()).filter(Boolean).map(Number);
  if (targets.some(value => !Number.isInteger(value) || value < 0)) {
    throw new Error('Targets must be non-negative integers separated by commas.');
  }
  return {
    ticker: $('holding-ticker').value.trim().toUpperCase(),
    quantity: Number($('holding-quantity').value),
    avg_cost: Number($('holding-avg-cost').value),
    entry_date: $('holding-entry-date').value,
    stop_loss: $('holding-stop-loss').value ? Number($('holding-stop-loss').value) : null,
    status: $('holding-status').value,
    note: $('holding-note').value.trim() || null,
    targets,
  };
}

function editHolding(holding) {
  $('holding-id').value = holding.id;
  $('holding-ticker').value = holding.ticker;
  $('holding-ticker').disabled = true;
  $('holding-quantity').value = holding.quantity;
  $('holding-avg-cost').value = holding.avg_cost;
  $('holding-entry-date').value = holding.entry_date;
  $('holding-stop-loss').value = holding.stop_loss ?? '';
  $('holding-status').value = holding.status;
  $('holding-targets').value = (holding.targets || []).join(', ');
  $('holding-note').value = holding.note || '';
  $('holding-submit').textContent = 'Save adjustment';
  $('holding-cancel').hidden = false;
}

function resetHoldingForm() {
  $('holding-form').reset();
  $('holding-id').value = '';
  $('holding-ticker').disabled = false;
  $('holding-status').value = 'HOLDING';
  $('holding-submit').textContent = 'Add holding';
  $('holding-cancel').hidden = true;
}

async function saveHolding(event) {
  event.preventDefault();
  try {
    const id = $('holding-id').value;
    const payload = holdingPayload();
    if (!payload.ticker || !payload.entry_date) throw new Error('Ticker and entry date are required.');
    await adminRequest(id ? `/api/v1/stocks/holdings/${id}` : '/api/v1/stocks/holdings', {
      method: id ? 'PATCH' : 'POST',
      body: JSON.stringify(id ? Object.fromEntries(Object.entries(payload).filter(([key]) => key !== 'ticker')) : payload),
    });
    resetHoldingForm();
    await loadStockData();
  } catch (error) {
    setStatus($('stocks-status'), error.message, 'error');
  }
}

async function deleteHolding(id) {
  const holding = (stockState.portfolio?.holdings || []).find(item => item.id === id);
  if (!holding || !confirm(`Close ${holding.ticker}: this creates a zero-quantity adjustment and keeps all trade history.`)) return;
  try {
    await adminRequest(`/api/v1/stocks/holdings/${id}`, { method: 'DELETE' });
    await loadStockData();
  } catch (error) {
    setStatus($('stocks-status'), error.message, 'error');
  }
}

function renderWatchlist(watchlist) {
  const list = $('watchlist-list');
  if (!watchlist.length) {
    list.innerHTML = '<span class="empty-note">No watchlist tickers.</span>';
    return;
  }
  list.innerHTML = watchlist.map(ticker => `
    <span class="chip"><strong>${escapeHtml(ticker)}</strong><button type="button" data-watch-delete="${escapeHtml(ticker)}">Delete</button></span>
  `).join('');
}

async function saveWatchlistItem(event) {
  event.preventDefault();
  const ticker = $('watchlist-ticker').value.trim().toUpperCase();
  if (!ticker) {
    setStatus($('stocks-status'), 'Watchlist ticker is required.', 'error');
    return;
  }
  try {
    await adminRequest('/api/v1/stocks/watchlist', {
      method: 'POST',
      body: JSON.stringify({ ticker }),
    });
    $('watchlist-ticker').value = '';
    await loadStockData();
  } catch (error) {
    setStatus($('stocks-status'), error.message, 'error');
  }
}

async function deleteWatchlistItem(ticker) {
  if (!confirm(`Delete ${ticker} from watchlist?`)) return;
  try {
    await adminRequest(`/api/v1/stocks/watchlist/${encodeURIComponent(ticker)}`, { method: 'DELETE' });
    await loadStockData();
  } catch (error) {
    setStatus($('stocks-status'), error.message, 'error');
  }
}

function renderJournals(journals) {
  const rows = Object.values(journals);
  const body = $('journals-body');
  if (!rows.length) {
    body.innerHTML = '<tr><td colspan="5" class="empty-cell">No journals.</td></tr>';
    return;
  }
  body.innerHTML = rows.map(journal => `
    <tr>
      <td><span class="ticker-badge">${escapeHtml(journal.ticker)}</span></td>
      <td>${escapeHtml(journal.buffett || '-').slice(0, 90)}</td>
      <td>${(journal.bull || []).length}</td>
      <td>${(journal.bear || []).length}</td>
      <td class="row-actions">
        <button type="button" data-journal-edit="${escapeHtml(journal.ticker)}">Edit</button>
        <button type="button" data-journal-delete="${escapeHtml(journal.ticker)}" class="danger-link">Delete</button>
      </td>
    </tr>
  `).join('');
}

function editJournal(ticker) {
  const journal = stockState.journals[ticker];
  if (!journal) return;
  $('journal-ticker').value = journal.ticker;
  $('journal-buffett').value = journal.buffett || '';
  $('journal-bull').value = (journal.bull || []).join('\n');
  $('journal-bear').value = (journal.bear || []).join('\n');
}

async function saveJournal(event) {
  event.preventDefault();
  const ticker = $('journal-ticker').value.trim().toUpperCase();
  if (!ticker) {
    setStatus($('stocks-status'), 'Journal ticker is required.', 'error');
    return;
  }
  const exists = Boolean(stockState.journals[ticker]);
  const payload = {
    ticker,
    buffett: $('journal-buffett').value.trim(),
    bull: linesFromTextarea('journal-bull'),
    bear: linesFromTextarea('journal-bear'),
  };
  try {
    await adminRequest(exists ? `/api/v1/stocks/journals/${encodeURIComponent(ticker)}` : '/api/v1/stocks/journals', {
      method: exists ? 'PATCH' : 'POST',
      body: JSON.stringify(exists ? { buffett: payload.buffett, bull: payload.bull, bear: payload.bear } : payload),
    });
    await loadStockData();
  } catch (error) {
    setStatus($('stocks-status'), error.message, 'error');
  }
}

async function deleteJournal(ticker = '') {
  const target = ticker || $('journal-ticker').value.trim().toUpperCase();
  if (!target) {
    setStatus($('stocks-status'), 'Choose a journal ticker to delete.', 'error');
    return;
  }
  if (!confirm(`Delete journal ${target} and related trades?`)) return;
  try {
    await adminRequest(`/api/v1/stocks/journals/${encodeURIComponent(target)}`, { method: 'DELETE' });
    $('journal-form').reset();
    await loadStockData();
  } catch (error) {
    setStatus($('stocks-status'), error.message, 'error');
  }
}

function allTrades(journals) {
  return Object.values(journals).flatMap(journal => (journal.trades || []).map(trade => ({ ...trade, ticker: trade.ticker || journal.ticker })));
}

function renderTrades(rows) {
  const body = $('trades-body');
  if (!rows.length) {
    body.innerHTML = '<tr><td colspan="9" class="empty-cell">No trades.</td></tr>';
    return;
  }
  body.innerHTML = rows.map(trade => `
    <tr>
      <td><span class="ticker-badge">${escapeHtml(trade.ticker)}</span></td>
      <td>${escapeHtml(trade.date)}</td>
      <td><span class="trade-type-badge ${semanticClass(trade.type)}">${escapeHtml(trade.type)}</span></td>
      <td>${Number(trade.quantity || 0).toLocaleString()}</td>
      <td>${Number(trade.price).toLocaleString()}</td>
      <td>${trade.stop_loss == null ? '-' : Number(trade.stop_loss).toLocaleString()}</td>
      <td>${escapeHtml(trade.pnl || '-')}</td>
      <td>${escapeHtml(trade.note || '-')}</td>
      <td class="row-actions">
        <button type="button" data-trade-edit="${trade.id}">Edit</button>
        <button type="button" data-trade-delete="${trade.id}" class="danger-link">Delete</button>
      </td>
    </tr>
  `).join('');
}

function renderStockAudit(logs, filter) {
  const rows = logs.filter(log => !filter.ticker || log.ticker === filter.ticker);
  const body = $('stock-audit-body');
  if (!rows.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty-cell">No matching admin changes.</td></tr>';
    return;
  }
  body.innerHTML = rows.map(log => {
    const before = log.before_json ? JSON.parse(log.before_json) : null;
    const after = log.after_json ? JSON.parse(log.after_json) : null;
    const change = after || before || {};
    return `<tr>
      <td>${escapeHtml(formatDateLabel(log.created_at))}</td>
      <td>${escapeHtml(log.actor)}</td>
      <td>${escapeHtml(log.action)}</td>
      <td>${escapeHtml(log.entity_type)} #${escapeHtml(log.entity_id || '-')}</td>
      <td>${log.ticker ? `<span class="ticker-badge">${escapeHtml(log.ticker)}</span>` : '-'}</td>
      <td class="audit-change">${escapeHtml(JSON.stringify(change))}</td>
    </tr>`;
  }).join('');
}

function editTrade(id) {
  const trade = allTrades(stockState.journals).find(item => item.id === id);
  if (!trade) return;
  $('trade-id').value = trade.id;
  $('trade-ticker').value = trade.ticker;
  $('trade-ticker').disabled = true;
  $('trade-date').value = trade.date;
  $('trade-type').value = trade.type;
  $('trade-quantity').value = trade.quantity || 0;
  $('trade-price').value = trade.price;
  $('trade-stop-loss').value = trade.stop_loss ?? '';
  $('trade-pnl').value = trade.pnl || '';
  $('trade-note').value = trade.note || '';
  $('trade-submit').textContent = 'Save trade';
  $('trade-cancel').hidden = false;
}

function resetTradeForm() {
  $('trade-form').reset();
  $('trade-id').value = '';
  $('trade-ticker').disabled = false;
  $('trade-date').value = today();
  $('trade-submit').textContent = 'Add trade';
  $('trade-cancel').hidden = true;
}

async function saveTrade(event) {
  event.preventDefault();
  const id = $('trade-id').value;
  const payload = {
    ticker: $('trade-ticker').value.trim().toUpperCase(),
    date: $('trade-date').value,
    type: $('trade-type').value,
    quantity: Number($('trade-quantity').value),
    price: Number($('trade-price').value),
    stop_loss: $('trade-stop-loss').value ? Number($('trade-stop-loss').value) : null,
    pnl: $('trade-pnl').value.trim() || null,
    note: $('trade-note').value.trim() || null,
  };
  if (!payload.ticker || !payload.date || payload.quantity <= 0) {
    setStatus($('stocks-status'), 'Ticker, trade date, and positive quantity are required.', 'error');
    return;
  }
  try {
    await adminRequest(id ? `/api/v1/stocks/trades/${id}` : '/api/v1/stocks/trades', {
      method: id ? 'PATCH' : 'POST',
      body: JSON.stringify(id ? Object.fromEntries(Object.entries(payload).filter(([key]) => key !== 'ticker')) : payload),
    });
    resetTradeForm();
    await loadStockData();
  } catch (error) {
    setStatus($('stocks-status'), error.message, 'error');
  }
}

async function deleteTrade(id) {
  if (!confirm('Delete this trade?')) return;
  try {
    await adminRequest(`/api/v1/stocks/trades/${id}`, { method: 'DELETE' });
    await loadStockData();
  } catch (error) {
    setStatus($('stocks-status'), error.message, 'error');
  }
}

function skillsToText(skills = []) {
  return skills.map(skill => `${skill.name} | ${skill.level}`).join('\n');
}

function offersToText(offers = []) {
  return offers.map(offer => `${offer.kicker} | ${offer.title} | ${offer.description}`).join('\n');
}

function parseSkills() {
  return splitRows('portfolio-skills', 2).map(([name, levelText]) => {
    const level = Number(levelText);
    if (!Number.isInteger(level) || level < 0 || level > 100) {
      throw new Error('Skill levels must be whole numbers from 0 to 100.');
    }
    return { name, level };
  });
}

function parseOffers() {
  return splitRows('portfolio-offers', 3).map(([kicker, title, ...descriptionParts]) => ({
    kicker,
    title,
    description: descriptionParts.join(' | '),
  }));
}

function defaultProject(nextId) {
  const number = String(nextId).padStart(2, '0');
  return {
    id: nextId,
    number,
    name: 'New project',
    audience: 'Target audience',
    desc: 'Short project description',
    outcome: 'What this project proves.',
    tech: [],
    category: 'frontend',
    link: 'case-studies/new-project.html',
    demoLink: '../new-project/',
    github: 'https://github.com/robinlebnvanh/html-portfolio',
    date: 'Draft',
    visual: 'dashboard',
    linkLabel: 'Read case study',
    demoLabel: 'Open demo',
  };
}

function projectField(project, index, field, label, options = {}) {
  const value = project[field] ?? '';
  if (options.textarea) {
    return `
      <label class="field">
        <span>${label}</span>
        <textarea data-project-index="${index}" data-project-field="${field}" rows="${options.rows || 3}" ${options.required ? 'required' : ''}>${escapeHtml(value)}</textarea>
      </label>
    `;
  }
  if (options.select) {
    return `
      <label class="field">
        <span>${label}</span>
        <select data-project-index="${index}" data-project-field="${field}">
          ${options.select.map(option => `<option value="${escapeHtml(option)}" ${option === value ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('')}
        </select>
      </label>
    `;
  }
  return `
    <label class="field">
      <span>${label}</span>
      <input data-project-index="${index}" data-project-field="${field}" value="${escapeHtml(value)}" ${options.type ? `type="${options.type}"` : ''} ${options.required ? 'required' : ''}>
    </label>
  `;
}

function renderPortfolioProjectList() {
  $('portfolio-project-count').textContent = `${portfolioProjects.length} selected project${portfolioProjects.length === 1 ? '' : 's'}.`;
  if (!portfolioProjects.length) {
    projectList.innerHTML = '<p class="empty-note">No projects. Add one project before saving.</p>';
    return;
  }
  projectList.innerHTML = portfolioProjects.map((project, index) => `
    <button class="project-list-button ${index === selectedProjectIndex ? 'active' : ''}" type="button" data-project-select="${index}">
      <strong>${escapeHtml(project.number || String(index + 1).padStart(2, '0'))} / ${escapeHtml(project.name || 'Untitled project')}</strong>
      <span>${escapeHtml(project.category || 'uncategorized')} / ${escapeHtml(project.date || 'No label')}</span>
    </button>
  `).join('');
}

function renderPortfolioProjectEditor() {
  if (!portfolioProjects.length) {
    projectEditor.innerHTML = '<p class="empty-note">Select or add a project to edit its content.</p>';
    renderPortfolioProjectList();
    return;
  }
  const index = Math.min(selectedProjectIndex, portfolioProjects.length - 1);
  const project = portfolioProjects[index];
  selectedProjectIndex = index;
  projectEditor.innerHTML = `
    <article class="project-editor-card" data-project-card="${index}">
      <div class="project-editor-header">
        <div class="project-editor-title">
          <strong>${escapeHtml(project.number || String(index + 1).padStart(2, '0'))} / ${escapeHtml(project.name || 'Untitled project')}</strong>
          <span>${escapeHtml(project.audience || 'No audience set')}</span>
        </div>
        <div class="project-editor-controls">
          <button type="button" data-project-move="up" data-project-index="${index}" ${index === 0 ? 'disabled' : ''}>Up</button>
          <button type="button" data-project-move="down" data-project-index="${index}" ${index === portfolioProjects.length - 1 ? 'disabled' : ''}>Down</button>
          <button class="danger-link" type="button" data-project-delete="${index}">Delete</button>
        </div>
      </div>
      <div class="form-grid three">
        ${projectField(project, index, 'id', 'ID', { type: 'number', required: true })}
        ${projectField(project, index, 'number', 'Number', { required: true })}
        ${projectField(project, index, 'date', 'Label', { required: true })}
        ${projectField(project, index, 'name', 'Name', { required: true })}
        ${projectField(project, index, 'category', 'Category', { select: ['tool', 'frontend', 'backend', 'full-stack', 'automation'] })}
        ${projectField(project, index, 'visual', 'Visual key')}
      </div>
      ${projectField(project, index, 'audience', 'Audience', { required: true })}
      ${projectField(project, index, 'desc', 'Description', { textarea: true, rows: 3, required: true })}
      ${projectField(project, index, 'outcome', 'Outcome', { textarea: true, rows: 3, required: true })}
      <div class="form-grid">
        ${projectField({ ...project, tech: (project.tech || []).join(', ') }, index, 'tech', 'Tech tags')}
        ${projectField(project, index, 'github', 'GitHub URL')}
        ${projectField(project, index, 'link', 'Case study link', { required: true })}
        ${projectField(project, index, 'demoLink', 'Demo link')}
        ${projectField(project, index, 'linkLabel', 'Case study label')}
        ${projectField(project, index, 'demoLabel', 'Demo label')}
      </div>
    </article>
  `;
  renderPortfolioProjectList();
}

function syncSelectedProjectFromEditor() {
  const card = projectEditor.querySelector('[data-project-card]');
  if (!card) return;
  const project = {};
  card.querySelectorAll('[data-project-field]').forEach(input => {
    const field = input.dataset.projectField;
    project[field] = input.value.trim();
  });
  project.id = Number(project.id);
  project.tech = tagsFromInput(project.tech || '');
  portfolioProjects[selectedProjectIndex] = project;
}

function projectsFromEditor() {
  syncSelectedProjectFromEditor();
  return portfolioProjects;
}

function syncProjectsJsonFromEditor() {
  $('portfolio-projects').value = JSON.stringify(projectsFromEditor(), null, 2);
}

function replaceProjects(projects, nextSelectedIndex = selectedProjectIndex) {
  portfolioProjects = projects;
  selectedProjectIndex = Math.max(0, Math.min(nextSelectedIndex, Math.max(0, portfolioProjects.length - 1)));
  $('portfolio-projects').value = JSON.stringify(projects, null, 2);
  renderPortfolioProjectEditor();
}

function parseProjects() {
  try {
    const projects = JSON.parse($('portfolio-projects').value);
    if (!Array.isArray(projects) || !projects.length) {
      throw new Error('Projects JSON must be a non-empty array.');
    }
    return projects.map(project => ({
      ...project,
      tech: Array.isArray(project.tech) ? project.tech : [],
    }));
  } catch (error) {
    throw new Error(`Projects JSON is invalid: ${error.message}`);
  }
}

function fillPortfolioForm(content) {
  portfolioContent = content;
  $('portfolio-hero-eyebrow').value = content.hero_eyebrow || '';
  $('portfolio-hero-title').value = content.hero_title || '';
  $('portfolio-hero-intro').value = content.hero_intro || '';
  $('portfolio-hero-location').value = content.hero_location || '';
  $('portfolio-hero-experience').value = content.hero_experience || '';
  $('portfolio-about-title').value = content.about_title || '';
  $('portfolio-about-body').value = (content.about_body || []).join('\n');
  $('portfolio-github-url').value = content.github_url || '';
  $('portfolio-skills').value = skillsToText(content.skills || []);
  $('portfolio-studio-title').value = content.studio_title || '';
  $('portfolio-studio-intro').value = content.studio_intro || '';
  $('portfolio-offers').value = offersToText(content.offers || []);
  replaceProjects(content.projects || []);
  $('portfolio-contact-title').value = content.contact_title || '';
  $('portfolio-contact-intro').value = content.contact_intro || '';
  $('portfolio-contact-email').value = content.contact_email || '';
  setPortfolioDirty(false);
  renderPortfolioPreview(content);
}

function portfolioPayload() {
  syncProjectsJsonFromEditor();
  return {
    hero_eyebrow: $('portfolio-hero-eyebrow').value.trim(),
    hero_title: $('portfolio-hero-title').value.trim(),
    hero_intro: $('portfolio-hero-intro').value.trim(),
    hero_location: $('portfolio-hero-location').value.trim(),
    hero_experience: $('portfolio-hero-experience').value.trim(),
    about_title: $('portfolio-about-title').value.trim(),
    about_body: linesFromTextarea('portfolio-about-body'),
    github_url: $('portfolio-github-url').value.trim(),
    studio_title: $('portfolio-studio-title').value.trim(),
    studio_intro: $('portfolio-studio-intro').value.trim(),
    offers: parseOffers(),
    contact_title: $('portfolio-contact-title').value.trim(),
    contact_intro: $('portfolio-contact-intro').value.trim(),
    contact_email: $('portfolio-contact-email').value.trim(),
    skills: parseSkills(),
    projects: parseProjects(),
  };
}

function isValidUrlOrRelative(value) {
  if (!value) return true;
  try {
    new URL(value, window.location.href);
    return true;
  } catch {
    return false;
  }
}

function validatePortfolioPayload(payload) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.contact_email)) {
    throw new Error('Portfolio contact email is invalid.');
  }
  payload.projects.forEach(project => {
    ['link', 'demoLink', 'github'].forEach(field => {
      if (!isValidUrlOrRelative(project[field])) {
        throw new Error(`${project.name || 'Project'} has an invalid ${field}.`);
      }
    });
  });
}

function savePortfolioDraft() {
  try {
    localStorage.setItem(portfolioDraftKey, JSON.stringify(portfolioPayload()));
  } catch (error) {
    setStatus($('portfolio-status'), `Draft autosave skipped: ${error.message}`, 'error');
  }
}

function portfolioVersions() {
  try {
    return JSON.parse(localStorage.getItem(portfolioVersionsKey) || '[]');
  } catch {
    return [];
  }
}

function savePortfolioVersion(content) {
  if (!content) return;
  const versions = portfolioVersions();
  versions.unshift({
    saved_at: new Date().toISOString(),
    content,
  });
  localStorage.setItem(portfolioVersionsKey, JSON.stringify(versions.slice(0, 5)));
}

function restorePortfolioDraft() {
  const draft = localStorage.getItem(portfolioDraftKey);
  if (!draft) {
    setStatus($('portfolio-status'), 'No local draft found.', 'warning');
    return;
  }
  try {
    fillPortfolioForm(JSON.parse(draft));
    setPortfolioDirty(true);
    setStatus($('portfolio-status'), 'Local draft restored. Review before saving.', 'success');
  } catch (error) {
    setStatus($('portfolio-status'), `Draft restore failed: ${error.message}`, 'error');
  }
}

function restoreLastPortfolioVersion() {
  const [lastVersion] = portfolioVersions();
  if (!lastVersion?.content) {
    setStatus($('portfolio-status'), 'No local version found.', 'warning');
    return;
  }
  fillPortfolioForm(lastVersion.content);
  setPortfolioDirty(true);
  setStatus($('portfolio-status'), `Restored version from ${formatDateLabel(lastVersion.saved_at)}.`, 'success');
}

function renderPortfolioPreview(content = null) {
  if (!portfolioPreview) return;
  const payload = content || portfolioPayload();
  const projects = payload.projects || [];
  const offers = payload.offers || [];
  portfolioPreview.innerHTML = `
    <div class="preview-header">
      <span class="module-kicker">Preview</span>
      <strong>${escapeHtml(payload.hero_title || 'Untitled portfolio')}</strong>
      <p>${escapeHtml(payload.hero_intro || '')}</p>
    </div>
    <div class="preview-grid">
      <section>
        <h4>Offers</h4>
        ${offers.slice(0, 4).map(offer => `
          <p><strong>${escapeHtml(offer.title)}</strong><br><span>${escapeHtml(offer.description)}</span></p>
        `).join('') || '<p class="empty-note">No offers.</p>'}
      </section>
      <section>
        <h4>Selected work</h4>
        ${projects.slice(0, 6).map(project => `
          <p><strong>${escapeHtml(project.number)} / ${escapeHtml(project.name)}</strong><br><span>${escapeHtml(project.category)} / ${escapeHtml(project.date)}</span></p>
        `).join('') || '<p class="empty-note">No projects.</p>'}
      </section>
    </div>
  `;
}

async function loadPortfolioContent() {
  try {
    setStatus($('portfolio-status'), 'Loading portfolio content...');
    const payload = await adminRequest('/api/v1/admin/portfolio/content');
    fillPortfolioForm(payload.content);
    setStatus($('portfolio-status'), 'Loaded managed portfolio content.', 'success');
  } catch (error) {
    setStatus($('portfolio-status'), error.message, 'error');
  }
}

async function savePortfolioContent(event) {
  event.preventDefault();
  try {
    setStatus($('portfolio-status'), 'Saving portfolio content...');
    const payloadToSave = portfolioPayload();
    validatePortfolioPayload(payloadToSave);
    savePortfolioVersion(portfolioContent);
    const payload = await adminRequest('/api/v1/admin/portfolio/content', {
      method: 'PATCH',
      body: JSON.stringify(payloadToSave),
    });
    fillPortfolioForm(payload.content);
    localStorage.removeItem(portfolioDraftKey);
    setStatus($('portfolio-status'), 'Portfolio content saved.', 'success');
    setPortfolioDirty(false);
  } catch (error) {
    setStatus($('portfolio-status'), error.message, 'error');
  }
}

function leadStatusOptions(current) {
  return leadStatuses.map(statusValue => `
    <option value="${statusValue}" ${statusValue === current ? 'selected' : ''}>${leadStatusLabels[statusValue]}</option>
  `).join('');
}

function jobStageOptions(current) {
  return [''].concat(jobStages).map(stage => `
    <option value="${stage}" ${stage === (current || '') ? 'selected' : ''}>${stage ? jobStageLabels[stage] : 'Not a job yet'}</option>
  `).join('');
}

function leadStatusBadge(status) {
  const label = leadStatusLabels[status] || String(status || 'new').replace('_', ' ');
  return `<span class="lead-status-badge ${escapeHtml(status || 'new')}">${escapeHtml(label)}</span>`;
}

function jobStageBadge(stage) {
  if (!stage) return '<span class="lead-status-badge">Lead only</span>';
  return `<span class="lead-status-badge job-${escapeHtml(stage)}">${escapeHtml(jobStageLabels[stage] || stage)}</span>`;
}

function leadContactLine(lead) {
  return [lead.email, lead.phone].filter(Boolean).map(escapeHtml).join('<br>') || '<span class="empty-note">No contact method</span>';
}

function filteredLeads() {
  const channel = $('lead-channel-filter').value;
  return serviceLeads.filter(lead => channel === 'all' || lead.channel === channel);
}

function renderLeadMetrics(leads) {
  const metrics = $('lead-metrics');
  const today = todayIso();
  const overdue = leads.filter(lead => lead.follow_up_at && lead.follow_up_at < today && lead.status !== 'closed').length;
  const booked = leads.filter(lead => lead.status === 'booked').length;
  const activeJobs = leads.filter(lead => lead.job_stage && !['delivered', 'paid'].includes(lead.job_stage)).length;
  const dueSoon = leads.filter(lead => lead.deadline_at && lead.deadline_at <= today && lead.job_stage && !['delivered', 'paid'].includes(lead.job_stage)).length;
  metrics.innerHTML = [
    ['Visible leads', leads.length],
    ['Booked', booked],
    ['Active jobs', activeJobs],
    ['Follow-up overdue', overdue],
    ['Job due today', dueSoon],
  ].map(([label, value]) => `
    <article class="lead-metric-card">
      <span>${escapeHtml(label)}</span>
      <strong>${escapeHtml(value)}</strong>
    </article>
  `).join('');
}

function renderLeadPipeline(leads) {
  const board = $('lead-pipeline');
  board.innerHTML = leadStatuses.map(status => {
    const items = leads.filter(lead => lead.status === status);
    return `
      <section class="pipeline-column">
        <div class="pipeline-heading">
          <strong>${leadStatusLabels[status]}</strong>
          <span>${items.length}</span>
        </div>
        ${items.slice(0, 6).map(lead => `
          <button class="pipeline-card" type="button" data-lead-open="${lead.id}">
            <strong>${escapeHtml(lead.customer_name)}</strong>
            <span>${escapeHtml(lead.package_name)} / ${formatDateLabel(lead.follow_up_at)}</span>
          </button>
        `).join('') || '<p class="empty-note">No leads.</p>'}
      </section>
    `;
  }).join('');
}

function quickActionLinks(lead) {
  const links = [];
  if (lead.email) {
    links.push(`<a class="module-action" href="mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(`Re: ${lead.package_name}`)}">Email</a>`);
  }
  if (lead.phone) {
    const phone = normalizePhone(lead.phone);
    links.push(`<a class="module-action" href="tel:${escapeHtml(phone)}">Call</a>`);
    links.push(`<a class="module-action" href="https://zalo.me/${escapeHtml(phone.replace(/^\\+?84/, '0'))}" target="_blank" rel="noreferrer">Zalo</a>`);
    links.push(`<a class="module-action" href="https://wa.me/${escapeHtml(phone.replace(/^\\+/, ''))}" target="_blank" rel="noreferrer">WhatsApp</a>`);
  }
  links.push(`<button class="module-action" type="button" data-copy-quote="${lead.id}">Copy quote</button>`);
  return links.join('');
}

function renderLeadTimeline(leadId) {
  const activities = leadActivities[leadId] || [];
  if (!activities.length) return '<p class="empty-note">No timeline activity yet.</p>';
  return activities.map(activity => `
    <article class="timeline-item">
      <span>${escapeHtml(activity.activity_type)} / ${formatDateLabel(activity.created_at)}</span>
      <p>${escapeHtml(activity.note)}</p>
    </article>
  `).join('');
}

function renderLeadDetail(lead = null) {
  const panel = $('lead-detail-panel');
  if (!lead) {
    panel.innerHTML = '<p class="empty-note">Select a lead to review timeline and job details.</p>';
    return;
  }
  selectedLeadId = lead.id;
  panel.innerHTML = `
    <div class="detail-header">
      <div>
        <p class="eyebrow">Lead detail</p>
        <h4>${escapeHtml(lead.customer_name)}</h4>
        <p>${escapeHtml(lead.business_name)} / ${escapeHtml(lead.package_name)}</p>
      </div>
      <div class="detail-badges">
        ${leadStatusBadge(lead.status)}
        ${jobStageBadge(lead.job_stage)}
      </div>
    </div>
    <div class="quick-actions">${quickActionLinks(lead)}</div>
    <form class="job-editor" data-job-form="${lead.id}">
      <div class="form-grid three">
        <label class="field"><span>Job stage</span><select data-job-stage="${lead.id}">${jobStageOptions(lead.job_stage)}</select></label>
        <label class="field"><span>Quote</span><input data-job-quote="${lead.id}" type="number" min="0" step="1" value="${escapeHtml(lead.quoted_amount ?? '')}" placeholder="150000"></label>
        <label class="field"><span>Currency</span><select data-job-currency="${lead.id}"><option value="">-</option><option value="VND" ${lead.quote_currency === 'VND' ? 'selected' : ''}>VND</option><option value="AUD" ${lead.quote_currency === 'AUD' ? 'selected' : ''}>AUD</option><option value="USD" ${lead.quote_currency === 'USD' ? 'selected' : ''}>USD</option></select></label>
        <label class="field"><span>Deadline</span><input data-job-deadline="${lead.id}" type="date" value="${escapeHtml(lead.deadline_at || '')}"></label>
        <label class="field"><span>Revisions</span><input data-job-revisions="${lead.id}" type="number" min="0" step="1" value="${escapeHtml(lead.revision_count ?? 0)}"></label>
        <label class="field"><span>Paid date</span><input data-job-paid="${lead.id}" type="date" value="${escapeHtml(lead.paid_at || '')}"></label>
      </div>
      <label class="field"><span>Client files</span><input data-job-files="${lead.id}" value="${escapeHtml(lead.file_url || '')}" placeholder="Google Drive / Dropbox / WeTransfer link"></label>
      <label class="field"><span>Delivery link</span><input data-job-delivery="${lead.id}" value="${escapeHtml(lead.delivery_url || '')}" placeholder="Final delivery link"></label>
      <div class="form-actions">
        <button class="primary-button" type="button" data-job-save="${lead.id}">Save job</button>
      </div>
    </form>
    <div class="timeline-block">
      <div class="block-heading">
        <h4>Timeline</h4>
        <button class="module-action" type="button" data-activity-load="${lead.id}">Refresh timeline</button>
      </div>
      <div class="timeline-list">${renderLeadTimeline(lead.id)}</div>
    </div>
  `;
}

function renderLeads(leads) {
  const body = $('leads-body');
  const cards = $('leads-cards');
  const visibleLeads = leads;
  renderLeadMetrics(visibleLeads);
  renderLeadPipeline(visibleLeads);
  if (!leads.length) {
    body.innerHTML = '<tr><td colspan="9" class="empty-cell">No service leads for this filter.</td></tr>';
    cards.innerHTML = '<p class="empty-note">No service leads for this filter.</p>';
    renderLeadDetail(null);
    return;
  }

  body.innerHTML = leads.map(lead => `
    <tr data-lead-row="${lead.id}">
      <td>${escapeHtml(lead.channel || 'form')}<br><span class="empty-note">${escapeHtml(lead.source)} / ${escapeHtml(lead.business_name)}</span></td>
      <td><strong>${escapeHtml(lead.customer_name)}</strong><br><span class="empty-note">${leadContactLine(lead)}</span></td>
      <td><input class="lead-date-input" type="date" data-lead-follow-up="${lead.id}" value="${escapeHtml(lead.follow_up_at || '')}"><br><span class="empty-note">${escapeHtml(lead.preferred_date || 'No preferred date')}</span></td>
      <td>${escapeHtml(lead.package_name)}<br>${jobStageBadge(lead.job_stage)}<br><span class="empty-note">${moneyLabel(lead.quoted_amount, lead.quote_currency)}</span></td>
      <td>${escapeHtml(lead.message).slice(0, 180)}</td>
      <td>
        ${leadStatusBadge(lead.status)}
        <select class="lead-status-select" data-lead-status="${lead.id}">
          ${leadStatusOptions(lead.status)}
        </select>
      </td>
      <td><textarea class="lead-note-input" data-lead-note="${lead.id}" placeholder="Next action">${escapeHtml(lead.admin_note || '')}</textarea></td>
      <td><textarea class="lead-note-input" data-lead-activity="${lead.id}" placeholder="Add call/email note"></textarea></td>
      <td class="row-actions">
        <button type="button" data-lead-open="${lead.id}">Open</button>
        <button type="button" data-lead-save="${lead.id}">Save</button>
      </td>
    </tr>
  `).join('');

  cards.innerHTML = leads.map(lead => `
    <article class="lead-card" data-lead-row="${lead.id}">
      <div class="lead-card-header">
        <div>
          <h4>${escapeHtml(lead.customer_name)}</h4>
          <p class="lead-card-meta">${escapeHtml(lead.channel || 'form')} / ${escapeHtml(lead.email || lead.phone || 'No contact method')}</p>
        </div>
        ${leadStatusBadge(lead.status)}
      </div>
      <p class="lead-card-meta">${escapeHtml(lead.source)} / ${escapeHtml(lead.business_name)} / ${escapeHtml(lead.package_name)}</p>
      <p class="lead-card-meta">${jobStageBadge(lead.job_stage)} / ${moneyLabel(lead.quoted_amount, lead.quote_currency)} / Deadline: ${formatDateLabel(lead.deadline_at)}</p>
      <p class="lead-card-meta">Follow-up: ${escapeHtml(lead.follow_up_at || 'Not set')} / Preferred: ${escapeHtml(lead.preferred_date || 'Not set')}</p>
      <p class="lead-card-message">${escapeHtml(lead.message).slice(0, 220)}</p>
      <div class="lead-card-controls">
        <label class="field">
          <span>Status</span>
          <select class="lead-status-select" data-lead-status="${lead.id}">
            ${leadStatusOptions(lead.status)}
          </select>
        </label>
        <label class="field">
          <span>Follow-up date</span>
          <input class="lead-date-input" type="date" data-lead-follow-up="${lead.id}" value="${escapeHtml(lead.follow_up_at || '')}">
        </label>
        <label class="field">
          <span>Admin note</span>
          <textarea class="lead-note-input" data-lead-note="${lead.id}" placeholder="Next action">${escapeHtml(lead.admin_note || '')}</textarea>
        </label>
        <label class="field">
          <span>Activity note</span>
          <textarea class="lead-note-input" data-lead-activity="${lead.id}" placeholder="Add call/email note"></textarea>
        </label>
        <div class="form-actions">
          <button class="module-action" type="button" data-lead-open="${lead.id}">Open detail</button>
          <button class="module-action" type="button" data-lead-save="${lead.id}">Save lead</button>
        </div>
      </div>
    </article>
  `).join('');

  const selected = serviceLeads.find(lead => lead.id === selectedLeadId) || leads[0];
  renderLeadDetail(selected);
}

function manualLeadPayload() {
  const email = $('manual-lead-email').value.trim();
  const phone = $('manual-lead-phone').value.trim();
  if (!email && !phone) {
    throw new Error('Email or phone is required.');
  }
  return {
    source: 'admin-manual',
    channel: $('manual-lead-channel').value,
    business_name: 'Robin Le Portfolio',
    customer_name: $('manual-lead-name').value.trim(),
    email: email || null,
    phone: phone || null,
    preferred_date: null,
    follow_up_at: $('manual-lead-follow-up').value || null,
    package_name: $('manual-lead-package').value.trim(),
    message: $('manual-lead-message').value.trim(),
  };
}

async function createManualLead(event) {
  event.preventDefault();
  try {
    setStatus($('leads-status'), 'Creating manual lead...');
    await adminRequest('/api/v1/admin/leads', {
      method: 'POST',
      body: JSON.stringify(manualLeadPayload()),
    });
    $('manual-lead-form').reset();
    $('manual-lead-package').value = 'Portfolio contact';
    await loadLeads();
    setStatus($('leads-status'), 'Manual lead created.', 'success');
  } catch (error) {
    setStatus($('leads-status'), error.message, 'error');
  }
}

async function loadLeads() {
  try {
    const filter = $('lead-status-filter').value;
    const query = $('lead-search').value.trim();
    const params = new URLSearchParams({ status_filter: filter });
    if (query) params.set('q', query);
    setStatus($('leads-status'), 'Loading service leads...');
    const payload = await adminRequest(`/api/v1/admin/leads?${params.toString()}`);
    serviceLeads = payload.leads || [];
    renderLeads(filteredLeads());
    const total = payload.total ?? serviceLeads.length;
    setStatus($('leads-status'), `Loaded ${total} service leads.`, 'success');
    setStatus(leadCountValue, String(total), 'success');
    setStatus(leadCountDetail, 'Updated from the loaded lead list.', 'success');
  } catch (error) {
    setStatus($('leads-status'), error.message, 'error');
  }
}

async function openLeadDetail(leadId) {
  const lead = serviceLeads.find(item => item.id === Number(leadId));
  if (!lead) return;
  selectedLeadId = lead.id;
  renderLeadDetail(lead);
  await loadLeadActivities(lead.id);
}

async function loadLeadActivities(leadId) {
  try {
    const payload = await adminRequest(`/api/v1/admin/leads/${leadId}/activities`);
    leadActivities[leadId] = payload.activities || [];
    const lead = serviceLeads.find(item => item.id === Number(leadId));
    renderLeadDetail(lead);
  } catch (error) {
    setStatus($('leads-status'), error.message, 'error');
  }
}

async function saveLead(leadId, trigger = null) {
  const leadRow = trigger?.closest(`[data-lead-row="${leadId}"]`) || document;
  const statusSelect = leadRow.querySelector(`[data-lead-status="${leadId}"]`);
  const noteInput = leadRow.querySelector(`[data-lead-note="${leadId}"]`);
  const followUpInput = leadRow.querySelector(`[data-lead-follow-up="${leadId}"]`);
  const activityInput = leadRow.querySelector(`[data-lead-activity="${leadId}"]`);
  try {
    setStatus($('leads-status'), 'Saving lead...');
    await adminRequest(`/api/v1/admin/leads/${leadId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: statusSelect?.value,
        admin_note: noteInput?.value || null,
        follow_up_at: followUpInput?.value || null,
      }),
    });
    if (activityInput?.value.trim()) {
      await adminRequest(`/api/v1/admin/leads/${leadId}/activities`, {
        method: 'POST',
        body: JSON.stringify({
          activity_type: 'note',
          note: activityInput.value.trim(),
        }),
      });
    }
    await loadLeads();
    setStatus($('leads-status'), 'Lead updated.', 'success');
  } catch (error) {
    setStatus($('leads-status'), error.message, 'error');
  }
}

async function saveLeadJob(leadId, trigger = null) {
  const panel = trigger?.closest(`[data-job-form="${leadId}"]`) || document;
  const jobStage = panel.querySelector(`[data-job-stage="${leadId}"]`)?.value || null;
  const quoteValue = panel.querySelector(`[data-job-quote="${leadId}"]`)?.value;
  const revisionsValue = panel.querySelector(`[data-job-revisions="${leadId}"]`)?.value;
  try {
    setStatus($('leads-status'), 'Saving job details...');
    await adminRequest(`/api/v1/admin/leads/${leadId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: jobStage && jobStage !== 'paid' ? 'booked' : undefined,
        job_stage: jobStage,
        quoted_amount: quoteValue === '' ? null : Number(quoteValue),
        quote_currency: panel.querySelector(`[data-job-currency="${leadId}"]`)?.value || null,
        deadline_at: panel.querySelector(`[data-job-deadline="${leadId}"]`)?.value || null,
        file_url: panel.querySelector(`[data-job-files="${leadId}"]`)?.value || null,
        delivery_url: panel.querySelector(`[data-job-delivery="${leadId}"]`)?.value || null,
        revision_count: revisionsValue === '' ? 0 : Number(revisionsValue),
        paid_at: panel.querySelector(`[data-job-paid="${leadId}"]`)?.value || null,
      }),
    });
    await adminRequest(`/api/v1/admin/leads/${leadId}/activities`, {
      method: 'POST',
      body: JSON.stringify({
        activity_type: 'job_update',
        note: `Job updated: ${jobStage ? jobStageLabels[jobStage] : 'Lead only'}.`,
      }),
    });
    await loadLeads();
    await loadLeadActivities(leadId);
    setStatus($('leads-status'), 'Job details saved.', 'success');
  } catch (error) {
    setStatus($('leads-status'), error.message, 'error');
  }
}

async function copyLeadQuote(leadId) {
  const lead = serviceLeads.find(item => item.id === Number(leadId));
  if (!lead) return;
  const text = [
    `Hi ${lead.customer_name},`,
    '',
    `Thanks for your Photoshop editing request: ${lead.package_name}.`,
    `Quote: ${moneyLabel(lead.quoted_amount, lead.quote_currency)}.`,
    `Estimated deadline: ${formatDateLabel(lead.deadline_at)}.`,
    '',
    'Please send the original files and any reference/example images before I start.',
  ].join('\n');
  try {
    await navigator.clipboard.writeText(text);
    setStatus($('leads-status'), 'Quote summary copied.', 'success');
  } catch (error) {
    setStatus($('leads-status'), `Copy failed: ${error.message}`, 'error');
  }
}

function brisbaneDateIso() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Australia/Brisbane',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function formatAud(value) {
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
  }).format(Number(value) || 0);
}

function startOfCurrentWeek() {
  const date = new Date(`${brisbaneDateIso()}T00:00:00Z`);
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return date.toISOString().slice(0, 10);
}

function weekStartForDate(dateIso) {
  const date = new Date(`${dateIso}T00:00:00Z`);
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return date.toISOString().slice(0, 10);
}

function weekEndForStart(weekStart) {
  const date = new Date(`${weekStart}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 6);
  return date.toISOString().slice(0, 10);
}

function shortDateLabel(dateIso) {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${dateIso}T00:00:00Z`));
}

function weeklyPaymentFor(weekStart) {
  return weeklyPayments.find(payment => payment.week_start === weekStart) || null;
}

function expectedAmountForWeek(weekStart) {
  const weekEnd = weekEndForStart(weekStart);
  return cleaningShifts
    .filter(shift => shift.date >= weekStart && shift.date <= weekEnd)
    .reduce((total, shift) => total + Number(shift.amount || 0), 0);
}

function paymentStateForWeek(weekStart) {
  const payment = weeklyPaymentFor(weekStart);
  const expected = expectedAmountForWeek(weekStart);
  if (!payment) return { key: 'unpaid', label: 'Unpaid', expected, received: 0, difference: -expected };
  const received = Number(payment.received_amount || 0);
  const difference = received - expected;
  if (Math.abs(difference) < 0.01) return { key: 'paid', label: 'Paid in full', expected, received, difference: 0 };
  if (difference < 0) return { key: 'underpaid', label: 'Underpaid', expected, received, difference };
  return { key: 'overpaid', label: 'Overpaid', expected, received, difference };
}

const shiftSortLabels = {
  newest: 'New nhất',
  oldest: 'Cũ nhất',
  amount_desc: 'Highest income',
  amount_asc: 'Lowest income',
  hours_desc: 'Most hours',
  hours_asc: 'Fewest hours',
  address_asc: 'Address A–Z',
};

function normalizedSearchValue(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('vi');
}

function searchableContent(...values) {
  const parts = [];
  const visit = value => {
    if (value == null || typeof value === 'boolean') return;
    if (Array.isArray(value)) { value.forEach(visit); return; }
    if (typeof value === 'object') { Object.values(value).forEach(visit); return; }
    parts.push(String(value));
  };
  values.forEach(visit);
  return parts.join(' ');
}

function customFieldSearchContent(entity, fields = []) {
  const values = entity?.custom_values || {};
  return fields.flatMap(field => {
    const value = values[field.field_key];
    return value == null ? [] : [field.name, value];
  });
}

function globalSearchRecord({ type, section, id, title, subtitle = '', detail = '', action = null, source = null, fields = [] }) {
  return {
    type,
    section,
    id: id == null ? '' : String(id),
    title: String(title || '').trim(),
    subtitle: String(subtitle || '').trim(),
    detail: String(detail || '').trim(),
    searchText: searchableContent(title, subtitle, detail, source, customFieldSearchContent(source, fields)),
    action,
  };
}

function globalSearchRecordsFromData() {
  const records = [];
  const add = record => { if (record.title) records.push(record); };
  siteRegistry.forEach(site => add(globalSearchRecord({ type: 'Sites', section: 'sites', id: site.route, title: site.name, subtitle: site.category, detail: `${site.route} · ${site.description}`, action: 'site' })));
  blogPosts.forEach(post => add(globalSearchRecord({ type: 'Blog', section: 'blog', id: post.id, title: post.title, subtitle: `${post.status || 'draft'} · ${post.category || 'post'}`, detail: post.summary || post.slug, action: 'blog' })));
  serviceLeads.forEach(lead => add(globalSearchRecord({ type: 'Leads', section: 'leads', id: lead.id, title: lead.customer_name || lead.business_name || `Lead #${lead.id}`, subtitle: `${lead.status || 'new'} · ${lead.package_name || 'Inquiry'}`, detail: [lead.email, lead.message].filter(Boolean).join(' · '), action: 'lead' })));
  cleaningShifts.forEach(shift => add(globalSearchRecord({ type: 'Shifts', section: 'shifts', id: shift.id, title: shift.address || shift.date || `Shift #${shift.id}`, subtitle: `${shift.date || ''} · ${shift.start || ''}–${shift.end || ''}`, detail: shift.notes || '', action: 'shift' })));
  peopleState.people.forEach(person => add(globalSearchRecord({ type: 'People', section: 'people', id: person.id, title: person.display_name || person.full_name, subtitle: [person.job_title, person.organization].filter(Boolean).join(' · '), detail: [person.email, person.relationship].filter(Boolean).join(' · '), source: person, fields: peopleState.fields, action: 'person' })));
  companyState.companies.forEach(company => add(globalSearchRecord({ type: 'Companies', section: 'companies', id: company.id, title: company.name, subtitle: [company.industry, company.country].filter(Boolean).join(' · '), detail: company.description || company.email || '', source: company, fields: companyState.fields, action: 'company' })));
  projectState.projects.forEach(project => add(globalSearchRecord({ type: 'Projects', section: 'projects', id: project.id, title: project.name, subtitle: [project.code, project.status].filter(Boolean).join(' · '), detail: project.description || project.company?.name || '', source: project, fields: projectState.fields, action: 'project' })));
  taskState.tasks.forEach(task => add(globalSearchRecord({ type: 'Tasks', section: 'tasks', id: task.id, title: task.title, subtitle: [task.status, task.planned_date].filter(Boolean).join(' · '), detail: [task.owner, task.project, task.description].filter(Boolean).join(' · '), source: task, fields: taskState.fields, action: 'task' })));
  moneyState.wallets.forEach(wallet => add(globalSearchRecord({ type: 'Money · Wallet', section: 'money', id: wallet.id, title: wallet.name, subtitle: `${wallet.currency} · Wallet`, detail: wallet.balance == null ? '' : `${wallet.currency} ${Number(wallet.balance).toLocaleString()}`, action: 'wallet' })));
  moneyState.categories.forEach(category => add(globalSearchRecord({ type: 'Money · Category', section: 'money', id: category.id, title: category.name, subtitle: `${category.type || 'category'} · Category`, detail: category.parent?.name || '', action: 'category' })));
  moneyState.transactions.forEach(transaction => add(globalSearchRecord({ type: 'Money · Transactions', section: 'money', id: transaction.id, title: transaction.merchant || transaction.note || `Transaction #${transaction.id}`, subtitle: `${transaction.date || ''} · ${transaction.type || ''}`, detail: [transaction.wallet?.name, transaction.category?.name, transaction.amount && `${transaction.currency || ''} ${transaction.amount}`].filter(Boolean).join(' · '), action: 'transaction' })));
  moneyState.loans.forEach(loan => add(globalSearchRecord({ type: 'Money · Loans', section: 'money', id: loan.id, title: loan.counterparty, subtitle: `${loan.direction === 'receivable' ? 'Lend' : 'Borrow'} · ${loan.currency}`, detail: `${loan.currency} ${loan.principal_outstanding} remaining`, action: 'loan' })));
  return records;
}

async function ensureGlobalSearchData() {
  if (globalSearchLoaded) return;
  if (globalSearchLoading) return globalSearchLoading;
  globalSearchLoading = Promise.allSettled([
    adminRequest('/api/v1/admin/blog/posts').then(payload => { blogPosts = payload.posts || []; }),
    adminRequest('/api/v1/admin/leads?status_filter=all').then(payload => { serviceLeads = payload.leads || []; }),
    adminRequest('/api/v1/admin/shifts').then(payload => { cleaningShifts = payload.shifts || []; }),
    adminRequest('/api/v1/admin/people').then(payload => { peopleState.people = payload.people || []; peopleState.loaded = true; }),
    adminRequest('/api/v1/admin/people-fields').then(payload => { peopleState.fields = payload.fields || []; }),
    adminRequest('/api/v1/admin/companies').then(payload => { companyState.companies = payload.companies || []; companyState.loaded = true; }),
    adminRequest('/api/v1/admin/company-fields').then(payload => { companyState.fields = payload.fields || []; }),
    adminRequest('/api/v1/admin/projects').then(payload => { projectState.projects = payload.projects || []; projectState.loaded = true; }),
    adminRequest('/api/v1/admin/project-fields').then(payload => { projectState.fields = payload.fields || []; }),
    adminRequest('/api/v1/admin/tasks').then(payload => { taskState.tasks = payload.tasks || []; taskState.loaded = true; }),
    adminRequest('/api/v1/admin/task-fields').then(payload => { taskState.fields = payload.fields || []; }),
    adminRequest('/api/v1/admin/money/dashboard').then(payload => { moneyState.wallets = payload.wallets?.wallets || []; moneyState.categories = payload.categories?.categories || []; moneyState.transactions = payload.transactions?.transactions || []; moneyState.loans = payload.loans?.loans || []; moneyState.loaded = true; }),
  ]).then(results => {
    globalSearchIndex = globalSearchRecordsFromData();
    globalSearchLoaded = true;
    const failed = results.filter(result => result.status === 'rejected').length;
    return failed ? { partial: true, failed } : { partial: false, failed: 0 };
  }).finally(() => { globalSearchLoading = null; });
  return globalSearchLoading;
}

function globalSearchMatches(query) {
  const normalizedQuery = normalizedSearchValue(query);
  if (!normalizedQuery) return [];
  return globalSearchIndex
    .map(record => ({ record, haystack: normalizedSearchValue([record.searchText, record.type].join(' ')) }))
    .filter(item => item.haystack.includes(normalizedQuery))
    .sort((a, b) => {
      const aTitle = normalizedSearchValue(a.record.title);
      const bTitle = normalizedSearchValue(b.record.title);
      return Number(!aTitle.startsWith(normalizedQuery)) - Number(!bTitle.startsWith(normalizedQuery)) || a.record.title.localeCompare(b.record.title);
    })
    .map(item => item.record)
    .slice(0, 30);
}

function renderGlobalSearchResults(records) {
  globalSearchActiveIndex = Math.max(0, Math.min(globalSearchActiveIndex, records.length - 1));
  if (!records.length) {
    globalSearchResults.innerHTML = '<div class="global-search-empty">No matching content found.</div>';
    return;
  }
  globalSearchResults.innerHTML = records.map((record, index) => `
    <button class="global-search-result ${index === globalSearchActiveIndex ? 'is-active' : ''}" type="button" role="option" aria-selected="${index === globalSearchActiveIndex}" data-global-search-index="${index}">
      <span class="global-search-result-icon" aria-hidden="true">${escapeHtml(record.type.slice(0, 1))}</span>
      <span class="global-search-result-copy"><strong>${escapeHtml(record.title)}</strong><span>${escapeHtml(record.subtitle || record.type)}</span><small>${escapeHtml(record.detail)}</small></span>
      <span class="global-search-result-type">${escapeHtml(record.type)}</span>
    </button>`).join('');
}

async function openGlobalSearch() {
  if (!adminToken()) { showLogin('Please sign in before searching admin content.'); return; }
  globalSearchDialog.showModal();
  globalSearchInput.value = '';
  globalSearchResults.innerHTML = '<div class="global-search-loading">Indexing data…</div>';
  globalSearchStatus.textContent = 'Loading data from modules…';
  globalSearchInput.focus();
  const result = await ensureGlobalSearchData();
  globalSearchStatus.textContent = result.partial ? 'Some modules could not be loaded; showing available data.' : 'Search across admin modules.';
  renderGlobalSearchResults([]);
}

function closeGlobalSearch() { if (globalSearchDialog.open) globalSearchDialog.close(); }

function openGlobalSearchResult(record) {
  closeGlobalSearch();
  window.location.hash = record.action === 'person' ? `#people/${record.id}` : `#${record.section}`;
  showSection(record.section);
  const id = Number(record.id);
  if (record.action === 'person') selectPerson(id);
  if (record.action === 'company') selectCompany(id);
  if (record.action === 'project') selectProject(id);
  if (record.action === 'task') openTaskDialog(id);
  if (record.action === 'lead') openLeadDetail(id);
  if (record.action === 'blog') fillBlogForm(blogPosts.find(post => post.id === id) || null);
  if (record.action === 'shift') editCleaningShift(id);
  if (record.action === 'wallet') openMoneyWalletDialog(moneyState.wallets.find(wallet => wallet.id === id) || null);
  if (record.action === 'category') openMoneyCategoryDialog(moneyState.categories.find(category => category.id === id) || null);
  if (record.action === 'transaction') openMoneyTransactionDialog(moneyState.transactions.find(transaction => transaction.id === id) || null);
  if (record.action === 'loan') { const loan = moneyState.loans.find(item => item.id === id); setMoneyView('loans'); if (loan) openMoneyLoanPaymentDialog(loan); }
}

function shiftDateTimeValue(shift) {
  return `${shift.date || ''}T${shift.start || '00:00'}`;
}

function restoreShiftViewState() {
  const params = new URLSearchParams(window.location.search);
  const range = params.get('shift_range');
  const sort = params.get('shift_sort');
  if (['week', 'month', 'all'].includes(range)) shiftFilter.value = range;
  if (Object.hasOwn(shiftSortLabels, sort)) shiftSort.value = sort;
  const paymentFilter = params.get('shift_payment');
  if (['all', 'unpaid', 'paid', 'difference'].includes(paymentFilter)) shiftPaymentFilter.value = paymentFilter;
  const payrollFilter = params.get('payroll_status');
  if (['needs_attention', 'paid', 'all'].includes(payrollFilter)) payrollStatusFilter = payrollFilter;
  const hasHistoryState = ['shift_q', 'shift_sort', 'shift_page', 'shift_payment'].some(key => params.has(key));
  shiftActiveView = params.get('shift_view') === 'history' || (params.get('shift_view') !== 'payroll' && hasHistoryState)
    ? 'history'
    : 'payroll';
  shiftSearch.value = params.get('shift_q') || '';
  shiftCurrentPage = Math.max(1, Number(params.get('shift_page')) || 1);
}

function showShiftView(view, shouldSync = true) {
  shiftActiveView = view === 'history' ? 'history' : 'payroll';
  shiftViewTabs.forEach(tab => {
    const active = tab.dataset.shiftView === shiftActiveView;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  shiftViewPanels.forEach(panel => {
    const active = panel.dataset.shiftViewPanel === shiftActiveView;
    panel.hidden = !active;
    panel.inert = !active;
    panel.setAttribute('aria-hidden', String(!active));
  });
  if (shouldSync) syncShiftViewState();
}

function syncShiftViewState() {
  const url = new URL(window.location.href);
  const query = shiftSearch.value.trim();
  if (query) url.searchParams.set('shift_q', query);
  else url.searchParams.delete('shift_q');
  if (shiftFilter.value !== 'month') url.searchParams.set('shift_range', shiftFilter.value);
  else url.searchParams.delete('shift_range');
  if (shiftSort.value !== 'newest') url.searchParams.set('shift_sort', shiftSort.value);
  else url.searchParams.delete('shift_sort');
  if (shiftPaymentFilter.value !== 'all') url.searchParams.set('shift_payment', shiftPaymentFilter.value);
  else url.searchParams.delete('shift_payment');
  url.searchParams.set('shift_view', shiftActiveView);
  if (payrollStatusFilter !== 'needs_attention') url.searchParams.set('payroll_status', payrollStatusFilter);
  else url.searchParams.delete('payroll_status');
  if (shiftCurrentPage > 1) url.searchParams.set('shift_page', String(shiftCurrentPage));
  else url.searchParams.delete('shift_page');
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

function rangeFilteredCleaningShifts() {
  const selectedFilter = shiftFilter.value;
  const today = brisbaneDateIso();
  let shifts = [...cleaningShifts];
  if (selectedFilter === 'week') {
    const weekStart = startOfCurrentWeek();
    shifts = shifts.filter(shift => shift.date >= weekStart && shift.date <= today);
  } else if (selectedFilter === 'month') {
    const currentMonth = today.slice(0, 7);
    shifts = shifts.filter(shift => shift.date.startsWith(currentMonth));
  }
  return shifts;
}

function filteredCleaningShifts() {
  let shifts = rangeFilteredCleaningShifts();

  const query = normalizedSearchValue(shiftSearch.value.trim());
  if (query) {
    shifts = shifts.filter(shift => {
      const localizedDate = String(shift.date || '').split('-').reverse().join('/');
      return normalizedSearchValue([
        shift.date,
        localizedDate,
        shift.start,
        shift.end,
        shift.address,
        shift.note,
      ].join(' ')).includes(query);
    });
  }

  const paymentFilter = shiftPaymentFilter.value;
  if (paymentFilter !== 'all') {
    shifts = shifts.filter(shift => {
      const state = paymentStateForWeek(weekStartForDate(shift.date));
      if (paymentFilter === 'difference') return ['underpaid', 'overpaid'].includes(state.key);
      return state.key === paymentFilter;
    });
  }

  const sort = shiftSort.value;
  return shifts.sort((first, second) => {
    if (sort === 'oldest') return shiftDateTimeValue(first).localeCompare(shiftDateTimeValue(second));
    if (sort === 'amount_desc') return Number(second.amount || 0) - Number(first.amount || 0);
    if (sort === 'amount_asc') return Number(first.amount || 0) - Number(second.amount || 0);
    if (sort === 'hours_desc') return Number(second.hours || 0) - Number(first.hours || 0);
    if (sort === 'hours_asc') return Number(first.hours || 0) - Number(second.hours || 0);
    if (sort === 'address_asc') return String(first.address || '').localeCompare(String(second.address || ''), 'vi', { sensitivity: 'base' });
    return shiftDateTimeValue(second).localeCompare(shiftDateTimeValue(first));
  });
}

function renderShiftActiveFilters() {
  const chips = [];
  const query = shiftSearch.value.trim();
  if (query) chips.push(`Search: “${escapeHtml(query)}”`);
  if (shiftFilter.value !== 'all') {
    chips.push(shiftFilter.value === 'week' ? 'This week' : 'This month');
  }
  if (shiftSort.value !== 'newest') chips.push(`Sort: ${shiftSortLabels[shiftSort.value]}`);
  const paymentFilterLabels = {
    unpaid: 'Unpaid',
    paid: 'Paid in full',
    difference: 'Has difference',
  };
  if (shiftPaymentFilter.value !== 'all') chips.push(`Pay: ${paymentFilterLabels[shiftPaymentFilter.value]}`);
  $('shift-active-filters').innerHTML = chips.map(label => `<span>${label}</span>`).join('');
}

function weeklyPayrollSummaries() {
  const weekStarts = [...new Set(rangeFilteredCleaningShifts().map(shift => weekStartForDate(shift.date)))];
  return weekStarts.map(weekStart => {
    const weekEnd = weekEndForStart(weekStart);
    const shifts = cleaningShifts.filter(shift => shift.date >= weekStart && shift.date <= weekEnd);
    const state = paymentStateForWeek(weekStart);
    return {
      weekStart,
      weekEnd,
      shifts,
      state,
      payment: weeklyPaymentFor(weekStart),
      hours: shifts.reduce((total, shift) => total + Number(shift.hours || 0), 0),
      needsAttention: state.key !== 'paid',
    };
  }).filter(summary => {
    if (payrollStatusFilter === 'paid') return summary.state.key === 'paid';
    if (payrollStatusFilter === 'needs_attention') return summary.needsAttention;
    return true;
  }).sort((first, second) => {
    if (payrollStatusFilter === 'all' && first.needsAttention !== second.needsAttention) {
      return first.needsAttention ? -1 : 1;
    }
    return second.weekStart.localeCompare(first.weekStart);
  });
}

function paymentMethodLabel(method) {
  return {
    bank_transfer: 'Bank transfer',
    cash: 'Cash',
    other: 'Other',
  }[method] || '—';
}

function renderWeeklyPayroll() {
  const summaries = weeklyPayrollSummaries();
  const visibleSummaries = payrollExpanded ? summaries : summaries.slice(0, 6);
  $('weekly-payroll-count').textContent = `${summaries.length} tuần`;
  $('weekly-payroll-visible-count').textContent = summaries.length
    ? `Hiển thị ${visibleSummaries.length}/${summaries.length} tuần`
    : '0 tuần';
  document.querySelectorAll('[data-payroll-filter]').forEach(button => {
    const active = button.dataset.payrollFilter === payrollStatusFilter;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const container = $('weekly-payroll-list');
  if (!visibleSummaries.length) {
    const message = payrollStatusFilter === 'needs_attention'
      ? 'No pay periods need attention in this date range.'
      : 'No pay periods match the current filters.';
    container.innerHTML = `<p class="empty-cell">${message}</p>`;
    $('weekly-payroll-show-more').hidden = true;
    return;
  }
  container.innerHTML = visibleSummaries.map(summary => {
    const { weekStart, weekEnd, shifts, hours, state, payment, needsAttention } = summary;
    const expanded = expandedPayrollWeek === weekStart;
    const differenceText = state.key === 'underpaid'
      ? `Short by ${formatAud(Math.abs(state.difference))}`
      : state.key === 'overpaid'
        ? `Over by ${formatAud(state.difference)}`
        : state.key === 'paid' ? 'Matches expected' : 'Not recorded';
    return `
      <article class="weekly-payroll-card${needsAttention ? ' needs-attention' : ''}">
        <button class="weekly-payroll-toggle" type="button" data-payroll-toggle="${weekStart}" aria-expanded="${expanded}" aria-controls="payroll-details-${weekStart}">
          <span class="weekly-payroll-main">
          <span class="weekly-payroll-heading">
            <strong>${shortDateLabel(weekStart)}–${shortDateLabel(weekEnd)}</strong>
            <span class="payment-status payment-status-${state.key}">${state.label}</span>
          </span>
          <span class="weekly-payroll-summary">${shifts.length} ca · ${hours.toFixed(2)} hours · Expected <strong>${formatAud(state.expected)}</strong></span>
          </span>
          <span class="weekly-payroll-chevron" aria-hidden="true">${expanded ? '▴' : '▾'}</span>
        </button>
        <div id="payroll-details-${weekStart}" class="weekly-payroll-details" ${expanded ? '' : 'hidden'}>
          <div class="payroll-detail-grid">
            <div><span>Expected</span><strong>${formatAud(state.expected)}</strong></div>
            <div><span>Actual received</span><strong>${payment ? formatAud(state.received) : '—'}</strong></div>
            <div><span>Difference</span><strong>${differenceText}</strong></div>
            <div><span>Paid date</span><strong>${payment ? shortDateLabel(payment.paid_at) : '—'}</strong></div>
            <div><span>Method</span><strong>${paymentMethodLabel(payment?.payment_method)}</strong></div>
          </div>
          ${payment?.note ? `<p class="weekly-payroll-note">${escapeHtml(payment.note)}</p>` : ''}
          <div class="weekly-payroll-actions">
            <button class="${payment ? 'module-action' : 'primary-button'} compact-action" type="button" data-weekly-payment="${weekStart}">
              ${payment ? 'View / edit' : 'Confirm received'}
            </button>
          </div>
        </div>
      </article>
    `;
  }).join('');
  const showMoreButton = $('weekly-payroll-show-more');
  showMoreButton.hidden = summaries.length <= 6;
  showMoreButton.textContent = payrollExpanded
    ? 'Collapse'
    : `Show more ${summaries.length - visibleSummaries.length} tuần`;
}

function renderShiftDashboard() {
  const shifts = filteredCleaningShifts();
  const income = shifts.reduce((total, shift) => total + Number(shift.amount || 0), 0);
  const hours = shifts.reduce((total, shift) => total + Number(shift.hours || 0), 0);
  const taxRate = Math.min(100, Math.max(0, Number(shiftTaxRate.value) || 0));
  const taxReserve = income * taxRate / 100;
  const unpaidIncome = shifts
    .filter(shift => paymentStateForWeek(weekStartForDate(shift.date)).key === 'unpaid')
    .reduce((total, shift) => total + Number(shift.amount || 0), 0);
  const paidIncome = shifts
    .filter(shift => paymentStateForWeek(weekStartForDate(shift.date)).key !== 'unpaid')
    .reduce((total, shift) => total + Number(shift.amount || 0), 0);
  const pageCount = Math.max(1, Math.ceil(shifts.length / shiftPageSize));
  shiftCurrentPage = Math.min(Math.max(1, shiftCurrentPage), pageCount);
  const pageStart = (shiftCurrentPage - 1) * shiftPageSize;
  const pageShifts = shifts.slice(pageStart, pageStart + shiftPageSize);

  $('shift-total-income').textContent = formatAud(income);
  $('shift-total-hours').textContent = hours.toFixed(2);
  $('shift-tax-reserve').textContent = formatAud(taxReserve);
  $('shift-net-income').textContent = formatAud(income - taxReserve);
  $('shift-unpaid-income').textContent = formatAud(unpaidIncome);
  $('shift-paid-income').textContent = formatAud(paidIncome);
  $('shift-count').textContent = `${shifts.length} ca`;
  const pageEnd = Math.min(pageStart + shiftPageSize, shifts.length);
  $('shift-page-label').textContent = shifts.length
    ? `Hiển thị ${pageStart + 1}–${pageEnd} / ${shifts.length} ca · Trang ${shiftCurrentPage}/${pageCount}`
    : '0 ca · Trang 1/1';
  $('shift-page-prev').disabled = shiftCurrentPage <= 1;
  $('shift-page-next').disabled = shiftCurrentPage >= pageCount;
  renderShiftActiveFilters();
  renderWeeklyPayroll();
  renderShiftList(pageShifts);
  syncShiftViewState();
}

function renderShiftList(shifts) {
  const container = $('shift-list');
  if (!shifts.length) {
    const message = shiftSearch.value.trim()
      ? 'No matching shifts found. Try another keyword or date range.'
      : 'No shifts in this date range.';
    container.innerHTML = `<p class="empty-cell">${message}</p>`;
    return;
  }
  container.innerHTML = shifts.map(shift => {
    const state = paymentStateForWeek(weekStartForDate(shift.date));
    return `
    <article class="shift-card">
      <div class="shift-card-main">
        <div class="shift-card-heading">
          <strong>${escapeHtml(shift.date)}</strong>
          <span>${escapeHtml(shift.start)}–${escapeHtml(shift.end)}</span>
          <span>${Number(shift.hours).toFixed(2)} hours</span>
          <span class="payment-status payment-status-${state.key}">${state.label}</span>
        </div>
        <div class="shift-card-meta">
          <span>${escapeHtml(shift.address)}</span>
          <span>${formatAud(shift.rate)}/hours</span>
          <span>Nghỉ ${Number(shift.break_min || 0)} minutes</span>
        </div>
        ${shift.note ? `<p class="shift-card-note">${escapeHtml(shift.note)}</p>` : ''}
      </div>
      <div>
        <div class="shift-amount">${formatAud(shift.amount)}</div>
        <div class="shift-card-actions">
          <button class="module-action compact-action" type="button" data-shift-edit="${shift.id}">Edit</button>
          <button class="danger-button compact-action" type="button" data-shift-delete="${shift.id}">Delete</button>
        </div>
      </div>
    </article>
    `;
  }).join('');
}

function shiftFormPayload() {
  return {
    date: $('shift-date').value,
    start: $('shift-start').value,
    end: $('shift-end').value,
    break_min: Number($('shift-break').value || 0),
    address: $('shift-address').value.trim(),
    rate: Number($('shift-rate').value),
    note: $('shift-note').value.trim() || null,
  };
}

function googleMapsAddressUrl(address) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

function closeShiftAddressSuggestions() {
  shiftAddressSuggestions.hidden = true;
  shiftAddressSuggestions.innerHTML = '';
  shiftAddressResults = [];
}

function renderShiftAddressSuggestions(results, statusMessage = '') {
  shiftAddressResults = results;
  if (statusMessage) {
    shiftAddressSuggestions.innerHTML = `<div class="shift-address-suggestion-status">${escapeHtml(statusMessage)}</div>`;
  } else if (!results.length) {
    shiftAddressSuggestions.innerHTML = '<div class="shift-address-suggestion-status">No matching address found.</div>';
  } else {
    shiftAddressSuggestions.innerHTML = results.map((result, index) => {
      const label = result.display_name || '';
      const parts = label.split(',').map(part => part.trim()).filter(Boolean);
      const title = parts.slice(0, 2).join(', ');
      const detail = parts.slice(2).join(', ');
      return `<div class="shift-address-suggestion"><button class="shift-address-suggestion-main" type="button" data-shift-address-index="${index}" role="option"><strong>${escapeHtml(title || label)}</strong>${detail ? `<span>${escapeHtml(detail)}</span>` : ''}</button><a class="shift-address-map-link" href="${escapeHtml(googleMapsAddressUrl(label))}" target="_blank" rel="noopener" aria-label="Mở ${escapeHtml(label)} trên Google Maps">Google Maps ↗</a></div>`;
    }).join('');
  }
  shiftAddressSuggestions.hidden = false;
}

async function searchShiftAddresses(query) {
  if (shiftAddressSearchController) shiftAddressSearchController.abort();
  const trimmedQuery = query.trim();
  if (trimmedQuery.length < 3) {
    closeShiftAddressSuggestions();
    return;
  }
  shiftAddressSearchController = new AbortController();
  renderShiftAddressSuggestions([], 'Searching for addresses…');
  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      addressdetails: '1',
      limit: '5',
      countrycodes: 'au',
      q: trimmedQuery,
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
      signal: shiftAddressSearchController.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error('Address lookup failed');
    renderShiftAddressSuggestions(await response.json());
  } catch (error) {
    if (error.name === 'AbortError') return;
    renderShiftAddressSuggestions([], 'Suggestions are unavailable right now. You can still enter the address manually.');
  }
}

function previewShiftCalculation() {
  const start = $('shift-start').value;
  const end = $('shift-end').value;
  const preview = $('shift-form-preview');
  if (!start || !end) {
    preview.textContent = 'Enter start and end times to see the estimate.';
    return;
  }
  const [startHour, startMinute] = start.split(':').map(Number);
  const [endHour, endMinute] = end.split(':').map(Number);
  let totalMinutes = (endHour * 60 + endMinute) - (startHour * 60 + startMinute);
  if (totalMinutes <= 0) totalMinutes += 24 * 60;
  totalMinutes -= Number($('shift-break').value || 0);
  if (totalMinutes <= 0) {
    preview.textContent = 'Break time must be shorter than the total shift duration.';
    return;
  }
  const hours = totalMinutes / 60;
  const amount = hours * Number($('shift-rate').value || 0);
  preview.textContent = `Estimate: ${hours.toFixed(2)} hours · ${formatAud(amount)}`;
}

function resetShiftForm() {
  shiftForm.reset();
  $('shift-id').value = '';
  $('shift-date').value = brisbaneDateIso();
  $('shift-break').value = '0';
  $('shift-rate').value = '40';
  $('shift-form-title').textContent = 'Add shift';
  $('shift-save').textContent = 'Save shift';
  $('shift-cancel').hidden = true;
  previewShiftCalculation();
}

function editCleaningShift(shiftId) {
  const shift = cleaningShifts.find(item => item.id === Number(shiftId));
  if (!shift) return;
  $('shift-id').value = shift.id;
  $('shift-date').value = shift.date;
  $('shift-start').value = shift.start;
  $('shift-end').value = shift.end;
  $('shift-break').value = shift.break_min;
  $('shift-rate').value = shift.rate;
  $('shift-address').value = shift.address;
  $('shift-note').value = shift.note || '';
  $('shift-form-title').textContent = 'Edit shift';
  $('shift-save').textContent = 'Update shift';
  $('shift-cancel').hidden = false;
  previewShiftCalculation();
  shiftForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function loadCleaningShifts() {
  setStatus($('shifts-status'), 'Loading data from the database...');
  try {
    const [shiftPayload, paymentPayload] = await Promise.all([
      adminRequest('/api/v1/admin/shifts'),
      adminRequest('/api/v1/admin/weekly-payments'),
    ]);
    cleaningShifts = shiftPayload.shifts || [];
    weeklyPayments = paymentPayload.payments || [];
    shiftsLoaded = true;
    renderShiftDashboard();
    setStatus($('shifts-status'), `Loaded ${cleaningShifts.length} ca và ${weeklyPayments.length} pay periods từ database.`, 'success');
  } catch (error) {
    setStatus($('shifts-status'), error.message, 'error');
  }
}

function updateWeeklyPaymentDifference() {
  const weekStart = $('weekly-payment-week-start').value;
  if (!weekStart) return;
  const expected = expectedAmountForWeek(weekStart);
  const received = Number($('weekly-payment-amount').value || 0);
  const difference = received - expected;
  const output = $('weekly-payment-difference');
  if (Math.abs(difference) < 0.01) {
    output.textContent = 'The received amount matches the expected amount.';
    output.dataset.state = 'paid';
  } else if (difference < 0) {
    output.textContent = `Đang thiếu ${formatAud(Math.abs(difference))} so với dự kiến.`;
    output.dataset.state = 'underpaid';
  } else {
    output.textContent = `Đang thừa ${formatAud(difference)} so với dự kiến.`;
    output.dataset.state = 'overpaid';
  }
}

function openWeeklyPaymentDialog(weekStart) {
  const payment = weeklyPaymentFor(weekStart);
  const expected = expectedAmountForWeek(weekStart);
  $('weekly-payment-week-start').value = weekStart;
  $('weekly-payment-period').textContent = `${shortDateLabel(weekStart)}–${shortDateLabel(weekEndForStart(weekStart))}`;
  $('weekly-payment-expected').textContent = formatAud(expected);
  $('weekly-payment-amount').value = Number(payment?.received_amount ?? expected).toFixed(2);
  $('weekly-payment-date').value = payment?.paid_at || brisbaneDateIso();
  $('weekly-payment-method').value = ['bank_transfer', 'cash', 'other'].includes(payment?.payment_method)
    ? payment.payment_method
    : 'bank_transfer';
  $('weekly-payment-note').value = payment?.note || '';
  $('weekly-payment-delete').hidden = !payment;
  updateWeeklyPaymentDifference();
  const dialog = $('weekly-payment-dialog');
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  $('weekly-payment-amount').focus();
}

function closeWeeklyPaymentDialog() {
  const dialog = $('weekly-payment-dialog');
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

async function saveWeeklyPayment(event) {
  event.preventDefault();
  const weekStart = $('weekly-payment-week-start').value;
  setStatus($('shifts-status'), 'Saving pay confirmation…');
  try {
    await adminRequest(`/api/v1/admin/weekly-payments/${weekStart}`, {
      method: 'PUT',
      body: JSON.stringify({
        received_amount: Number($('weekly-payment-amount').value),
        paid_at: $('weekly-payment-date').value,
        payment_method: $('weekly-payment-method').value,
        note: $('weekly-payment-note').value.trim() || null,
      }),
    });
    closeWeeklyPaymentDialog();
    await loadCleaningShifts();
    setStatus($('shifts-status'), `Recorded payment for week ${shortDateLabel(weekStart)}.`, 'success');
    const payment = weeklyPaymentFor(weekStart);
    if (payment && window.confirm('Would you like to update this payment in Money?')) {
      await openCleaningPaymentInMoney(payment);
    }
  } catch (error) {
    setStatus($('shifts-status'), error.message, 'error');
  }
}

async function openCleaningPaymentInMoney(payment) {
  window.location.hash = '#money';
  if (!moneyState.loaded) await loadMoney();
  const existing = moneyState.transactions.find(transaction =>
    transaction.source_type === 'cleaning_weekly_payment' && String(transaction.source_id) === String(payment.id)
  );
  if (existing) {
    openMoneyTransactionDialog(existing);
    setStatus($('money-status'), 'Khoản nhận này đã có giao dịch Money; bạn đang mở bản ghi hiện có để kiểm tra.', 'success');
    return;
  }
  const audWallet = moneyState.wallets.find(wallet => wallet.currency === 'AUD');
  const cleaningCategory = moneyState.categories.find(category => category.name === 'Cleaning' && category.type === 'income');
  openMoneyTransactionDialog({
    date: payment.paid_at,
    type: 'income',
    amount: payment.received_amount,
    wallet_id: audWallet?.id || '',
    category_id: cleaningCategory?.id || '',
    merchant: 'Cleaning',
    note: payment.note || '',
    cleaningPaymentId: payment.id,
  });
  setStatus($('money-status'), audWallet ? 'Đã điền sẵn khoản Cleaning. Kiểm tra ví rồi bấm Lưu giao dịch.' : 'Chưa có ví AUD. Hãy tạo ví AUD trước khi lưu giao dịch.', audWallet ? 'success' : 'error');
}

async function deleteWeeklyPayment() {
  const weekStart = $('weekly-payment-week-start').value;
  if (!weekStart || !window.confirm('Mark this pay period as unpaid?')) return;
  setStatus($('shifts-status'), 'Updating pay-period status…');
  try {
    await adminRequest(`/api/v1/admin/weekly-payments/${weekStart}`, { method: 'DELETE' });
    closeWeeklyPaymentDialog();
    await loadCleaningShifts();
    setStatus($('shifts-status'), 'Pay period marked as unpaid.', 'success');
  } catch (error) {
    setStatus($('shifts-status'), error.message, 'error');
  }
}

async function saveCleaningShift(event) {
  event.preventDefault();
  const shiftId = $('shift-id').value;
  setStatus($('shifts-status'), shiftId ? 'Updating shift…' : 'Saving shift to the database…');
  try {
    await adminRequest(
      shiftId ? `/api/v1/admin/shifts/${shiftId}` : '/api/v1/admin/shifts',
      {
        method: shiftId ? 'PATCH' : 'POST',
        body: JSON.stringify(shiftFormPayload()),
      },
    );
    resetShiftForm();
    await loadCleaningShifts();
    setStatus($('shifts-status'), shiftId ? 'Shift updated.' : 'Shift saved to the database.', 'success');
  } catch (error) {
    setStatus($('shifts-status'), error.message, 'error');
  }
}

async function deleteCleaningShift(shiftId) {
  const shift = cleaningShifts.find(item => item.id === Number(shiftId));
  if (!shift || !window.confirm(`Delete shift ${shift.date} tại ${shift.address}?`)) return;
  setStatus($('shifts-status'), 'Deleting shift…');
  try {
    await adminRequest(`/api/v1/admin/shifts/${shiftId}`, { method: 'DELETE' });
    if ($('shift-id').value === String(shiftId)) resetShiftForm();
    await loadCleaningShifts();
    setStatus($('shifts-status'), 'Shift deleted from the database.', 'success');
  } catch (error) {
    setStatus($('shifts-status'), error.message, 'error');
  }
}

function csvValue(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

function exportCleaningShifts() {
  const shifts = filteredCleaningShifts();
  if (!shifts.length) {
    setStatus($('shifts-status'), 'There is no data in the current filter to export.', 'warning');
    return;
  }
  const rows = [
    ['Date', 'Start', 'End', 'Break (min)', 'Address', 'AUD rate', 'Shifts', 'AUD income', 'Week starting', 'Pay status', 'Paid date', 'Actual weekly AUD', 'Ghi chú'],
    ...shifts.map(shift => {
      const weekStart = weekStartForDate(shift.date);
      const state = paymentStateForWeek(weekStart);
      const payment = weeklyPaymentFor(weekStart);
      return [shift.date, shift.start, shift.end, shift.break_min, shift.address, shift.rate, shift.hours, shift.amount, weekStart, state.label, payment?.paid_at || '', payment?.received_amount ?? '', shift.note || ''];
    }),
  ];
  const csv = `\uFEFF${rows.map(row => row.map(csvValue).join(',')).join('\n')}`;
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `cleaning-shifts-${brisbaneDateIso()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
  setStatus($('shifts-status'), `Exported ${shifts.length} ca to CSV.`, 'success');
}

const companyStatusLabels = { prospect: 'Prospect', active: 'Active', inactive: 'Inactive', former: 'Former' };
const projectStatusLabels = { idea: 'Idea', planned: 'Planned', active: 'In progress', on_hold: 'Paused', completed: 'Completed', cancelled: 'Cancelled' };

function entityCustomInput(prefix, field, value) {
  const attrs = `data-${prefix}-custom-key="${field.field_key}" data-${prefix}-custom-type="${field.field_type}"`;
  if (field.field_type === 'checkbox') return `<label class="field"><span>${escapeHtml(field.name)}</span><input ${attrs} type="checkbox" ${value ? 'checked' : ''}></label>`;
  if (field.field_type === 'select') return `<label class="field"><span>${escapeHtml(field.name)}</span><select ${attrs}><option value="">—</option>${(field.config?.options || []).map(option => `<option value="${escapeHtml(option)}" ${value === option ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('')}</select></label>`;
  const types = { number: 'number', currency: 'number', date: 'date', datetime: 'datetime-local', url: 'url' };
  return `<label class="field"><span>${escapeHtml(field.name)}</span><input ${attrs} type="${types[field.field_type] || 'text'}" value="${escapeHtml(Array.isArray(value) ? value.join(', ') : value ?? '')}"></label>`;
}

function entityCustomValues(prefix) {
  const values = {};
  document.querySelectorAll(`[data-${prefix}-custom-key]`).forEach(input => {
    let value = input.type === 'checkbox' ? input.checked : input.value;
    if (['number', 'currency'].includes(input.dataset[`${prefix}CustomType`]) && value !== '') value = Number(value);
    values[input.dataset[`${prefix}CustomKey`]] = value === '' ? null : value;
  });
  return values;
}

function selectedPeople(selectId, existing = []) {
  const roleById = Object.fromEntries(existing.map(member => [String(member.person_id), member.role]));
  return [...$(selectId).selectedOptions].map(option => ({ person_id: Number(option.value), role: roleById[option.value] || 'member' }));
}

function peopleOptions(selected = []) {
  const ids = new Set(selected.map(item => Number(item.person_id)));
  return peopleState.people.map(person => `<option value="${person.id}" ${ids.has(person.id) ? 'selected' : ''}>${escapeHtml(person.display_name)}</option>`).join('');
}

function renderProjectMemberPicker(query = '') {
  const selected = peopleState.people.filter(person => projectMemberIds.has(Number(person.id)));
  $('project-people-selected').innerHTML = selected.length
    ? selected.map(person => `<span class="chip"><span>${escapeHtml(person.display_name)}</span><button type="button" data-project-member-remove="${person.id}" aria-label="Delete ${escapeHtml(person.display_name)}">×</button></span>`).join('')
    : '<span class="empty-note">No members yet</span>';
  const normalizedQuery = query.trim().toLowerCase();
  const matches = normalizedQuery
    ? peopleState.people.filter(person => !projectMemberIds.has(Number(person.id)) && [person.display_name, person.email].filter(Boolean).some(value => value.toLowerCase().includes(normalizedQuery))).slice(0, 8)
    : [];
  $('project-people-options').innerHTML = matches.map(person => `<button type="button" class="multi-select-option" data-project-member-add="${person.id}" role="option"><strong>${escapeHtml(person.display_name)}</strong>${person.email ? `<span>${escapeHtml(person.email)}</span>` : ''}</button>`).join('');
  $('project-people-options').hidden = !normalizedQuery || !matches.length;
}

function addProjectMember(personId) {
  projectMemberIds.add(Number(personId));
  $('project-people-search').value = '';
  renderProjectMemberPicker();
  $('project-people-search').focus();
}

function removeProjectMember(personId) {
  projectMemberIds.delete(Number(personId));
  renderProjectMemberPicker($('project-people-search').value);
}

function renderCompanyMemberPicker(query = '') {
  const selected = peopleState.people.filter(person => companyMemberIds.has(Number(person.id)));
  $('company-people-selected').innerHTML = selected.length
    ? selected.map(person => `<span class="chip"><span>${escapeHtml(person.display_name)}</span><button type="button" data-company-member-remove="${person.id}" aria-label="Delete ${escapeHtml(person.display_name)}">×</button></span>`).join('')
    : '<span class="empty-note">No related People yet</span>';
  const normalizedQuery = query.trim().toLowerCase();
  const matches = normalizedQuery
    ? peopleState.people.filter(person => !companyMemberIds.has(Number(person.id)) && [person.display_name, person.email].filter(Boolean).some(value => value.toLowerCase().includes(normalizedQuery))).slice(0, 8)
    : [];
  $('company-people-options').innerHTML = matches.map(person => `<button type="button" class="multi-select-option" data-company-member-add="${person.id}" role="option"><strong>${escapeHtml(person.display_name)}</strong>${person.email ? `<span>${escapeHtml(person.email)}</span>` : ''}</button>`).join('');
  $('company-people-options').hidden = !normalizedQuery || !matches.length;
}

function addCompanyMember(personId) {
  companyMemberIds.add(Number(personId));
  $('company-people-search').value = '';
  renderCompanyMemberPicker();
  $('company-people-search').focus();
}

function removeCompanyMember(personId) {
  companyMemberIds.delete(Number(personId));
  renderCompanyMemberPicker($('company-people-search').value);
}

function businessCompany() {
  return companyState.companies.find(company => /clean/i.test(`${company.name || ''} ${company.industry || ''}`));
}

const cleaningManualPages = [
  { id: 'start', label: '01 · Start here', title: 'Bắt đầu một ca cleaning chuyên nghiệp', intro: 'Tư duy của cleaner giỏi: bảo vệ tài sản, làm sạch có hệ thống và để khách hàng thấy rõ giá trị.', content: `<div class="manual-grid"><section class="manual-card"><div class="manual-card-label">Outcome</div><h6>Sau chương này bạn phải làm được</h6><div class="manual-checklist"><div>Đọc job sheet, xác nhận phạm vi và phát hiện rủi ro trước khi làm.</div><div>Chuẩn bị đủ PPE, dụng cụ, máy và hóa chất trước khi bước vào nhà.</div><div>Chụp/ghi nhận tình trạng ban đầu và biết khi nào cần hỏi supervisor.</div></div></section><section class="manual-card"><div class="manual-card-label">Standard</div><h6>Nguyên tắc 5S tại hiện trường</h6><ul><li><strong>Sort:</strong> phân loại đồ dùng và rác.</li><li><strong>Set:</strong> để dụng cụ đúng vị trí, không chắn lối đi.</li><li><strong>Shine:</strong> làm sạch từ cao xuống thấp.</li><li><strong>Standardise:</strong> cùng một checklist cho mọi job.</li><li><strong>Safety:</strong> an toàn luôn đứng trước tốc độ.</li></ul></section></div><div class="manual-callout"><strong>Quy tắc “inspect before touch”</strong> Trước khi di chuyển đồ, mở cửa sổ hoặc xịt hóa chất, hãy quan sát vết bẩn, vật dễ vỡ, thú cưng, ổ điện, bề mặt nhạy cảm và tình trạng hư hỏng có sẵn.</div><section><h6>Trình tự 7 bước cho mọi job</h6><ol><li>Đọc job sheet và xác nhận thời gian dự kiến.</li><li>Walk-through toàn bộ khu vực; chụp ảnh nếu cần.</li><li>Set-up trolley ở vị trí không cản trở khách.</li><li>Thu gom rác và declutter nhẹ theo thỏa thuận.</li><li>Làm dry clean trước, wet clean sau; làm từ cao xuống thấp.</li><li>Kiểm tra lại bằng ánh sáng tự nhiên và checklist.</li><li>Đóng gói dụng cụ, báo cáo issue và bàn giao.</li></ol></section><div><span class="manual-time">⏱ 10–15 phút set-up + inspection</span></div>` },
  { id: 'services', label: '02 · Service playbooks', title: 'Chọn đúng quy trình theo loại dịch vụ', intro: 'Không có một quy trình duy nhất cho mọi khách hàng. Hãy xác định deliverables trước rồi mới ước lượng thời gian.', content: `<div class="manual-table-wrap"><table class="manual-table"><thead><tr><th>Dịch vụ</th><th>Phạm vi chính</th><th>Thời gian chuẩn*</th><th>Điểm kiểm soát</th></tr></thead><tbody><tr><td><strong>Regular clean</strong></td><td>Bếp, bathroom, bụi bề mặt, hút bụi, mop sàn.</td><td>2.5–4.5 giờ / nhà</td><td>Không bỏ sót high-touch points.</td></tr><tr><td><strong>Deep clean</strong></td><td>Regular + skirting, cửa, detail kitchen/bathroom, build-up.</td><td>5–8 giờ / nhà</td><td>Chia khu vực, báo scope creep.</td></tr><tr><td><strong>End of lease</strong></td><td>Toàn bộ property theo checklist bàn giao.</td><td>6–12 giờ / nhà</td><td>Ảnh before/after, ưu tiên tiêu chí agent.</td></tr><tr><td><strong>Office / small commercial</strong></td><td>Workstations, common area, amenities, bins.</td><td>1.5–3 giờ / ca</td><td>Không ảnh hưởng staff, giữ key/access log.</td></tr><tr><td><strong>Move-in / move-out</strong></td><td>Empty property, detail toàn bộ phòng và storage.</td><td>6–14 giờ / property</td><td>Kiểm tra utilities, windows và hard floors.</td></tr></tbody></table></div><p><small>* Thời gian là baseline cho một cleaner, nhà có mức bẩn trung bình. Cộng thêm 20–40% khi có pet hair, grease, clutter, nhiều cầu thang hoặc không có parking.</small></p><div class="manual-callout"><strong>Đừng hứa “sạch tuyệt đối”</strong> Hãy mô tả rõ “included / excluded”, ví dụ: bên trong oven, exterior windows, mould treatment, high walls và lifting furniture chỉ làm khi đã báo giá hoặc được phê duyệt.</div><section><h6>Cách ước lượng nhanh</h6><ol><li>Lấy baseline theo loại dịch vụ.</li><li>Cộng thời gian theo số bathroom, mức bẩn và extra.</li><li>Trừ/điều chỉnh theo số người làm và thiết bị sẵn có.</li><li>Chừa 10% buffer cho inspection và vấn đề bất ngờ.</li></ol></section>` },
  { id: 'tools', label: '03 · Tools & machines', title: 'Dụng cụ, máy móc và cách dùng', intro: 'Dụng cụ tốt chỉ hiệu quả khi được phân khu, vệ sinh sau ca và dùng đúng bề mặt.', content: `<div class="manual-grid"><section class="manual-card"><div class="manual-card-label">Every job</div><h6>Trolley cơ bản</h6><ul><li>Microfibre màu theo zone, disposable gloves, nitrile gloves.</li><li>Bucket, spray bottles có label, scraper, grout brush.</li><li>Vacuum attachments, mop system, bin liners.</li><li>Warning sign, step stool, torch và spare batteries.</li></ul></section><section class="manual-card"><div class="manual-card-label">Machines</div><h6>Máy và khi nào dùng</h6><ul><li><strong>Vacuum:</strong> dry soil, sofa, edges; không hút liquid nếu máy không hỗ trợ.</li><li><strong>Steam mop:</strong> hard sealed floor; không dùng trên timber/unsealed surface nếu chưa xác nhận.</li><li><strong>Scrubber / extractor:</strong> chỉ operator đã được training và test patch.</li><li><strong>Pressure washer:</strong> exterior only, kiểm tra runoff và hàng xóm.</li></ul></section></div><div class="manual-table-wrap"><table class="manual-table"><thead><tr><th>Tool</th><th>Best use</th><th>Không dùng cho</th><th>Sau ca</th></tr></thead><tbody><tr><td>Blue microfibre</td><td>Glass / mirrors</td><td>Toilet / floor</td><td>Cho vào laundry bag, không để ẩm trong trolley.</td></tr><tr><td>Red microfibre</td><td>Toilet / bathroom</td><td>Kitchen / bedroom</td><td>Tách riêng, giặt theo màu.</td></tr><tr><td>Non-scratch pad</td><td>Soap scum nhẹ</td><td>Polished stone, acrylic</td><td>Rửa sạch và loại nếu bị mòn.</td></tr><tr><td>Melamine sponge</td><td>Marks trên painted wall</td><td>Gloss / delicate coating</td><td>Test patch; dùng nhẹ tay.</td></tr></tbody></table></div><div class="manual-callout"><strong>Machine check trước khi cắm điện</strong> Kiểm tra cable, plug, filter, hose và nước trong tank. Không dùng máy có dây hở, mùi khét hoặc leak; tag-out và báo supervisor.</div><div><span class="manual-time">⏱ 5 phút pre-start + 10 phút pack-down</span></div>` },
  { id: 'chemicals', label: '04 · Chemicals & PPE', title: 'Hóa chất, pha loãng và an toàn', intro: 'Hóa chất không phải là “càng mạnh càng sạch”. Dùng đúng sản phẩm, đúng nồng độ và đúng thời gian tiếp xúc.', content: `<div class="manual-callout"><strong>Không bao giờ trộn hóa chất</strong> Đặc biệt không trộn bleach với ammonia, acid hoặc toilet cleaner. Nếu có mùi lạ, cay mắt, khó thở: rời khu vực, thông gió nếu an toàn và báo ngay.</div><div class="manual-table-wrap"><table class="manual-table"><thead><tr><th>Nhóm sản phẩm</th><th>Dùng cho</th><th>Rủi ro chính</th><th>Nhớ</th></tr></thead><tbody><tr><td>Neutral multi-purpose</td><td>General surfaces, sealed floors</td><td>Residue nếu quá liều</td><td>Đo đúng label, không “ước lượng bằng mắt”.</td></tr><tr><td>Bathroom / descaler</td><td>Soap scum, mineral scale</td><td>Acidic; hại stone và kim loại</td><td>Không dùng trên marble/limestone; rinse kỹ.</td></tr><tr><td>Disinfectant</td><td>High-touch points khi scope yêu cầu</td><td>Cần contact time</td><td>Làm sạch dirt trước, giữ bề mặt ướt đủ label time.</td></tr><tr><td>Degreaser</td><td>Oven, rangehood, heavy kitchen grease</td><td>Kích ứng da / damage coating</td><td>Test patch, gloves, không dùng trên aluminium nếu label cấm.</td></tr></tbody></table></div><section><h6>PPE tối thiểu</h6><div class="manual-grid"><div class="manual-card"><ul><li>Nitrile gloves; thay ngay khi rách hoặc nhiễm bẩn.</li><li>Kính bảo hộ khi xịt, scrub overhead hoặc decant.</li><li>Closed-toe non-slip shoes.</li><li>Mask/respiratory protection chỉ theo SDS và training; không tự ý thay thế.</li></ul></div><div class="manual-card"><h6>Label discipline</h6><ul><li>Chai secondary phải có tên sản phẩm, dilution và ngày pha.</li><li>Không dùng chai nước uống để chứa chemical.</li><li>Giữ SDS và số liên lạc emergency theo workplace.</li><li>Cất chemical thẳng đứng, tách khỏi food và heat.</li></ul></div></div></section>` },
  { id: 'room-sop', label: '05 · Room-by-room SOP', title: 'SOP theo từng khu vực', intro: 'Mỗi phòng có điểm bẩn và thứ tự riêng. Luôn làm dry soil trước để không biến bụi thành bùn.', content: `<div class="manual-grid"><section class="manual-card"><div class="manual-card-label">Kitchen · 35–60 min</div><h6>Bếp</h6><ol><li>Thu dọn surface theo scope, spray product lên cloth trước.</li><li>Degrease cooktop, splashback và rangehood exterior.</li><li>Lau benchtop, cabinet fronts, handles và appliances.</li><li>Sink cuối cùng; vacuum edges rồi mop từ trong ra cửa.</li></ol></section><section class="manual-card"><div class="manual-card-label">Bathroom · 25–45 min</div><h6>Bathroom</h6><ol><li>Thông gió, đặt sign, apply product và để dwell.</li><li>Toilet: ngoài → nắp → seat → bowl; red cloth riêng.</li><li>Scrub shower, rinse/wipe glass và chrome khô streak-free.</li><li>Mirror, vanity, floor; kiểm tra hair và splash marks.</li></ol></section><section class="manual-card"><div class="manual-card-label">Bedroom · 15–25 min</div><h6>Bedroom / living</h6><ol><li>Dust high-to-low: fan, ledges, furniture, skirting.</li><li>Spot clean marks sau khi test patch.</li><li>Vacuum under accessible furniture và edges.</li><li>Gọn cushion/bed theo scope; không tự ý mở tủ cá nhân.</li></ol></section><section class="manual-card"><div class="manual-card-label">Floors · variable</div><h6>Sàn</h6><ol><li>Kiểm tra material: tile, vinyl, timber, stone, carpet.</li><li>Vacuum kỹ trước khi mop/extract.</li><li>Dùng lượng nước vừa đủ, thay solution khi bẩn.</li><li>Đặt wet-floor sign và chỉ remove khi sàn khô.</li></ol></section></div><div class="manual-callout"><strong>High-touch finish</strong> Cuối mỗi phòng hãy kiểm tra handles, switches, remotes, taps, toilet flush, fridge handle và các điểm khách thường chạm. Đây là nơi khách đánh giá “có sạch thật không”.</div>` },
  { id: 'time-quality', label: '06 · Time & quality', title: 'Quản lý thời gian và kiểm tra chất lượng', intro: 'Tốc độ tốt đến từ route và chuẩn bị, không đến từ bỏ qua chi tiết hoặc dùng hóa chất mạnh hơn.', content: `<div class="manual-grid"><section class="manual-card"><div class="manual-card-label">Suggested route</div><h6>Route không quay đầu</h6><ol><li>Set-up tại entrance, mở thông gió.</li><li>Làm bathroom và kitchen để dwell time chạy.</li><li>Làm bedrooms/living trong lúc chemical hoạt động.</li><li>Quay lại rinse/wipe, làm floors cuối cùng.</li><li>Final inspection đi theo hướng ngược route.</li></ol></section><section class="manual-card"><div class="manual-card-label">Time control</div><h6>Nếu chậm hơn dự tính</h6><ul><li>Dừng 2 phút để xác định nguyên nhân: scope, soil, access hay equipment.</li><li>Ưu tiên items trong quote; extra phải được approve.</li><li>Báo supervisor sớm khi còn 30–45 phút, không đợi hết giờ.</li><li>Ghi actual time để lần sau báo giá chính xác hơn.</li></ul></section></div><section><h6>Final quality gate — 6 câu hỏi</h6><div class="manual-checklist"><div>Không còn dust nhìn thấy ở eye-level và các ledges?</div><div>Không còn hair, crumbs, streaks hoặc chemical residue trên bề mặt?</div><div>Bathroom khô, chrome sáng, toilet sạch và không có mùi nặng?</div><div>Kitchen không sticky; sink và cooktop không còn build-up?</div><div>Sàn không có footprint, puddle hoặc mop line?</div><div>Đồ dùng, light, lock và access được trả đúng trạng thái ban đầu?</div></div></section><div><span class="manual-time">⏱ 10–15 phút final inspection</span></div>` },
  { id: 'handover', label: '07 · Handover & incidents', title: 'Bàn giao, incident và phát triển tay nghề', intro: 'Một ca tốt kết thúc bằng communication rõ ràng: đã làm gì, có giới hạn gì và khách cần biết điều gì.', content: `<div class="manual-grid"><section class="manual-card"><div class="manual-card-label">Handover script</div><h6>Nói với khách / supervisor</h6><p>“I’ve completed the agreed scope in the kitchen, bathrooms and living areas. I noticed [issue] and did not touch [excluded/delicate item] because it needs approval. The property is ready for your final check.”</p></section><section class="manual-card"><div class="manual-card-label">Record</div><h6>Ghi lại sau job</h6><ul><li>Actual start/end time và số người.</li><li>Extra được approve, chemical/machine issue.</li><li>Damage đã có sẵn hoặc incident mới.</li><li>Photo evidence theo policy của công ty.</li><li>Supplies cần refill cho ca sau.</li></ul></section></div><section><h6>Khi có sự cố</h6><ol><li>Đảm bảo an toàn người trước: dừng công việc, cô lập khu vực.</li><li>Không che giấu hoặc tự hứa bồi thường.</li><li>Báo supervisor ngay với thời gian, địa điểm, sản phẩm và tình trạng.</li><li>Chụp ảnh nếu policy cho phép; giữ nguyên hiện trường khi cần điều tra.</li><li>Ghi incident report trước khi rời ca.</li></ol></section><div class="manual-callout"><strong>Không chắc thì stop & ask</strong> Marble/stone, mould nghiêm trọng, blood/body fluids, asbestos suspicion, pest infestation, electrical fault và lifting nặng không phải việc để tự thử. Hãy dừng, bảo vệ khu vực và gọi người có thẩm quyền.</div><section><h6>Lộ trình training 4 tuần</h6><div class="manual-table-wrap"><table class="manual-table"><thead><tr><th>Tuần</th><th>Trọng tâm</th><th>Bài kiểm tra</th></tr></thead><tbody><tr><td>1</td><td>PPE, chemical labels, trolley, room sequence</td><td>Shadow 3 jobs + checklist đạt 90%.</td></tr><tr><td>2</td><td>Kitchen, bathroom, floors</td><td>Làm một regular clean dưới giám sát.</td></tr><tr><td>3</td><td>Deep detail, machines, time control</td><td>Hoàn thành scope trong baseline ±10%.</td></tr><tr><td>4</td><td>Client communication, QA, incidents</td><td>Solo job với sign-off của supervisor.</td></tr></tbody></table></div></section>` },
];

let cleaningManualPage = 'start';

cleaningManualPages.push({ id: 'qc-checklist', label: '08 · QC checklist', title: 'Professional Cleaner QC Checklist', intro: 'Bảng kiểm tra cuối ca để đảm bảo job đạt chuẩn trước khi gọi khách hoặc supervisor nghiệm thu.', content: `<div class="manual-callout"><strong>Cách dùng</strong> Cleaner tự tick từng dòng, sửa ngay mục chưa đạt và chỉ bàn giao khi không còn lỗi Critical. Supervisor có thể dùng bảng này để sign-off và lưu photo evidence theo policy công ty.</div><div class="manual-qc-summary"><div><span>Pass standard</span><strong>100% Critical</strong></div><div><span>Minor defects</span><strong>Fix before handover</strong></div><div><span>Evidence</span><strong>Before / after</strong></div></div><section><h6>1. Safety &amp; readiness</h6><div class="manual-qc-grid"><label><input type="checkbox"> PPE phù hợp đã đeo: gloves, closed-toe shoes và eye protection khi cần.</label><label><input type="checkbox"> Warning sign đặt đúng chỗ; floor khô trước khi remove sign.</label><label><input type="checkbox"> Không có chemical bottle không nhãn, chai rò rỉ hoặc hóa chất bị trộn.</label><label><input type="checkbox"> Máy, cable, plug, filter và hose không có dấu hiệu hỏng hoặc leak.</label><label><input type="checkbox"> Cửa, thú cưng, trẻ em và personal items đã được bảo vệ.</label><label><input type="checkbox"> Scope, exclusions và extra work đã được xác nhận.</label></div></section><section><h6>2. Kitchen / dining</h6><div class="manual-qc-grid"><label><input type="checkbox"> Benchtop, splashback, handles và appliance fronts sạch, không sticky.</label><label><input type="checkbox"> Cooktop và rangehood exterior không còn grease hoặc streaks nhìn thấy.</label><label><input type="checkbox"> Sink, tap và drain sạch; không còn food particles hoặc water marks.</label><label><input type="checkbox"> Fridge / microwave exterior sạch theo scope; đồ cá nhân không bị di chuyển sai.</label><label><input type="checkbox"> Table, chairs, skirting và corners không còn crumbs hoặc dust.</label><label><input type="checkbox"> Floor đã vacuum edges và mop không để lại puddle / mop lines.</label></div></section><section><h6>3. Bathrooms &amp; laundry</h6><div class="manual-qc-grid"><label><input type="checkbox"> Toilet bowl, seat, hinges, base và flush button sạch; dùng cloth đúng màu.</label><label><input type="checkbox"> Shower, grout, screen và chrome không còn soap scum / hair / streaks.</label><label><input type="checkbox"> Vanity, basin, tap, mirror và cabinet fronts sạch, khô, không residue.</label><label><input type="checkbox"> High-touch points: handles, switches, locks và towel rails đã lau.</label><label><input type="checkbox"> Laundry tub, machine fronts và lint / floor corners sạch theo scope.</label><label><input type="checkbox"> Bathroom được thông gió, không có mùi chemical nặng khi bàn giao.</label></div></section><section><h6>4. Bedrooms / living / office</h6><div class="manual-qc-grid"><label><input type="checkbox"> High-to-low dusting hoàn tất: fan, ledges, furniture, skirting.</label><label><input type="checkbox"> Mirrors / glass streak-free; spot marks trên wall đã xử lý an toàn.</label><label><input type="checkbox"> Sofa, cushions, desk và accessible surfaces được trả đúng vị trí.</label><label><input type="checkbox"> Vacuum đã đi edges, corners và dưới furniture có thể tiếp cận.</label><label><input type="checkbox"> Bins empty, liner mới và không còn crumbs / pet hair nhìn thấy.</label><label><input type="checkbox"> Remote, keys, lights, doors và personal items ở trạng thái ban đầu.</label></div></section><section><h6>5. Final sign-off</h6><div class="manual-qc-grid"><label><input type="checkbox"> Walk-through lần cuối dưới ánh sáng tự nhiên hoặc torch.</label><label><input type="checkbox"> Không có visible dust, hair, crumbs, streaks, residue hoặc footprint.</label><label><input type="checkbox"> Photo evidence before/after đã lưu đúng nơi và không vi phạm privacy policy.</label><label><input type="checkbox"> Issue, pre-existing damage, excluded item và extra time đã ghi nhận.</label><label><input type="checkbox"> Dụng cụ đã clean, dry, pack; chemical đã cất an toàn và stock cần refill đã ghi.</label><label><input type="checkbox"> Supervisor / khách đã được brief rõ; job status chuyển sang Ready for handover.</label></div></section><div class="manual-callout manual-qc-critical"><strong>Critical fail — không bàn giao</strong> Chemical spill, electrical hazard, wet slippery floor, broken property, missing key, bodily-fluid risk hoặc bất kỳ rủi ro an toàn nào. Cô lập khu vực, báo supervisor và ghi incident trước khi rời job.</div><div><span class="manual-time">⏱ 10–15 phút QC cuối ca · 5 phút sign-off</span></div>` });

function renderCleaningManual() {
  const page = cleaningManualPages.find(item => item.id === cleaningManualPage) || cleaningManualPages[0];
  $('cleaning-manual-nav').innerHTML = cleaningManualPages.map(item => `<button type="button" class="${item.id === page.id ? 'is-active' : ''}" data-manual-page="${item.id}" aria-current="${item.id === page.id ? 'page' : 'false'}"><strong>${escapeHtml(item.label)}</strong><small>${escapeHtml(item.title)}</small></button>`).join('');
  $('cleaning-manual-page').innerHTML = `<header class="manual-page-header"><div><span class="business-card-kicker">Cleaning Company · Training manual</span><h5>${escapeHtml(page.title)}</h5><p>${escapeHtml(page.intro)}</p></div><span class="manual-page-number">PAGE ${String(cleaningManualPages.indexOf(page) + 1).padStart(2, '0')} / ${String(cleaningManualPages.length).padStart(2, '0')}</span></header><div class="manual-content">${page.content}</div>`;
}

function businessSetView(view) {
  const valid = ['overview', 'ideas', 'cleaning', 'manual', 'quotes'];
  businessState.activeView = valid.includes(view) ? view : 'overview';
  document.querySelectorAll('[data-business-view]').forEach(button => {
    const active = button.dataset.businessView === businessState.activeView;
    button.classList.toggle('active', active);
    button.setAttribute('aria-selected', String(active));
  });
  valid.forEach(name => { const panel = $(`business-${name}-panel`); if (panel) panel.hidden = name !== businessState.activeView; });
  if (businessState.activeView === 'ideas') renderBusinessIdeas();
  if (businessState.activeView === 'cleaning') renderBusinessCleaning();
  if (businessState.activeView === 'manual') renderCleaningManual();
  if (businessState.activeView === 'quotes') { renderBusinessQuotes(); updateBusinessQuotePreview(); }
}

function businessProjectStatus(project) {
  return projectStatusLabels[project.status] || project.status || '—';
}

function renderBusinessMetrics() {
  const projects = projectState.projects || [];
  const cleaning = businessCompany();
  const quotes = serviceLeads.filter(lead => lead.source === 'business-cleaning' || lead.business_name === 'Cleaning Company');
  const active = projects.filter(project => ['planned', 'active'].includes(project.status)).length;
  $('business-metrics').innerHTML = [
    ['Business ideas', projects.length, 'Managed Projects'],
    ['In progress', active, 'Ideas with action'],
    ['Cleaning quotes', quotes.length, 'Saved quotes'],
    ['Cleaning status', cleaning ? (companyStatusLabels[cleaning.status] || cleaning.status) : 'Not created', cleaning ? 'Company profile' : 'Create the first profile'],
  ].map(([label, value, detail]) => `<article class="business-metric"><span>${escapeHtml(label)}</span><strong>${escapeHtml(String(value))}</strong><small>${escapeHtml(detail)}</small></article>`).join('');
}

function renderBusinessNextActions() {
  const next = [];
  const ideas = (projectState.projects || []).filter(project => ['idea', 'planned', 'on_hold'].includes(project.status)).slice(0, 3);
  if (!ideas.length) next.push({ title: 'Capture a new idea', detail: 'Create the first project to turn an idea into a plan.', view: 'ideas' });
  ideas.forEach(project => next.push({ title: `${project.name} · ${businessProjectStatus(project)}`, detail: project.due_date ? `Deadline ${project.due_date}` : 'No deadline — add a next step.', view: 'ideas' }));
  if (!businessCompany()) next.push({ title: 'Create a Cleaning Company profile', detail: 'Save legal details, contacts, and service model.', view: 'cleaning' });
  $('business-next-actions-list').innerHTML = next.slice(0, 4).map(item => `<button type="button" class="business-action-item" data-business-goto="${item.view}"><span class="business-action-dot"></span><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.detail)}</small></span><span aria-hidden="true">→</span></button>`).join('');
}

function renderBusinessIdeas() {
  const query = $('business-idea-search').value.trim().toLowerCase();
  const status = $('business-idea-status').value;
  const projects = (projectState.projects || []).filter(project => {
    const haystack = [project.name, project.code, project.description, ...(project.tags || [])].filter(Boolean).join(' ').toLowerCase();
    return (!query || haystack.includes(query)) && (status === 'all' || project.status === status);
  });
  $('business-ideas-table').innerHTML = projects.length ? `<table class="admin-table business-ideas-table"><thead><tr><th>Idea / project</th><th>Stage</th><th>Company</th><th>Owner</th><th>Progress</th><th>Next</th></tr></thead><tbody>${projects.map(project => `<tr><td><button class="business-table-link" type="button" data-business-project-open="${project.id}"><strong>${escapeHtml(project.name)}</strong><small>${escapeHtml(project.code || 'No code')}</small></button></td><td><span class="business-status-pill business-status-${escapeHtml(project.status || 'idea')}">${escapeHtml(businessProjectStatus(project))}</span></td><td>${escapeHtml(project.company?.name || '—')}</td><td>${escapeHtml(project.owner_person?.display_name || 'Unassigned')}</td><td><div class="business-progress"><strong>${Number(project.progress_percent || 0)}%</strong><span><i style="width:${Math.min(100, Math.max(0, Number(project.progress_percent || 0)))}%"></i></span></div></td><td>${escapeHtml(project.due_date || 'Add deadline')}</td></tr>`).join('')}</tbody></table>` : '<div class="business-empty-state"><strong>Chưa có idea phù hợp</strong><p>Tạo một project để bắt đầu pipeline.</p><button class="primary-button compact-action" type="button" id="business-empty-new-idea">+ Tạo idea</button></div>';
}

function renderBusinessCleaning() {
  const company = businessCompany();
  $('business-cleaning-profile').innerHTML = company ? `<div class="cleaning-profile-top"><div class="business-icon business-icon-cleaning">✦</div><div><p class="eyebrow">Company profile</p><h4>${escapeHtml(company.name)}</h4><p>${escapeHtml([company.industry, company.country, companyStatusLabels[company.status] || company.status].filter(Boolean).join(' · '))}</p></div></div><dl class="cleaning-profile-details"><div><dt>Contact</dt><dd>${escapeHtml(company.email || company.phone || 'Not updated')}</dd></div><div><dt>Projects</dt><dd>${escapeHtml(String(company.project_count || 0))}</dd></div><div><dt>People</dt><dd>${escapeHtml(String((company.people || []).length))}</dd></div><div><dt>Address</dt><dd>${escapeHtml(company.address || 'Not updated')}</dd></div></dl><div class="cleaning-profile-note">${escapeHtml(company.description || 'Add the company service description, service area, and positioning.')}</div>` : `<div class="cleaning-profile-empty"><div class="business-icon business-icon-cleaning">✦</div><h4>Cleaning Company chưa có hồ sơ</h4><p>Create the first profile để bắt đầu quản lý business này trong Companies.</p><button id="business-cleaning-create" class="primary-button compact-action" type="button">+ Tạo hồ sơ</button></div>`;
}

function quoteNumber(value) { return Number(value || 0).toLocaleString('en-AU', { maximumFractionDigits: 0 }); }
function businessQuoteValues() {
  const rate = Number($('quote-rate').value || 0); const hours = Number($('quote-hours').value || 0); const bedrooms = Number($('quote-bedrooms').value || 0); const bathrooms = Number($('quote-bathrooms').value || 0); const extras = Number($('quote-extras').value || 0); const discount = Number($('quote-discount').value || 0); const tax = Number($('quote-tax').value || 0);
  const labour = rate * hours; const space = bedrooms * 18 + bathrooms * 22; const subtotal = labour + space + extras; const discounted = subtotal * (1 - Math.min(100, Math.max(0, discount)) / 100); const total = discounted * (1 + Math.max(0, tax) / 100);
  return { rate, hours, bedrooms, bathrooms, extras, discount, tax, labour, space, subtotal, discounted, total };
}

function updateBusinessQuotePreview() {
  const values = businessQuoteValues(); const service = $('quote-service').value; $('quote-preview-service').textContent = service;
  $('quote-breakdown').innerHTML = `<div><span>Labour · ${quoteNumber(values.hours)}h × $${quoteNumber(values.rate)}</span><strong>AUD ${quoteNumber(values.labour)}</strong></div><div><span>Bedrooms / bathrooms</span><strong>AUD ${quoteNumber(values.space)}</strong></div><div><span>Extra services</span><strong>AUD ${quoteNumber(values.extras)}</strong></div><div><span>Subtotal</span><strong>AUD ${quoteNumber(values.subtotal)}</strong></div>${values.discount ? `<div class="quote-breakdown-muted"><span>Discount · ${values.discount}%</span><strong>− AUD ${quoteNumber(values.subtotal - values.discounted)}</strong></div>` : ''}<div class="quote-breakdown-muted"><span>GST · ${values.tax}%</span><strong>AUD ${quoteNumber(values.discounted * values.tax / 100)}</strong></div>`;
  $('quote-total').textContent = `AUD ${quoteNumber(values.total)}`;
}

function businessQuoteMessage() {
  const values = businessQuoteValues();
  return [`${$('quote-service').value} quote for ${$('quote-address').value.trim()}.`, `Scope: ${values.hours} hours, ${values.bedrooms} bedroom(s), ${values.bathrooms} bathroom(s), extras AUD ${values.extras}.`, `Subtotal AUD ${quoteNumber(values.subtotal)}; discount ${values.discount}%; GST ${values.tax}%; total AUD ${quoteNumber(values.total)}.`, $('quote-notes').value.trim() ? `Notes: ${$('quote-notes').value.trim()}` : ''].filter(Boolean).join(' ');
}

function businessQuoteCopyText() {
  const values = businessQuoteValues(); return [`Hi ${$('quote-customer-name').value.trim() || 'there'},`, '', `Thanks for your cleaning enquiry at ${$('quote-address').value.trim() || 'your property'}.`, `Service: ${$('quote-service').value}.`, `Estimated total: AUD ${quoteNumber(values.total)} (including GST).`, `Estimated duration: ${values.hours} hours.`, '', 'This estimate is subject to confirmation after reviewing the property details.', 'Cleaning Company'].join('\n');
}

async function copyBusinessQuote() {
  try { await navigator.clipboard.writeText(businessQuoteCopyText()); setStatus($('business-quote-status'), 'Quote summary copied.', 'success'); } catch (error) { setStatus($('business-quote-status'), `Copy failed: ${error.message}`, 'error'); }
}

function renderBusinessQuotes() {
  const quotes = serviceLeads.filter(lead => lead.source === 'business-cleaning' || lead.business_name === 'Cleaning Company').slice(0, 8);
  $('business-quotes-list').innerHTML = quotes.length ? quotes.map(lead => `<article class="business-quote-row"><div><strong>${escapeHtml(lead.customer_name)}</strong><small>${escapeHtml(lead.package_name)} · ${escapeHtml(lead.created_at ? formatDateLabel(lead.created_at) : 'New')}</small></div><span class="business-status-pill business-status-${escapeHtml(lead.status || 'new')}">${escapeHtml(leadStatusLabels[lead.status] || lead.status || 'New')}</span><strong class="business-quote-amount">${escapeHtml(moneyLabel(lead.quoted_amount, lead.quote_currency))}</strong><button class="module-action compact-action" type="button" data-business-lead-open="${lead.id}">Open lead</button></article>`).join('') : '<p class="empty-note">Chưa có báo giá. Tạo quote đầu tiên ở form bên trên.</p>';
}

async function saveBusinessQuote(event) {
  event.preventDefault(); const email = $('quote-customer-email').value.trim(); const customer = $('quote-customer-name').value.trim();
  if (!email || !customer) return;
  const values = businessQuoteValues();
  try {
    setStatus($('business-quote-status'), 'Saving quote…');
    const created = await adminRequest('/api/v1/admin/leads', { method: 'POST', body: JSON.stringify({ source: 'business-cleaning', channel: 'form', business_name: 'Cleaning Company', customer_name: customer, email, phone: $('quote-customer-phone').value.trim() || null, preferred_date: $('quote-preferred-date').value || null, package_name: `${$('quote-service').value} · Cleaning quote`, message: businessQuoteMessage() }) });
    if (created.lead?.id) await adminRequest(`/api/v1/admin/leads/${created.lead.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'proposal_sent', quoted_amount: Math.round(values.total), quote_currency: 'AUD', admin_note: `Quote generated from Business Studio · ${$('quote-address').value.trim()}` }) });
    const refreshed = await adminRequest('/api/v1/admin/leads?status_filter=all'); serviceLeads = refreshed.leads || [];
    renderBusinessQuotes(); renderBusinessMetrics(); setStatus($('business-quote-status'), 'Quote saved to Leads.', 'success');
  } catch (error) { setStatus($('business-quote-status'), error.message, 'error'); }
}

async function loadBusiness() {
  setStatus($('business-status'), 'Loading Business Studio…');
  try {
    await Promise.all([projectState.loaded ? Promise.resolve() : loadProjects(), companyState.loaded ? Promise.resolve() : loadCompanies(), serviceLeads.length ? Promise.resolve() : loadLeads()]);
    businessState.loaded = true; renderBusinessMetrics(); renderBusinessNextActions(); renderBusinessCleaning(); businessSetView(businessState.activeView); setStatus($('business-status'), 'Business Studio is ready.', 'success');
  } catch (error) { setStatus($('business-status'), error.message, 'error'); }
}

function openCleaningCompanyDialog() {
  const company = businessCompany();
  if (company) { window.location.hash = '#companies'; loadCompanies(company.id); return; }
  fillCompanyDialog({ name: 'Cleaning Company', company_type: 'Service business', industry: 'Cleaning services', country: 'Australia', status: 'prospect', description: 'Cleaning services for homes and small offices in Australia.' });
  $('company-dialog').showModal();
}

function renderCompanyList() {
  const query = $('companies-search').value.trim().toLowerCase();
  const items = companyState.companies.filter(company => !query || [company.name, company.legal_name, company.industry, company.email].filter(Boolean).join(' ').toLowerCase().includes(query));
  $('companies-list').innerHTML = items.length ? `<div class="directory-table-wrap"><table class="admin-table directory-table"><thead><tr><th>Company</th><th>Loại hình / Ngành</th><th>Status</th><th>Contact</th><th>Projects</th></tr></thead><tbody>${items.map(company => `<tr class="directory-row ${company.id === companyState.selectedId ? 'active' : ''}" data-company-select="${company.id}"><td><div class="directory-name"><span class="person-avatar">${escapeHtml((company.name || '?').slice(0, 2).toUpperCase())}</span><div><strong>${escapeHtml(company.name || 'Unnamed')}</strong><small>${escapeHtml(company.legal_name || '—')}</small></div></div></td><td>${escapeHtml([company.company_type, company.industry].filter(Boolean).join(' · ') || '—')}</td><td><span class="directory-status">${escapeHtml(companyStatusLabels[company.status] || company.status || '—')}</span></td><td>${escapeHtml(company.email || company.phone || '—')}</td><td><span class="directory-count">${company.project_count || 0}</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty-note">No matching companies.</p>';
}

function renderCompanyDetail(company) {
  companyState.selectedId = company.id; renderCompanyList();
  const members = company.people || []; const projectItems = company.projects || [];
  $('company-detail').innerHTML = `<div class="person-detail-header"><div><h4>${escapeHtml(company.name)}</h4><p>${escapeHtml([company.industry, company.country, companyStatusLabels[company.status]].filter(Boolean).join(' · '))}</p></div><button class="module-action" data-company-edit="${company.id}" type="button">Edit</button></div><div class="person-profile-grid">${personProfileItem('Tên pháp lý', company.legal_name)}${personProfileItem('Loại hình', company.company_type)}${personProfileItem('Email', company.email, company.email ? `mailto:${company.email}` : '')}${personProfileItem('Điện thoại', company.phone)}${personProfileItem('Website', company.website_url, company.website_url)}${personProfileItem('Tax ID / ABN', company.tax_id)}${personProfileItem('Registration', company.registration_number)}${personProfileItem('Employees', company.employee_count)}${companyState.fields.map(field => personProfileItem(field.name, company.custom_values?.[field.field_key])).join('')}</div>${company.description ? `<div class="person-notes">${escapeHtml(company.description)}</div>` : ''}<section class="person-related-section"><div class="person-related-heading"><h5>People</h5><span>${members.length}</span></div><div class="person-related-list">${members.map(member => `<article class="person-related-item"><button type="button" data-person-open="${member.person_id}">${escapeHtml(member.display_name)}</button><span>${escapeHtml(member.role)}${member.department ? ` · ${escapeHtml(member.department)}` : ''}</span></article>`).join('') || '<p class="empty-note">Chưa liên kết People.</p>'}</div></section><section class="person-related-section"><div class="person-related-heading"><h5>Projects</h5><span>${projectItems.length}</span></div><div class="person-related-list">${projectItems.map(project => `<article class="person-related-item"><button type="button" data-project-open="${project.id}">${escapeHtml(project.name)}</button><span>${escapeHtml(projectStatusLabels[project.status] || project.status)}</span></article>`).join('') || '<p class="empty-note">Chưa có Project.</p>'}</div></section>`;
}

async function selectCompany(id) { try { const payload = await adminRequest(`/api/v1/admin/companies/${id}`); renderCompanyDetail(payload.company); } catch (error) { setStatus($('companies-status'), error.message, 'error'); } }
async function loadCompanies(selectId = null) {
  setStatus($('companies-status'), 'Loading Companies…');
  try { const [companiesPayload, fieldsPayload, peoplePayload] = await Promise.all([adminRequest('/api/v1/admin/companies'), adminRequest('/api/v1/admin/company-fields'), adminRequest('/api/v1/admin/people')]); companyState.companies = companiesPayload.companies || []; companyState.fields = fieldsPayload.fields || []; companyState.loaded = true; peopleState.people = peoplePayload.people || []; renderCompanyList(); const id = selectId || companyState.selectedId || companyState.companies[0]?.id; if (id) await selectCompany(id); setStatus($('companies-status'), `Loaded ${companyState.companies.length} công ty.`, 'success'); } catch (error) { setStatus($('companies-status'), error.message, 'error'); }
}

function fillCompanyDialog(company = null) {
  const mapping = { name: 'name', 'legal-name': 'legal_name', type: 'company_type', industry: 'industry', country: 'country', email: 'email', phone: 'phone', 'website-url': 'website_url', 'tax-id': 'tax_id', 'registration-number': 'registration_number', 'employee-count': 'employee_count', address: 'address', description: 'description', notes: 'notes' };
  $('company-id').value = company?.id || ''; $('company-dialog-title').textContent = company ? 'Edit Company' : 'New company'; Object.entries(mapping).forEach(([id, key]) => { $(`company-${id}`).value = company?.[key] ?? ''; }); $('company-status').value = company?.status || 'active'; $('company-tags').value = (company?.tags || []).join(', '); companyMemberIds = new Set((company?.people || []).map(member => Number(member.person_id))); renderCompanyMemberPicker(); $('company-custom-editor').innerHTML = companyState.fields.map(field => entityCustomInput('company', field, company?.custom_values?.[field.field_key])).join(''); $('company-archive').hidden = !company;
}
async function openCompanyDialog(id = null) { let company = null; if (id) company = (await adminRequest(`/api/v1/admin/companies/${id}`)).company; fillCompanyDialog(company); $('company-dialog').showModal(); }
function companyPayloadFromForm() {
  const text = id => $(`company-${id}`).value.trim() || null;
  const current = companyState.companies.find(item => item.id === Number($('company-id').value));
  const roleById = Object.fromEntries((current?.people || []).map(member => [String(member.person_id), member.role]));
  return { name: text('name'), legal_name: text('legal-name'), company_type: text('type'), industry: text('industry'), status: $('company-status').value, country: text('country'), email: text('email'), phone: text('phone'), website_url: text('website-url'), tax_id: text('tax-id'), registration_number: text('registration-number'), employee_count: $('company-employee-count').value ? Number($('company-employee-count').value) : null, address: text('address'), description: text('description'), notes: text('notes'), tags: $('company-tags').value.split(',').map(value => value.trim()).filter(Boolean), people: [...companyMemberIds].map(personId => ({ person_id: personId, role: roleById[String(personId)] || 'member' })), custom_values: entityCustomValues('company') };
}
async function saveCompany(event) { event.preventDefault(); const id = Number($('company-id').value || 0); try { const payload = await adminRequest(id ? `/api/v1/admin/companies/${id}` : '/api/v1/admin/companies', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(companyPayloadFromForm()) }); $('company-dialog').close(); projectState.loaded = false; peopleState.loaded = false; await loadCompanies(payload.company.id); } catch (error) { setStatus($('companies-status'), error.message, 'error'); } }

function renderProjectList() {
  const query = $('projects-search').value.trim().toLowerCase();
  const status = $('projects-filter-status')?.value || 'all';
  const priority = $('projects-filter-priority')?.value || 'all';
  const sort = $('projects-sort')?.value || 'name_asc';
  const items = projectState.projects.filter(project => {
    const haystack = [project.name, project.code, project.company?.name, project.owner_person?.display_name, ...(project.tags || [])].filter(Boolean).join(' ').toLowerCase();
    return (!query || haystack.includes(query)) && (status === 'all' || project.status === status) && (priority === 'all' || project.priority === priority);
  }).sort((first, second) => {
    if (sort === 'due_asc') return String(first.due_date || '9999-12-31').localeCompare(String(second.due_date || '9999-12-31'));
    if (sort === 'progress_desc') return Number(second.progress_percent || 0) - Number(first.progress_percent || 0);
    const result = String(first.name || '').localeCompare(String(second.name || ''), 'vi');
    return sort === 'name_desc' ? -result : result;
  });
  $('projects-list').innerHTML = items.length ? `<div class="directory-table-wrap"><table class="admin-table directory-table"><thead><tr><th>Project</th><th>Company</th><th>Status</th><th>Deadline</th><th>Progress</th><th>Tasks</th></tr></thead><tbody>${items.map(project => `<tr class="directory-row ${project.id === projectState.selectedId ? 'active' : ''}" data-project-select="${project.id}"><td><div class="directory-name"><span class="person-avatar">${escapeHtml((project.code || project.name).slice(0, 2).toUpperCase())}</span><div><strong>${escapeHtml(project.name)}</strong><small>${escapeHtml(project.code || 'No code')}</small></div></div></td><td>${escapeHtml(project.company?.name || '—')}</td><td><span class="directory-status">${escapeHtml(projectStatusLabels[project.status] || project.status || '—')}</span></td><td>${escapeHtml(project.due_date || '—')}</td><td><div class="directory-progress"><span>${Number(project.progress_percent || 0)}%</span><span class="directory-progress-track"><i style="width:${Math.min(100, Math.max(0, Number(project.progress_percent || 0)))}%"></i></span></div></td><td><span class="directory-count">${project.task_count || 0}</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty-note">No matching projects.</p>';
}
function renderProjectDetail(project) {
  projectState.selectedId = project.id; renderProjectList(); const members = project.people || []; const projectTasks = project.tasks || [];
  $('project-detail').innerHTML = `<div class="person-detail-header"><div><h4>${escapeHtml(project.name)}</h4><p>${escapeHtml([project.code, project.company?.name, projectStatusLabels[project.status]].filter(Boolean).join(' · '))}</p></div><button class="module-action" data-project-edit="${project.id}" type="button">Edit</button></div><div class="person-profile-grid">${personProfileItem('Owner', project.owner_person?.display_name)}${personProfileItem('Start', project.start_date)}${personProfileItem('Deadline', project.due_date)}${personProfileItem('Progress', `${project.progress_percent}%`)}${personProfileItem('Budget', project.budget_amount != null ? `${project.budget_currency} ${Number(project.budget_amount).toLocaleString()}` : '')}${personProfileItem('Repository', project.repository_url, project.repository_url)}${personProfileItem('Documents', project.document_url, project.document_url)}${projectState.fields.map(field => personProfileItem(field.name, project.custom_values?.[field.field_key])).join('')}</div>${project.description ? `<div class="person-notes">${escapeHtml(project.description)}</div>` : ''}<section class="person-related-section"><div class="person-related-heading"><h5>People</h5><span>${members.length}</span></div><div class="person-related-list">${members.map(member => `<article class="person-related-item"><button type="button" data-person-open="${member.person_id}">${escapeHtml(member.display_name)}</button><span>${escapeHtml(member.role)}</span></article>`).join('') || '<p class="empty-note">No members yet.</p>'}</div></section><section class="person-related-section"><div class="person-related-heading"><h5>Tasks</h5><button class="module-action compact-action" type="button" data-project-task-new="${project.id}">+ Related task</button></div><div class="person-related-list">${projectTasks.map(task => `<article class="person-related-item"><button type="button" data-related-task-open="${task.id}">${escapeHtml(task.title)}</button>${taskStatusBadge(task.status)}</article>`).join('') || '<p class="empty-note">No tasks yet.</p>'}</div></section>`;
}
async function selectProject(id) { try { const payload = await adminRequest(`/api/v1/admin/projects/${id}`); renderProjectDetail(payload.project); } catch (error) { setStatus($('projects-status'), error.message, 'error'); } }
async function loadProjects(selectId = null) {
  setStatus($('projects-status'), 'Loading Projects…'); try { const [projectsPayload, fieldsPayload, peoplePayload, companiesPayload] = await Promise.all([adminRequest('/api/v1/admin/projects'), adminRequest('/api/v1/admin/project-fields'), adminRequest('/api/v1/admin/people'), adminRequest('/api/v1/admin/companies')]); projectState.projects = projectsPayload.projects || []; projectState.fields = fieldsPayload.fields || []; projectState.loaded = true; peopleState.people = peoplePayload.people || []; companyState.companies = companiesPayload.companies || []; renderProjectList(); const id = selectId || projectState.selectedId || projectState.projects[0]?.id; if (id) await selectProject(id); setStatus($('projects-status'), `Loaded ${projectState.projects.length} projects.`, 'success'); } catch (error) { setStatus($('projects-status'), error.message, 'error'); }
}
function fillProjectDialog(project = null) {
  const mapping = { name: 'name', code: 'code', 'start-date': 'start_date', 'due-date': 'due_date', 'progress-percent': 'progress_percent', 'budget-amount': 'budget_amount', 'budget-currency': 'budget_currency', 'repository-url': 'repository_url', 'document-url': 'document_url', description: 'description', notes: 'notes' };
  $('project-id').value = project?.id || ''; $('project-dialog-title').textContent = project ? 'Edit Project' : 'New project'; Object.entries(mapping).forEach(([id, key]) => { $(`project-${id}`).value = project?.[key] ?? (key === 'budget_currency' ? 'AUD' : ''); }); $('project-status').value = project?.status || 'planned'; $('project-priority').value = project?.priority || 'medium'; $('project-company-id').innerHTML = '<option value="">None</option>' + companyState.companies.map(company => `<option value="${company.id}">${escapeHtml(company.name)}</option>`).join(''); $('project-company-id').value = project?.company_id || ''; $('project-owner-person-id').innerHTML = '<option value="">Unassigned</option>' + peopleState.people.map(person => `<option value="${person.id}">${escapeHtml(person.display_name)}</option>`).join(''); $('project-owner-person-id').value = project?.owner_person_id || ''; projectMemberIds = new Set((project?.people || []).map(member => Number(member.person_id))); renderProjectMemberPicker(); $('project-tags').value = (project?.tags || []).join(', '); $('project-custom-editor').innerHTML = projectState.fields.map(field => entityCustomInput('project', field, project?.custom_values?.[field.field_key])).join(''); $('project-archive').hidden = !project;
}
async function openProjectDialog(id = null) { let project = null; if (id) project = (await adminRequest(`/api/v1/admin/projects/${id}`)).project; fillProjectDialog(project); $('project-dialog').showModal(); }
function projectPayloadFromForm() { const text = id => $(`project-${id}`).value.trim() || null; const current = projectState.projects.find(item => item.id === Number($('project-id').value)); const roleById = Object.fromEntries((current?.people || []).map(member => [String(member.person_id), member.role])); return { name: text('name'), code: text('code'), description: text('description'), status: $('project-status').value, priority: $('project-priority').value, company_id: $('project-company-id').value ? Number($('project-company-id').value) : null, owner_person_id: $('project-owner-person-id').value ? Number($('project-owner-person-id').value) : null, start_date: text('start-date'), due_date: text('due-date'), progress_percent: Number($('project-progress-percent').value || 0), budget_amount: $('project-budget-amount').value ? Number($('project-budget-amount').value) : null, budget_currency: text('budget-currency') || 'AUD', repository_url: text('repository-url'), document_url: text('document-url'), notes: text('notes'), tags: $('project-tags').value.split(',').map(value => value.trim()).filter(Boolean), people: [...projectMemberIds].map(personId => ({ person_id: personId, role: roleById[String(personId)] || 'member' })), custom_values: entityCustomValues('project') }; }
async function saveProject(event) { event.preventDefault(); const id = Number($('project-id').value || 0); try { const payload = await adminRequest(id ? `/api/v1/admin/projects/${id}` : '/api/v1/admin/projects', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(projectPayloadFromForm()) }); $('project-dialog').close(); taskState.loaded = false; peopleState.loaded = false; companyState.loaded = false; await loadProjects(payload.project.id); } catch (error) { setStatus($('projects-status'), error.message, 'error'); } }
async function saveEntityField(event, type) { event.preventDefault(); const options = $(`${type}-field-options`).value.split(',').map(value => value.trim()).filter(Boolean); try { await adminRequest(`/api/v1/admin/${type}-fields`, { method: 'POST', body: JSON.stringify({ name: $(`${type}-field-name`).value.trim(), field_type: $(`${type}-field-type`).value, config: options.length ? { options } : {} }) }); $(`${type}-field-dialog`).close(); if (type === 'company') await loadCompanies(companyState.selectedId); else await loadProjects(projectState.selectedId); } catch (error) { setStatus($(`${type === 'company' ? 'companies' : 'projects'}-status`), error.message, 'error'); } }
async function archiveDirectoryEntity(type) { const id = Number($(`${type}-id`).value); if (!id || !confirm(`Archive ${type} này?`)) return; try { await adminRequest(`/api/v1/admin/${type === 'company' ? 'companies' : 'projects'}/${id}`, { method: 'DELETE' }); $(`${type}-dialog`).close(); if (type === 'company') { companyState.selectedId = null; await loadCompanies(); } else { projectState.selectedId = null; await loadProjects(); } } catch (error) { setStatus($(`${type === 'company' ? 'companies' : 'projects'}-status`), error.message, 'error'); } }

function personInitials(person) {
  return (person.display_name || person.full_name || '?').split(/\s+/).slice(-2).map(part => part[0] || '').join('').toUpperCase();
}

function personAvatar(person, large = false) {
  return `<span class="person-avatar${large ? ' large' : ''}">${person.avatar_url ? `<img src="${escapeHtml(person.avatar_url)}" alt="">` : escapeHtml(personInitials(person))}</span>`;
}

function filteredPeople() {
  const query = $('people-search').value.trim().toLowerCase();
  const organization = $('people-filter-organization')?.value || 'all';
  const sort = $('people-sort')?.value || 'name_asc';
  const items = peopleState.people.filter(person => {
    const haystack = [person.full_name, person.preferred_name, person.email, person.phone, person.organization, person.job_title, ...(person.tags || [])].filter(Boolean).join(' ').toLowerCase();
    return (!query || haystack.includes(query)) && (organization === 'all' || (person.organization || 'No organization') === organization);
  });
  return items.sort((first, second) => {
    if (sort === 'related_desc') return (second.related_count || 0) - (first.related_count || 0);
    if (sort === 'recent_desc') return String(second.updated_at || '').localeCompare(String(first.updated_at || ''));
    const result = String(first.display_name || first.full_name || '').localeCompare(String(second.display_name || second.full_name || ''), 'vi');
    return sort === 'name_desc' ? -result : result;
  });
}

function renderPeopleFilters() {
  const select = $('people-filter-organization');
  if (!select) return;
  const current = select.value || 'all';
  const organizations = [...new Set(peopleState.people.map(person => person.organization || 'No organization'))].sort((a, b) => a.localeCompare(b, 'vi'));
  select.innerHTML = '<option value="all">All organizations</option>' + organizations.map(organization => `<option value="${escapeHtml(organization)}">${escapeHtml(organization)}</option>`).join('');
  select.value = organizations.includes(current) ? current : 'all';
}

function renderPeopleMetrics() {
  const linked = peopleState.people.filter(person => person.related_count > 0).length;
  const organizations = new Set(peopleState.people.map(person => person.organization).filter(Boolean)).size;
  $('people-metrics').innerHTML = [
    ['Total people', peopleState.people.length], ['Linked', linked], ['Organization', organizations],
  ].map(([label, value]) => `<article class="task-metric"><span>${label}</span><strong>${value}</strong></article>`).join('');
}

function renderPeopleList() {
  const people = filteredPeople();
  renderPeopleMetrics();
  $('people-list').innerHTML = people.length ? `<div class="directory-table-wrap"><table class="admin-table directory-table"><thead><tr><th>Người</th><th>Job title</th><th>Organization</th><th>Contact</th><th>Liên kết</th></tr></thead><tbody>${people.map(person => `<tr class="directory-row ${person.id === peopleState.selectedId ? 'active' : ''}" data-person-select="${person.id}"><td><div class="directory-name">${personAvatar(person)}<strong>${escapeHtml(person.display_name)}</strong></div></td><td>${escapeHtml(person.job_title || '—')}</td><td>${escapeHtml(person.organization || '—')}</td><td>${escapeHtml(person.email || person.phone || '—')}</td><td><span class="directory-count">${person.related_count || 0}</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty-note">No matching people found.</p>';
}

function showPeopleIndex() {
  $('people').classList.remove('is-record-view');
  $('people-index-view').hidden = false;
  $('person-record-view').hidden = true;
  peopleState.selectedId = null;
  peopleState.pageBlocks = [];
  renderPeopleList();
}

const personPageBlockLabels = {
  paragraph: 'Text',
  heading: 'Heading',
  bulleted_list: 'Bulleted list',
  todo: 'To-do',
  divider: 'Divider',
  link: 'Link',
};

function normalizedPersonPageBlocks(person) {
  if (Array.isArray(person.page_content) && person.page_content.length) return person.page_content;
  if (person.notes) return [{ type: 'paragraph', text: person.notes }];
  return [{ type: 'paragraph', text: '' }];
}

function personPageBlockEditor(block, index) {
  const type = personPageBlockLabels[block.type] ? block.type : 'paragraph';
  const text = escapeHtml(block.text || '');
  const label = escapeHtml(block.label || '');
  const url = escapeHtml(block.url || '');
  const content = type === 'divider'
    ? '<span class="person-page-divider-preview" aria-hidden="true"></span>'
    : type === 'link'
      ? `<div class="person-page-link-fields"><input data-page-block-field="label" value="${label}" placeholder="Link text"><input data-page-block-field="url" type="url" value="${url}" placeholder="https://…"></div>`
      : type === 'todo'
        ? `<label class="person-page-todo-field"><input data-page-block-field="checked" type="checkbox" ${block.checked ? 'checked' : ''}><input data-page-block-field="text" value="${text}" placeholder="To-do item"></label>`
        : type === 'heading'
          ? `<textarea class="person-page-heading-input" data-page-block-field="text" rows="1" placeholder="Heading">${text}</textarea>`
          : `<textarea data-page-block-field="text" rows="1" placeholder="Type something…">${text}</textarea>`;
  return `<article class="person-page-block" data-page-block-index="${index}"><div class="person-page-block-toolbar"><select data-page-block-type aria-label="Block type">${Object.entries(personPageBlockLabels).map(([key, value]) => `<option value="${key}" ${key === type ? 'selected' : ''}>${value}</option>`).join('')}</select><div class="person-page-block-actions"><button type="button" class="module-action compact-action" data-person-page-move="up" aria-label="Move block up">↑</button><button type="button" class="module-action compact-action" data-person-page-move="down" aria-label="Move block down">↓</button><button type="button" class="module-action compact-action" data-person-page-remove aria-label="Remove block">×</button></div></div><div class="person-page-block-content">${content}</div><div class="person-page-slash-menu" data-person-page-slash-menu hidden>${Object.entries(personPageBlockLabels).map(([key, value]) => `<button type="button" data-person-page-slash="${key}"><strong>/${key === 'paragraph' ? 'text' : key.replace('_', '-')}</strong><span>${value}</span></button>`).join('')}</div></article>`;
}

function renderPersonPageEditor(focusIndex = null) {
  const editor = $('person-page-editor');
  if (!editor) return;
  if (peopleState.pagePreview) {
    const blocks = peopleState.pageBlocks.filter(block => block.type === 'divider' || block.text || block.label || block.url);
    const content = blocks.map(block => {
      const text = escapeHtml(block.text || '').replace(/\n/g, '<br>');
      if (block.type === 'heading') return `<h3>${text || 'Heading'}</h3>`;
      if (block.type === 'bulleted_list') return `<ul><li>${text}</li></ul>`;
      if (block.type === 'todo') return `<label class="person-page-preview-todo"><input type="checkbox" disabled ${block.checked ? 'checked' : ''}><span>${text}</span></label>`;
      if (block.type === 'divider') return '<hr>';
      if (block.type === 'link') {
        const href = String(block.url || '').trim();
        const safeHref = /^(https?:|mailto:|tel:)/i.test(href) ? escapeHtml(href) : '';
        return safeHref ? `<p><a href="${safeHref}" target="_blank" rel="noreferrer">${escapeHtml(block.label || href)}</a></p>` : `<p>${escapeHtml(block.label || href)}</p>`;
      }
      return text ? `<p>${text}</p>` : '';
    }).join('') || '<p class="empty-note">No page content yet.</p>';
    editor.innerHTML = `<div class="person-page-editor-heading"><div><p class="eyebrow">Page preview</p><h5>Đang xem như trang thật</h5></div><button type="button" class="module-action compact-action" data-person-page-preview="edit">Edit</button></div><div class="person-page-preview-content">${content}</div>`;
    return;
  }
  editor.innerHTML = `<div class="person-page-editor-heading"><div><p class="eyebrow">Page content</p><h5>Viết trực tiếp vào page</h5><p class="person-page-editor-hint">Enter tạo block mới · / mở menu · Shift + Enter xuống dòng</p></div><div class="person-page-editor-actions"><span class="person-page-save-state" data-person-page-save-state>Đã lưu</span><button type="button" class="module-action compact-action" data-person-page-preview="preview">Xem preview</button></div></div><div class="person-page-blocks">${peopleState.pageBlocks.map(personPageBlockEditor).join('')}</div>`;
  if (focusIndex !== null) {
    const field = editor.querySelector(`[data-page-block-index="${focusIndex}"] [data-page-block-field="text"]`);
    if (field) { field.focus(); field.setSelectionRange(field.value.length, field.value.length); }
  }
}

function readPersonPageBlocks(keepEmpty = false) {
  return [...document.querySelectorAll('#person-page-editor .person-page-block')].map(row => {
    const type = row.querySelector('[data-page-block-type]')?.value || 'paragraph';
    const block = { type };
    row.querySelectorAll('[data-page-block-field]').forEach(field => {
      const key = field.dataset.pageBlockField;
      block[key] = field.type === 'checkbox' ? field.checked : field.value.trim();
    });
    return block;
  }).filter(block => keepEmpty || block.type === 'divider' || block.text || block.label || block.url);
}

function schedulePersonPageSave() {
  clearTimeout(peopleState.pageSaveTimer);
  const state = $('person-page-editor')?.querySelector('[data-person-page-save-state]');
  if (state) state.textContent = 'Waiting to save…';
  peopleState.pageSaveTimer = setTimeout(() => savePersonPage(peopleState.selectedId), 650);
}

function replacePersonPageBlock(row, type, text = '') {
  peopleState.pageBlocks = readPersonPageBlocks(true);
  const index = Number(row?.dataset.pageBlockIndex);
  if (!Number.isInteger(index)) return;
  peopleState.pageBlocks[index] = { type, text };
  renderPersonPageEditor(index);
  schedulePersonPageSave();
}

function showPersonSlashMenu(row, visible) {
  const menu = row?.querySelector('[data-person-page-slash-menu]');
  if (menu) menu.hidden = !visible;
}

function insertPersonPageBlockAfter(row, splitAt = null) {
  peopleState.pageBlocks = readPersonPageBlocks(true);
  const index = Number(row?.dataset.pageBlockIndex);
  const field = row?.querySelector('[data-page-block-field="text"]');
  if (!Number.isInteger(index)) return;
  const current = peopleState.pageBlocks[index] || { type: 'paragraph', text: '' };
  const text = String(current.text || '');
  const at = splitAt === null ? text.length : splitAt;
  peopleState.pageBlocks[index] = { ...current, text: text.slice(0, at) };
  peopleState.pageBlocks.splice(index + 1, 0, { type: 'paragraph', text: text.slice(at) });
  renderPersonPageEditor(index + 1);
  schedulePersonPageSave();
}

async function savePersonPage(personId, pendingBlocks = null) {
  clearTimeout(peopleState.pageSaveTimer);
  const blocks = pendingBlocks || readPersonPageBlocks();
  try {
    const state = $('person-page-editor')?.querySelector('[data-person-page-save-state]');
    if (state) state.textContent = 'Saving…';
    const payload = await adminRequest(`/api/v1/admin/people/${personId}`, { method: 'PATCH', body: JSON.stringify({ page_content: blocks }) });
    const index = peopleState.people.findIndex(person => person.id === Number(personId));
    if (index >= 0) peopleState.people[index] = { ...peopleState.people[index], ...payload.person };
    peopleState.pageBlocks = normalizedPersonPageBlocks(payload.person);
    const stateAfterSave = $('person-page-editor')?.querySelector('[data-person-page-save-state]');
    if (stateAfterSave) stateAfterSave.textContent = 'Đã lưu';
    setStatus($('people-status'), 'Page content saved.', 'success');
  } catch (error) {
    const state = $('person-page-editor')?.querySelector('[data-person-page-save-state]');
    if (state) state.textContent = 'Save failed';
    setStatus($('people-status'), error.message, 'error');
  }
}

function personProfileItem(label, value, href = '') {
  if (!value) return '';
  return `<div class="person-profile-item"><span>${escapeHtml(label)}</span>${href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noreferrer">${escapeHtml(value)}</a>` : `<strong>${escapeHtml(value)}</strong>`}</div>`;
}

function renderPersonRelated(person) {
  const groups = person.related || {};
  const labels = { task: 'Tasks', project: 'Project', company: 'Company', meeting: 'Meeting', lead: 'Otherh hàng/Lead' };
  const entries = Object.entries(groups);
  if (!entries.length) return '<section class="person-related-section"><div class="person-related-heading"><h5>Related content</h5><span>0</span></div><p class="empty-note">No tasks or content linked to this person.</p></section>';
  return entries.map(([type, items]) => `<section class="person-related-section"><div class="person-related-heading"><h5>${escapeHtml(labels[type] || type)}</h5><span>${items.length}</span></div><div class="person-related-list">${items.map(item => type === 'task' ? `<article class="person-related-item"><button type="button" data-related-task-open="${item.entity_id}">${escapeHtml(item.title)}</button><span class="person-related-meta">${taskStatusBadge(item.status)}${item.planned_date ? ` · ${escapeHtml(item.planned_date)}` : ''}</span></article>` : type === 'project' ? `<article class="person-related-item"><button type="button" data-project-open="${item.entity_id}">${escapeHtml(item.name)}</button><span class="person-related-meta">${escapeHtml(item.relationship)}</span></article>` : type === 'company' ? `<article class="person-related-item"><button type="button" data-company-open="${item.entity_id}">${escapeHtml(item.name)}</button><span class="person-related-meta">${escapeHtml(item.relationship)}</span></article>` : `<article class="person-related-item"><strong>${escapeHtml(item.metadata?.title || `${type} #${item.entity_id}`)}</strong><span class="person-related-meta">${escapeHtml(item.relationship)}</span></article>`).join('')}</div></section>`).join('');
}

function renderPersonDetail(person) {
  peopleState.selectedId = person.id;
  peopleState.pageBlocks = normalizedPersonPageBlocks(person);
  // Opening a record is a read experience; enter the editor explicitly from Preview.
  peopleState.pagePreview = true;
  $('people').classList.add('is-record-view');
  $('people-index-view').hidden = true;
  $('person-record-view').hidden = false;
  const customItems = peopleState.fields.map(field => personProfileItem(field.name, Array.isArray(person.custom_values?.[field.field_key]) ? person.custom_values[field.field_key].join(', ') : person.custom_values?.[field.field_key])).join('');
  const due = reminderEventsForToday(person);
  const reminderBanner = due.length ? `<div class="person-reminder-banner"><p><strong>Nhắc hôm nay:</strong> ${escapeHtml(due.map(event => event.label).join(' · '))}</p></div>` : (person.date_reminders_enabled && 'Notification' in window && Notification.permission !== 'granted' ? `<div class="person-reminder-banner"><p><strong>Nhắc hằng năm đang bật.</strong> Cấp quyền để nhận thông báo khi Admin đang mở.</p><button class="module-action compact-action" type="button" data-person-enable-notifications>Bật thông báo</button></div>` : '');
  $('person-detail').innerHTML = `<div class="person-detail-header"><div class="person-detail-identity">${personAvatar(person, true)}<div><p class="eyebrow">People profile</p><h4>${escapeHtml(person.display_name)}</h4><p>${escapeHtml([person.job_title, person.organization].filter(Boolean).join(' · ') || person.relationship || 'People profile')}</p></div></div><button class="module-action" type="button" data-person-edit="${person.id}">Edit properties</button></div>${reminderBanner}<div class="person-profile-grid">${personProfileItem('Full name', person.full_name)}${personProfileItem('Email', person.email, person.email ? `mailto:${person.email}` : '')}${personProfileItem('Điện thoại', person.phone, person.phone ? `tel:${person.phone}` : '')}${importantDateSummary(person)}${personProfileItem('Pronouns', person.pronouns)}${personProfileItem('Relationship', person.relationship)}${personProfileItem('Organization', person.organization)}${personProfileItem('Job title', person.job_title)}${personProfileItem('Address', person.address)}${personProfileItem('Website', person.website_url, person.website_url)}${personProfileItem('Tags', (person.tags || []).join(', '))}${customItems}</div><section id="person-page-editor" class="person-page-section person-page-editor"></section>${renderPersonRelated(person)}`;
  renderPersonPageEditor();
  renderPeopleList();
}

async function selectPerson(personId) {
  try {
    const payload = await adminRequest(`/api/v1/admin/people/${personId}`);
    const index = peopleState.people.findIndex(person => person.id === payload.person.id);
    if (index >= 0) peopleState.people[index] = { ...peopleState.people[index], ...payload.person };
    renderPersonDetail(payload.person);
    const route = currentHashRoute();
    if (route.section !== 'people' || route.id !== Number(personId)) window.location.hash = `#people/${personId}`;
  } catch (error) { setStatus($('people-status'), error.message, 'error'); }
}

async function loadPeople(selectId = null) {
  setStatus($('people-status'), 'Loading People…');
  try {
    const [peoplePayload, fieldsPayload] = await Promise.all([adminRequest('/api/v1/admin/people'), adminRequest('/api/v1/admin/people-fields')]);
    peopleState.people = peoplePayload.people || []; peopleState.fields = fieldsPayload.fields || []; peopleState.loaded = true;
    renderPeopleFilters();
    renderPeopleList();
    checkPeopleDateReminders();
    if (selectId) await selectPerson(selectId);
    else showPeopleIndex();
    setStatus($('people-status'), `Loaded ${peopleState.people.length} hồ sơ.`, 'success');
  } catch (error) { setStatus($('people-status'), error.message, 'error'); }
}

function peopleFieldInput(field, value) {
  const id = `person-custom-${field.id}`;
  if (field.field_type === 'checkbox') return `<label class="field"><span>${escapeHtml(field.name)}</span><input id="${id}" data-person-custom-key="${field.field_key}" data-person-custom-type="checkbox" type="checkbox" ${value ? 'checked' : ''}></label>`;
  if (field.field_type === 'select') return `<label class="field"><span>${escapeHtml(field.name)}</span><select id="${id}" data-person-custom-key="${field.field_key}" data-person-custom-type="select"><option value="">—</option>${(field.config?.options || []).map(option => `<option value="${escapeHtml(option)}" ${value === option ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('')}</select></label>`;
  const types = { number: 'number', currency: 'number', date: 'date', datetime: 'datetime-local', url: 'url' };
  const displayValue = Array.isArray(value) ? value.join(', ') : value ?? '';
  return `<label class="field"><span>${escapeHtml(field.name)}</span><input id="${id}" data-person-custom-key="${field.field_key}" data-person-custom-type="${field.field_type}" type="${types[field.field_type] || 'text'}" value="${escapeHtml(displayValue)}"></label>`;
}

function dateParts(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) } : null;
}

function setLunarDateFields(prefix, value) {
  const parts = dateParts(value);
  $(`person-${prefix}-day`).value = parts?.day || '';
  $(`person-${prefix}-month`).value = parts?.month || '';
  $(`person-${prefix}-year`).value = parts?.year || '';
}

function readLunarDate(prefix) {
  const day = $(`person-${prefix}-day`).value.trim();
  const month = $(`person-${prefix}-month`).value.trim();
  const year = $(`person-${prefix}-year`).value.trim();
  if (!day && !month && !year) return null;
  if (!day || !month || !year) throw new Error('Lunar dates require a day, month, and reference year.');
  const numbers = { day: Number(day), month: Number(month), year: Number(year) };
  if (!Number.isInteger(numbers.day) || numbers.day < 1 || numbers.day > 30 || !Number.isInteger(numbers.month) || numbers.month < 1 || numbers.month > 12 || !Number.isInteger(numbers.year) || numbers.year < 1900 || numbers.year > 2200) {
    throw new Error('Date lunar không hợp lệ. Date từ 1–30, tháng từ 1–12, năm từ 1900–2200.');
  }
  return `${numbers.year.toString().padStart(4, '0')}-${numbers.month.toString().padStart(2, '0')}-${numbers.day.toString().padStart(2, '0')}`;
}

function solarDateMatches(value, date = new Date()) {
  const parts = dateParts(value);
  return parts && parts.month === date.getMonth() + 1 && parts.day === date.getDate();
}

// Lunar conversion adapted from the standard Ho Ngoc Duc algorithm. We keep
// the stored lunar year as a reference and use the matching lunar year for the
// current Gregorian year, so annual reminders remain correct after Tet.
function jdFromDate(day, month, year) {
  const a = Math.floor((14 - month) / 12); const y = year + 4800 - a; const m = month + 12 * a - 3;
  let jd = day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
  if (jd < 2299161) jd = day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32083;
  return jd;
}
function jdToDate(jd) {
  let a = jd + 32044; const b = Math.floor((4 * a + 3) / 146097); const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461); const e = c - Math.floor((1461 * d) / 4); const m = Math.floor((5 * e + 2) / 153);
  return { day: e - Math.floor((153 * m + 2) / 5) + 1, month: m + 3 - 12 * Math.floor(m / 10), year: 100 * b + d - 4800 + Math.floor(m / 10) };
}
function newMoon(k) {
  const T = k / 1236.85; const T2 = T * T; const T3 = T2 * T; const dr = Math.PI / 180;
  let jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * M * dr) - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(2 * Mpr * dr) - 0.0004 * Math.sin(3 * Mpr * dr);
  C1 += 0.0104 * Math.sin(2 * F * dr) - 0.0051 * Math.sin((M + Mpr) * dr) - 0.0074 * Math.sin((M - Mpr) * dr) + 0.0004 * Math.sin((2 * F + M) * dr) - 0.0004 * Math.sin((2 * F - M) * dr) - 0.0006 * Math.sin((2 * F + Mpr) * dr) + 0.001 * Math.sin((2 * F - Mpr) * dr) + 0.0005 * Math.sin((2 * Mpr + M) * dr);
  const deltat = T < -11 ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3 : -0.000278 + 0.000265 * T + 0.000262 * T2;
  return jd1 + C1 - deltat;
}
function sunLongitude(jdn) {
  const T = (jdn - 2451545.0) / 36525; const T2 = T * T; const dr = Math.PI / 180;
  const M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M) + (0.019993 - 0.000101 * T) * Math.sin(2 * dr * M) + 0.000290 * Math.sin(3 * dr * M);
  return (L0 + DL) * dr % (2 * Math.PI);
}
function lunarMonth11(year, timeZone) { const off = jdFromDate(31, 12, year) - 2415021; const k = Math.floor(off / 29.530588853); let nm = Math.floor(newMoon(k + 1) + 0.5 + timeZone / 24); if (sunLongitude(nm - 0.5) >= 3 * Math.PI) nm = Math.floor(newMoon(k) + 0.5 + timeZone / 24); return nm; }
function leapMonthOffset(a11, timeZone) { const k = Math.floor(0.5 + (a11 - 2415021.076998695) / 29.530588853); let last = 0; let i = 1; let arc = Math.floor(sunLongitude(Math.floor(newMoon(k + i) + 0.5 + timeZone / 24) - 0.5) * 6 / Math.PI); do { last = arc; i += 1; arc = Math.floor(sunLongitude(Math.floor(newMoon(k + i) + 0.5 + timeZone / 24) - 0.5) * 6 / Math.PI); } while (arc !== last && i < 15); return i - 1; }
function lunarToSolar(day, month, year, timeZone = 7) {
  let a11 = lunarMonth11(year - 1, timeZone); let b11 = lunarMonth11(year, timeZone); const lunarYearLength = b11 - a11; let leap = 0; let off;
  if (lunarYearLength > 365) { const leapMonth = leapMonthOffset(a11, timeZone); leap = month === leapMonth + 1 ? 1 : 0; if (month > leapMonth + 1 || (month === leapMonth + 1 && !leap)) month -= 1; }
  off = month >= 11 ? month - 11 : month + 1; const jd = Math.floor(a11 + off * 29.530588853 + day - 1 + 0.5); return jdToDate(jd);
}
function lunarDateMatches(value, date = new Date()) {
  const parts = dateParts(value); if (!parts) return false;
  for (const lunarYear of [date.getFullYear() - 1, date.getFullYear()]) {
    const solar = lunarToSolar(parts.day, parts.month, lunarYear);
    if (solar.year === date.getFullYear() && solar.month === date.getMonth() + 1 && solar.day === date.getDate()) return true;
  }
  return false;
}
function importantDateEvents(person) {
  return [
    { label: 'Birthday', solar: person.birthday, lunar: person.birthday_lunar },
    { label: 'Anniversary', solar: person.anniversary_date, lunar: person.anniversary_lunar },
    { label: 'Date mất', solar: person.death_date, lunar: person.death_lunar },
  ].filter(event => event.solar || event.lunar);
}
function reminderEventsForToday(person, date = new Date()) {
  if (!person?.date_reminders_enabled) return [];
  return importantDateEvents(person).filter(event => solarDateMatches(event.solar, date) || lunarDateMatches(event.lunar, date));
}
function humanDate(value, label) { return value ? `${String(value).slice(8, 10)}/${String(value).slice(5, 7)}/${String(value).slice(0, 4)} (${label})` : ''; }
function importantDateSummary(person) {
  return importantDateEvents(person).map(event => personProfileItem(event.label, [humanDate(event.solar, 'solar'), humanDate(event.lunar, 'lunar')].filter(Boolean).join(' · '))).join('');
}
function requestPeopleNotifications() {
  if (!('Notification' in window)) { setStatus($('people-status'), 'This browser does not support notifications.', 'error'); return; }
  Notification.requestPermission().then(permission => setStatus($('people-status'), permission === 'granted' ? 'Important-date notifications enabled.' : 'Notifications are not permitted.', permission === 'granted' ? 'success' : 'error'));
}
function checkPeopleDateReminders() {
  const due = peopleState.people.flatMap(person => reminderEventsForToday(person).map(event => ({ person, event })));
  if (!due.length) return;
  const names = due.map(item => `${item.event.label}: ${item.person.display_name}`).join(' · ');
  setStatus($('people-status'), `Today: ${names}`, 'success');
  const key = `prj008PeopleReminder:${new Date().toISOString().slice(0, 10)}:${due.map(item => `${item.person.id}-${item.event.label}`).join(',')}`;
  if ('Notification' in window && Notification.permission === 'granted' && !localStorage.getItem(key)) { new Notification('Date quan trọng hôm nay', { body: names }); localStorage.setItem(key, '1'); }
}

function fillPersonDialog(person = null) {
  const fields = ['full-name', 'preferred-name', 'first-name', 'last-name', 'email', 'phone', 'birthday', 'anniversary-date', 'death-date', 'pronouns', 'relationship', 'organization', 'job-title', 'address', 'avatar-url', 'website-url', 'notes'];
  const keys = ['full_name', 'preferred_name', 'first_name', 'last_name', 'email', 'phone', 'birthday', 'anniversary_date', 'death_date', 'pronouns', 'relationship', 'organization', 'job_title', 'address', 'avatar_url', 'website_url', 'notes'];
  $('person-id').value = person?.id || ''; $('person-dialog-title').textContent = person ? 'Edit profile' : 'Add person';
  fields.forEach((field, index) => { $(`person-${field}`).value = person?.[keys[index]] || ''; });
  setLunarDateFields('birthday-lunar', person?.birthday_lunar);
  setLunarDateFields('anniversary-lunar', person?.anniversary_lunar);
  setLunarDateFields('death-lunar', person?.death_lunar);
  $('person-death-fields').open = Boolean(person?.death_date || person?.death_lunar);
  $('person-date-reminders-enabled').checked = person?.date_reminders_enabled !== false;
  $('person-tags').value = (person?.tags || []).join(', '); $('person-archive').hidden = !person;
  $('person-custom-editor').innerHTML = peopleState.fields.map(field => peopleFieldInput(field, person?.custom_values?.[field.field_key])).join('');
}

function openPersonDialog(personId = null) {
  fillPersonDialog(personId ? peopleState.people.find(person => person.id === Number(personId)) : null);
  $('person-dialog').showModal();
}

function personPayloadFromForm() {
  const payload = {};
  const mapping = { 'full-name': 'full_name', 'preferred-name': 'preferred_name', 'first-name': 'first_name', 'last-name': 'last_name', email: 'email', phone: 'phone', birthday: 'birthday', 'anniversary-date': 'anniversary_date', 'death-date': 'death_date', pronouns: 'pronouns', relationship: 'relationship', organization: 'organization', 'job-title': 'job_title', address: 'address', 'avatar-url': 'avatar_url', 'website-url': 'website_url', notes: 'notes' };
  Object.entries(mapping).forEach(([id, key]) => { payload[key] = $(`person-${id}`).value.trim() || null; });
  payload.birthday_lunar = readLunarDate('birthday-lunar');
  payload.anniversary_lunar = readLunarDate('anniversary-lunar');
  payload.death_lunar = readLunarDate('death-lunar');
  payload.date_reminders_enabled = $('person-date-reminders-enabled').checked;
  payload.tags = $('person-tags').value.split(',').map(tag => tag.trim()).filter(Boolean);
  payload.custom_values = {};
  document.querySelectorAll('[data-person-custom-key]').forEach(input => {
    let value = input.type === 'checkbox' ? input.checked : input.value;
    if (['number', 'currency'].includes(input.dataset.personCustomType) && value !== '') value = Number(value);
    if (input.dataset.personCustomType === 'multi_select') value = value.split(',').map(item => item.trim()).filter(Boolean);
    payload.custom_values[input.dataset.personCustomKey] = value === '' ? null : value;
  });
  return payload;
}

async function savePerson(event) {
  event.preventDefault(); const id = Number($('person-id').value || 0);
  try {
    const result = await adminRequest(id ? `/api/v1/admin/people/${id}` : '/api/v1/admin/people', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(personPayloadFromForm()) });
    $('person-dialog').close(); await loadPeople(result.person.id); taskState.loaded = false;
    setStatus($('people-status'), id ? 'Profile updated.' : 'Person added.', 'success');
  } catch (error) { setStatus($('people-status'), error.message, 'error'); }
}

async function archiveCurrentPerson() {
  const id = Number($('person-id').value);
  if (!id || !window.confirm('Archive hồ sơ này? Task cũ vẫn giữ lịch sử tên người phụ trách.')) return;
  try {
    await adminRequest(`/api/v1/admin/people/${id}`, { method: 'DELETE' }); $('person-dialog').close(); peopleState.selectedId = null; await loadPeople(); taskState.loaded = false;
    setStatus($('people-status'), 'Profile archived.', 'success');
  } catch (error) { setStatus($('people-status'), error.message, 'error'); }
}

async function createPeopleField(event) {
  event.preventDefault(); const type = $('people-field-type').value;
  const options = $('people-field-options').value.split(',').map(value => value.trim()).filter(Boolean);
  try {
    await adminRequest('/api/v1/admin/people-fields', { method: 'POST', body: JSON.stringify({ name: $('people-field-name').value.trim(), field_type: type, config: options.length ? { options } : {} }) });
    $('people-field-dialog').close(); $('people-field-form').reset(); await loadPeople(peopleState.selectedId);
    setStatus($('people-status'), 'Custom field added.', 'success');
  } catch (error) { setStatus($('people-status'), error.message, 'error'); }
}

async function openPersonFromTask(personId) {
  window.location.hash = '#people';
  if (!peopleState.loaded) await loadPeople(personId); else await selectPerson(personId);
}

const taskStatusLabels = { inbox: 'Inbox', planned: 'Planned', in_progress: 'In progress', blocked: 'Blocked', waiting: 'Waiting', done: 'Completed', cancelled: 'Cancelled' };
const taskPriorityLabels = { urgent: 'Urgent', high: 'Cao', medium: 'Medium', low: 'Low', none: 'None' };
const taskActiveStatuses = ['inbox', 'planned', 'in_progress', 'blocked', 'waiting'];

function taskStatusKey(status) {
  return Object.prototype.hasOwnProperty.call(taskStatusLabels, status) ? status : 'inbox';
}

function taskStatusBadge(status) {
  const key = taskStatusKey(status);
  return `<span class="task-status-badge task-status-${key}">${escapeHtml(taskStatusLabels[status] || status || '—')}</span>`;
}

function syncTaskStatusControl(control) {
  if (!control) return;
  control.classList.remove(...Object.keys(taskStatusLabels).map(status => `task-status-${status}`));
  control.classList.add(`task-status-${taskStatusKey(control.value)}`);
}

function localDateIso(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function taskIsOverdue(task) {
  return Boolean(task.due_at && !['done', 'cancelled'].includes(task.status) && new Date(task.due_at) < new Date());
}

function filteredTasks() {
  const today = localDateIso();
  const query = $('task-search').value.trim().toLowerCase();
  const owner = $('task-owner-filter').value;
  return taskState.tasks.filter(task => {
    let matchesFilter = true;
    if (taskState.filter === 'today') matchesFilter = task.planned_date === today && !['done', 'cancelled'].includes(task.status);
    if (taskState.filter === 'upcoming') matchesFilter = Boolean(task.planned_date && task.planned_date > today && !['done', 'cancelled'].includes(task.status));
    if (taskState.filter === 'overdue') matchesFilter = taskIsOverdue(task);
    if (taskState.filter === 'done') matchesFilter = task.status === 'done';
    const haystack = [task.title, task.description, task.project, task.owner, ...(task.tags || [])].filter(Boolean).join(' ').toLowerCase();
    return matchesFilter && (!query || haystack.includes(query)) && (!owner || String(task.owner_person_id || '') === owner);
  });
}

function renderTaskMetrics() {
  const today = localDateIso();
  const metrics = [
    ['Today', taskState.tasks.filter(task => task.planned_date === today && !['done', 'cancelled'].includes(task.status)).length],
    ['In progress', taskState.tasks.filter(task => task.status === 'in_progress').length],
    ['Blocked', taskState.tasks.filter(task => task.status === 'blocked').length],
    ['Overdue', taskState.tasks.filter(taskIsOverdue).length],
    ['Completed', taskState.tasks.filter(task => task.status === 'done').length],
  ];
  $('task-metrics').innerHTML = metrics.map(([label, value]) => `<article class="task-metric"><span>${label}</span><strong>${value}</strong></article>`).join('');
}

function renderTaskOwnerFilter() {
  const selected = $('task-owner-filter').value;
  $('task-owner-filter').innerHTML = '<option value="">Everyone</option>' + peopleState.people.map(person => `<option value="${person.id}">${escapeHtml(person.display_name)}</option>`).join('');
  if (peopleState.people.some(person => String(person.id) === selected)) $('task-owner-filter').value = selected;
}

function taskStatusSelect(task) {
  return `<select class="task-inline-select task-status-control task-status-${taskStatusKey(task.status)}" data-task-inline="status" data-task-id="${task.id}">${Object.entries(taskStatusLabels).map(([value, label]) => `<option value="${value}" ${task.status === value ? 'selected' : ''}>${label}</option>`).join('')}</select>`;
}

function taskPrioritySelect(task) {
  return `<select class="task-inline-select" data-task-inline="priority" data-task-id="${task.id}">${Object.entries(taskPriorityLabels).map(([value, label]) => `<option value="${value}" ${task.priority === value ? 'selected' : ''}>${label}</option>`).join('')}</select>`;
}

function taskCustomDisplay(task, field) {
  const value = task.custom_values?.[field.field_key];
  if (value === null || value === undefined || value === '') return '—';
  if (field.field_type === 'checkbox') return value ? '✓' : '—';
  if (Array.isArray(value)) return value.map(item => `<span class="task-tag">${escapeHtml(item)}</span>`).join(' ');
  if (field.field_type === 'currency') return `${escapeHtml(field.config?.currency || 'AUD')} ${Number(value).toLocaleString()}`;
  if (field.field_type === 'url') return `<a href="${escapeHtml(value)}" target="_blank" rel="noreferrer">Mở</a>`;
  return escapeHtml(value);
}

function renderTaskTable(tasks) {
  const headers = ['Tasks', 'Status', 'Priority', 'Planned date', 'Deadline', 'Owner', 'Progress', 'Project', ...taskState.fields.map(field => field.name), 'Completed lúc'];
  $('task-table-head').innerHTML = headers.map(header => `<th>${escapeHtml(header)}</th>`).join('');
  $('task-table-body').innerHTML = tasks.length ? tasks.map(task => `
    <tr>
      <td><button class="task-title-button" type="button" data-task-open="${task.id}">${escapeHtml(task.title)}</button>${task.tags?.length ? `<br>${task.tags.map(tag => `<span class="task-tag">${escapeHtml(tag)}</span>`).join(' ')}` : ''}</td>
      <td>${taskStatusSelect(task)}</td><td>${taskPrioritySelect(task)}</td>
      <td><input class="task-inline-input" data-task-inline="planned_date" data-task-id="${task.id}" type="date" value="${escapeHtml(task.planned_date || '')}"></td>
      <td class="${taskIsOverdue(task) ? 'task-overdue' : ''}">${task.due_at ? escapeHtml(task.due_at.replace('T', ' ').slice(0, 16)) : '—'}</td>
      <td>${task.owner_person ? `<button class="task-title-button" type="button" data-person-open="${task.owner_person.id}">${escapeHtml(task.owner_person.display_name)}</button>` : escapeHtml(task.owner || '—')}</td>
      <td><div class="task-progress" title="${task.progress_percent}%"><span style="width:${task.progress_percent}%"></span></div></td>
      <td>${task.project_record ? `<button class="task-title-button" type="button" data-project-open="${task.project_record.id}">${escapeHtml(task.project_record.name)}</button>` : escapeHtml(task.project || '—')}</td>
      ${taskState.fields.map(field => `<td>${taskCustomDisplay(task, field)}</td>`).join('')}
      <td>${task.completed_at ? escapeHtml(task.completed_at.replace('T', ' ').slice(0, 16)) : '—'}</td>
    </tr>`).join('') : `<tr><td colspan="${headers.length}" class="empty-cell">None công việc phù hợp.</td></tr>`;
}

function renderTaskKanban(tasks) {
  $('task-kanban-view').innerHTML = taskActiveStatuses.map(status => {
    const items = tasks.filter(task => task.status === status);
    return `<section class="task-kanban-column" data-kanban-status="${status}"><h4>${taskStatusBadge(status)}<span>${items.length}</span></h4>${items.map(task => `<article class="task-kanban-card" draggable="true" data-task-open="${task.id}"><strong>${escapeHtml(task.title)}</strong><p>${escapeHtml(task.owner || 'Unassigned')} · ${escapeHtml(task.planned_date || 'Unscheduled')}</p></article>`).join('') || '<p class="empty-note">Chưa có công việc</p>'}</section>`;
  }).join('');
}

function renderTaskCalendar(tasks) {
  const now = new Date();
  const month = now.getMonth();
  const first = new Date(now.getFullYear(), month, 1);
  const start = new Date(now.getFullYear(), month, 1 - ((first.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index));
  const byDate = tasks.reduce((map, task) => { if (task.planned_date) (map[task.planned_date] ||= []).push(task); return map; }, {});
  $('task-calendar-view').innerHTML = `<div class="task-calendar-head">${['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(day => `<span>${day}</span>`).join('')}</div><div class="task-calendar-grid">${days.map(day => {
    const date = localDateIso(day); const items = byDate[date] || [];
    return `<div class="task-calendar-day ${day.getMonth() !== month ? 'is-other' : ''} ${date === localDateIso() ? 'is-today' : ''}"><span class="task-calendar-number">${day.getDate()}</span>${items.slice(0, 4).map(task => `<button class="task-calendar-item task-status-${taskStatusKey(task.status)}" type="button" data-task-open="${task.id}">${escapeHtml(task.title)}</button>`).join('')}${items.length > 4 ? `<span class="empty-note">+${items.length - 4} việc</span>` : ''}</div>`;
  }).join('')}</div>`;
}

function renderTasks() {
  const tasks = filteredTasks();
  renderTaskMetrics(); renderTaskOwnerFilter(); renderTaskTable(tasks); renderTaskKanban(tasks); renderTaskCalendar(tasks);
}

function showTaskView(view) {
  taskState.view = view;
  document.querySelectorAll('[data-task-view-panel]').forEach(panel => { panel.hidden = panel.dataset.taskViewPanel !== view; });
  document.querySelectorAll('[data-task-view]').forEach(button => button.classList.toggle('active', button.dataset.taskView === view));
}

async function loadTasks() {
  setStatus($('tasks-status'), 'Loading tasks…');
  try {
    const [taskPayload, fieldPayload, peoplePayload, projectsPayload] = await Promise.all([adminRequest('/api/v1/admin/tasks'), adminRequest('/api/v1/admin/task-fields'), adminRequest('/api/v1/admin/people'), adminRequest('/api/v1/admin/projects')]);
    taskState.tasks = taskPayload.tasks || []; taskState.fields = fieldPayload.fields || []; taskState.loaded = true;
    peopleState.people = peoplePayload.people || []; peopleState.loaded = true;
    projectState.projects = projectsPayload.projects || [];
    renderTasks();
    setStatus($('tasks-status'), `Loaded ${taskState.tasks.length} công việc và ${taskState.fields.length} custom column.`, 'success');
  } catch (error) { setStatus($('tasks-status'), error.message, 'error'); }
}

function taskFieldInput(field, value) {
  const id = `task-custom-${field.id}`;
  if (field.field_type === 'checkbox') return `<label class="field"><span>${escapeHtml(field.name)}</span><input id="${id}" data-custom-key="${field.field_key}" data-custom-type="checkbox" type="checkbox" ${value ? 'checked' : ''}></label>`;
  if (field.field_type === 'select') return `<label class="field"><span>${escapeHtml(field.name)}</span><select id="${id}" data-custom-key="${field.field_key}" data-custom-type="select"><option value="">—</option>${(field.config?.options || []).map(option => `<option value="${escapeHtml(option)}" ${value === option ? 'selected' : ''}>${escapeHtml(option)}</option>`).join('')}</select></label>`;
  const types = { number: 'number', currency: 'number', date: 'date', datetime: 'datetime-local', url: 'url' };
  return `<label class="field"><span>${escapeHtml(field.name)}</span><input id="${id}" data-custom-key="${field.field_key}" data-custom-type="${field.field_type}" type="${types[field.field_type] || 'text'}" value="${escapeHtml(value ?? '')}"></label>`;
}

function renderTaskChecklist(task) {
  const items = task?.checklist || []; const done = items.filter(item => item.is_done).length;
  $('task-checklist-progress').textContent = items.length ? `${done}/${items.length}` : 'No steps yet';
  $('task-checklist-list').innerHTML = items.map(item => `<label class="task-checklist-item ${item.is_done ? 'is-done' : ''}"><input type="checkbox" data-checklist-toggle="${item.id}" ${item.is_done ? 'checked' : ''}><span>${escapeHtml(item.title)}</span><button class="module-action compact-action" type="button" data-checklist-delete="${item.id}">Delete</button></label>`).join('');
}

function toggleBlockedReason() {
  const blocked = $('task-status').value === 'blocked';
  $('task-blocked-field').hidden = !blocked; $('task-blocked-reason').required = blocked;
}

function renderTaskMemberPicker(query = '') {
  const selected = peopleState.people.filter(person => taskMemberIds.has(Number(person.id)));
  $('task-members-selected').innerHTML = selected.length
    ? selected.map(person => `<span class="chip"><span>${escapeHtml(person.display_name)}</span><button type="button" data-task-member-remove="${person.id}" aria-label="Delete ${escapeHtml(person.display_name)}">×</button></span>`).join('')
    : '<span class="empty-note">No members yet</span>';
  const normalizedQuery = query.trim().toLowerCase();
  const matches = normalizedQuery
    ? peopleState.people.filter(person => !taskMemberIds.has(Number(person.id)) && [person.display_name, person.email].filter(Boolean).some(value => value.toLowerCase().includes(normalizedQuery))).slice(0, 8)
    : [];
  $('task-members-options').innerHTML = matches.map(person => `<button type="button" class="multi-select-option" data-task-member-add="${person.id}" role="option"><strong>${escapeHtml(person.display_name)}</strong>${person.email ? `<span>${escapeHtml(person.email)}</span>` : ''}</button>`).join('');
  $('task-members-options').hidden = !normalizedQuery || !matches.length;
}

function addTaskMember(personId) {
  taskMemberIds.add(Number(personId));
  $('task-members-search').value = '';
  renderTaskMemberPicker();
  $('task-members-search').focus();
}

function removeTaskMember(personId) {
  taskMemberIds.delete(Number(personId));
  renderTaskMemberPicker($('task-members-search').value);
}

function fillTaskDialog(task = null) {
  $('task-id').value = task?.id || ''; $('task-dialog-title').textContent = task ? 'Task details' : 'New task';
  $('task-title').value = task?.title || ''; $('task-status').value = task?.status || 'inbox'; $('task-priority').value = task?.priority || 'medium';
  syncTaskStatusControl($('task-status'));
  $('task-progress').value = task?.progress_percent || 0; $('task-planned-date').value = task?.planned_date || localDateIso(); $('task-due-at').value = task?.due_at?.slice(0, 16) || '';
  $('task-owner-person').innerHTML = '<option value="">Unassigned</option>' + peopleState.people.map(person => `<option value="${person.id}">${escapeHtml(person.display_name)}</option>`).join('');
  $('task-owner-person').value = task?.owner_person_id ? String(task.owner_person_id) : '';
  taskMemberIds = new Set((task?.members || []).map(person => Number(person.id)));
  renderTaskMemberPicker();
  $('task-project-id').innerHTML = '<option value="">No project</option>' + projectState.projects.map(project => `<option value="${project.id}">${escapeHtml(project.name)}</option>`).join('');
  $('task-project-id').value = task?.project_id ? String(task.project_id) : ''; $('task-estimated').value = task?.estimated_minutes ?? ''; $('task-actual').value = task?.actual_minutes ?? '';
  $('task-blocked-reason').value = task?.blocked_reason || ''; $('task-tags').value = (task?.tags || []).join(', '); $('task-description').value = task?.description || '';
  $('task-delete').hidden = !task; $('task-checklist-section').hidden = !task;
  $('task-custom-editor').innerHTML = taskState.fields.map(field => taskFieldInput(field, task?.custom_values?.[field.field_key])).join('');
  renderTaskChecklist(task); toggleBlockedReason();
}

function openTaskDialog(taskId = null, projectId = null) {
  fillTaskDialog(taskId ? taskState.tasks.find(item => item.id === Number(taskId)) : null);
  if (!taskId && projectId) $('task-project-id').value = String(projectId);
  const dialog = $('task-dialog');
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
}

function openBlockedTaskDialog(taskId) {
  openTaskDialog(taskId);
  $('task-status').value = 'blocked';
  syncTaskStatusControl($('task-status'));
  toggleBlockedReason();
  $('task-blocked-reason').focus();
}

function taskPayloadFromForm() {
  const customValues = {};
  document.querySelectorAll('[data-custom-key]').forEach(input => {
    let value = input.type === 'checkbox' ? input.checked : input.value;
    if (['number', 'currency'].includes(input.dataset.customType) && value !== '') value = Number(value);
    if (input.dataset.customType === 'multi_select') value = value.split(',').map(item => item.trim()).filter(Boolean);
    customValues[input.dataset.customKey] = value === '' ? null : value;
  });
  return {
    title: $('task-title').value.trim(), description: $('task-description').value.trim() || null, status: $('task-status').value, priority: $('task-priority').value,
    progress_percent: Number($('task-progress').value || 0), planned_date: $('task-planned-date').value || null, due_at: $('task-due-at').value || null,
    owner_person_id: $('task-owner-person').value ? Number($('task-owner-person').value) : null,
    member_person_ids: [...taskMemberIds],
    project_id: $('task-project-id').value ? Number($('task-project-id').value) : null,
    estimated_minutes: $('task-estimated').value ? Number($('task-estimated').value) : null, actual_minutes: $('task-actual').value ? Number($('task-actual').value) : null,
    blocked_reason: $('task-blocked-reason').value.trim() || null, tags: $('task-tags').value.split(',').map(tag => tag.trim()).filter(Boolean), custom_values: customValues,
  };
}

async function saveTask(event) {
  event.preventDefault(); const id = Number($('task-id').value || 0);
  try {
    const returnProjectId = taskState.returnProjectId;
    const payload = await adminRequest(id ? `/api/v1/admin/tasks/${id}` : '/api/v1/admin/tasks', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(taskPayloadFromForm()) });
    const index = taskState.tasks.findIndex(task => task.id === payload.task.id);
    if (index >= 0) taskState.tasks[index] = payload.task; else taskState.tasks.unshift(payload.task);
    $('task-dialog').close(); taskState.returnProjectId = null; renderTasks(); setStatus($('tasks-status'), id ? 'Task updated.' : 'New task created.', 'success');
    if (returnProjectId) { window.location.hash = '#projects'; await loadProjects(returnProjectId); setStatus($('projects-status'), 'Task created and linked to the project.', 'success'); }
  } catch (error) { setStatus($('tasks-status'), error.message, 'error'); }
}

async function updateTaskInline(id, field, value) {
  try {
    const payload = await adminRequest(`/api/v1/admin/tasks/${id}`, { method: 'PATCH', body: JSON.stringify({ [field]: value || null }) });
    taskState.tasks[taskState.tasks.findIndex(task => task.id === id)] = payload.task; renderTasks();
  } catch (error) { setStatus($('tasks-status'), error.message, 'error'); await loadTasks(); }
}

async function deleteCurrentTask() {
  const id = Number($('task-id').value);
  if (!id || !window.confirm('Delete công việc này? Tasks sẽ được ẩn khỏi danh sách nhưng vẫn giữ trong database.')) return;
  try {
    await adminRequest(`/api/v1/admin/tasks/${id}`, { method: 'DELETE' }); taskState.tasks = taskState.tasks.filter(task => task.id !== id);
    $('task-dialog').close(); renderTasks(); setStatus($('tasks-status'), 'Task deleted.', 'success');
  } catch (error) { setStatus($('tasks-status'), error.message, 'error'); }
}

async function addChecklistItem() {
  const taskId = Number($('task-id').value); const title = $('task-checklist-title').value.trim(); if (!taskId || !title) return;
  try {
    await adminRequest(`/api/v1/admin/tasks/${taskId}/checklist`, { method: 'POST', body: JSON.stringify({ title }) }); $('task-checklist-title').value = '';
    await loadTasks(); fillTaskDialog(taskState.tasks.find(task => task.id === taskId));
  } catch (error) { setStatus($('tasks-status'), error.message, 'error'); }
}

async function changeChecklistItem(itemId, values, remove = false) {
  const taskId = Number($('task-id').value);
  try {
    await adminRequest(`/api/v1/admin/tasks/${taskId}/checklist/${itemId}`, { method: remove ? 'DELETE' : 'PATCH', ...(remove ? {} : { body: JSON.stringify(values) }) });
    await loadTasks(); fillTaskDialog(taskState.tasks.find(task => task.id === taskId));
  } catch (error) { setStatus($('tasks-status'), error.message, 'error'); }
}

async function createTaskField(event) {
  event.preventDefault(); const type = $('task-field-type').value;
  const options = $('task-field-options').value.split(',').map(value => value.trim()).filter(Boolean);
  try {
    const payload = await adminRequest('/api/v1/admin/task-fields', { method: 'POST', body: JSON.stringify({ name: $('task-field-name').value.trim(), field_type: type, config: options.length ? { options } : {} }) });
    taskState.fields.push(payload.field); $('task-field-dialog').close(); $('task-field-form').reset(); renderTasks();
    setStatus($('tasks-status'), `Đã thêm cột “${payload.field.name}”.`, 'success');
  } catch (error) { setStatus($('tasks-status'), error.message, 'error'); }
}

function moneyFormat(value, currency) {
  return new Intl.NumberFormat(currency === 'VND' ? 'vi-VN' : 'en-AU', { style: 'currency', currency, maximumFractionDigits: currency === 'VND' ? 0 : 2 }).format(Number(value) || 0);
}

function moneyIcon(type) {
  return { balance: '◉', bank: '▣', cash: '◈', savings: '◒', credit_card: '▭', tax: '⌁', income: '↗', expense: '↘', transfer: '↔', adjustment: '✦' }[type] || '•';
}

function moneyCategoryOptions(type = '') {
  const categories = moneyState.categories.filter(category => !type || category.type === type);
  return '<option value="">None chọn</option>' + categories.filter(category => !category.parent_id).map(parent => `<option value="${parent.id}">${escapeHtml(parent.name)}</option>${categories.filter(child => child.parent_id === parent.id).map(child => `<option value="${child.id}">↳ ${escapeHtml(child.name)}</option>`).join('')}`).join('');
}

function moneyMonthLabel(key) {
  if (!key || key === 'all') return 'All time';
  const [year, month] = key.split('-').map(Number);
  return `${String(month).padStart(2, '0')}/${String(year).padStart(4, '0')}`;
}

function moneyPeriodKey(date) { return String(date || '').slice(0, 7); }

function moneyPreviousPeriod(key) {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(year, month - 2, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function moneyPeriodOptions() {
  const periods = new Set([moneyPeriod, `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`]);
  moneyState.transactions.forEach(transaction => { if (moneyPeriodKey(transaction.date)) periods.add(moneyPeriodKey(transaction.date)); });
  const options = [...periods].filter(Boolean).sort((a, b) => b.localeCompare(a));
  if (!options.includes(moneyPeriod) && moneyPeriod !== 'all') moneyPeriod = options[0] || 'all';
  moneyPeriodFilter.innerHTML = '<option value="all">All time</option>' + options.map(key => `<option value="${key}">${escapeHtml(moneyMonthLabel(key))}</option>`).join('');
  moneyPeriodFilter.value = moneyPeriod;
}

function moneyPeriodTransactions() {
  return moneyPeriod === 'all' ? moneyState.transactions : moneyState.transactions.filter(transaction => moneyPeriodKey(transaction.date) === moneyPeriod);
}

function moneyPeriodOverview(transactions, currency, balances) {
  const currencies = [...new Set(transactions.map(transaction => transaction.currency).filter(Boolean))];
  const totals = {};
  currencies.forEach(code => {
    const income = transactions.filter(item => item.currency === code && item.type === 'income').reduce((sum, item) => sum + Number(item.amount || 0), 0);
    const expense = transactions.filter(item => item.currency === code && item.type === 'expense').reduce((sum, item) => sum + Number(item.amount || 0), 0);
    totals[code] = { income, expense, net: income - expense };
  });
  const selected = currency === 'all' ? null : currency;
  const values = totals[selected] || { income: 0, expense: 0, net: 0 };
  return { currency: selected || 'all', ...values, totals, transaction_count: transactions.length, balances };
}

function moneyComparison(periodTransactions, currency) {
  if (moneyPeriod === 'all') return '';
  const previous = moneyState.transactions.filter(transaction => moneyPeriodKey(transaction.date) === moneyPreviousPeriod(moneyPeriod));
  const currentTotals = moneyPeriodOverview(periodTransactions, currency, {}).totals;
  const previousTotals = moneyPeriodOverview(previous, currency, {}).totals;
  const codes = currency === 'all' ? Object.keys(currentTotals) : [currency];
  const values = codes.map(code => {
    const current = Number(currentTotals[code]?.net || 0); const before = Number(previousTotals[code]?.net || 0);
    if (!before && !current) return null;
    const delta = before ? ((current - before) / Math.abs(before)) * 100 : 100;
    return `${code} ${delta >= 0 ? '+' : ''}${delta.toFixed(0)}% ròng`;
  }).filter(Boolean);
  return values.length ? `So với ${moneyMonthLabel(moneyPreviousPeriod(moneyPeriod))}: ${values.join(' · ')}` : `So với ${moneyMonthLabel(moneyPreviousPeriod(moneyPeriod))}: chưa có dữ liệu`;
}

function renderMoneyMetrics(overview, periodTransactions = moneyPeriodTransactions()) {
  const selectedCurrency = overview.currency === 'all' ? null : overview.currency;
  const totals = selectedCurrency ? overview : overview.totals || {};
  const metricLines = entries => entries.length
    ? entries.map(([currency, value]) => `<span class="money-metric-value-line"><b>${escapeHtml(currency)}</b><span>${escapeHtml(value)}</span></span>`).join('')
    : '<span class="money-metric-value-line">—</span>';
  const balances = metricLines(Object.entries(overview.balances || {}).map(([currency, amount]) => [currency, moneyFormat(amount, currency)]));
  const formatTotals = key => selectedCurrency
    ? metricLines([[selectedCurrency, moneyFormat(totals[key], selectedCurrency)]])
    : metricLines(Object.entries(totals).map(([currency, values]) => [currency, moneyFormat(values[key], currency)]));
  const comparison = moneyComparison(periodTransactions, overview.currency);
  const periodNote = moneyPeriod === 'all' ? `${overview.transaction_count} giao dịch` : `${moneyMonthLabel(moneyPeriod)} · ${overview.transaction_count} giao dịch`;
  $('money-metrics').innerHTML = [
    ['balance', 'Balance', balances, 'Separated by currency', 'balance'],
    ['income', 'Thu nhập', formatTotals('income'), periodNote, 'income'],
    ['expense', 'Chi tiêu', formatTotals('expense'), periodNote, 'expense'],
    ['net', 'Dòng tiền ròng', formatTotals('net'), comparison || periodNote, 'net'],
  ].map(([icon, label, value, note, tone]) => `<article class="metric-card money-metric-card ${tone}"><span class="money-metric-label"><i aria-hidden="true">${moneyIcon(icon)}</i>${label}</span><strong class="money-metric-value">${value}</strong><p>${escapeHtml(note)}</p></article>`).join('');
}

function renderMoneyWallets() {
  const walletTypeLabels = { bank: 'Bank', cash: 'Cash', savings: 'Savings', credit_card: 'Credit card', tax: 'Tax reserve' };
  const currency = moneyCurrencyFilter.value === 'all' ? null : moneyCurrencyFilter.value;
  const wallets = moneyState.wallets.filter(wallet => !currency || wallet.currency === currency);
  $('money-wallets').innerHTML = wallets.length ? wallets.map(wallet => `
    <article class="money-wallet-card">
      <div class="money-wallet-main">
        <div class="money-wallet-heading"><span class="money-item-icon ${wallet.wallet_type}" aria-hidden="true">${moneyIcon(wallet.wallet_type)}</span><div><strong>${escapeHtml(wallet.name)}</strong><span class="money-currency-badge">${wallet.currency}</span></div></div>
        <p>${walletTypeLabels[wallet.wallet_type] || escapeHtml(wallet.wallet_type)}${wallet.is_tax_reserve ? ' · Tax reserve' : ''}</p>
      </div>
      <div class="money-wallet-side"><strong class="money-wallet-balance">${moneyFormat(wallet.balance, wallet.currency)}</strong><div class="money-row-actions"><button type="button" class="text-button" data-money-wallet-edit="${wallet.id}">Edit</button><button type="button" class="text-button danger-link" data-money-wallet-delete="${wallet.id}">Delete</button></div></div>
    </article>`).join('') : `<p class="empty-cell">Chưa có ví ${currency ? `đơn vị ${currency}` : ''}. Hãy tạo ví đầu tiên.</p>`;
}

function setMoneyView(view) {
  moneyActiveView = ['overview', 'transactions', 'loans', 'categories', 'reports'].includes(view) ? view : 'overview';
  ['overview', 'transactions', 'loans', 'categories', 'reports'].forEach(panel => {
    $(`money-${panel}-panel`).hidden = panel !== moneyActiveView;
  });
  document.querySelectorAll('[data-money-view]').forEach(button => {
    const active = button.dataset.moneyView === moneyActiveView;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', String(active));
  });
}

function renderMoneyCategories() {
  const parents = moneyState.categories.filter(category => !category.parent_id);
  const query = moneyCategorySearch.trim().toLocaleLowerCase();
  const normalized = value => String(value || '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const matches = category => !query || normalized(category.name).includes(normalized(query));
  const renderGroup = (type, label) => {
    const group = parents.filter(parent => {
      if (parent.type !== type) return false;
      if (matches(parent)) return true;
      return moneyState.categories.some(child => child.parent_id === parent.id && matches(child));
    });
    if (!group.length) return '';
    return `<div class="money-category-group"><div class="money-category-group-title"><span>${label}</span><small>${group.length} nhóm</small></div>${group.map(parent => {
      const allChildren = moneyState.categories.filter(child => child.parent_id === parent.id);
      const children = query && !matches(parent) ? allChildren.filter(matches) : allChildren;
      const expanded = moneyExpandedCategories.has(parent.id) || (query && children.length > 0);
      const actions = `<span class="money-category-actions"><button type="button" class="text-button compact-text-button" data-money-category-edit="${parent.id}">Edit</button></span>`;
      const childRows = children.map(child => `<div class="money-category-child-row"><span class="money-category-child-name"><span aria-hidden="true">↳</span>${escapeHtml(child.name)}</span><span class="money-category-actions"><button type="button" class="text-button compact-text-button" data-money-category-edit="${child.id}">Edit</button></span></div>`).join('');
      return `<article class="money-category-card ${expanded ? 'is-expanded' : ''}"><div class="money-category-row"><button type="button" class="money-category-summary" data-money-category-toggle="${parent.id}" aria-expanded="${expanded}" ${children.length ? '' : 'disabled'}><span class="money-category-heading"><span class="money-category-dot ${type}" aria-hidden="true"></span><span><strong>${escapeHtml(parent.name)}</strong><span>${children.length ? `${children.length} mục con` : 'Standalone group'}</span></span></span><span class="money-category-summary-end"><span class="money-type-badge ${type}">${type === 'income' ? 'Thu' : 'Chi'}</span>${children.length ? '<span class="money-category-chevron" aria-hidden="true">⌄</span>' : ''}</span></button>${actions}</div>${expanded && children.length ? `<div class="money-category-child-list">${childRows}</div>` : ''}</article>`;
    }).join('')}</div>`;
  };
  const hasResults = ['expense', 'income'].some(type => parents.some(parent => parent.type === type && (matches(parent) || moneyState.categories.some(child => child.parent_id === parent.id && matches(child)))));
  $('money-categories').innerHTML = hasResults ? `${renderGroup('expense', 'Chi tiêu')}${renderGroup('income', 'Thu nhập')}` : `<div class="money-empty-state">${query ? `None tìm thấy danh mục “${escapeHtml(moneyCategorySearch.trim())}”.` : 'No categories yet.'}</div>`;
}

function renderMoneyTransactions() {
  const currency = moneyCurrencyFilter.value === 'all' ? null : moneyCurrencyFilter.value;
  const labels = { income: 'Thu nhập', expense: 'Chi tiêu', transfer: 'Chuyển ví', adjustment: 'Điều chỉnh' };
  const walletName = id => moneyState.wallets.find(wallet => wallet.id === id)?.name || 'Hidden wallet';
  const normalized = value => String(value || '').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const query = normalized(moneyTransactionSearch.trim());
  const filtered = moneyPeriodTransactions().filter(transaction => {
    if (currency && transaction.currency !== currency) return false;
    if (moneyTransactionType !== 'all' && transaction.type !== moneyTransactionType) return false;
    if (moneyTransactionWallet !== 'all' && ![transaction.wallet_id, transaction.to_wallet_id].map(Number).includes(Number(moneyTransactionWallet))) return false;
    if (moneyTransactionCategory !== 'all' && String(transaction.category_id || '') !== moneyTransactionCategory) return false;
    if (query) {
      const haystack = normalized([transaction.date, labels[transaction.type], transaction.merchant, transaction.note, transaction.currency, transaction.wallet_name, transaction.category_name, walletName(transaction.wallet_id), walletName(transaction.to_wallet_id)].filter(Boolean).join(' '));
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
  const rows = [...filtered].sort((first, second) => {
    if (moneyTransactionSortOrder === 'amount_desc' || moneyTransactionSortOrder === 'amount_asc') {
      const difference = Number(first.amount || 0) - Number(second.amount || 0);
      return moneyTransactionSortOrder === 'amount_desc' ? -difference : difference;
    }
    const difference = String(first.date || '').localeCompare(String(second.date || '')) || Number(first.id || 0) - Number(second.id || 0);
    return moneyTransactionSortOrder === 'date_desc' ? -difference : difference;
  });
  const pageSize = 15;
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  moneyTransactionPage = Math.min(moneyTransactionPage, pageCount);
  const pageRows = rows.slice((moneyTransactionPage - 1) * pageSize, moneyTransactionPage * pageSize);
  const periodTotal = moneyPeriodTransactions().length;
  moneyTransactionCount.textContent = `${filtered.length} giao dịch${filtered.length !== periodTotal ? ` / ${periodTotal}` : ''}`;
  $('money-transactions').innerHTML = pageRows.length ? `<table class="admin-table money-transaction-table"><thead><tr><th scope="col">Date</th><th scope="col">Loại</th><th scope="col">Description</th><th scope="col">Wallet</th><th scope="col">Category</th><th scope="col" class="money-table-amount-heading">Amount</th><th scope="col" class="money-table-actions-heading">Actions</th></tr></thead><tbody>${pageRows.map(transaction => {
    const isIncome = transaction.type === 'income' || transaction.type === 'adjustment';
    const signedAmount = transaction.type === 'expense' ? `− ${moneyFormat(transaction.amount, transaction.currency)}` : `${isIncome ? '+' : '↔'} ${moneyFormat(transaction.amount, transaction.currency)}`;
    const wallet = transaction.type === 'transfer' ? `${escapeHtml(walletName(transaction.wallet_id))} → ${escapeHtml(walletName(transaction.to_wallet_id))}` : escapeHtml(transaction.wallet_name || walletName(transaction.wallet_id));
    const category = transaction.type === 'transfer' ? '—' : escapeHtml(transaction.category_name || 'Uncategorized');
    const note = transaction.note ? `<small class="money-transaction-note">${escapeHtml(transaction.note)}</small>` : '';
    return `<tr><td data-label="Date"><time class="money-transaction-date" datetime="${escapeHtml(transaction.date)}">${escapeHtml(transaction.date)}</time></td><td data-label="Loại"><span class="money-transaction-type"><span class="money-transaction-icon ${transaction.type}" aria-hidden="true">${moneyIcon(transaction.type)}</span>${escapeHtml(labels[transaction.type] || transaction.type)}</span></td><td data-label="Description"><div class="money-transaction-info"><strong>${escapeHtml(transaction.merchant || labels[transaction.type] || transaction.type)}</strong>${note}</div></td><td data-label="Wallet">${wallet}</td><td data-label="Category">${category}</td><td data-label="Amount" class="money-transaction-amount ${transaction.type}">${signedAmount}</td><td data-label="Actions"><div class="money-row-actions money-transaction-actions"><button type="button" class="text-button" data-money-transaction-edit="${transaction.id}">Edit</button><button type="button" class="text-button danger-link" data-money-transaction-delete="${transaction.id}">Delete</button></div></td></tr>`;
  }).join('')}</tbody></table>${pageCount > 1 ? `<div class="money-transaction-pagination"><button type="button" class="module-action compact-action" data-money-transaction-page="prev" ${moneyTransactionPage === 1 ? 'disabled' : ''}>← Trước</button><span>Trang ${moneyTransactionPage}/${pageCount}</span><button type="button" class="module-action compact-action" data-money-transaction-page="next" ${moneyTransactionPage === pageCount ? 'disabled' : ''}>Sau →</button></div>` : ''}` : '<div class="money-empty-state">No transactions in this filter.</div>';
}

function renderMoneyLoans() {
  const currency = moneyCurrencyFilter.value === 'all' ? null : moneyCurrencyFilter.value;
  const loans = moneyState.loans.filter(loan => !currency || loan.currency === currency);
  const totals = loans.reduce((acc, loan) => {
    acc[loan.currency] ||= { receivable: 0, payable: 0 };
    acc[loan.currency][loan.direction] += Number(loan.principal_outstanding || 0);
    return acc;
  }, {});
  $('money-loan-summary').innerHTML = Object.entries(totals).map(([code, values]) => `<div class="money-loan-summary-card"><span>${escapeHtml(code)}</span><strong>Phải thu ${moneyFormat(values.receivable, code)}</strong><strong>Phải trả ${moneyFormat(values.payable, code)}</strong></div>`).join('') || '<p class="panel-note">No loans yet.</p>';
  const directionLabels = { receivable: 'Lend · phải thu', payable: 'Borrow · phải trả' };
  const statusLabels = { active: 'Open', settled: 'Settled', overdue: 'Overdue', cancelled: 'Cancelled' };
  $('money-loans').innerHTML = loans.length ? `<table class="admin-table money-loan-table"><thead><tr><th>Loại</th><th>Counterparty</th><th>Date đến hạn</th><th>Outstanding gốc</th><th>Status</th><th>Actions</th></tr></thead><tbody>${loans.map(loan => `<tr><td data-label="Loại"><span class="money-loan-badge ${loan.direction}">${directionLabels[loan.direction]}</span></td><td data-label="Counterparty"><strong>${escapeHtml(loan.counterparty)}</strong><small class="money-transaction-note">Gốc ${moneyFormat(loan.principal_amount, loan.currency)} · Đã trả ${moneyFormat(loan.principal_paid, loan.currency)}</small></td><td data-label="Due date">${escapeHtml(loan.due_date || 'None đặt')}</td><td data-label="Outstanding" class="money-transaction-amount">${moneyFormat(loan.principal_outstanding, loan.currency)}</td><td data-label="Status"><span class="money-loan-status ${loan.status}">${statusLabels[loan.status] || loan.status}</span></td><td data-label="Actions"><div class="money-row-actions money-transaction-actions">${loan.status === 'active' ? `<button type="button" class="text-button" data-money-loan-pay="${loan.id}">Trả / thu</button>` : ''}</div></td></tr>`).join('')}</tbody></table>` : '<div class="money-empty-state">No loans in this filter.</div>';
}

const moneyReportColors = ['#0f766e', '#2563a8', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#b45309'];

function moneyReportTransactions() {
  const currency = moneyCurrencyFilter.value === 'all' ? null : moneyCurrencyFilter.value;
  return moneyPeriodTransactions().filter(transaction => !currency || transaction.currency === currency);
}

function moneyReportCategoryName(transaction) {
  if (transaction.category_name) return transaction.category_name;
  return moneyState.categories.find(category => category.id === Number(transaction.category_id))?.name || 'Uncategorized';
}

function moneyReportGroups(transactions, type) {
  const groups = new Map();
  transactions.filter(transaction => transaction.type === type).forEach(transaction => {
    const currency = transaction.currency || 'AUD';
    const name = moneyReportCategoryName(transaction);
    const key = `${currency}::${name}`;
    const item = groups.get(key) || { currency, name, total: 0, count: 0 };
    item.total += Number(transaction.amount || 0); item.count += 1; groups.set(key, item);
  });
  return [...groups.values()].sort((a, b) => b.total - a.total);
}

function moneyReportPie(title, type, transactions) {
  const currencies = [...new Set(transactions.filter(item => item.type === type).map(item => item.currency || 'AUD'))];
  if (!currencies.length) return `<article class="money-report-chart"><div class="block-heading"><div><h5>${title}</h5><p class="panel-note">Chưa có dữ liệu trong kỳ này.</p></div></div><div class="money-report-empty-chart">—</div></article>`;
  return currencies.map(currency => {
    const groups = moneyReportGroups(transactions.filter(item => (item.currency || 'AUD') === currency), type);
    const total = groups.reduce((sum, item) => sum + item.total, 0);
    let cursor = 0;
    const stops = groups.map((item, index) => { const start = cursor; cursor += (item.total / total) * 100; return `${moneyReportColors[index % moneyReportColors.length]} ${start.toFixed(2)}% ${cursor.toFixed(2)}%`; }).join(', ');
    const legend = groups.slice(0, 8).map((item, index) => `<li><span class="money-report-swatch" style="--report-color:${moneyReportColors[index % moneyReportColors.length]}"></span><span>${escapeHtml(item.name)}</span><strong>${escapeHtml(moneyFormat(item.total, currency))}</strong><small>${((item.total / total) * 100).toFixed(0)}%</small></li>`).join('');
    return `<article class="money-report-chart"><div class="block-heading"><div><h5>${title}</h5><p class="panel-note">${escapeHtml(currency)} · ${escapeHtml(moneyFormat(total, currency))}</p></div></div><div class="money-report-chart-body"><div class="money-report-pie" style="background:conic-gradient(${stops})" role="img" aria-label="${escapeHtml(title)} ${escapeHtml(currency)}"></div><ul class="money-report-legend">${legend}</ul></div></article>`;
  }).join('');
}

function renderMoneyReports() {
  const transactions = moneyReportTransactions();
  $('money-report-pies').innerHTML = `${moneyReportPie('Income', 'income', transactions)}${moneyReportPie('Expenses', 'expense', transactions)}`;
  const sections = ['expense', 'income'].flatMap(type => {
    const groups = moneyReportGroups(transactions, type);
    return [...new Set(groups.map(item => item.currency))].map(currency => ({ type, currency, label: `${type === 'expense' ? 'Expense groups' : 'Income groups'} · ${currency}`, groups: groups.filter(item => item.currency === currency) }));
  }).filter(section => section.groups.length);
  $('money-report-categories').innerHTML = sections.length ? sections.map(section => {
    const total = section.groups.reduce((sum, item) => sum + item.total, 0);
    return `<section class="money-report-category-section"><div class="money-report-category-title"><h5>${section.label}</h5><strong>${escapeHtml(moneyFormat(total, section.groups[0].currency))}</strong></div>${section.groups.map((item, index) => `<div class="money-report-category-row"><div class="money-report-category-label"><span class="money-report-swatch" style="--report-color:${moneyReportColors[index % moneyReportColors.length]}"></span><span>${escapeHtml(item.name)}</span><small>${item.count} giao dịch</small></div><div class="money-report-category-bar"><span style="width:${Math.min(100, (item.total / total) * 100)}%;background:${moneyReportColors[index % moneyReportColors.length]}"></span></div><strong>${escapeHtml(moneyFormat(item.total, item.currency))}</strong></div>`).join('')}</section>`;
  }).join('') : '<div class="money-empty-state">No income or expense transactions in this period.</div>';
  const currency = moneyCurrencyFilter.value === 'all' ? null : moneyCurrencyFilter.value;
  const monthly = moneyState.transactions.filter(transaction => transaction.type === 'expense' && (!currency || transaction.currency === currency) && (moneyPeriod === 'all' || moneyPeriodKey(transaction.date) === moneyPeriod));
  const monthGroups = new Map();
  monthly.forEach(transaction => { const key = `${moneyPeriodKey(transaction.date)}::${transaction.currency || 'AUD'}::${moneyReportCategoryName(transaction)}`; const item = monthGroups.get(key) || { month: moneyPeriodKey(transaction.date), currency: transaction.currency || 'AUD', name: moneyReportCategoryName(transaction), total: 0, count: 0 }; item.total += Number(transaction.amount || 0); item.count += 1; monthGroups.set(key, item); });
  const rows = [...monthGroups.values()].sort((a, b) => b.month.localeCompare(a.month) || b.total - a.total);
  $('money-report-monthly').innerHTML = rows.length ? `<table class="admin-table money-report-monthly-table"><thead><tr><th>Period</th><th>Group</th><th>Transactions</th><th class="money-table-amount-heading">Expenses</th></tr></thead><tbody>${rows.map(row => `<tr><td data-label="Period"><strong>${escapeHtml(moneyMonthLabel(row.month))}</strong></td><td data-label="Group">${escapeHtml(row.name)}</td><td data-label="Transactions">${row.count}</td><td data-label="Expenses" class="money-transaction-amount expense">${escapeHtml(moneyFormat(row.total, row.currency))}</td></tr>`).join('')}</tbody></table>` : '<div class="money-empty-state">No expenses in this period.</div>';
}

function syncMoneyTransactionFilters() {
  const selectedWallet = moneyTransactionWallet;
  const selectedCategory = moneyTransactionCategory;
  moneyTransactionWalletFilter.innerHTML = '<option value="all">Tất cả ví</option>' + moneyState.wallets.map(wallet => `<option value="${wallet.id}">${escapeHtml(wallet.name)} (${wallet.currency})</option>`).join('');
  moneyTransactionCategoryFilter.innerHTML = '<option value="all">Tất cả danh mục</option>' + moneyState.categories.map(category => `<option value="${category.id}">${category.parent_id ? '↳ ' : ''}${escapeHtml(category.name)}</option>`).join('');
  moneyTransactionWallet = moneyState.wallets.some(wallet => String(wallet.id) === selectedWallet) ? selectedWallet : 'all';
  moneyTransactionCategory = moneyState.categories.some(category => String(category.id) === selectedCategory) ? selectedCategory : 'all';
  moneyTransactionWalletFilter.value = moneyTransactionWallet;
  moneyTransactionCategoryFilter.value = moneyTransactionCategory;
  moneyTransactionTypeFilter.value = moneyTransactionType;
  moneyTransactionSort.value = moneyTransactionSortOrder;
}

function resetMoneyTransactionFilters() {
  moneyTransactionSearch = '';
  moneyTransactionType = 'all';
  moneyTransactionWallet = 'all';
  moneyTransactionCategory = 'all';
  moneyTransactionSortOrder = 'date_desc';
  moneyTransactionPage = 1;
  moneyTransactionSearchInput.value = '';
  syncMoneyTransactionFilters();
  renderMoneyTransactions();
}

function syncMoneyCategoryParentOptions(excludeId = null) {
  const type = $('money-category-type').value;
  const parents = moneyState.categories.filter(category => category.type === type && !category.parent_id && category.id !== Number(excludeId));
  $('money-category-parent').innerHTML = '<option value="">Group cha</option>' + parents.map(parent => `<option value="${parent.id}">${escapeHtml(parent.name)}</option>`).join('');
}

function syncMoneyTransactionOptions() {
  const wallets = moneyState.wallets;
  $('money-transaction-wallet').innerHTML = wallets.map(wallet => `<option value="${wallet.id}">${escapeHtml(wallet.name)} (${wallet.currency})</option>`).join('');
  $('money-transaction-to').innerHTML = wallets.map(wallet => `<option value="${wallet.id}">${escapeHtml(wallet.name)} (${wallet.currency})</option>`).join('');
  $('money-transaction-category').innerHTML = moneyCategoryOptions($('money-transaction-type').value);
}

async function loadMoney() {
  setStatus($('money-status'), 'Loading financial data…');
  try {
    const currency = moneyCurrencyFilter.value === 'all' ? '' : `?currency=${moneyCurrencyFilter.value}`;
    const payload = await adminRequest(`/api/v1/admin/money/dashboard${currency}`);
    moneyState.wallets = payload.wallets?.wallets || []; moneyState.categories = payload.categories?.categories || []; moneyState.transactions = payload.transactions?.transactions || []; moneyState.loans = payload.loans?.loans || []; moneyState.loaded = true;
    moneyPeriodOptions();
    const selectedCurrency = moneyCurrencyFilter.value;
    const periodTransactions = moneyPeriodTransactions().filter(transaction => selectedCurrency === 'all' || transaction.currency === selectedCurrency);
    const balances = payload.overview?.balances || {};
    renderMoneyMetrics(moneyPeriodOverview(periodTransactions, selectedCurrency, balances), periodTransactions); renderMoneyWallets(); renderMoneyCategories(); syncMoneyTransactionOptions(); syncMoneyTransactionFilters(); renderMoneyTransactions(); renderMoneyLoans(); renderMoneyReports();
    setStatus($('money-status'), `Loaded ${moneyState.wallets.length} ví và ${moneyState.transactions.length} giao dịch.`, 'success');
  } catch (error) { setStatus($('money-status'), error.message, 'error'); }
}

function openMoneyWalletDialog(wallet = null) {
  $('money-wallet-form').reset();
  $('money-wallet-id').value = wallet?.id || '';
  $('money-wallet-dialog-title').textContent = wallet ? 'Edit wallet' : 'Add wallet';
  $('money-wallet-name').value = wallet?.name || '';
  $('money-wallet-type').value = wallet?.wallet_type || 'bank';
  $('money-wallet-currency').value = wallet?.currency || 'AUD';
  $('money-wallet-currency').disabled = Boolean(wallet);
  $('money-wallet-opening').value = wallet?.opening_balance ?? 0;
  $('money-wallet-tax').checked = Boolean(wallet?.is_tax_reserve);
  $('money-wallet-total').checked = wallet ? Boolean(wallet.include_in_total) : true;
  $('money-wallet-dialog').showModal();
}

async function saveMoneyWallet(event) {
  event.preventDefault();
  try {
    const id = Number($('money-wallet-id').value || 0);
    const payload = { name: $('money-wallet-name').value.trim(), wallet_type: $('money-wallet-type').value, opening_balance: Number($('money-wallet-opening').value || 0), is_tax_reserve: $('money-wallet-tax').checked, include_in_total: $('money-wallet-total').checked };
    if (!id) payload.currency = $('money-wallet-currency').value;
    await adminRequest(id ? `/api/v1/admin/money/wallets/${id}` : '/api/v1/admin/money/wallets', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
    $('money-wallet-dialog').close(); await loadMoney();
  } catch (error) { setStatus($('money-status'), error.message, 'error'); }
}

async function deleteMoneyWallet(walletId) {
  const wallet = moneyState.wallets.find(item => item.id === Number(walletId));
  if (!wallet || !window.confirm(`Delete ví “${wallet.name}”? Chỉ xóa được ví chưa có giao dịch.`)) return;
  try {
    await adminRequest(`/api/v1/admin/money/wallets/${wallet.id}`, { method: 'DELETE' });
    await loadMoney();
  } catch (error) { setStatus($('money-status'), error.message, 'error'); }
}

function openMoneyTransactionDialog(transaction = null) {
  $('money-transaction-form').reset();
  moneyPendingCleaningPaymentId = transaction?.cleaningPaymentId || null;
  $('money-transaction-id').value = transaction?.id || '';
  $('money-transaction-date').value = transaction?.date || localDateIso();
  $('money-transaction-type').value = transaction?.type || 'expense';
  syncMoneyTransactionOptions();
  if (transaction) {
    $('money-transaction-amount').value = transaction.amount;
    $('money-transaction-wallet').value = transaction.wallet_id;
    $('money-transaction-category').value = transaction.category_id || '';
    $('money-transaction-to').value = transaction.to_wallet_id || '';
    $('money-transaction-merchant').value = transaction.merchant || '';
    $('money-transaction-note').value = transaction.note || '';
  }
  $('money-transaction-to-wrap').hidden = $('money-transaction-type').value !== 'transfer';
  $('money-transaction-category').disabled = $('money-transaction-type').value === 'transfer';
  $('money-transaction-dialog').showModal();
}

async function deleteMoneyTransaction(transactionId) {
  const transaction = moneyState.transactions.find(item => item.id === Number(transactionId));
  if (!transaction || !window.confirm(`Delete giao dịch “${transaction.merchant || transaction.date}”?`)) return;
  try {
    await adminRequest(`/api/v1/admin/money/transactions/${transaction.id}`, { method: 'DELETE' });
    await loadMoney();
  } catch (error) { setStatus($('money-status'), error.message, 'error'); }
}

function openMoneyCategoryDialog(category = null) {
  $('money-category-form').reset();
  $('money-category-id').value = category?.id || '';
  $('money-category-dialog-title').textContent = category ? 'Edit category' : 'Add category';
  $('money-category-delete').disabled = !category || category.is_system;
  $('money-category-delete').title = category?.is_system
    ? 'The system default category cannot be deleted'
    : '';
  $('money-category-name').value = category?.name || '';
  $('money-category-type').value = category?.type || 'expense';
  syncMoneyCategoryParentOptions(category?.id || null);
  $('money-category-parent').value = category?.parent_id || '';
  $('money-category-dialog').showModal();
}

async function deleteMoneyCategory(categoryId) {
  const category = moneyState.categories.find(item => item.id === Number(categoryId));
  if (!category || category.is_system) {
    setStatus($('money-status'), 'The system default category cannot be deleted.', 'error');
    return;
  }
  const children = moneyState.categories.filter(item => item.parent_id === category.id);
  if (children.length) {
    setStatus($('money-status'), 'Delete child categories before deleting the parent group.', 'error');
    return;
  }
  if (!window.confirm(`Delete danh mục “${category.name}”?`)) return;
  try {
    await adminRequest(`/api/v1/admin/money/categories/${category.id}`, { method: 'DELETE' });
    $('money-category-dialog').close();
    await loadMoney();
  } catch (error) { setStatus($('money-status'), error.message, 'error'); }
}

async function saveMoneyCategory(event) {
  event.preventDefault();
  try {
    const id = Number($('money-category-id').value || 0);
    const payload = { name: $('money-category-name').value.trim(), type: $('money-category-type').value, parent_id: $('money-category-parent').value ? Number($('money-category-parent').value) : null };
    await adminRequest(id ? `/api/v1/admin/money/categories/${id}` : '/api/v1/admin/money/categories', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
    $('money-category-dialog').close(); await loadMoney();
  } catch (error) { setStatus($('money-status'), error.message, 'error'); }
}

async function saveMoneyTransaction(event) {
  event.preventDefault();
  try {
    const id = Number($('money-transaction-id').value || 0);
    const payload = { date: $('money-transaction-date').value, type: $('money-transaction-type').value, amount: Number($('money-transaction-amount').value), wallet_id: Number($('money-transaction-wallet').value), category_id: $('money-transaction-category').value ? Number($('money-transaction-category').value) : null, to_wallet_id: $('money-transaction-to-wrap').hidden ? null : Number($('money-transaction-to').value), merchant: $('money-transaction-merchant').value.trim() || null, note: $('money-transaction-note').value.trim() || null };
    const cleaningPaymentId = moneyPendingCleaningPaymentId;
    if (!id && cleaningPaymentId) {
      await adminRequest(`/api/v1/admin/money/cleaning-payments/${cleaningPaymentId}/transaction`, { method: 'POST', body: JSON.stringify({ wallet_id: payload.wallet_id, category_id: payload.category_id }) });
    } else {
      await adminRequest(id ? `/api/v1/admin/money/transactions/${id}` : '/api/v1/admin/money/transactions', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(payload) });
    }
    moneyPendingCleaningPaymentId = null;
    $('money-transaction-dialog').close(); await loadMoney();
  } catch (error) { setStatus($('money-status'), error.message, 'error'); }
}

function syncMoneyLoanWallets(currencyId, selectedId = '') {
  const currency = $(currencyId).value;
  const wallets = moneyState.wallets.filter(wallet => wallet.currency === currency);
  const target = $(currencyId === 'money-loan-currency' ? 'money-loan-wallet' : 'money-loan-payment-wallet');
  target.innerHTML = wallets.map(wallet => `<option value="${wallet.id}">${escapeHtml(wallet.name)} (${wallet.currency})</option>`).join('') || '<option value="">No matching wallets</option>';
  if (selectedId && wallets.some(wallet => String(wallet.id) === String(selectedId))) target.value = selectedId;
}

function openMoneyLoanDialog() {
  $('money-loan-form').reset();
  $('money-loan-start-date').value = localDateIso();
  syncMoneyLoanWallets('money-loan-currency');
  $('money-loan-dialog').showModal();
}

async function saveMoneyLoan(event) {
  event.preventDefault();
  try {
    await adminRequest('/api/v1/admin/money/loans', { method: 'POST', body: JSON.stringify({ direction: $('money-loan-direction').value, counterparty: $('money-loan-counterparty').value.trim(), principal_amount: Number($('money-loan-principal').value), currency: $('money-loan-currency').value, start_date: $('money-loan-start-date').value, due_date: $('money-loan-due-date').value || null, interest_rate: $('money-loan-interest-rate').value ? Number($('money-loan-interest-rate').value) : null, wallet_id: Number($('money-loan-wallet').value), note: $('money-loan-note').value.trim() || null }) });
    $('money-loan-dialog').close(); await loadMoney();
  } catch (error) { setStatus($('money-status'), error.message, 'error'); }
}

function openMoneyLoanPaymentDialog(loan) {
  $('money-loan-payment-form').reset();
  $('money-loan-payment-form').dataset.loanId = loan.id;
  $('money-loan-payment-date').value = localDateIso();
  $('money-loan-payment-principal').value = loan.principal_outstanding;
  $('money-loan-payment-interest').value = 0;
  $('money-loan-payment-help').textContent = `${loan.direction === 'receivable' ? 'Collect from' : 'Pay to'} ${loan.counterparty}. Còn gốc ${moneyFormat(loan.principal_outstanding, loan.currency)}.`;
  const matchingWallet = moneyState.wallets.find(wallet => wallet.currency === loan.currency);
  const target = $('money-loan-payment-wallet');
  target.innerHTML = moneyState.wallets.filter(wallet => wallet.currency === loan.currency).map(wallet => `<option value="${wallet.id}">${escapeHtml(wallet.name)} (${wallet.currency})</option>`).join('') || '<option value="">No matching wallets</option>';
  if (matchingWallet) target.value = matchingWallet.id;
  $('money-loan-payment-dialog').showModal();
}

async function saveMoneyLoanPayment(event) {
  event.preventDefault();
  try {
    const loanId = Number($('money-loan-payment-form').dataset.loanId);
    await adminRequest(`/api/v1/admin/money/loans/${loanId}/payments`, { method: 'POST', body: JSON.stringify({ date: $('money-loan-payment-date').value, principal_amount: Number($('money-loan-payment-principal').value || 0), interest_amount: Number($('money-loan-payment-interest').value || 0), wallet_id: Number($('money-loan-payment-wallet').value), note: $('money-loan-payment-note').value.trim() || null }) });
    $('money-loan-payment-dialog').close(); await loadMoney();
  } catch (error) { setStatus($('money-status'), error.message, 'error'); }
}

bindFormSubmit(loginForm, async event => {
  event.preventDefault();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  if (!email || !password) {
    setStatus(loginStatus, 'Email and password are required.', 'error');
    return;
  }
  loginSubmit.disabled = true;
  setStatus(loginStatus, 'Preparing sign-in…');
  try {
    const payload = await loginAdmin(email, password);
    sessionStorage.setItem(tokenKey, payload.access_token);
    passwordInput.value = '';
    showDashboard();
  } catch (error) {
    sessionStorage.removeItem(tokenKey);
    setStatus(loginStatus, error.message, 'error');
  } finally {
    loginSubmit.disabled = false;
  }
});

logoutButton.addEventListener('click', async () => {
  if (adminToken()) {
    await fetch(`${apiBaseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: authHeaders(),
    }).catch(() => {});
  }
  sessionStorage.removeItem(tokenKey);
  showLogin('Signed out for this browser session.');
});

window.addEventListener('hashchange', () => showSection(currentHashSection()));
refreshStatusButton.addEventListener('click', loadDashboard);
$('money-refresh').addEventListener('click', loadMoney);
moneyPeriodFilter.addEventListener('change', event => {
  moneyPeriod = event.target.value; moneyTransactionPage = 1;
  const currency = moneyCurrencyFilter.value;
  const periodTransactions = moneyPeriodTransactions().filter(transaction => currency === 'all' || transaction.currency === currency);
  const balances = moneyState.wallets.reduce((result, wallet) => { if (wallet.include_in_total) result[wallet.currency] = (result[wallet.currency] || 0) + Number(wallet.balance || 0); return result; }, {});
  renderMoneyMetrics(moneyPeriodOverview(periodTransactions, currency, balances), periodTransactions); renderMoneyTransactions(); renderMoneyReports();
});
moneyCurrencyFilter.addEventListener('change', loadMoney);
moneyTransactionSearchInput.addEventListener('input', event => { moneyTransactionSearch = event.target.value; moneyTransactionPage = 1; renderMoneyTransactions(); });
moneyTransactionTypeFilter.addEventListener('change', event => { moneyTransactionType = event.target.value; moneyTransactionPage = 1; renderMoneyTransactions(); });
moneyTransactionWalletFilter.addEventListener('change', event => { moneyTransactionWallet = event.target.value; moneyTransactionPage = 1; renderMoneyTransactions(); });
moneyTransactionCategoryFilter.addEventListener('change', event => { moneyTransactionCategory = event.target.value; moneyTransactionPage = 1; renderMoneyTransactions(); });
moneyTransactionSort.addEventListener('change', event => { moneyTransactionSortOrder = event.target.value; moneyTransactionPage = 1; renderMoneyTransactions(); });
moneyTransactionReset.addEventListener('click', resetMoneyTransactionFilters);
$('money-category-search').addEventListener('input', event => {
  moneyCategorySearch = event.target.value;
  renderMoneyCategories();
});
document.querySelectorAll('[data-money-view]').forEach(button => button.addEventListener('click', () => setMoneyView(button.dataset.moneyView)));
$('money-wallet-new').addEventListener('click', openMoneyWalletDialog);
$('money-wallets').addEventListener('click', event => {
  const edit = event.target.closest('[data-money-wallet-edit]');
  const remove = event.target.closest('[data-money-wallet-delete]');
  if (edit) openMoneyWalletDialog(moneyState.wallets.find(wallet => wallet.id === Number(edit.dataset.moneyWalletEdit)));
  if (remove) deleteMoneyWallet(Number(remove.dataset.moneyWalletDelete));
});
 $('money-category-new').addEventListener('click', () => openMoneyCategoryDialog());
$('money-categories').addEventListener('click', event => {
  const edit = event.target.closest('[data-money-category-edit]');
  const remove = event.target.closest('[data-money-category-delete]');
  if (edit) {
    openMoneyCategoryDialog(moneyState.categories.find(category => category.id === Number(edit.dataset.moneyCategoryEdit)));
    return;
  }
  if (remove) {
    deleteMoneyCategory(Number(remove.dataset.moneyCategoryDelete));
    return;
  }
  const toggle = event.target.closest('[data-money-category-toggle]');
  if (!toggle) return;
  const categoryId = Number(toggle.dataset.moneyCategoryToggle);
  if (moneyExpandedCategories.has(categoryId)) moneyExpandedCategories.delete(categoryId);
  else moneyExpandedCategories.add(categoryId);
  renderMoneyCategories();
});
$('money-transaction-new').addEventListener('click', () => openMoneyTransactionDialog());
$('money-loan-new').addEventListener('click', openMoneyLoanDialog);
$('money-loans').addEventListener('click', event => {
  const pay = event.target.closest('[data-money-loan-pay]');
  if (!pay) return;
  const loan = moneyState.loans.find(item => item.id === Number(pay.dataset.moneyLoanPay));
  if (loan) openMoneyLoanPaymentDialog(loan);
});
$('money-transactions').addEventListener('click', event => {
  const edit = event.target.closest('[data-money-transaction-edit]');
  const remove = event.target.closest('[data-money-transaction-delete]');
  if (edit) openMoneyTransactionDialog(moneyState.transactions.find(transaction => transaction.id === Number(edit.dataset.moneyTransactionEdit)));
  if (remove) deleteMoneyTransaction(Number(remove.dataset.moneyTransactionDelete));
  const pageButton = event.target.closest('[data-money-transaction-page]');
  if (pageButton) {
    moneyTransactionPage += pageButton.dataset.moneyTransactionPage === 'next' ? 1 : -1;
    renderMoneyTransactions();
  }
});
bindFormSubmit($('money-wallet-form'), saveMoneyWallet);
bindFormSubmit($('money-category-form'), saveMoneyCategory);
$('money-category-delete').addEventListener('click', () => {
  const categoryId = Number($('money-category-id').value || 0);
  if (categoryId) deleteMoneyCategory(categoryId);
});
bindFormSubmit($('money-transaction-form'), saveMoneyTransaction);
bindFormSubmit($('money-loan-form'), saveMoneyLoan);
bindFormSubmit($('money-loan-payment-form'), saveMoneyLoanPayment);
$('money-loan-currency').addEventListener('change', () => syncMoneyLoanWallets('money-loan-currency'));
$('money-category-type').addEventListener('change', () => {
  const currentParent = $('money-category-parent').value;
  syncMoneyCategoryParentOptions(Number($('money-category-id').value || 0));
  if ([...$('money-category-parent').options].some(option => option.value === currentParent)) $('money-category-parent').value = currentParent;
});
$('money-transaction-type').addEventListener('change', () => { $('money-transaction-to-wrap').hidden = $('money-transaction-type').value !== 'transfer'; $('money-transaction-category').disabled = $('money-transaction-type').value === 'transfer'; syncMoneyTransactionOptions(); });
document.querySelectorAll('[data-money-close]').forEach(button => button.addEventListener('click', () => $(button.dataset.moneyClose).close()));
$('people-load').addEventListener('click', () => loadPeople(peopleState.selectedId));
$('person-new').addEventListener('click', () => openPersonDialog());
$('people-add-field').addEventListener('click', () => $('people-field-dialog').showModal());
$('person-dialog-close').addEventListener('click', () => $('person-dialog').close());
$('people-field-close').addEventListener('click', () => $('people-field-dialog').close());
bindFormSubmit($('person-form'), savePerson);
bindFormSubmit($('people-field-form'), createPeopleField);
$('person-archive').addEventListener('click', archiveCurrentPerson);
$('people-search').addEventListener('input', renderPeopleList);
$('people-filter-organization').addEventListener('change', renderPeopleList);
$('people-sort').addEventListener('change', renderPeopleList);
$('people-field-type').addEventListener('change', () => {
  $('people-field-options-wrap').hidden = !['select', 'multi_select'].includes($('people-field-type').value);
});
$('people').addEventListener('click', async event => {
  if (event.target.closest('[data-people-back]')) {
    window.location.hash = '#people';
    showPeopleIndex();
    return;
  }
  const pageAdd = event.target.closest('[data-person-page-add]');
  const pagePreview = event.target.closest('[data-person-page-preview]');
  const pageSlash = event.target.closest('[data-person-page-slash]');
  const pageRemove = event.target.closest('[data-person-page-remove]');
  const pageMove = event.target.closest('[data-person-page-move]');
  const pageSave = event.target.closest('[data-person-page-save]');
  if (pagePreview) {
    if (pagePreview.dataset.personPagePreview === 'preview') {
      peopleState.pageBlocks = readPersonPageBlocks();
      clearTimeout(peopleState.pageSaveTimer);
      savePersonPage(peopleState.selectedId, peopleState.pageBlocks);
    }
    peopleState.pagePreview = pagePreview.dataset.personPagePreview === 'preview';
    renderPersonPageEditor();
    return;
  }
  if (pageSlash) {
    const row = event.target.closest('[data-page-block-index]');
    replacePersonPageBlock(row, pageSlash.dataset.personPageSlash, '');
    return;
  }
  if (pageAdd) {
    peopleState.pageBlocks = readPersonPageBlocks();
    peopleState.pageBlocks.push({ type: pageAdd.dataset.personPageAdd, text: '' });
    renderPersonPageEditor(peopleState.pageBlocks.length - 1);
    schedulePersonPageSave();
    return;
  }
  if (pageRemove || pageMove) {
    peopleState.pageBlocks = readPersonPageBlocks();
    const row = event.target.closest('[data-page-block-index]');
    const index = Number(row?.dataset.pageBlockIndex);
    if (pageRemove) peopleState.pageBlocks.splice(index, 1);
    if (pageMove) {
      const next = pageMove.dataset.personPageMove === 'up' ? index - 1 : index + 1;
      if (next >= 0 && next < peopleState.pageBlocks.length) [peopleState.pageBlocks[index], peopleState.pageBlocks[next]] = [peopleState.pageBlocks[next], peopleState.pageBlocks[index]];
    }
    if (!peopleState.pageBlocks.length) peopleState.pageBlocks.push({ type: 'paragraph', text: '' });
    renderPersonPageEditor();
    schedulePersonPageSave();
    return;
  }
  if (pageSave) {
    await savePersonPage(peopleState.selectedId);
    return;
  }
  const selectTarget = event.target.closest('[data-person-select]');
  const editTarget = event.target.closest('[data-person-edit]');
  const notificationTarget = event.target.closest('[data-person-enable-notifications]');
  const taskTarget = event.target.closest('[data-related-task-open]');
  const projectTarget = event.target.closest('[data-project-open]');
  const companyTarget = event.target.closest('[data-company-open]');
  if (selectTarget) await selectPerson(Number(selectTarget.dataset.personSelect));
  if (editTarget) openPersonDialog(Number(editTarget.dataset.personEdit));
  if (notificationTarget) requestPeopleNotifications();
  if (taskTarget) {
    const taskId = Number(taskTarget.dataset.relatedTaskOpen);
    window.location.hash = '#tasks';
    if (!taskState.loaded) await loadTasks();
    openTaskDialog(taskId);
  }
  if (projectTarget) { window.location.hash = '#projects'; if (!projectState.loaded) await loadProjects(Number(projectTarget.dataset.projectOpen)); else await selectProject(Number(projectTarget.dataset.projectOpen)); }
  if (companyTarget) { window.location.hash = '#companies'; if (!companyState.loaded) await loadCompanies(Number(companyTarget.dataset.companyOpen)); else await selectCompany(Number(companyTarget.dataset.companyOpen)); }
});
$('people').addEventListener('keydown', event => {
  const field = event.target.closest('[data-page-block-field="text"]');
  if (!field) return;
  const row = field.closest('[data-page-block-index]');
  const value = field.value;
  if (event.key === ' ' && ['#', '-', '[]'].includes(value)) {
    event.preventDefault();
    const type = value === '#' ? 'heading' : value === '-' ? 'bulleted_list' : 'todo';
    replacePersonPageBlock(row, type, '');
    return;
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    insertPersonPageBlockAfter(row, field.selectionStart);
  }
});
$('people').addEventListener('input', event => {
  const field = event.target.closest('[data-page-block-field]');
  if (!field) return;
  const row = field.closest('[data-page-block-index]');
  const textField = row?.querySelector('[data-page-block-field="text"]');
  showPersonSlashMenu(row, Boolean(textField && textField.value.trim().startsWith('/')));
  schedulePersonPageSave();
});
$('people').addEventListener('change', event => {
  if (!event.target.closest('[data-page-block-type]')) return;
  peopleState.pageBlocks = readPersonPageBlocks();
  renderPersonPageEditor();
});
$('companies-load').addEventListener('click', () => loadCompanies(companyState.selectedId));
$('companies-search').addEventListener('input', renderCompanyList);
$('company-new').addEventListener('click', () => openCompanyDialog());
$('company-add-field').addEventListener('click', () => $('company-field-dialog').showModal());
$('company-dialog-close').addEventListener('click', () => $('company-dialog').close());
$('company-field-close').addEventListener('click', () => $('company-field-dialog').close());
bindFormSubmit($('company-form'), saveCompany);
bindFormSubmit($('company-field-form'), event => saveEntityField(event, 'company'));
$('company-archive').addEventListener('click', () => archiveDirectoryEntity('company'));
$('company-people-search').addEventListener('input', event => renderCompanyMemberPicker(event.target.value));
$('company-people-search').addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.value.trim()) {
    const firstMatch = $('company-people-options').querySelector('[data-company-member-add]');
    if (firstMatch) { event.preventDefault(); addCompanyMember(firstMatch.dataset.companyMemberAdd); }
  }
  if (event.key === 'Escape') { event.target.value = ''; renderCompanyMemberPicker(); }
});
$('company-people-picker').addEventListener('click', event => {
  const addButton = event.target.closest('[data-company-member-add]');
  const removeButton = event.target.closest('[data-company-member-remove]');
  if (addButton) addCompanyMember(addButton.dataset.companyMemberAdd);
  if (removeButton) removeCompanyMember(removeButton.dataset.companyMemberRemove);
});
$('company-people-picker').addEventListener('focusout', event => {
  if (!event.relatedTarget || !$('company-people-picker').contains(event.relatedTarget)) $('company-people-options').hidden = true;
});
$('company-people-search').addEventListener('focus', event => renderCompanyMemberPicker(event.target.value));
$('companies').addEventListener('click', async event => {
  const select = event.target.closest('[data-company-select]'); const edit = event.target.closest('[data-company-edit]'); const person = event.target.closest('[data-person-open]'); const project = event.target.closest('[data-project-open]');
  if (select) await selectCompany(Number(select.dataset.companySelect));
  if (edit) await openCompanyDialog(Number(edit.dataset.companyEdit));
  if (person) { window.location.hash = '#people'; await loadPeople(Number(person.dataset.personOpen)); }
  if (project) { window.location.hash = '#projects'; await loadProjects(Number(project.dataset.projectOpen)); }
});

document.querySelectorAll('[data-business-view]').forEach(button => button.addEventListener('click', () => businessSetView(button.dataset.businessView)));
$('cleaning-manual-nav').addEventListener('click', event => {
  const button = event.target.closest('[data-manual-page]');
  if (!button) return;
  cleaningManualPage = button.dataset.manualPage;
  renderCleaningManual();
  $('cleaning-manual-page').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
$('business-refresh').addEventListener('click', () => { businessState.loaded = false; projectState.loaded = false; companyState.loaded = false; serviceLeads = []; loadBusiness(); });
$('business-new-idea').addEventListener('click', () => { if (!projectState.loaded) loadProjects().then(() => openProjectDialog()); else openProjectDialog(); });
$('business-idea-new-inline').addEventListener('click', () => { if (!projectState.loaded) loadProjects().then(() => openProjectDialog()); else openProjectDialog(); });
$('business-idea-search').addEventListener('input', renderBusinessIdeas);
$('business-idea-status').addEventListener('change', renderBusinessIdeas);
$('business-ideas-table').addEventListener('click', event => {
  const open = event.target.closest('[data-business-project-open]');
  const empty = event.target.closest('#business-empty-new-idea');
  if (open) { window.location.hash = '#projects'; if (projectState.loaded) selectProject(Number(open.dataset.businessProjectOpen)); else loadProjects(Number(open.dataset.businessProjectOpen)); }
  if (empty) openProjectDialog();
});
$('business').addEventListener('click', event => {
  const goto = event.target.closest('[data-business-goto]');
  if (goto) businessSetView(goto.dataset.businessGoto);
  const openLead = event.target.closest('[data-business-lead-open]');
  if (openLead) { window.location.hash = '#leads'; if (!serviceLeads.length) loadLeads().then(() => openLeadDetail(Number(openLead.dataset.businessLeadOpen))); else openLeadDetail(Number(openLead.dataset.businessLeadOpen)); }
});
$('business-cleaning-company').addEventListener('click', openCleaningCompanyDialog);
$('business-cleaning-quote').addEventListener('click', () => businessSetView('quotes'));
$('business-cleaning-profile').addEventListener('click', event => { if (event.target.closest('#business-cleaning-create')) openCleaningCompanyDialog(); });
bindFormSubmit($('business-quote-form'), saveBusinessQuote);
['quote-rate', 'quote-hours', 'quote-bedrooms', 'quote-bathrooms', 'quote-extras', 'quote-discount', 'quote-tax'].forEach(id => $(id).addEventListener('input', updateBusinessQuotePreview));
$('quote-service').addEventListener('input', updateBusinessQuotePreview);
$('quote-service').addEventListener('change', updateBusinessQuotePreview);
$('business-quote-copy').addEventListener('click', copyBusinessQuote);
$('business-quotes-refresh').addEventListener('click', async () => { await loadLeads(); renderBusinessQuotes(); renderBusinessMetrics(); });

$('projects-load').addEventListener('click', () => loadProjects(projectState.selectedId));
$('projects-search').addEventListener('input', renderProjectList);
$('projects-filter-status').addEventListener('change', renderProjectList);
$('projects-filter-priority').addEventListener('change', renderProjectList);
$('projects-sort').addEventListener('change', renderProjectList);
$('project-new').addEventListener('click', () => openProjectDialog());
$('project-add-field').addEventListener('click', () => $('project-field-dialog').showModal());
$('project-dialog-close').addEventListener('click', () => $('project-dialog').close());
$('project-field-close').addEventListener('click', () => $('project-field-dialog').close());
bindFormSubmit($('project-form'), saveProject);
bindFormSubmit($('project-field-form'), event => saveEntityField(event, 'project'));
$('project-archive').addEventListener('click', () => archiveDirectoryEntity('project'));
$('project-people-search').addEventListener('input', event => renderProjectMemberPicker(event.target.value));
$('project-people-search').addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.value.trim()) {
    const firstMatch = $('project-people-options').querySelector('[data-project-member-add]');
    if (firstMatch) { event.preventDefault(); addProjectMember(firstMatch.dataset.projectMemberAdd); }
  }
  if (event.key === 'Escape') { event.target.value = ''; renderProjectMemberPicker(); }
});
$('project-people-picker').addEventListener('click', event => {
  const addButton = event.target.closest('[data-project-member-add]');
  const removeButton = event.target.closest('[data-project-member-remove]');
  if (addButton) addProjectMember(addButton.dataset.projectMemberAdd);
  if (removeButton) removeProjectMember(removeButton.dataset.projectMemberRemove);
});
$('project-people-picker').addEventListener('focusout', event => {
  if (!event.relatedTarget || !$('project-people-picker').contains(event.relatedTarget)) $('project-people-options').hidden = true;
});
$('project-people-search').addEventListener('focus', event => renderProjectMemberPicker(event.target.value));
$('projects').addEventListener('click', async event => {
  const select = event.target.closest('[data-project-select]'); const edit = event.target.closest('[data-project-edit]'); const person = event.target.closest('[data-person-open]'); const task = event.target.closest('[data-related-task-open]'); const newTask = event.target.closest('[data-project-task-new]');
  if (select) await selectProject(Number(select.dataset.projectSelect));
  if (edit) await openProjectDialog(Number(edit.dataset.projectEdit));
  if (person) { window.location.hash = '#people'; await loadPeople(Number(person.dataset.personOpen)); }
  if (task) { window.location.hash = '#tasks'; await loadTasks(); openTaskDialog(Number(task.dataset.relatedTaskOpen)); }
  if (newTask) {
    taskState.returnProjectId = Number(newTask.dataset.projectTaskNew);
    openTaskDialog(null, taskState.returnProjectId);
  }
});
$('tasks-load').addEventListener('click', loadTasks);
$('task-new').addEventListener('click', () => openTaskDialog());
$('task-add-column').addEventListener('click', () => $('task-field-dialog').showModal());
$('task-dialog-close').addEventListener('click', () => { taskState.returnProjectId = null; $('task-dialog').close(); });
$('task-field-close').addEventListener('click', () => $('task-field-dialog').close());
bindFormSubmit($('task-form'), saveTask);
bindFormSubmit($('task-field-form'), createTaskField);
$('task-members-search').addEventListener('input', event => renderTaskMemberPicker(event.target.value));
$('task-members-search').addEventListener('keydown', event => {
  if (event.key === 'Enter' && event.target.value.trim()) {
    const firstMatch = $('task-members-options').querySelector('[data-task-member-add]');
    if (firstMatch) { event.preventDefault(); addTaskMember(firstMatch.dataset.taskMemberAdd); }
  }
  if (event.key === 'Escape') { event.target.value = ''; renderTaskMemberPicker(); }
});
$('task-members-picker').addEventListener('click', event => {
  const addButton = event.target.closest('[data-task-member-add]');
  const removeButton = event.target.closest('[data-task-member-remove]');
  if (addButton) addTaskMember(addButton.dataset.taskMemberAdd);
  if (removeButton) removeTaskMember(removeButton.dataset.taskMemberRemove);
});
$('task-members-picker').addEventListener('focusout', event => {
  if (!event.relatedTarget || !$('task-members-picker').contains(event.relatedTarget)) $('task-members-options').hidden = true;
});
$('task-members-search').addEventListener('focus', event => renderTaskMemberPicker(event.target.value));
$('task-delete').addEventListener('click', deleteCurrentTask);
$('task-status').addEventListener('change', event => { syncTaskStatusControl(event.target); toggleBlockedReason(); });
$('task-checklist-add').addEventListener('click', addChecklistItem);
$('task-field-type').addEventListener('change', () => {
  $('task-field-options-wrap').hidden = !['select', 'multi_select'].includes($('task-field-type').value);
});
$('task-search').addEventListener('input', renderTasks);
$('task-owner-filter').addEventListener('change', renderTasks);
document.querySelectorAll('[data-task-filter]').forEach(button => button.addEventListener('click', () => {
  taskState.filter = button.dataset.taskFilter;
  document.querySelectorAll('[data-task-filter]').forEach(item => item.classList.toggle('active', item === button));
  renderTasks();
}));
document.querySelectorAll('[data-task-view]').forEach(button => button.addEventListener('click', () => showTaskView(button.dataset.taskView)));
$('tasks').addEventListener('click', event => {
  const openTarget = event.target.closest('[data-task-open]');
  const personTarget = event.target.closest('[data-person-open]');
  const projectTarget = event.target.closest('[data-project-open]');
  const deleteItem = event.target.closest('[data-checklist-delete]');
  if (openTarget) openTaskDialog(openTarget.dataset.taskOpen);
  if (personTarget) openPersonFromTask(Number(personTarget.dataset.personOpen));
  if (projectTarget) { window.location.hash = '#projects'; loadProjects(Number(projectTarget.dataset.projectOpen)); }
  if (deleteItem) changeChecklistItem(Number(deleteItem.dataset.checklistDelete), {}, true);
});
$('tasks').addEventListener('change', event => {
  const inline = event.target.closest('[data-task-inline]');
  const checklist = event.target.closest('[data-checklist-toggle]');
  if (inline) {
    const taskId = Number(inline.dataset.taskId);
    const task = taskState.tasks.find(item => item.id === taskId);
    if (inline.dataset.taskInline === 'status' && inline.value === 'blocked' && task?.status !== 'blocked' && !task?.blocked_reason) {
      renderTasks();
      openBlockedTaskDialog(taskId);
      return;
    }
    if (inline.dataset.taskInline === 'status') syncTaskStatusControl(inline);
    updateTaskInline(taskId, inline.dataset.taskInline, inline.value);
  }
  if (checklist) changeChecklistItem(Number(checklist.dataset.checklistToggle), { is_done: checklist.checked });
});
$('task-kanban-view').addEventListener('dragstart', event => {
  const card = event.target.closest('[data-task-open]');
  if (card) draggedTaskId = Number(card.dataset.taskOpen);
});
$('task-kanban-view').addEventListener('dragover', event => {
  if (event.target.closest('[data-kanban-status]')) event.preventDefault();
});
$('task-kanban-view').addEventListener('drop', event => {
  const column = event.target.closest('[data-kanban-status]');
  if (!column || !draggedTaskId) return;
  event.preventDefault();
  const task = taskState.tasks.find(item => item.id === draggedTaskId);
  const nextStatus = column.dataset.kanbanStatus;
  draggedTaskId = null;
  if (task && task.status !== nextStatus && nextStatus === 'blocked' && !task.blocked_reason) {
    openBlockedTaskDialog(task.id);
    return;
  }
  if (task && task.status !== nextStatus) updateTaskInline(task.id, 'status', nextStatus);
});
stockTabs.forEach(tab => {
  tab.addEventListener('click', () => showStockPanel(tab.dataset.stockTab));
});

$('blog-load').addEventListener('click', loadBlogPosts);
bindFormSubmit($('blog-form'), saveBlogPost);
$('blog-new').addEventListener('click', () => fillBlogForm(null));
$('blog-delete').addEventListener('click', deleteBlogPost);
$('blog-upload-cover').addEventListener('click', () => {
  blogImageUploadTarget = 'cover';
  $('blog-image-upload').click();
});
$('blog-upload-inline').addEventListener('click', () => {
  blogImageUploadTarget = 'inline';
  $('blog-image-upload').click();
});
$('blog-image-upload').addEventListener('change', event => uploadBlogImage(event.target.files?.[0]));
$('blog-list').addEventListener('click', event => {
  const button = event.target.closest('[data-blog-id]');
  if (!button) return;
  const post = blogPosts.find(item => String(item.id) === button.dataset.blogId);
  fillBlogForm(post);
});

$('stocks-load').addEventListener('click', loadStockData);
['stock-filter-ticker', 'stock-filter-type', 'stock-filter-from', 'stock-filter-to'].forEach(id => {
  $(id).addEventListener(id === 'stock-filter-ticker' ? 'input' : 'change', renderStockViews);
});
$('stock-clear-filters').addEventListener('click', () => {
  $('stock-filter-ticker').value = '';
  $('stock-filter-type').value = 'all';
  $('stock-filter-from').value = '';
  $('stock-filter-to').value = '';
  renderStockViews();
});
bindFormSubmit($('holding-form'), saveHolding);
$('holding-cancel').addEventListener('click', resetHoldingForm);
$('holdings-body').addEventListener('click', event => {
  const editButton = event.target.closest('[data-holding-edit]');
  const deleteButton = event.target.closest('[data-holding-delete]');
  if (editButton) {
    const holding = (stockState.portfolio?.holdings || []).find(item => item.id === Number(editButton.dataset.holdingEdit));
    if (holding) editHolding(holding);
  }
  if (deleteButton) deleteHolding(Number(deleteButton.dataset.holdingDelete));
});

bindFormSubmit($('watchlist-form'), saveWatchlistItem);
$('watchlist-list').addEventListener('click', event => {
  const button = event.target.closest('[data-watch-delete]');
  if (button) deleteWatchlistItem(button.dataset.watchDelete);
});

bindFormSubmit($('journal-form'), saveJournal);
$('journal-delete').addEventListener('click', () => deleteJournal());
$('journals-body').addEventListener('click', event => {
  const editButton = event.target.closest('[data-journal-edit]');
  const deleteButton = event.target.closest('[data-journal-delete]');
  if (editButton) editJournal(editButton.dataset.journalEdit);
  if (deleteButton) deleteJournal(deleteButton.dataset.journalDelete);
});

bindFormSubmit($('trade-form'), saveTrade);
$('trade-cancel').addEventListener('click', resetTradeForm);
$('trades-body').addEventListener('click', event => {
  const editButton = event.target.closest('[data-trade-edit]');
  const deleteButton = event.target.closest('[data-trade-delete]');
  if (editButton) editTrade(Number(editButton.dataset.tradeEdit));
  if (deleteButton) deleteTrade(Number(deleteButton.dataset.tradeDelete));
});

$('portfolio-load').addEventListener('click', loadPortfolioContent);
bindFormSubmit($('portfolio-form'), savePortfolioContent);
$('portfolio-form').addEventListener('input', () => {
  setPortfolioDirty(true);
  savePortfolioDraft();
});
$('portfolio-reset').addEventListener('click', () => {
  if (portfolioContent) fillPortfolioForm(portfolioContent);
});
$('portfolio-preview-button').addEventListener('click', () => renderPortfolioPreview());
$('portfolio-restore-draft').addEventListener('click', restorePortfolioDraft);
$('portfolio-restore-version').addEventListener('click', restoreLastPortfolioVersion);
portfolioTabs.forEach(tab => {
  tab.addEventListener('click', () => showPortfolioPanel(tab.dataset.portfolioTab));
});
$('portfolio-add-project').addEventListener('click', () => {
  const projects = projectsFromEditor();
  const nextId = Math.max(0, ...projects.map(project => Number(project.id) || 0)) + 1;
  replaceProjects([...projects, defaultProject(nextId)], projects.length);
  showPortfolioPanel('projects');
  setPortfolioDirty(true);
});
projectsJsonToggle.addEventListener('click', () => {
  syncProjectsJsonFromEditor();
  const shouldShow = projectsJsonField.hidden;
  projectsJsonField.hidden = !shouldShow;
  projectsJsonToggle.setAttribute('aria-expanded', String(shouldShow));
});
projectList.addEventListener('click', event => {
  const button = event.target.closest('[data-project-select]');
  if (!button) return;
  syncProjectsJsonFromEditor();
  selectedProjectIndex = Number(button.dataset.projectSelect);
  renderPortfolioProjectEditor();
});
projectEditor.addEventListener('input', () => {
  syncProjectsJsonFromEditor();
  renderPortfolioProjectList();
});
projectEditor.addEventListener('click', event => {
  const deleteButton = event.target.closest('[data-project-delete]');
  const moveButton = event.target.closest('[data-project-move]');
  if (deleteButton) {
    const index = Number(deleteButton.dataset.projectDelete);
    const projects = projectsFromEditor();
    if (projects.length <= 1) {
      setStatus($('portfolio-status'), 'Portfolio needs at least one project.', 'error');
      return;
    }
    replaceProjects(projects.filter((_, projectIndex) => projectIndex !== index), Math.max(0, index - 1));
    setPortfolioDirty(true);
  }
  if (moveButton) {
    const index = Number(moveButton.dataset.projectIndex);
    const direction = moveButton.dataset.projectMove;
    const nextIndex = direction === 'up' ? index - 1 : index + 1;
    const projects = projectsFromEditor();
    if (nextIndex < 0 || nextIndex >= projects.length) return;
    [projects[index], projects[nextIndex]] = [projects[nextIndex], projects[index]];
    replaceProjects(projects, nextIndex);
    setPortfolioDirty(true);
  }
});
$('portfolio-projects').addEventListener('change', () => {
  try {
    replaceProjects(parseProjects(), 0);
    setPortfolioDirty(true);
  } catch (error) {
    setStatus($('portfolio-status'), error.message, 'error');
  }
});

$('sites-check').addEventListener('click', checkSitesStatus);
$('site-category-filter').addEventListener('change', renderSites);
$('site-visibility-filter').addEventListener('change', renderSites);

$('shifts-load').addEventListener('click', loadCleaningShifts);
$('shifts-export').addEventListener('click', exportCleaningShifts);
shiftFilter.addEventListener('change', () => {
  shiftCurrentPage = 1;
  payrollExpanded = false;
  expandedPayrollWeek = null;
  renderShiftDashboard();
});
shiftSearch.addEventListener('input', () => {
  window.clearTimeout(shiftSearchTimer);
  shiftSearchTimer = window.setTimeout(() => {
    shiftCurrentPage = 1;
    renderShiftDashboard();
  }, 300);
});
shiftSearch.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !shiftSearch.value) return;
  shiftSearch.value = '';
  shiftCurrentPage = 1;
  renderShiftDashboard();
});
shiftSort.addEventListener('change', () => {
  shiftCurrentPage = 1;
  renderShiftDashboard();
});
shiftPaymentFilter.addEventListener('change', () => {
  shiftCurrentPage = 1;
  renderShiftDashboard();
});
$('shift-clear-view').addEventListener('click', () => {
  window.clearTimeout(shiftSearchTimer);
  shiftSearch.value = '';
  shiftFilter.value = 'month';
  shiftSort.value = 'newest';
  shiftPaymentFilter.value = 'all';
  shiftCurrentPage = 1;
  renderShiftDashboard();
  shiftSearch.focus();
});
shiftTaxRate.addEventListener('input', renderShiftDashboard);
$('shift-page-prev').addEventListener('click', () => {
  shiftCurrentPage = Math.max(1, shiftCurrentPage - 1);
  renderShiftDashboard();
});
$('shift-page-next').addEventListener('click', () => {
  shiftCurrentPage += 1;
  renderShiftDashboard();
});
bindFormSubmit(shiftForm, saveCleaningShift);
shiftAddressInput.addEventListener('input', event => {
  clearTimeout(shiftAddressSearchTimer);
  shiftAddressSearchTimer = setTimeout(() => searchShiftAddresses(event.target.value), 320);
});
shiftAddressInput.addEventListener('focus', () => {
  if (shiftAddressInput.value.trim().length >= 3 && shiftAddressSuggestions.innerHTML) shiftAddressSuggestions.hidden = false;
});
shiftAddressSuggestions.addEventListener('click', event => {
  const button = event.target.closest('[data-shift-address-index]');
  if (!button) return;
  const result = shiftAddressResults[Number(button.dataset.shiftAddressIndex)];
  if (!result) return;
  shiftAddressInput.value = result.display_name || '';
  closeShiftAddressSuggestions();
  shiftAddressInput.focus();
});
document.addEventListener('click', event => {
  if (!event.target.closest('.shift-address-picker')) closeShiftAddressSuggestions();
});
$('shift-cancel').addEventListener('click', resetShiftForm);
['shift-start', 'shift-end', 'shift-break', 'shift-rate'].forEach(id => {
  $(id).addEventListener('input', previewShiftCalculation);
});
$('shift-list').addEventListener('click', event => {
  const editButton = event.target.closest('[data-shift-edit]');
  const deleteButton = event.target.closest('[data-shift-delete]');
  if (editButton) editCleaningShift(editButton.dataset.shiftEdit);
  if (deleteButton) deleteCleaningShift(deleteButton.dataset.shiftDelete);
});
$('weekly-payroll-list').addEventListener('click', event => {
  const toggle = event.target.closest('[data-payroll-toggle]');
  const button = event.target.closest('[data-weekly-payment]');
  if (toggle) {
    expandedPayrollWeek = expandedPayrollWeek === toggle.dataset.payrollToggle
      ? null
      : toggle.dataset.payrollToggle;
    renderWeeklyPayroll();
  }
  if (button) openWeeklyPaymentDialog(button.dataset.weeklyPayment);
});
$('shift-payroll-panel').addEventListener('click', event => {
  const filterButton = event.target.closest('[data-payroll-filter]');
  if (!filterButton) return;
  payrollStatusFilter = filterButton.dataset.payrollFilter;
  payrollExpanded = false;
  expandedPayrollWeek = null;
  renderWeeklyPayroll();
  syncShiftViewState();
});
$('weekly-payroll-show-more').addEventListener('click', () => {
  payrollExpanded = !payrollExpanded;
  if (!payrollExpanded) expandedPayrollWeek = null;
  renderWeeklyPayroll();
});
shiftViewTabs.forEach(tab => {
  tab.addEventListener('click', () => showShiftView(tab.dataset.shiftView));
  tab.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const nextView = tab.dataset.shiftView === 'payroll' ? 'history' : 'payroll';
    showShiftView(nextView);
    document.querySelector(`[data-shift-view="${nextView}"]`).focus();
  });
});
bindFormSubmit($('weekly-payment-form'), saveWeeklyPayment);
$('weekly-payment-amount').addEventListener('input', updateWeeklyPaymentDifference);
$('weekly-payment-delete').addEventListener('click', deleteWeeklyPayment);
['weekly-payment-close', 'weekly-payment-cancel'].forEach(id => {
  $(id).addEventListener('click', closeWeeklyPaymentDialog);
});
$('weekly-payment-dialog').addEventListener('click', event => {
  if (event.target === $('weekly-payment-dialog')) closeWeeklyPaymentDialog();
});
document.addEventListener('keydown', event => {
  const target = event.target;
  const isTyping = target instanceof HTMLElement
    && (target.matches('input, textarea, select') || target.isContentEditable);
  const opensSearch = event.key === '/' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k');
  const isPersonRecordView = currentHashSection() === 'people' && $('people')?.classList.contains('is-record-view');
  const isInsidePersonEditor = target instanceof HTMLElement && target.closest('#person-page-editor');
  if (event.key === '/' && isPersonRecordView && !isInsidePersonEditor && !globalSearchDialog.open && !dashboardView.hidden) {
    const field = $('person-page-editor')?.querySelector('[data-page-block-field="text"]');
    if (field) {
      event.preventDefault();
      field.focus();
      field.value = `${field.value}/`;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
  }
  if (opensSearch && !isTyping && !globalSearchDialog.open && !dashboardView.hidden) {
    event.preventDefault();
    openGlobalSearch();
    return;
  }
  if (opensSearch && !isTyping && currentHashSection() === 'shifts' && shiftActiveView === 'history') {
    event.preventDefault();
    shiftSearch.focus();
  }
});

globalSearchTrigger.addEventListener('click', openGlobalSearch);
globalSearchClose.addEventListener('click', closeGlobalSearch);
globalSearchDialog.addEventListener('click', event => {
  if (event.target === globalSearchDialog) closeGlobalSearch();
});
globalSearchInput.addEventListener('input', () => {
  const records = globalSearchMatches(globalSearchInput.value);
  globalSearchActiveIndex = 0;
  globalSearchStatus.textContent = globalSearchInput.value.trim()
    ? `${records.length} kết quả${records.length === 30 ? '+' : ''}`
    : 'Enter a keyword to search admin modules.';
  renderGlobalSearchResults(records);
});
globalSearchInput.addEventListener('keydown', event => {
  const records = globalSearchMatches(globalSearchInput.value);
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (!records.length) return;
    globalSearchActiveIndex = (globalSearchActiveIndex + (event.key === 'ArrowDown' ? 1 : -1) + records.length) % records.length;
    renderGlobalSearchResults(records);
  }
  if (event.key === 'Enter' && records[globalSearchActiveIndex]) {
    event.preventDefault();
    openGlobalSearchResult(records[globalSearchActiveIndex]);
  }
  if (event.key === 'Escape') closeGlobalSearch();
});
globalSearchResults.addEventListener('click', event => {
  const button = event.target.closest('[data-global-search-index]');
  if (!button) return;
  const records = globalSearchMatches(globalSearchInput.value);
  const record = records[Number(button.dataset.globalSearchIndex)];
  if (record) openGlobalSearchResult(record);
});

$('leads-load').addEventListener('click', loadLeads);
bindFormSubmit($('manual-lead-form'), createManualLead);
$('lead-status-filter').addEventListener('change', loadLeads);
$('lead-channel-filter').addEventListener('change', () => renderLeads(filteredLeads()));
$('lead-search').addEventListener('input', () => {
  clearTimeout(window.leadSearchTimer);
  window.leadSearchTimer = setTimeout(loadLeads, 280);
});
$('leads-body').addEventListener('click', event => {
  const openButton = event.target.closest('[data-lead-open]');
  const saveButton = event.target.closest('[data-lead-save]');
  if (openButton) openLeadDetail(Number(openButton.dataset.leadOpen));
  if (saveButton) saveLead(Number(saveButton.dataset.leadSave), saveButton);
});
$('leads-cards').addEventListener('click', event => {
  const openButton = event.target.closest('[data-lead-open]');
  const saveButton = event.target.closest('[data-lead-save]');
  if (openButton) openLeadDetail(Number(openButton.dataset.leadOpen));
  if (saveButton) saveLead(Number(saveButton.dataset.leadSave), saveButton);
});
$('lead-pipeline').addEventListener('click', event => {
  const openButton = event.target.closest('[data-lead-open]');
  if (openButton) openLeadDetail(Number(openButton.dataset.leadOpen));
});
$('lead-detail-panel').addEventListener('click', event => {
  const activityButton = event.target.closest('[data-activity-load]');
  const jobButton = event.target.closest('[data-job-save]');
  const quoteButton = event.target.closest('[data-copy-quote]');
  if (activityButton) loadLeadActivities(Number(activityButton.dataset.activityLoad));
  if (jobButton) saveLeadJob(Number(jobButton.dataset.jobSave), jobButton);
  if (quoteButton) copyLeadQuote(Number(quoteButton.dataset.copyQuote));
});

$('food-search').addEventListener('input', renderFood);
$('food-view-filter').addEventListener('change', renderFood);
document.querySelectorAll('[data-food-tab]').forEach(tab => tab.addEventListener('click', () => { foodState.activeTab = tab.dataset.foodTab; renderFood(); }));
$('food-new-ingredient').addEventListener('click', () => openFoodIngredientDialog());
$('food-new-recipe').addEventListener('click', () => { if (!foodState.loaded) loadFood().then(openFoodRecipeDialog); else openFoodRecipeDialog(); });
$('food-add-recipe-ingredient').addEventListener('click', () => addFoodRecipeIngredientRow());
$('food-recipe-image-upload-button').addEventListener('click', () => $('food-recipe-image-upload').click());
$('food-recipe-image-upload').addEventListener('change', event => uploadFoodRecipeImage(event.target.files?.[0]));
$('food-recipe-image-url').addEventListener('input', updateFoodImagePreview);
$('food-recipe-image-url').addEventListener('paste', event => { const file = [...(event.clipboardData?.files || [])].find(item => item.type.startsWith('image/')) || [...(event.clipboardData?.items || [])].find(item => item.kind === 'file' && item.type.startsWith('image/'))?.getAsFile(); if (file) { event.preventDefault(); uploadFoodRecipeImage(file); } });
$('food-ingredient-close').addEventListener('click', () => $('food-ingredient-dialog').close());
$('food-recipe-close').addEventListener('click', () => $('food-recipe-dialog').close());
bindFormSubmit($('food-ingredient-form'), saveFoodIngredient);
bindFormSubmit($('food-recipe-form'), saveFoodRecipe);
document.querySelectorAll('#food-pantry-picker, #food-ingredients').forEach(container => container.addEventListener('click', event => {
  const edit = event.target.closest('[data-food-edit-ingredient]');
  if (edit) { event.stopPropagation(); openFoodIngredientDialog(foodState.ingredients.find(item => item.id === Number(edit.dataset.foodEditIngredient))); return; }
  const button = event.target.closest('[data-food-pantry]');
  if (!button) return;
  const id = Number(button.dataset.foodPantry);
  if (foodState.pantry.has(id)) foodState.pantry.delete(id); else foodState.pantry.add(id);
  loadFood();
}));
$('food-recipes').addEventListener('click', async event => {
  const edit = event.target.closest('[data-food-edit-recipe]');
  if (edit) { openFoodRecipeDialog(foodState.recipes.find(recipe => recipe.id === Number(edit.dataset.foodEditRecipe))); return; }
  const button = event.target.closest('[data-food-delete-recipe]');
  if (!button || !window.confirm('Archive this recipe?')) return;
  try { await adminRequest(`/api/v1/admin/food/recipes/${button.dataset.foodDeleteRecipe}`, { method: 'DELETE' }); await loadFood(); } catch (error) { setStatus($('food-status'), error.message, 'error'); }
});

fillBlogForm(null);
restoreShiftViewState();
showShiftView(shiftActiveView, false);
resetShiftForm();
resetHoldingForm();
resetTradeForm();
showStockPanel('holdings');
showPortfolioPanel('hero');
apiBaseUrlValue.textContent = apiBaseUrl;
loadSiteRegistry();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./service-worker.js').catch(error => {
      console.warn('Service worker registration failed:', error);
    });
  });
}

if (adminToken()) {
  validateSession().then(showDashboard).catch(() => {
    sessionStorage.removeItem(tokenKey);
    showLogin('Session expired. Sign in again.');
  });
} else {
  showLogin();
}
