(function () {
  "use strict";

  var state = { index: null, edition: null, category: "all", query: "", readingView: "management", companyCoverageRows: [], companyQuery: "", companySegment: "all", productCatalog: null, productQuery: "", productVendor: "all", productType: "all", comparedProducts: [], technology: null, modelSupport: null, benchmarks: null, techView: "architecture", techQuery: "", techVendor: "all", comparedArchitectureProfiles: [], evidenceRegistry: null, evidenceRows: [], evidenceQuery: "", evidenceType: "all", evidenceStatus: "all" };
  var $ = function (selector) { return document.querySelector(selector); };

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function formatDate(value) {
    var parts = String(value || "").split("-");
    if (parts.length !== 3) return value || "—";
    return parts[0] + " 年 " + Number(parts[1]) + " 月 " + Number(parts[2]) + " 日";
  }

  function confidenceLabel(level) {
    var map = { high: "高置信度", medium: "中等置信度", low: "待核实" };
    return map[level] || "未评级";
  }

  function setText(selector, value) {
    var node = $(selector);
    if (node) node.textContent = value == null ? "" : String(value);
  }

  function renderArchive() {
    var list = $("#archiveList");
    var search = ($("#archiveSearch").value || "").trim().toLowerCase();
    var editions = (state.index.editions || []).filter(function (item) {
      return (item.date + " " + (item.title || "") + " " + (item.summary || "")).toLowerCase().indexOf(search) >= 0;
    });
    if (!editions.length) {
      list.innerHTML = '<p class="archive-empty">没有匹配的历史简报。</p>';
      return;
    }
    list.innerHTML = editions.map(function (item) {
      var selected = state.edition && item.date === state.edition.date;
      return '<a class="archive-link' + (selected ? " selected" : "") + '" href="?date=' + encodeURIComponent(item.date) + '">' +
        '<time datetime="' + escapeHtml(item.date) + '">' + escapeHtml(item.date) + '</time>' +
        '<span>' + escapeHtml(item.summary || item.title || "每日简报") + '</span></a>';
    }).join("");
  }

  function renderCategoryOptions() {
    var select = $("#categoryFilter");
    var categories = {};
    (state.edition.stories || []).forEach(function (story) {
      if (story.category) categories[story.category] = true;
    });
    var current = state.category;
    select.innerHTML = '<option value="all">全部领域</option>' + Object.keys(categories).sort().map(function (category) {
      return '<option value="' + escapeHtml(category) + '">' + escapeHtml(category) + '</option>';
    }).join("");
    select.value = current in categories || current === "all" ? current : "all";
    state.category = select.value;
  }

  function safeUrl(value) { try { var u = new URL(value, location.href); return /^https?:$/.test(u.protocol) ? u.href : ""; } catch (_) { return ""; } }

  // Local, editorial diagrams are not photographs or evidence of the reported event.
  function storyIllustration(story) {
    var text = [story.title, story.category, (story.themes || []).join(" "), (story.entities || []).join(" ")].join(" ").toLowerCase();
    if (/agent|互操作|上下文/.test(text)) return "assets/images/news/agent-context.svg";
    if (/散热|cooling|液冷|供电|机柜/.test(text)) return "assets/images/news/datacenter-cooling.svg";
    if (/政策|出口|监管|policy|export/.test(text)) return "assets/images/news/chip-policy.svg";
    if (/nscale|monarch|anthropic|融资|neocloud|数据中心项目|omantel|salalah|阿曼|ai基础设施|资本开支/.test(text)) return "assets/images/news/datacenter-financing.svg";
    if (/flashinfer|fp8|nvfp4|kv cache|推理内核|serving-inference/.test(text)) return "assets/images/news/inference-kernel.svg";
    if (/rapidus|chiplet|rdl|面板级/.test(text)) return "assets/images/news/chiplet-hbm-panel.svg";
    if (/sk hynix|后段封测|内存供应链/.test(text)) return "assets/images/news/memory-backend.svg";
    if (/nxp|vsmc|晶圆制造融资|ascend|huawei|昇腾/.test(text)) return "assets/images/news/foundry-demand.svg";
    if (/tsmc|foundry|晶圆代工|营收/.test(text)) return "assets/images/news/foundry-demand.svg";
    return "";
  }

  function storyCard(story) {
    var imageUrl = story.imageUrl && safeUrl(story.imageUrl);
    var illustration = storyIllustration(story);
    var image = imageUrl || illustration
      ? '<div class="story-visual' + (imageUrl ? '' : ' editorial-illustration') + '"><img src="' + escapeHtml(imageUrl || illustration) + '" alt="' + escapeHtml(imageUrl ? (story.imageAlt || story.title) : "新闻主题示意图") + '" loading="lazy" referrerpolicy="no-referrer"' + (imageUrl && illustration ? ' data-fallback="' + escapeHtml(illustration) + '"' : '') + '>' + (imageUrl ? '' : '<span class="visual-label">主题示意 · 非新闻实拍</span>') + '</div>'
      : "";
    var summary = Array.isArray(story.summary) ? story.summary.join(" ") : (story.summary || "");
    var sources = (story.sources || []).filter(function (source) { return source.url && safeUrl(source.url); }).map(function (source) {
      return '<a href="' + escapeHtml(safeUrl(source.url)) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(source.label || "来源") + ' ↗</a>';
    }).join("");
    return '<article class="story-card' + (image ? '' : ' text-only') + '">' + image +
      '<div class="story-body">' +
        '<div class="story-meta"><span class="category-tag">' + escapeHtml(story.category || "技术动态") + '</span>' +
        '<span class="confidence ' + escapeHtml(story.confidence || "medium") + '">' + confidenceLabel(story.confidence) + '</span>' +
        (story.publishedAt ? '<span>' + escapeHtml(story.publishedAt) + '</span>' : "") + '</div>' +
        '<h4>' + escapeHtml(story.title) + '</h4>' +
        '<p class="story-summary">' + escapeHtml(summary) + '</p>' +
        (story.managementRelevance ? '<div class="story-management-insight"><span class="insight-label">管理层视角</span><div class="insight-text">' + escapeHtml(story.managementRelevance) + '</div></div>' : "") +
        '<div class="story-insights story-tech-insights">' +
          '<div><span class="insight-label">为什么重要</span><div class="insight-text">' + escapeHtml(story.whyItMatters || "—") + '</div></div>' +
          '<div><span class="insight-label">对 AI 芯片公司的影响 / 研发启发</span><div class="insight-text">' + escapeHtml(story.impact || "—") + '</div></div>' +
        '</div>' +
        (sources ? '<div class="story-sources">' + sources + '</div>' : "") +
      '</div></article>';
  }

  function renderStories() {
    var stories = state.edition.stories || [];
    var query = state.query.toLowerCase();
    var filtered = stories.filter(function (story) {
      var categoryMatch = state.category === "all" || story.category === state.category;
      var text = [story.title, story.category, story.summary, story.whyItMatters, story.impact, (story.themes || []).join(" "), (story.entities || []).join(" ")].join(" ").toLowerCase();
      return categoryMatch && text.indexOf(query) >= 0;
    });
    $("#storiesGrid").innerHTML = filtered.map(storyCard).join("");
    $("#storiesGrid").querySelectorAll("img").forEach(function (img) {
      function fallback() {
        var parent = img.parentElement;
        if (!parent) return;
        var local = img.getAttribute("data-fallback");
        if (local) {
          img.removeAttribute("data-fallback");
          parent.classList.add("editorial-illustration");
          img.alt = "新闻主题示意图";
          parent.insertAdjacentHTML("beforeend", '<span class="visual-label">主题示意 · 非新闻实拍</span>');
          img.src = local;
          return;
        }
        var card = parent.closest(".story-card");
        if (card) card.classList.add("text-only");
        parent.remove();
      }
      img.addEventListener("error", fallback);
      if (img.complete && img.naturalWidth === 0) fallback();
    });
    $("#emptyState").hidden = filtered.length > 0;
    if (stories.length && !filtered.length) {
      $("#emptyState").querySelector("h3").textContent = "没有匹配的新闻";
      $("#emptyState").querySelector("p").textContent = "试试更换关键词或领域筛选。";
    } else {
      $("#emptyState").querySelector("h3").textContent = "本期暂无正式收录新闻";
      var emptyMessage = state.edition.emptyMessage || "本期没有达到正式新闻收录门槛的新增事件。";
      if ((state.edition.signals || []).length) {
        emptyMessage += " 下方列出值得继续关注的线索，并明确标注其证据状态。";
      } else {
        emptyMessage += " 我们会继续观察，不用低价值信息凑数。";
      }
      $("#emptyState").querySelector("p").textContent = emptyMessage;
    }
  }

  function signalVisual(signal) {
    var type = signal.visual || "system";
    var drawings = {
      memory: '<g fill="#8daac0" stroke="#52738d"><rect x="65" y="26" width="80" height="58" rx="4"/><rect x="160" y="36" width="35" height="38" rx="2"/><rect x="200" y="36" width="35" height="38" rx="2"/></g><path d="M145 55H160M195 55H200" stroke="#52738d" stroke-width="2"/><g fill="#173f60" font-size="11" text-anchor="middle"><text x="105" y="59">DRAM</text><text x="197" y="22">EUV</text></g>',
      compute: '<g fill="#527fa5"><rect x="43" y="25" width="85" height="58" rx="4"/><rect x="172" y="25" width="85" height="58" rx="4"/></g><path d="M128 54H172" stroke="#62788a" stroke-width="3"/><g fill="white" font-size="12" text-anchor="middle"><text x="85" y="58">TPU</text><text x="214" y="58">ASIC</text></g>',
      kernel: '<g fill="#527fa5"><rect x="30" y="27" width="24" height="20"/><rect x="62" y="27" width="24" height="20"/><rect x="94" y="27" width="24" height="20"/><rect x="126" y="27" width="24" height="20"/><rect x="158" y="27" width="24" height="20"/><rect x="190" y="27" width="24" height="20"/><rect x="222" y="27" width="24" height="20"/><rect x="30" y="65" width="216" height="22" rx="3"/></g><text x="138" y="80" font-size="11" fill="white" text-anchor="middle">Persistent execution</text>',
      package: '<rect x="52" y="18" width="196" height="72" rx="5" fill="#d4e1d7" stroke="#7b9987"/><g fill="#527fa5"><rect x="94" y="32" width="112" height="44" rx="3"/><rect x="62" y="32" width="24" height="44"/><rect x="214" y="32" width="24" height="44"/></g><text x="150" y="58" fill="white" font-size="11" text-anchor="middle">Compute + HBM</text>',
      system: '<g fill="#527fa5"><rect x="50" y="24" width="80" height="60" rx="4"/><rect x="170" y="24" width="80" height="60" rx="4"/></g><path d="M130 54H170" stroke="#52738d" stroke-width="3"/><g fill="white" font-size="11" text-anchor="middle"><text x="90" y="58">Prefill</text><text x="210" y="58">Decode</text></g>'
    };
    return '<div class="story-visual"><svg viewBox="0 0 300 110" role="img" aria-label="技术概念示意">' + (drawings[type] || drawings.system) + '</svg><span class="visual-label">概念示意 · 非产品实拍</span></div>';
  }

  function renderSignals() {
    var signals = state.edition.signals || [];
    $("#signalsSection").hidden = signals.length === 0;
    $("#signalsList").innerHTML = signals.map(function (signal) {
      var source = signal.source && signal.source.url && safeUrl(signal.source.url)
        ? '<a href="' + escapeHtml(safeUrl(signal.source.url)) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(signal.source.label || "查看来源") + ' ↗</a>' : "";
      return '<article class="signal-item">' + signalVisual(signal) + '<div class="story-body"><div class="story-meta"><span class="category-tag">' + escapeHtml(signal.category || "技术观察") + '</span><span class="signal-status">' + escapeHtml(signal.status || "待核实") + '</span></div><h4>' +
        escapeHtml(signal.title) + '</h4><p>' + escapeHtml(signal.note || "") + '</p>' + (signal.whyItMatters ? '<p><strong>为什么重要：</strong>' + escapeHtml(signal.whyItMatters) + '</p>' : "") + (signal.impact ? '<p><strong>研发启发：</strong>' + escapeHtml(signal.impact) + '</p>' : "") + (signal.managementRelevance ? '<p><strong>管理层视角：</strong>' + escapeHtml(signal.managementRelevance) + '</p>' : "") + source + '</div></article>';
    }).join("");
  }

  function renderManagementBrief() {
    var brief = state.edition.managementBrief || {};
    var items = [
      {key:"demand", label:"需求与市场", shortLabel:"需求"},
      {key:"competition", label:"竞争格局", shortLabel:"竞争"},
      {key:"capital", label:"资本开支与商业化", shortLabel:"资本"},
      {key:"supplyChain", label:"供应链与交付", shortLabel:"供应链"},
      {key:"policy", label:"政策与外部风险", shortLabel:"政策"}
    ].filter(function (item) { return brief[item.key]; });
    var headline = brief.headline || state.edition.executiveSummary || "本期没有额外的管理层摘要。";
    $("#managementBriefHeadline").innerHTML =
      '<span class="management-verdict-kicker">本期核心判断</span><strong>' + escapeHtml(headline) + '</strong>';
    $("#managementBriefGrid").innerHTML = items.map(function (item) {
      return '<article class="management-brief-row">' +
        '<div class="management-row-label" aria-label="' + escapeHtml(item.label) + '">' +
          '<span class="management-row-dot" aria-hidden="true"></span>' +
          '<span class="management-row-label-full">' + escapeHtml(item.label) + '</span>' +
          '<span class="management-row-label-short">' + escapeHtml(item.shortLabel) + '</span>' +
        '</div>' +
        '<p class="management-verdict">' + escapeHtml(brief[item.key]) + '</p>' +
      '</article>';
    }).join("");
    $("#managementBrief").hidden = items.length === 0 && !brief.headline;
  }

  function setReadingView(view) {
    state.readingView = view;
    document.body.setAttribute("data-reading-view", view);
    var management = view === "management";
    $("#managementViewButton").classList.toggle("active", management);
    $("#technicalViewButton").classList.toggle("active", !management);
    $("#managementViewButton").setAttribute("aria-pressed", management ? "true" : "false");
    $("#technicalViewButton").setAttribute("aria-pressed", management ? "false" : "true");
  }

  async function renderTrendRadar() {
    var container = $("#trendRadarGrid");
    var companyContainer = $("#companyCoverageGrid");
    var editions = (state.index.editions || []).slice(0, 30);
    var themeMap = {};
    var entityMap = {};
    var eventMap = {};
    var companyRegistry = [];
    function add(map, name, edition, story) {
      if (!name || typeof name !== "string") return;
      var key = name.trim();
      if (!key) return;
      if (!map[key]) map[key] = {name:key, dates:{}, recent:[]};
      map[key].dates[edition.date] = true;
      if (map[key].recent.length < 4) map[key].recent.push({date:edition.date,title:story.title});
    }
    function normalizeEntity(value) {
      return String(value || "").trim().toLocaleLowerCase().replace(/\s+/g, " ");
    }
    var companyResponse = await fetch("data/companies.json", {cache:"no-store"}).catch(function () { return null; });
    if (companyResponse && companyResponse.ok) {
      try {
        var companyData = await companyResponse.json();
        companyRegistry = Array.isArray(companyData.companies) ? companyData.companies : [];
      } catch (_) { companyRegistry = []; }
    }
    var aliasLookup = {};
    companyRegistry.forEach(function (company) {
      (company.aliases || []).concat([company.name]).forEach(function (alias) {
        aliasLookup[normalizeEntity(alias)] = company;
      });
    });
    var results = await Promise.all(editions.map(async function (entry) {
      try {
        var response = await fetch(entry.path, {cache:"no-store"});
        if (!response.ok) return null;
        return {entry:entry, data:await response.json()};
      } catch (_) { return null; }
    }));
    var companyCoverage = {};
    results.filter(Boolean).forEach(function (result) {
      (result.data.stories || []).forEach(function (story) {
        var themes = Array.isArray(story.themes) && story.themes.length ? story.themes : (story.category ? [story.category] : []);
        themes.forEach(function (theme) { add(themeMap, theme, result.entry, story); });
        (Array.isArray(story.entities) ? story.entities : []).forEach(function (entity) {
          add(entityMap, entity, result.entry, story);
          var company = aliasLookup[normalizeEntity(entity)];
          if (company) {
            if (!companyCoverage[company.name]) companyCoverage[company.name] = {dates:{}, evidence:[]};
            var coverage = companyCoverage[company.name];
            coverage.dates[result.entry.date] = true;
            var storyId = story.id || story.title;
            if (!coverage.evidence.some(function (item) { return item.id === storyId && item.date === result.entry.date; })) {
              coverage.evidence.push({
                id:storyId, date:result.entry.date, title:story.title, category:story.category || "技术动态",
                summary:Array.isArray(story.summary) ? story.summary.join(" ") : (story.summary || ""),
                whyItMatters:story.whyItMatters || "", impact:story.impact || "",
                themes:Array.isArray(story.themes) ? story.themes : [],
                sources:Array.isArray(story.sources) ? story.sources : []
              });
            }
          }
        });
        if (story.eventId) {
          if (!eventMap[story.eventId]) {
            eventMap[story.eventId] = {id:story.eventId, title:story.title, dates:{}, byDate:{}, latestDate:"", latestStage:"ongoing"};
          }
          var event = eventMap[story.eventId];
          event.dates[result.entry.date] = true;
          if (!event.byDate[result.entry.date]) {
            event.byDate[result.entry.date] = {date:result.entry.date,title:story.title,stage:story.eventStage || "ongoing"};
          }
          if (!event.latestDate || result.entry.date > event.latestDate) {
            event.latestDate = result.entry.date;
            event.title = story.title;
            event.latestStage = story.eventStage || "ongoing";
          }
        }
      });
    });
    function sorted(map) {
      return Object.keys(map).map(function (key) {
        var item = map[key];
        item.editionCount = Object.keys(item.dates).length;
        item.latestDate = Object.keys(item.dates).sort().reverse()[0];
        return item;
      }).sort(function (a,b) { return b.editionCount-a.editionCount || b.latestDate.localeCompare(a.latestDate) || a.name.localeCompare(b.name); }).slice(0,6);
    }
    var themes = sorted(themeMap);
    var entities = sorted(entityMap);
    var stageLabels = {announced:"已宣布",validation:"验证中",sampling:"送样",production:"量产",deployment:"客户部署",financials:"财务兑现",regulatory:"监管进展",ongoing:"持续观察"};
    var events = Object.keys(eventMap).map(function (key) {
      var item = eventMap[key];
      item.editionCount = Object.keys(item.dates).length;
      item.timeline = Object.keys(item.byDate).sort().reverse().slice(0,3).map(function (date) { return item.byDate[date]; });
      return item;
    }).sort(function (a,b) { return b.editionCount-a.editionCount || b.latestDate.localeCompare(a.latestDate); }).slice(0,5);
    function cards(items, label) {
      if (!items.length) return '<p class="trend-empty">尚无足够的正式新闻样本。日报积累并标注主题/机构后，这里会自动形成时间序列；待跟踪线索和背景回顾不计入。</p>';
      return items.map(function (item) {
        var latest = item.recent[0];
        return '<article class="trend-card"><div class="trend-card-top"><span class="trend-kind">' + escapeHtml(label) + '</span><strong>' + item.editionCount + ' 期</strong></div><h4>' + escapeHtml(item.name) + '</h4><p>最近出现：' + escapeHtml(item.latestDate) + '</p>' +
          '<a href="?date=' + encodeURIComponent(latest.date) + '" class="trend-latest">' + escapeHtml(latest.title) + ' ↗</a></article>';
      }).join("");
    }
    var eventCards = events.length ? events.map(function (event) {
      var latest = event.timeline[0];
      var timeline = event.timeline.map(function (item) {
        return '<li><time>' + escapeHtml(item.date) + '</time><span>' + escapeHtml(stageLabels[item.stage] || item.stage) + '</span></li>';
      }).join("");
      return '<article class="event-track-card"><div class="event-track-meta"><span>' + event.editionCount + ' 期有更新</span><strong>' + escapeHtml(stageLabels[event.latestStage] || event.latestStage) + '</strong></div><h4>' + escapeHtml(event.title) + '</h4><ol>' + timeline + '</ol><a href="?date=' + encodeURIComponent(latest.date) + '">查看最近进展 ↗</a></article>';
    }).join("") : '<p class="trend-empty">尚无跨日报持续事件。对于持续推进的同一事件，后续日报使用相同 eventId 并更新 eventStage，即可自动形成进展时间线。</p>';
    container.innerHTML = '<div class="trend-group"><div class="trend-group-heading">持续事件 <span>同一 eventId 的跨日报更新</span></div><div class="event-track-grid">' + eventCards + '</div></div>' +
      '<div class="trend-group"><div class="trend-group-heading">主题热度 <span>按出现日报期数</span></div><div class="trend-cards">' + cards(themes,"主题") + '</div></div>' +
      '<div class="trend-group"><div class="trend-group-heading">公司与机构 <span>按出现日报期数</span></div><div class="trend-cards">' + cards(entities,"机构") + '</div></div>';

    state.companyCoverageRows = companyRegistry.map(function (company) {
      var coverage = companyCoverage[company.name] || {dates:{},evidence:[]};
      var evidence = coverage.evidence.slice().sort(function (a,b) { return b.date.localeCompare(a.date); });
      var dates = Object.keys(coverage.dates).sort().reverse();
      return {
        name:company.name, aliases:company.aliases || [], segment:company.segment || "其他", region:company.region || "未分类",
        editionCount:dates.length, storyCount:evidence.length, latestDate:dates[0] || "", evidence:evidence
      };
    });
    var segmentSelect = $("#companyCoverageSegment");
    var segments = Array.from(new Set(state.companyCoverageRows.map(function (company) { return company.segment; }))).sort();
    segmentSelect.innerHTML = '<option value="all">全部产业环节</option>' + segments.map(function (segment) {
      return '<option value="' + escapeHtml(segment) + '">' + escapeHtml(segment) + '</option>';
    }).join("");
    renderCompanyCoverage();
  }

  function renderCompanyCoverage() {
    var container = $("#companyCoverageGrid");
    var rows = state.companyCoverageRows || [];
    var query = String(state.companyQuery || "").trim().toLocaleLowerCase();
    var filtered = rows.filter(function (company) {
      if (state.companySegment !== "all" && company.segment !== state.companySegment) return false;
      var text = [company.name, company.aliases.join(" "), company.segment, company.region].concat(company.evidence.map(function (item) {
        return [item.title,item.category,item.summary,item.whyItMatters,item.impact,(item.themes || []).join(" ")].join(" ");
      })).join(" ").toLocaleLowerCase();
      return !query || text.indexOf(query) >= 0;
    });
    var active = filtered.filter(function (company) { return company.storyCount > 0; }).sort(function (a,b) {
      return b.editionCount-a.editionCount || b.storyCount-a.storyCount || a.name.localeCompare(b.name);
    });
    var quiet = filtered.filter(function (company) { return company.storyCount === 0; }).sort(function (a,b) { return a.name.localeCompare(b.name); });
    var activeCount = rows.filter(function (company) { return company.storyCount > 0; }).length;
    var evidenceCount = rows.reduce(function (sum, company) { return sum + company.storyCount; }, 0);
    $("#companyCoverageSummary").textContent = activeCount + " / " + rows.length + " 家有正式报道 · " + evidenceCount + " 条公司关联证据";
    function evidenceItem(item) {
      var summary = item.summary || item.whyItMatters || item.impact;
      var themes = (item.themes || []).map(function (theme) { return '<span class="company-evidence-theme">' + escapeHtml(theme) + '</span>'; }).join("");
      var sources = (item.sources || []).filter(function (source) { return source.url && safeUrl(source.url); }).map(function (source) {
        return '<a href="' + escapeHtml(safeUrl(source.url)) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(source.label || "来源") + ' ↗</a>';
      }).join("");
      return '<li class="company-evidence-item"><div class="company-evidence-meta"><time>' + escapeHtml(item.date) + '</time><span>' + escapeHtml(item.category) + '</span></div>' +
        '<a class="company-evidence-title" href="?date=' + encodeURIComponent(item.date) + '">' + escapeHtml(item.title) + ' ↗</a>' +
        (summary ? '<p>' + escapeHtml(summary) + '</p>' : "") + (themes ? '<div class="company-evidence-themes">' + themes + '</div>' : "") +
        (sources ? '<div class="company-evidence-sources">' + sources + '</div>' : "") + '</li>';
    }
    function companyCard(company) {
      if (!company.storyCount) {
        return '<article class="company-coverage-card no-coverage"><div class="company-card-top"><strong>' + escapeHtml(company.name) + '</strong><span>' + escapeHtml(company.region) + '</span></div><p>' + escapeHtml(company.segment) + '</p><div class="company-card-unseen">近 30 期暂无正式新闻证据</div><small>待跟踪线索不计入此统计</small></article>';
      }
      var latest = company.evidence[0];
      var recent = company.evidence.slice(0,5).map(evidenceItem).join("");
      return '<article class="company-coverage-card has-coverage"><div class="company-card-top"><strong>' + escapeHtml(company.name) + '</strong><span>' + escapeHtml(company.region) + '</span></div>' +
        '<p>' + escapeHtml(company.segment) + '</p><div class="company-card-metrics"><strong>' + company.editionCount + '<small> 期有报道</small></strong><strong>' + company.storyCount + '<small> 条新闻</small></strong></div>' +
        '<time>最近更新：' + escapeHtml(company.latestDate) + '</time><a class="company-card-latest" href="?date=' + encodeURIComponent(latest.date) + '">' + escapeHtml(latest.title) + ' ↗</a>' +
        '<details class="company-evidence-details"><summary>查看证据时间线（最近 ' + Math.min(company.storyCount,5) + ' 条）</summary><ol>' + recent + '</ol></details></article>';
    }
    if (!filtered.length) {
      container.innerHTML = '<p class="trend-empty">没有匹配的监测公司。请调整搜索词或产业环节。</p>';
      return;
    }
    var activeHtml = active.map(companyCard).join("");
    var quietHtml = quiet.length ? '<details class="company-unseen-details"><summary>查看 ' + quiet.length + ' 家当前筛选范围内暂无正式报道的公司</summary><div class="company-coverage-grid">' + quiet.map(companyCard).join("") + '</div></details>' : "";
    container.innerHTML = (activeHtml ? '<div class="company-coverage-grid">' + activeHtml + '</div>' : '<p class="trend-empty">当前筛选范围内，近 30 期尚无正式新闻证据。线索与背景回顾不会计入。</p>') + quietHtml;
  }

  var productStatusLabels = {
    announced:"已发布", listed:"厂商产品目录", generally_available:"正式可用", shipping:"已开始出货", delivered:"已披露交付"
  };
  var productClaimLabels = {
    vendor_spec:"厂商规格", vendor_peak:"厂商理论峰值", vendor_claim:"厂商能力声明", company_disclosure:"公司公告披露"
  };

  async function renderProductExplorer() {
    var grid = $("#productGrid");
    try {
      var response = await fetch("data/products.json", {cache:"no-store"});
      if (!response.ok) throw new Error("产品目录读取失败（" + response.status + "）");
      state.productCatalog = await response.json();
      var products = state.productCatalog.products || [];
      var vendors = Array.from(new Set(products.map(function (item) { return item.vendor; }))).sort();
      var types = Array.from(new Set(products.map(function (item) { return item.productType; }))).sort();
      $("#productVendorFilter").innerHTML = '<option value="all">全部厂商</option>' + vendors.map(function (name) {
        return '<option value="' + escapeHtml(name) + '">' + escapeHtml(name) + '</option>';
      }).join("");
      $("#productTypeFilter").innerHTML = '<option value="all">全部类型</option>' + types.map(function (name) {
        return '<option value="' + escapeHtml(name) + '">' + escapeHtml(name) + '</option>';
      }).join("");
      $("#productExplorerSummary").textContent = products.length + " 款产品 · 更新至 " + (state.productCatalog.asOf || "—");
      $("#productCatalogFootnote").textContent = state.productCatalog.methodology || "";
      renderProductCards();
    } catch (error) {
      grid.innerHTML = '<p class="trend-empty">产品目录暂不可用：' + escapeHtml(error.message || "请稍后重试") + '</p>';
      $("#productExplorerSummary").textContent = "目录暂不可用";
    }
  }

  function productSearchText(product) {
    return [product.vendor,product.name,product.family,product.productType,product.productForm,product.generation,product.architecture,product.processNode,
      (product.software || []).join(" "),(product.useCases || []).join(" "),product.statusNote,
      (product.specs || []).map(function (spec) { return [spec.label,spec.value,spec.unit,spec.precision].join(" "); }).join(" ")
    ].join(" ").toLocaleLowerCase();
  }

  function renderProductCards() {
    var catalog = state.productCatalog;
    if (!catalog) return;
    var products = (catalog.products || []).filter(function (product) {
      var vendorMatch = state.productVendor === "all" || product.vendor === state.productVendor;
      var typeMatch = state.productType === "all" || product.productType === state.productType;
      var queryMatch = !state.productQuery || productSearchText(product).indexOf(state.productQuery.toLocaleLowerCase()) >= 0;
      return vendorMatch && typeMatch && queryMatch;
    });
    var grid = $("#productGrid");
    if (!products.length) {
      grid.innerHTML = '<p class="trend-empty">没有匹配的产品。请调整搜索词或筛选条件。</p>';
      renderProductComparison();
      return;
    }
    function memoryText(memory) {
      if (!memory) return "未披露";
      var parts = [];
      if (memory.capacity != null) parts.push(memory.capacity + " " + (memory.unit || ""));
      if (memory.type) parts.push(memory.type);
      if (memory.bandwidth != null) parts.push(memory.bandwidth + " " + (memory.bandwidthUnit || ""));
      return parts.length ? parts.join(" · ") : "未披露";
    }
    function interconnectText(interconnect) {
      if (!interconnect) return "未披露";
      var parts = [];
      if (interconnect.scaleUp) parts.push(interconnect.scaleUp);
      if (interconnect.bandwidth != null) parts.push(interconnect.bandwidth + " " + (interconnect.bandwidthUnit || ""));
      if (interconnect.scaleOut) parts.push(interconnect.scaleOut);
      return parts.length ? parts.join(" · ") : "未披露";
    }
    grid.innerHTML = products.map(function (product) {
      var selected = state.comparedProducts.indexOf(product.id) >= 0;
      var specs = (product.specs || []).map(function (spec) {
        var value = typeof spec.value === "string" ? spec.value : String(spec.value);
        var specSource = (product.sources || []).find(function (source) { return source.id === spec.sourceId; });
        var sourceLink = specSource && safeUrl(specSource.url) ? ' · <a href="' + escapeHtml(safeUrl(specSource.url)) + '" target="_blank" rel="noopener noreferrer">来源 ↗</a>' : "";
        return '<li><span>' + escapeHtml(spec.label) + '</span><strong>' + escapeHtml(value + (spec.unit ? " " + spec.unit : "")) + '</strong><small>' + escapeHtml(spec.precision ? spec.precision + " · " : "") + escapeHtml(spec.scope + " · ") + escapeHtml(productClaimLabels[spec.claimType] || "来源记录") + sourceLink + '</small></li>';
      }).join("");
      var sources = (product.sources || []).map(function (source) {
        return '<a href="' + escapeHtml(safeUrl(source.url)) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(source.label) + ' ↗</a>';
      }).join("");
      var software = (product.software || []).map(function (item) { return '<span>' + escapeHtml(item) + '</span>'; }).join("");
      var useCases = (product.useCases || []).map(function (item) { return '<span>' + escapeHtml(item) + '</span>'; }).join("");
      return '<article class="product-card"><div class="product-card-header"><div><span class="product-vendor">' + escapeHtml(product.vendor) + ' · ' + escapeHtml(product.productType) + '</span><h4>' + escapeHtml(product.name) + '</h4><p>' + escapeHtml(product.family || product.generation || "") + '</p></div><span class="product-status product-status-' + escapeHtml(product.status) + '">' + escapeHtml(productStatusLabels[product.status] || "状态待核实") + '</span></div>' +
        '<div class="product-architecture"><strong>' + escapeHtml(product.architecture || "架构未披露") + '</strong><span>' + escapeHtml(product.productForm || "") + '</span></div>' +
        '<dl class="product-facts"><div><dt>制程</dt><dd>' + escapeHtml(product.processNode || "未公开") + '</dd></div><div><dt>内存</dt><dd>' + escapeHtml(memoryText(product.memory)) + '</dd></div><div><dt>Scale-up / 互联</dt><dd>' + escapeHtml(interconnectText(product.interconnect)) + '</dd></div></dl>' +
        '<p class="product-status-note">' + escapeHtml(product.statusNote || "") + '</p>' +
        '<details class="product-spec-details"><summary>规格与来源（' + (product.specs || []).length + ' 项）</summary><ul class="product-spec-list">' + specs + '</ul><div class="product-software"><b>软件栈</b><div>' + software + '</div></div><div class="product-usecases"><b>典型用途</b><div>' + useCases + '</div></div><div class="product-sources">' + sources + '</div></details>' +
        '<button type="button" class="product-compare-toggle' + (selected ? " selected" : "") + '" data-product-id="' + escapeHtml(product.id) + '" aria-pressed="' + (selected ? "true" : "false") + '">' + (selected ? "已加入对比 ✓" : "加入产品对比 +") + '</button></article>';
    }).join("");
    renderProductComparison();
  }

  function renderProductComparison() {
    var catalog = state.productCatalog;
    var selected = state.comparedProducts.map(function (id) {
      return catalog && (catalog.products || []).find(function (item) { return item.id === id; });
    }).filter(Boolean);
    var bar = $("#productCompareBar");
    var table = $("#productCompareTable");
    bar.hidden = selected.length === 0;
    $("#productCompareCount").textContent = "已选择 " + selected.length + " / 3 款产品";
    if (!selected.length) {
      table.hidden = true;
      table.innerHTML = "";
      return;
    }
    if (selected.length < 2) {
      table.hidden = false;
      table.innerHTML = '<p class="product-compare-hint">再选择至少一款产品，即可并排查看规格。最多可比较 3 款。</p>';
      return;
    }
    var rows = [
      {key:"architecture",label:"架构"},{key:"processNode",label:"制程"},{key:"productForm",label:"产品形态"},
      {key:"software",label:"软件栈",format:function (p) { return (p.software||[]).join("、")||"未披露"; }},
      {key:"useCases",label:"主要用途",format:function (p) { return (p.useCases||[]).join("、")||"未披露"; }},
      {key:"memory",label:"内存容量 / 类型 / 带宽",format:function (p) { var m=p.memory||{};return [m.capacity!=null?m.capacity+" "+(m.unit||""):"未披露",m.type,m.bandwidth!=null?m.bandwidth+" "+(m.bandwidthUnit||""):""].filter(Boolean).join(" · ")||"未披露"; }},
      {key:"interconnect",label:"Scale-up / 互联",format:function (p) { var x=p.interconnect||{};return [x.scaleUp,x.bandwidth!=null?x.bandwidth+" "+(x.bandwidthUnit||""):null,x.scaleOut].filter(Boolean).join(" · ")||"未披露"; }},
      {key:"status",label:"产品阶段",format:function (p) { return productStatusLabels[p.status]||p.status||"未披露"; }}
    ];
    var specKeys = ["bf16_peak","fp8_peak","mxfp4_peak","nvfp4_inference","fp16_peak","power"];
    specKeys.forEach(function (key) {
      if (selected.some(function (p) { return (p.specs||[]).some(function (spec) { return spec.key===key; }); })) {
        var found = selected.map(function (p) { return (p.specs||[]).find(function (spec) { return spec.key===key; }); }).find(Boolean);
        rows.push({key:key,label:found.label,format:function (p) { var spec=(p.specs||[]).find(function (item) { return item.key===key; });return spec ? String(spec.value)+(spec.unit?" "+spec.unit:"")+(spec.precision?" · "+spec.precision:"")+(spec.scope?" · "+spec.scope:"") : "未披露"; }});
      }
    });
    table.hidden = false;
    table.innerHTML = '<div class="product-compare-scroll"><table><thead><tr><th>对比维度</th>' + selected.map(function (p) { return '<th>' + escapeHtml(p.vendor + " / " + p.name) + '</th>'; }).join("") + '</tr></thead><tbody>' +
      rows.map(function (row) { return '<tr><th>' + escapeHtml(row.label) + '</th>' + selected.map(function (p) { var value=row.format?row.format(p):(p[row.key]||"未披露");return '<td>' + escapeHtml(value) + '</td>'; }).join("") + '</tr>'; }).join("") +
      '</tbody></table></div><p class="product-compare-hint">注意：算力指标保留厂商原始精度与标注口径；不同精度、稀疏性、系统范围和测试条件不可直接比较。空白表示来源未披露，不代表能力为零。</p>';
  }

  function toggleProductCompare(productId) {
    var index = state.comparedProducts.indexOf(productId);
    if (index >= 0) state.comparedProducts.splice(index,1);
    else if (state.comparedProducts.length < 3) state.comparedProducts.push(productId);
    else {
      $("#productCompareCount").textContent = "最多选择 3 款产品";
      return;
    }
    renderProductCards();
  }

  var technologyStatusLabels = {
    production:"正式可用", generally_available:"正式 GA", benchmark_verified:"第三方基准已验证",
    community_maintained:"社区维护", vendor_documentation:"厂商文档", catalog_profile:"厂商目录 Profile",
    documented_recipe:"有文档配方", framework_path:"框架后端路径", community_plugin:"社区插件"
  };

  async function loadTechnologyExplorer() {
    var content = $("#technologyExplorerContent");
    try {
      var responses = await Promise.all([
        fetch("data/technology.json", {cache:"no-store"}),
        fetch("data/model-support.json", {cache:"no-store"}),
        fetch("data/benchmarks.json", {cache:"no-store"}),
        fetch("data/products.json", {cache:"no-store"})
      ]);
      for (var i = 0; i < responses.length; i++) {
        if (!responses[i].ok) throw new Error("技术档案读取失败（" + responses[i].status + "）");
      }
      state.technology = await responses[0].json();
      state.modelSupport = await responses[1].json();
      state.benchmarks = await responses[2].json();
      state.productCatalog = state.productCatalog || await responses[3].json();
      var vendors = Array.from(new Set(
        (state.technology.architectureProfiles || []).map(function (x) { return x.vendor; })
          .concat((state.technology.softwareComponents || []).map(function (x) { return x.vendor; }))
          .concat((state.modelSupport.records || []).map(function (x) { return x.vendor; }))
          .concat((state.benchmarks.results || []).map(function (x) { return x.submitter; }))
      )).sort();
      $("#technologyVendorFilter").innerHTML = '<option value="all">全部厂商</option>' + vendors.map(function (vendor) {
        return '<option value="' + escapeHtml(vendor) + '">' + escapeHtml(vendor) + '</option>';
      }).join("");
      $("#technologyExplorerSummary").textContent =
        (state.technology.architectureProfiles || []).length + " 个架构档案 · " +
        (state.technology.softwareComponents || []).length + " 个软件组件 · " +
        (state.modelSupport.records || []).length + " 条模型记录 · " +
        (state.benchmarks.results || []).length + " 条验证结果";
      renderTechnologyExplorer();
    } catch (error) {
      content.innerHTML = '<p class="trend-empty">技术档案暂不可用：' + escapeHtml(error.message || "请稍后重试") + '</p>';
      $("#technologyExplorerSummary").textContent = "技术档案暂不可用";
    }
  }

  function techMatches(item, vendor) {
    if (state.techVendor !== "all" && vendor !== state.techVendor) return false;
    if (!state.techQuery) return true;
    return JSON.stringify(item).toLocaleLowerCase().indexOf(state.techQuery.toLocaleLowerCase()) >= 0;
  }

  function renderTechnologyExplorer() {
    if (!state.technology || !state.modelSupport || !state.benchmarks) return;
    var view = state.techView;
    var content = $("#technologyExplorerContent");
    content.classList.toggle("benchmark-view", view === "benchmarks");
    var html = "";
    if (view === "architecture") {
      var products = (state.technology.architectureProfiles || []).filter(function (profile) {
        return techMatches(profile, profile.vendor);
      });
      html = products.map(function (profile) {
        var selectedForCompare = state.comparedArchitectureProfiles.indexOf(profile.productId) >= 0;
        var product = (state.productCatalog.products || []).find(function (item) { return item.id === profile.productId; }) || {};
        var memory = profile.memory || {}, link = profile.interconnect || {}, system = profile.system || {};
        var sources = (profile.sources || []).map(function (url) {
          return '<a href="' + escapeHtml(safeUrl(url)) + '" target="_blank" rel="noopener noreferrer">技术来源 ↗</a>';
        }).join("");
        function fact(value, unit) { return value == null || value === "" ? "未公开" : escapeHtml(String(value) + (unit ? " " + unit : "")); }
        return '<article class="technology-card"><div class="technology-card-top"><div><span class="technology-eyebrow">' + escapeHtml(profile.vendor) + ' · ' + escapeHtml(product.productType || "Accelerator") + '</span><h4>' + escapeHtml(product.name || profile.productId) + '</h4><p>' + escapeHtml(profile.architecture || "架构资料待补") + '</p></div><span class="technology-evidence">' + escapeHtml(profile.evidenceCoverage || "未分级") + ' evidence</span></div>' +
          '<div class="technology-fact-grid"><div><small>计算引擎</small><strong>' + escapeHtml(profile.compute.engine || "未公开") + '</strong></div><div><small>已记录精度</small><strong>' + escapeHtml((profile.compute.precision || []).join(" / ") || "未公开") + '</strong></div><div><small>显存 / 内存</small><strong>' + fact(memory.capacity, memory.capacityUnit) + (memory.type ? " · " + escapeHtml(memory.type) : "") + '</strong></div><div><small>内存带宽</small><strong>' + fact(memory.bandwidth, memory.bandwidthUnit) + '</strong></div><div><small>Scale-up</small><strong>' + escapeHtml(link.scaleUp || "未公开") + '</strong></div><div><small>互联带宽</small><strong>' + fact(link.perAccelerator, link.unit) + '</strong></div></div>' +
          '<p class="technology-detail-note">' + escapeHtml(profile.compute.notes || "") + '</p><p class="technology-detail-note">' + escapeHtml(link.notes || "") + '</p><p class="technology-detail-note">' + escapeHtml(system.scaleOut || "系统扩展信息未公开") + ' · ' + escapeHtml(system.notes || "") + '</p><div class="technology-source-links">' + sources + '</div><button type="button" class="technology-compare-toggle' + (selectedForCompare ? " selected" : "") + '" data-tech-compare-id="' + escapeHtml(profile.productId) + '" aria-pressed="' + (selectedForCompare ? "true" : "false") + '">' + (selectedForCompare ? "已加入架构对比 ✓" : "加入架构对比 +") + '</button></article>';
      }).join("");
      if (!products.length) html = '<p class="trend-empty">没有匹配的架构档案。</p>';
      var evidence = state.technology.evidenceCoverageDefinitions || {};
      $("#technologyExplorerFootnote").textContent = (state.technology.methodology || "") + " 证据等级：High — " + (evidence.high || "") + "；Medium — " + (evidence.medium || "") + "；Limited — " + (evidence.limited || "") + "。";
    } else if (view === "software") {
      var components = (state.technology.softwareComponents || []).filter(function (item) { return techMatches(item, item.vendor); });
      html = components.map(function (item) {
        return '<article class="technology-card software-card"><div class="technology-card-top"><div><span class="technology-eyebrow">' + escapeHtml(item.vendor) + ' · ' + escapeHtml(item.layer) + '</span><h4>' + escapeHtml(item.name) + '</h4><p>' + escapeHtml(item.version || "版本未披露") + '</p></div><span class="technology-status">' + escapeHtml(technologyStatusLabels[item.status] || item.status) + '</span></div><p class="technology-detail-note">' + escapeHtml(item.role || "") + '</p><div class="technology-source-links"><a href="' + escapeHtml(safeUrl(item.source)) + '" target="_blank" rel="noopener noreferrer">版本 / 技术文档 ↗</a></div></article>';
      }).join("");
      if (!components.length) html = '<p class="trend-empty">没有匹配的软件组件。</p>';
      $("#technologyExplorerFootnote").textContent = "软件栈的成熟度并非单一分数。正式发布、预览分支、社区插件和特定 benchmark 配置必须分开看待；驱动、编译器、框架、kernel 和容器版本需要整体锁定。";
    } else if (view === "models") {
      var models = (state.modelSupport.records || []).filter(function (item) { return techMatches(item, item.vendor); });
      html = models.map(function (item) {
        var product = item.productId && state.productCatalog ? (state.productCatalog.products || []).find(function (p) { return p.id === item.productId; }) : null;
        return '<article class="technology-card model-card"><div class="technology-card-top"><div><span class="technology-eyebrow">' + escapeHtml(item.vendor) + ' · ' + escapeHtml(item.workload) + '</span><h4>' + escapeHtml(item.model) + '</h4><p>' + escapeHtml(product ? product.name : (item.hardware || "硬件范围未注明")) + '</p></div><span class="technology-status">' + escapeHtml(technologyStatusLabels[item.status] || item.status) + '</span></div><div class="model-recipe-grid"><div><small>框架 / Runtime</small><strong>' + escapeHtml(item.framework || "未披露") + '</strong></div><div><small>精度</small><strong>' + escapeHtml(item.precision || "未披露") + '</strong></div><div><small>硬件 / 并行</small><strong>' + escapeHtml(item.hardware || "未披露") + ' · ' + escapeHtml(item.parallelism || "并行策略未披露") + '</strong></div></div><p class="technology-detail-note">' + escapeHtml(item.notes || "") + '</p><div class="technology-source-links"><a href="' + escapeHtml(safeUrl(item.source)) + '" target="_blank" rel="noopener noreferrer">配方 / 原始证据 ↗</a></div></article>';
      }).join("");
      if (!models.length) html = '<p class="trend-empty">没有匹配的模型适配记录。</p>';
      $("#technologyExplorerFootnote").textContent = "状态只代表来源明确支持的范围。MI350P profile 不自动等同于 MI355X；社区插件可用不等于厂商正式认证；框架后端存在也不意味着任意模型均已通过验证。";
    } else {
      var definitions = (state.benchmarks.benchmarkDefinitions || []).filter(function (item) { return techMatches(item, item.owner); });
      var results = (state.benchmarks.results || []).filter(function (item) { return techMatches(item, item.submitter); });
      var definitionHtml = definitions.map(function (item) {
        return '<article class="benchmark-definition"><span class="technology-eyebrow">' + escapeHtml(item.owner) + ' · ' + escapeHtml(item.type) + '</span><h4>' + escapeHtml(item.name) + '</h4><p>' + escapeHtml(item.methodology || "") + '</p><div class="benchmark-metric-tags">' + (item.metrics || []).map(function (metric) { return '<span>' + escapeHtml(metric) + '</span>'; }).join("") + '</div><a href="' + escapeHtml(safeUrl(item.source)) + '" target="_blank" rel="noopener noreferrer">Benchmark 方法与官方结果 ↗</a></article>';
      }).join("");
      var resultRows = results.map(function (item) {
        return '<tr><td><strong>' + escapeHtml(item.system) + '</strong><small>' + escapeHtml(item.submitter + ' · ' + item.acceleratorCount + ' accelerators · ' + item.nodeCount + ' nodes') + '</small></td><td>' + escapeHtml(item.model) + '<small>' + escapeHtml(item.precision || "精度未披露") + ' · ' + escapeHtml(item.dataset) + '</small></td><td class="numeric-cell">' + escapeHtml(item.concurrency.toLocaleString("en-US")) + '</td><td class="numeric-cell">' + escapeHtml(item.systemTps.toLocaleString("en-US")) + '</td><td class="numeric-cell">' + escapeHtml(item.ttftP90ms.toLocaleString("en-US")) + ' ms</td><td class="numeric-cell">' + escapeHtml(item.interactivityTps.toLocaleString("en-US")) + '</td><td class="numeric-cell">' + escapeHtml(item.systemPowerKw.toLocaleString("en-US")) + ' kW<small>' + escapeHtml(item.powerMethod) + '</small></td><td><a href="' + escapeHtml(safeUrl(item.url)) + '" target="_blank" rel="noopener noreferrer">Verified ↗</a><small>' + escapeHtml(item.publishedAt) + '</small></td></tr>';
      }).join("");
      html = '<div class="benchmark-definition-grid">' + (definitionHtml || '<p class="trend-empty">没有匹配的 benchmark 定义。</p>') + '</div>' +
        '<div class="benchmark-results-heading"><h4>公开验证结果 · MLPerf Endpoints v1.0</h4><span>' + results.length + ' 个 operating points</span></div>' +
        (results.length ? '<div class="benchmark-table-scroll"><table class="benchmark-table"><thead><tr><th>系统 / 提交方</th><th>模型 / 数据集</th><th>并发</th><th>System TPS (tok/s)</th><th>TTFT P90</th><th>交互速度<br>tok/s/user</th><th>功耗</th><th>来源</th></tr></thead><tbody>' + resultRows + '</tbody></table></div>' : '<p class="trend-empty">没有匹配的 benchmark 结果。</p>');
      $("#technologyExplorerFootnote").textContent = state.benchmarks.methodology || "";
    }
    content.innerHTML = html;
    renderArchitectureComparison();
  }

  function renderArchitectureComparison() {
    var bar = $("#technologyCompareBar");
    var table = $("#technologyCompareTable");
    var active = state.techView === "architecture";
    var selected = state.comparedArchitectureProfiles.map(function (id) {
      return (state.technology.architectureProfiles || []).find(function (profile) { return profile.productId === id; });
    }).filter(Boolean);
    bar.hidden = !active || selected.length === 0;
    $("#technologyCompareCount").textContent = "已选择 " + selected.length + " / 3 个架构";
    if (!active || selected.length === 0) {
      table.hidden = true;
      table.innerHTML = "";
      return;
    }
    if (selected.length < 2) {
      table.hidden = false;
      table.innerHTML = '<p class="technology-compare-hint">再选择至少一个架构，即可并排比较计算、内存、互联与软件栈。最多选择 3 个。</p>';
      return;
    }
    function getSoftware(profile) {
      return (state.technology.softwareComponents || []).filter(function (item) {
        return (item.productIds || []).indexOf(profile.productId) >= 0;
      }).map(function (item) { return item.name + (item.version ? " (" + item.version + ")" : ""); }).join("、") || "未公开";
    }
    var rows = [
      {label:"架构",value:function (p) { return p.architecture || "未公开"; }},
      {label:"计算引擎",value:function (p) { return (p.compute || {}).engine || "未公开"; }},
      {label:"支持精度",value:function (p) { return ((p.compute || {}).precision || []).join(" / ") || "未公开"; }},
      {label:"内存类型",value:function (p) { return (p.memory || {}).type || "未公开"; }},
      {label:"内存容量",value:function (p) { var m=p.memory||{};return m.capacity==null?"未公开":m.capacity+" "+(m.capacityUnit||""); }},
      {label:"内存带宽",value:function (p) { var m=p.memory||{};return m.bandwidth==null?"未公开":m.bandwidth+" "+(m.bandwidthUnit||""); }},
      {label:"Scale-up",value:function (p) { return (p.interconnect || {}).scaleUp || "未公开"; }},
      {label:"互联带宽（口径）",value:function (p) { var x=p.interconnect||{};return x.perAccelerator==null?"未公开":x.perAccelerator+" "+(x.unit||"")+(x.bandwidthScope?" · "+x.bandwidthScope:""); }},
      {label:"系统扩展",value:function (p) { return (p.system || {}).scaleOut || "未公开"; }},
      {label:"软件栈",value:getSoftware}
    ];
    table.hidden = false;
    table.innerHTML = '<div class="technology-compare-scroll"><table><thead><tr><th>技术维度</th>' + selected.map(function (p) {
      var product=(state.productCatalog.products||[]).find(function (item) { return item.id===p.productId; });
      return '<th>' + escapeHtml(p.vendor + " / " + (product ? product.name : p.productId)) + '</th>';
    }).join("") + '</tr></thead><tbody>' + rows.map(function (row) {
      return '<tr><th>' + escapeHtml(row.label) + '</th>' + selected.map(function (p) { return '<td>' + escapeHtml(row.value(p)) + '</td>'; }).join("") + '</tr>';
    }).join("") + '</tbody></table></div><p class="technology-compare-hint">只并列展示来源公开的规格，不生成综合得分或排名。不同芯片形态、内存层级、互联拓扑和软件版本不应被简化成单一数值优劣。</p>';
  }

  function toggleArchitectureCompare(productId) {
    var index = state.comparedArchitectureProfiles.indexOf(productId);
    if (index >= 0) state.comparedArchitectureProfiles.splice(index,1);
    else if (state.comparedArchitectureProfiles.length < 3) state.comparedArchitectureProfiles.push(productId);
    else {
      $("#technologyCompareCount").textContent = "最多选择 3 个架构";
      return;
    }
    renderTechnologyExplorer();
  }


  var evidenceTypeLabels = {
    product_spec:"产品规格声明", product:"产品资料", architecture_profile:"架构与系统",
    software_component:"软件组件", model_support:"模型适配",
    benchmark_definition:"Benchmark 定义", benchmark_result:"Benchmark 结果", news_story:"日报新闻"
  };
  var evidenceStatusLabels = {
    unverified:"尚未核验", verified:"已核验", needs_review:"需要复核", retired:"已退役"
  };
  var evidenceClaimLabels = {
    vendor_spec:"厂商规格", vendor_peak:"厂商理论峰值", vendor_claim:"厂商能力声明",
    company_disclosure:"公司公告披露", independent_benchmark:"独立基准结果"
  };

  function buildEvidenceRows(registry, products, technology, modelSupport, benchmarks) {
    var productById = new Map((products.products || []).map(function (item) { return [item.id, item]; }));
    var profileById = new Map((technology.architectureProfiles || []).map(function (item) { return [item.productId, item]; }));
    var softwareById = new Map((technology.softwareComponents || []).map(function (item) { return [item.id, item]; }));
    var modelById = new Map((modelSupport.records || []).map(function (item) { return [item.id, item]; }));
    var definitionById = new Map((benchmarks.benchmarkDefinitions || []).map(function (item) { return [item.id, item]; }));
    var resultById = new Map((benchmarks.results || []).map(function (item) { return [item.id, item]; }));
    var rows = [];
    (registry.sources || []).forEach(function (source) {
      (source.references || []).forEach(function (ref) {
        var type = ref.type;
        var row = {
          id: source.id + "|" + type + "|" + ref.recordId + "|" + ref.field,
          sourceId: source.id, url: source.url, publisher: source.publisher,
          sourceClass: source.sourceClass, verificationStatus: source.verificationStatus,
          lastVerifiedAt: source.lastVerifiedAt, nextReviewAt: source.nextReviewAt,
          reviewIntervalDays: source.reviewIntervalDays, type: type,
          typeLabel: evidenceTypeLabels[type] || type, recordId: ref.recordId,
          field: ref.field, title: ref.label || ref.recordId, claim: ref.label || "",
          context: "", targetHref: "#technologyExplorerSection"
        };
        if (type === "product_spec") {
          var product = productById.get(ref.recordId);
          var specKey = String(ref.field || "").replace(/^specs\./, "");
          var spec = product && (product.specs || []).find(function (item) { return item.key === specKey; });
          if (product && spec) {
            row.title = product.name + " · " + spec.label;
            row.claim = String(spec.value) + (spec.unit ? " " + spec.unit : "");
            row.context = [
              evidenceClaimLabels[spec.claimType] || spec.claimType,
              spec.scope, spec.precision
            ].filter(Boolean).join(" · ");
          }
          row.targetHref = "#productExplorerSection";
        } else if (type === "product") {
          var productRecord = productById.get(ref.recordId);
          if (productRecord) {
            row.title = productRecord.name + " · 产品资料";
            row.claim = productRecord.statusNote || (productRecord.architecture || "产品资料来源");
            row.context = [productRecord.vendor, productRecord.productType, productRecord.status].filter(Boolean).join(" · ");
          }
          row.targetHref = "#productExplorerSection";
        } else if (type === "architecture_profile") {
          var profile = profileById.get(ref.recordId);
          var architectureProduct = productById.get(ref.recordId);
          if (profile) {
            row.title = (architectureProduct ? architectureProduct.name : profile.vendor) + " · 架构档案";
            row.claim = profile.architecture || ref.label || "架构档案来源";
            row.context = [
              profile.evidenceCoverage ? profile.evidenceCoverage + " evidence" : "",
              profile.compute && profile.compute.engine,
              profile.compute && (profile.compute.precision || []).join("/")
            ].filter(Boolean).join(" · ");
          }
          row.targetHref = "#technologyExplorerSection";
        } else if (type === "software_component") {
          var component = softwareById.get(ref.recordId);
          if (component) {
            row.title = component.name;
            row.claim = component.role || "软件组件来源";
            row.context = [component.vendor, component.layer, component.version, technologyStatusLabels[component.status] || component.status].filter(Boolean).join(" · ");
          }
          row.targetHref = "#technologyExplorerSection";
        } else if (type === "model_support") {
          var model = modelById.get(ref.recordId);
          if (model) {
            row.title = model.model + " · 模型适配";
            row.claim = (technologyStatusLabels[model.status] || model.status) + " · " + (model.workload || "");
            row.context = [model.vendor, model.hardware, model.framework, model.precision].filter(Boolean).join(" · ");
          }
          row.targetHref = "#technologyExplorerSection";
        } else if (type === "benchmark_definition") {
          var definition = definitionById.get(ref.recordId);
          if (definition) {
            row.title = definition.name;
            row.claim = definition.methodology || "Benchmark 方法定义来源";
            row.context = [definition.owner, definition.type, definition.status].filter(Boolean).join(" · ");
          }
          row.targetHref = "#technologyExplorerSection";
        } else if (type === "benchmark_result") {
          var result = resultById.get(ref.recordId);
          if (result) {
            row.title = result.system + " · " + result.model;
            row.claim = "System TPS " + Number(result.systemTps).toLocaleString("en-US") +
              " tok/s · TTFT P90 " + Number(result.ttftP90ms).toLocaleString("en-US") + " ms";
            row.context = [
              result.submitter, result.acceleratorCount + " accelerators", result.nodeCount + " nodes",
              "Concurrency " + result.concurrency, "Interactivity " + result.interactivityTps + " tok/s/user",
              result.systemPowerKw + " kW", result.publishedAt
            ].filter(Boolean).join(" · ");
          }
          row.targetHref = "#technologyExplorerSection";
        } else if (type === "news_story") {
          row.title = ref.label || "日报新闻";
          row.claim = "正式收录新闻的来源引用";
          row.context = "日报记录 " + ref.recordId;
          row.targetHref = "#storiesGrid";
        }
        rows.push(row);
      });
    });
    var statusOrder = {unverified:0, needs_review:1, verified:2, retired:3};
    rows.sort(function (a, b) {
      var statusDiff = (statusOrder[a.verificationStatus] == null ? 4 : statusOrder[a.verificationStatus]) -
        (statusOrder[b.verificationStatus] == null ? 4 : statusOrder[b.verificationStatus]);
      if (statusDiff) return statusDiff;
      return a.title.localeCompare(b.title, "zh-CN");
    });
    return rows;
  }

  function renderEvidenceExplorer() {
    var registry = state.evidenceRegistry;
    if (!registry) return;
    var sources = registry.sources || [];
    var statusCounts = sources.reduce(function (counts, source) {
      counts[source.verificationStatus] = (counts[source.verificationStatus] || 0) + 1;
      return counts;
    }, {});
    $("#evidenceSourceCount").textContent = String(sources.length);
    $("#evidenceReferenceCount").textContent = String(state.evidenceRows.length);
    $("#evidenceVerifiedCount").textContent = String(statusCounts.verified || 0);
    $("#evidencePendingCount").textContent = String((statusCounts.unverified || 0) + (statusCounts.needs_review || 0));
    $("#evidenceExplorerSummary").textContent = "登记更新至 " + (registry.asOf || "—");
    var query = state.evidenceQuery.toLocaleLowerCase();
    var rows = state.evidenceRows.filter(function (row) {
      var typeMatch = state.evidenceType === "all" || row.type === state.evidenceType;
      var statusMatch = state.evidenceStatus === "all" || row.verificationStatus === state.evidenceStatus;
      var text = [row.title, row.claim, row.context, row.publisher, row.url, row.recordId, row.sourceId, row.field].join(" ").toLocaleLowerCase();
      return typeMatch && statusMatch && (!query || text.indexOf(query) >= 0);
    });
    $("#evidenceResultsCount").textContent = "显示 " + rows.length + " / " + state.evidenceRows.length + " 条证据关联";
    var container = $("#evidenceExplorerContent");
    if (!rows.length) {
      container.innerHTML = '<p class="trend-empty">没有匹配的证据记录。请调整关键词或筛选条件。</p>';
      return;
    }
    container.innerHTML = rows.map(function (row) {
      var status = row.verificationStatus || "unverified";
      var verifiedText = row.lastVerifiedAt ? "最后核验 " + row.lastVerifiedAt :
        (status === "unverified" ? "尚无内容核验记录" : "未提供核验日期");
      var reviewText = row.nextReviewAt ? " · 下次复核 " + row.nextReviewAt :
        (status === "verified" ? " · 按 " + row.reviewIntervalDays + " 天周期复核" : "");
      return '<article class="evidence-card">' +
        '<div class="evidence-card-top"><span class="evidence-kind">' + escapeHtml(row.typeLabel) + '</span>' +
        '<span class="evidence-status evidence-status-' + escapeHtml(status) + '">' + escapeHtml(evidenceStatusLabels[status] || status) + '</span></div>' +
        '<h4>' + escapeHtml(row.title) + '</h4>' +
        '<p class="evidence-claim">' + escapeHtml(row.claim || "该记录关联的公开来源") + '</p>' +
        (row.context ? '<p class="evidence-context">' + escapeHtml(row.context) + '</p>' : '') +
        '<div class="evidence-source-meta"><span>' + escapeHtml(row.publisher) + '</span><span>' + escapeHtml(row.sourceId) + '</span></div>' +
        '<div class="evidence-review-meta">' + escapeHtml(verifiedText + reviewText) + '</div>' +
        '<div class="evidence-card-actions"><a href="' + escapeHtml(row.targetHref) + '">查看关联数据 ↗</a>' +
        '<a href="' + escapeHtml(safeUrl(row.url)) + '" target="_blank" rel="noopener noreferrer">打开原始来源 ↗</a></div>' +
        '<details class="evidence-reference-details"><summary>引用位置与来源信息</summary><p>数据记录：' + escapeHtml(row.recordId) + '</p><p>字段：' + escapeHtml(row.field) + '</p><p>来源类别：' + escapeHtml(row.sourceClass || "未分类") + '</p><p class="evidence-url">' + escapeHtml(row.url) + '</p></details>' +
        '</article>';
    }).join("");
  }

  async function loadEvidenceExplorer() {
    var container = $("#evidenceExplorerContent");
    try {
      var responses = await Promise.all([
        fetch("data/source-registry.json", {cache:"no-store"}),
        fetch("data/products.json", {cache:"no-store"}),
        fetch("data/technology.json", {cache:"no-store"}),
        fetch("data/model-support.json", {cache:"no-store"}),
        fetch("data/benchmarks.json", {cache:"no-store"})
      ]);
      for (var i = 0; i < responses.length; i++) {
        if (!responses[i].ok) throw new Error("证据数据读取失败（" + responses[i].status + "）");
      }
      var data = await Promise.all(responses.map(function (response) { return response.json(); }));
      state.evidenceRegistry = data[0];
      state.evidenceRows = buildEvidenceRows(data[0], data[1], data[2], data[3], data[4]);
      renderEvidenceExplorer();
    } catch (error) {
      container.innerHTML = '<p class="trend-empty">证据登记暂不可用：' + escapeHtml(error.message || "请稍后重试") + '</p>';
      $("#evidenceExplorerSummary").textContent = "证据登记暂不可用";
    }
  }

  function renderEditionNavigation() {
    var editions = state.index.editions || [];
    var current = editions.findIndex(function (item) { return item.date === state.edition.date; });
    var newer = current > 0 ? editions[current - 1] : null;
    var older = current >= 0 && current < editions.length - 1 ? editions[current + 1] : null;
    function setLink(selector, entry, label) {
      var node = $(selector);
      if (!entry) {
        node.href = "#";
        node.textContent = label;
        node.setAttribute("aria-disabled", "true");
        node.setAttribute("tabindex", "-1");
        node.classList.add("disabled");
      } else {
        node.href = "?date=" + encodeURIComponent(entry.date);
        node.textContent = label + " · " + entry.date;
        node.removeAttribute("aria-disabled");
        node.removeAttribute("tabindex");
        node.classList.remove("disabled");
      }
    }
    setLink("#newerEdition", newer, "← 更新一期");
    setLink("#olderEdition", older, "更早一期 →");
  }

  function renderEdition() {
    var edition = state.edition;
    document.title = "AI Chip Daily News · " + edition.date;
    setText("#latestDate", state.index.latest);
    setText("#latestWindow", edition.date === state.index.latest ? (edition.window || "过去 24 小时") : "正在浏览历史简报");
    setText("#editionTitle", edition.title || "AI 芯片每日简报");
    setText("#editionSubtitle", edition.subtitle || "面向 AI 芯片与系统架构研发");
    setText("#editionDate", formatDate(edition.date));
    var windowEnd = String(edition.window || "").match(/[—–]\s*(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})/);
    var timeZoneLabel = edition.timezone === "Asia/Shanghai" ? "北京时间" : (edition.timezone || "");
    setText("#mobileEditionTime", windowEnd
      ? "更新于 " + windowEnd[1] + " " + windowEnd[2] + (timeZoneLabel ? " · " + timeZoneLabel : "")
      : "更新于 " + edition.date + (timeZoneLabel ? " · " + timeZoneLabel : ""));
    setText("#editionWindow", "观察窗口：" + (edition.window || "过去 24 小时") + (edition.timezone ? " · " + edition.timezone : ""));
    $("#executiveSummary").querySelector("p").textContent = edition.executiveSummary || "本期暂无编辑摘要。";
    setText("#storyCount", (edition.stories || []).length);
    setText("#highConfidenceCount", (edition.stories || []).filter(function (story) { return story.confidence === "high"; }).length);
    setText("#signalCount", (edition.signals || []).length);
    if (edition.editorialNote) { $("#editionWindow").textContent += " · " + edition.editorialNote; }
    if (edition.researchNote) {
      $("#researchNote").hidden = false;
      setText("#researchNoteText", edition.researchNote);
    } else {
      $("#researchNote").hidden = true;
    }
    state.category = "all";
    state.query = "";
    $("#newsSearch").value = "";
    renderCategoryOptions();
    renderManagementBrief();
    renderStories();
    renderSignals();
    setReadingView("management");
    renderArchive();
    renderEditionNavigation();
    renderTrendRadar();
  }

  function getRequestedDate(index) {
    var params = new URLSearchParams(window.location.search);
    var requested = params.get("date");
    var available = (index.editions || []).some(function (item) { return item.date === requested; });
    return available ? requested : index.latest;
  }

  async function load() {
    renderProductExplorer();
    loadTechnologyExplorer();
    loadEvidenceExplorer();
    try {
      var response = await fetch("data/index.json", { cache: "no-store" });
      if (!response.ok) throw new Error("无法读取日报索引（" + response.status + "）");
      state.index = await response.json();
      var date = getRequestedDate(state.index);
      var entry = (state.index.editions || []).find(function (item) { return item.date === date; });
      if (!entry) throw new Error("还没有发布日报。");
      var editionResponse = await fetch(entry.path, { cache: "no-store" });
      if (!editionResponse.ok) throw new Error("无法读取 " + date + " 的日报数据。");
      state.edition = await editionResponse.json();
      renderEdition();
    } catch (error) {
      setText("#editionTitle", "日报暂时无法载入");
      setText("#editionSubtitle", error.message || "请稍后刷新页面。");
      $("#executiveSummary").querySelector("p").textContent = "请检查数据文件与 GitHub Pages 部署状态。";
      $("#storiesGrid").innerHTML = "";
      $("#emptyState").hidden = true;
      renderArchiveError();
    }
  }

  function renderArchiveError() {
    $("#archiveList").innerHTML = '<p class="archive-empty">历史档案暂不可用。</p>';
  }

  $("#managementViewButton").addEventListener("click", function () { setReadingView("management"); });
  $("#technicalViewButton").addEventListener("click", function () { setReadingView("technical"); });

  $("#archiveSearch").addEventListener("input", function () {
    if (state.index) renderArchive();
  });
  $("#newsSearch").addEventListener("input", function (event) {
    state.query = event.target.value.trim();
    if (state.edition) renderStories();
  });
  $("#categoryFilter").addEventListener("change", function (event) {
    state.category = event.target.value;
    if (state.edition) renderStories();
  });

  $("#productSearch").addEventListener("input", function (event) {
    state.productQuery = event.target.value.trim();
    renderProductCards();
  });
  $("#productVendorFilter").addEventListener("change", function (event) {
    state.productVendor = event.target.value;
    renderProductCards();
  });
  $("#productTypeFilter").addEventListener("change", function (event) {
    state.productType = event.target.value;
    renderProductCards();
  });
  $("#productGrid").addEventListener("click", function (event) {
    var button = event.target.closest("[data-product-id]");
    if (button) toggleProductCompare(button.getAttribute("data-product-id"));
  });
  $("#clearProductCompare").addEventListener("click", function () {
    state.comparedProducts = [];
    renderProductCards();
  });

  $("#technologySearch").addEventListener("input", function (event) {
    state.techQuery = event.target.value.trim();
    renderTechnologyExplorer();
  });
  $("#technologyVendorFilter").addEventListener("change", function (event) {
    state.techVendor = event.target.value;
    renderTechnologyExplorer();
  });
  $("#technologyExplorerSection").addEventListener("click", function (event) {
    var compareButton = event.target.closest("[data-tech-compare-id]");
    if (compareButton) {
      toggleArchitectureCompare(compareButton.getAttribute("data-tech-compare-id"));
      return;
    }
    var button = event.target.closest("[data-tech-view]");
    if (!button) return;
    state.techView = button.getAttribute("data-tech-view");
    $("#technologyExplorerSection").querySelectorAll("[data-tech-view]").forEach(function (tab) {
      var active = tab === button;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-pressed", active ? "true" : "false");
    });
    renderTechnologyExplorer();
  });

  $("#evidenceSearch").addEventListener("input", function (event) {
    state.evidenceQuery = event.target.value.trim();
    renderEvidenceExplorer();
  });
  $("#evidenceTypeFilter").addEventListener("change", function (event) {
    state.evidenceType = event.target.value;
    renderEvidenceExplorer();
  });
  $("#evidenceStatusFilter").addEventListener("change", function (event) {
    state.evidenceStatus = event.target.value;
    renderEvidenceExplorer();
  });

  $("#clearTechnologyCompare").addEventListener("click", function () {
    state.comparedArchitectureProfiles = [];
    renderTechnologyExplorer();
  });

  $("#companyCoverageSearch").addEventListener("input", function (event) {
    state.companyQuery = event.target.value;
    renderCompanyCoverage();
  });
  $("#companyCoverageSegment").addEventListener("change", function (event) {
    state.companySegment = event.target.value;
    renderCompanyCoverage();
  });

  load();
})();