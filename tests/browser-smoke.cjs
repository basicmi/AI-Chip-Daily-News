"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const port = Number(process.env.PORT || 4173);
const baseUrl = "http://127.0.0.1:" + port;
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForServer(child) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (child.exitCode !== null) throw new Error("Static preview server exited before becoming ready.");
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch (_) {
      // The server is still starting.
    }
    await delay(250);
  }
  throw new Error("Static preview server did not become ready.");
}

async function main() {
  const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], {
    cwd: root,
    stdio: "ignore"
  });
  let browser;
  let page;
  const pageErrors = [];
  const failedLocalResponses = [];
  try {
    await waitForServer(server);
    browser = await chromium.launch({ headless: true });
    page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    page.on("pageerror", (error) => pageErrors.push(error.message));
    page.on("response", (response) => {
      if (response.url().startsWith(baseUrl) && response.status() >= 400) {
        failedLocalResponses.push(response.status() + " " + response.url());
      }
    });

    await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => {
      const latest = document.querySelector("#latestDate");
      const products = document.querySelector("#productExplorerSummary");
      const technology = document.querySelector("#technologyExplorerSummary");
      const evidence = document.querySelector("#evidenceExplorerSummary");
      return latest && latest.textContent.trim() !== "—" &&
        products && products.textContent.includes("款产品") &&
        technology && technology.textContent.includes("架构档案") &&
        evidence && evidence.textContent.includes("登记更新至") &&
        document.querySelector("#evidenceExplorerContent .evidence-card");
    }, { timeout: 30000 });

    const index = await page.evaluate(async () => (await fetch("data/index.json")).json());
    const productData = await page.evaluate(async () => (await fetch("data/products.json")).json());
    const technologyData = await page.evaluate(async () => (await fetch("data/technology.json")).json());
    const companyData = await page.evaluate(async () => (await fetch("data/companies.json")).json());
    const sourceRegistry = await page.evaluate(async () => (await fetch("data/source-registry.json")).json());
    assert.ok(index.editions.length > 0, "Archive index should contain at least one edition.");
    assert.ok(productData.products.length >= 2, "At least two products are needed for comparison.");
    assert.ok(technologyData.architectureProfiles.length >= 2, "At least two architecture profiles are needed for comparison.");

    // Desktop keeps the editorial masthead; phone and tablet-width webviews use a compact reading header.
    assert.equal(await page.locator(".masthead").isVisible(), true,
      "Desktop should retain the full masthead.");
    await page.setViewportSize({ width: 914, height: 1180 });
    assert.equal(await page.locator(".masthead").isVisible(), false,
      "Compact reading layout must activate for wide mobile/tablet webviews.");
    assert.equal(await page.locator(".overview").isVisible(), false,
      "Compact reading layout must hide low-priority counters.");
    assert.equal(await page.locator("#editionTitle").isVisible(), true,
      "The edition title must remain visible in compact reading layout.");
    assert.equal(await page.locator("#mobileEditionTime").isVisible(), true,
      "The update timestamp must appear below the edition title.");
    assert.equal(await page.locator("#editionSubtitle").isVisible(), false,
      "The compact layout must hide the secondary subtitle.");
    assert.equal(await page.locator("#editionNav").isVisible(), false,
      "The compact layout must hide previous/next edition controls.");
    assert.equal(await page.locator(".content-layout").evaluate(el => getComputedStyle(el).flexDirection), "column",
      "The compact layout must stack the archive below the daily edition.");
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.locator(".masthead").isVisible(), false,
      "Phone layout must also hide the duplicate masthead.");
    const summaries = page.locator("#storiesGrid .story-summary");
    if (await summaries.count() > 0) {
      assert.ok(parseFloat(await summaries.first().evaluate(el => getComputedStyle(el).fontSize)) <= 14.1,
        "Ordinary news summary text should remain compact on phones.");
    }

    // Editorial reading modes and the current-edition empty/non-empty state.
    await page.locator("#managementViewButton").click();
    assert.equal(await page.locator("#managementViewButton").getAttribute("aria-pressed"), "true");
    const latestEdition = index.editions.find(item => item.date === index.latest);
    if (latestEdition && latestEdition.signalCount > 0) {
      assert.equal(await page.locator("#signalsSection").isVisible(), true,
        "Follow-up signals must remain visible in the default management reading mode.");
    }
    const dailyBeforeTools = await page.evaluate(() => {
      const order = ["storiesGrid", "signalsSection", "researchNote", "researchTools", "companyCoverageSection", "productExplorerSection"];
      return order.map(id => document.getElementById(id)).map(node => node ? node.getBoundingClientRect().top : -1);
    });
    assert.ok(dailyBeforeTools[0] < dailyBeforeTools[3] && dailyBeforeTools[1] < dailyBeforeTools[3],
      "Daily stories and watchlist must appear before research tools.");
    assert.ok(dailyBeforeTools[3] < dailyBeforeTools[4] && dailyBeforeTools[4] < dailyBeforeTools[5],
      "Company coverage and accelerator database must live inside the lower research tools area.");
    await page.locator("#technicalViewButton").click();
    assert.equal(await page.locator("#technicalViewButton").getAttribute("aria-pressed"), "true");
    const storyCount = await page.locator("#storiesGrid .story-card").count();
    if (storyCount > 0) {
      const visualCount = await page.locator("#storiesGrid .story-card .story-visual").count();
      const textOnlyCount = await page.locator("#storiesGrid .story-card.text-only").count();
      assert.equal(visualCount, storyCount, "Every formal story should have a direct image or a local topic illustration.");
      assert.equal(textOnlyCount, 0, "Formal stories should not silently fall back to text-only cards.");
      const title = await page.locator("#storiesGrid .story-card h4").first().textContent();
      await page.locator("#newsSearch").fill(title.trim());
      assert.ok(await page.locator("#storiesGrid .story-card").count() >= 1, "News search should find its selected story.");
    } else {
      assert.equal(await page.locator("#emptyState").isVisible(), true, "An edition with no stories should show the editorial empty state.");
      assert.match(await page.locator("#emptyState").textContent(), /本期暂无正式收录新闻/);
      if (latestEdition && latestEdition.signalCount > 0) {
        assert.match(await page.locator("#emptyState").textContent(), /下方列出值得继续关注的线索/);
      }
    }
    await page.locator("#newsSearch").fill("");
    await page.locator("#categoryFilter").selectOption("all");

    // Archive search must filter and recover cleanly.
    await page.locator("#archiveSearch").fill(index.latest);
    assert.ok(await page.locator("#archiveList .archive-link").count() >= 1, "Archive search should find the latest edition.");
    await page.locator("#archiveSearch").fill("no-such-edition-should-exist");
    assert.match(await page.locator("#archiveList").textContent(), /没有匹配/);
    await page.locator("#archiveSearch").fill("");

    // Company coverage search and segment filter.
    await page.waitForFunction(() => document.querySelector("#companyCoverageSummary")?.textContent.includes("家有正式报道"));
    assert.ok(companyData.companies.length > 0, "Company registry should not be empty.");
    const companyName = companyData.companies[0].name;
    await page.locator("#companyCoverageSearch").fill(companyName);
    assert.ok((await page.locator("#companyCoverageGrid").textContent()).includes(companyName), "Company search should find a registered company.");
    await page.locator("#companyCoverageSearch").fill("");
    const companySegment = await page.locator("#companyCoverageSegment option:nth-child(2)").getAttribute("value");
    if (companySegment) {
      await page.locator("#companyCoverageSegment").selectOption(companySegment);
      assert.ok((await page.locator("#companyCoverageGrid").textContent()).length > 0, "Company segment filter should render results.");
      await page.locator("#companyCoverageSegment").selectOption("all");
    }

    // Product search, vendor/type filters and two-item comparison.
    const firstProduct = productData.products[0];
    await page.locator("#productSearch").fill(firstProduct.name);
    assert.ok(await page.locator("#productGrid .product-card").count() >= 1, "Product search should find the selected product.");
    await page.locator("#productSearch").fill("");
    const productVendor = await page.locator("#productVendorFilter option:nth-child(2)").getAttribute("value");
    if (productVendor) {
      await page.locator("#productVendorFilter").selectOption(productVendor);
      const visibleVendors = await page.locator("#productGrid .product-vendor").allTextContents();
      assert.ok(visibleVendors.length > 0 && visibleVendors.every((value) => value.startsWith(productVendor)), "Product vendor filter should constrain all visible cards.");
      await page.locator("#productVendorFilter").selectOption("all");
    }
    const productType = await page.locator("#productTypeFilter option:nth-child(2)").getAttribute("value");
    if (productType) {
      await page.locator("#productTypeFilter").selectOption(productType);
      assert.ok(await page.locator("#productGrid .product-card").count() > 0, "Product type filter should return matching products.");
      await page.locator("#productTypeFilter").selectOption("all");
    }
    for (const product of productData.products.slice(0, 2)) {
      await page.locator('[data-product-id="' + product.id + '"]').click();
    }
    assert.equal(await page.locator("#productCompareBar").isVisible(), true, "Product comparison bar should appear.");
    assert.equal(await page.locator("#productCompareTable table").count(), 1, "Two products should produce a comparison table.");
    await page.locator("#clearProductCompare").click();
    assert.equal(await page.locator("#productCompareBar").isVisible(), false, "Clearing product comparison should hide the bar.");

    // Architecture search, vendor filtering, comparison and all technology tabs.
    await page.locator('[data-tech-view="architecture"]').click();
    assert.ok(await page.locator("#technologyExplorerContent .technology-card").count() >= 2, "Architecture view should render profiles.");
    const techVendor = await page.locator("#technologyVendorFilter option:nth-child(2)").getAttribute("value");
    if (techVendor) {
      await page.locator("#technologyVendorFilter").selectOption(techVendor);
      assert.ok(await page.locator("#technologyExplorerContent .technology-card").count() >= 1, "Technology vendor filter should return matching profiles.");
      await page.locator("#technologyVendorFilter").selectOption("all");
    }
    for (const profile of technologyData.architectureProfiles.slice(0, 2)) {
      await page.locator('[data-tech-compare-id="' + profile.productId + '"]').click();
    }
    assert.equal(await page.locator("#technologyCompareBar").isVisible(), true, "Architecture comparison bar should appear.");
    assert.equal(await page.locator("#technologyCompareTable table").count(), 1, "Two architectures should produce a comparison table.");
    await page.locator("#clearTechnologyCompare").click();
    assert.equal(await page.locator("#technologyCompareBar").isVisible(), false, "Clearing architecture comparison should hide the bar.");

    for (const view of ["software", "models", "benchmarks"]) {
      await page.locator('[data-tech-view="' + view + '"]').click();
      if (view === "benchmarks") {
        assert.ok(await page.locator("#technologyExplorerContent .benchmark-definition").count() > 0, "Benchmark definitions should render.");
        assert.ok(await page.locator("#technologyExplorerContent .benchmark-table tbody tr").count() > 0, "Benchmark result rows should render.");
      } else {
        assert.ok(await page.locator("#technologyExplorerContent .technology-card").count() > 0, view + " view should render records.");
      }
    }
    await page.locator('[data-tech-view="models"]').click();
    const modelTitle = (await page.locator("#technologyExplorerContent .model-card h4").first().textContent()).trim();
    await page.locator("#technologySearch").fill(modelTitle);
    assert.ok(await page.locator("#technologyExplorerContent .model-card").count() >= 1, "Technology search should find the selected model record.");
    await page.locator("#technologySearch").fill("");
    await page.locator('[data-tech-view="architecture"]').click();

    // Evidence registry, source-health counts, claim traceability and filters.
    assert.equal(Number(await page.locator("#evidenceSourceCount").textContent()), sourceRegistry.sources.length,
      "Evidence dashboard should show the deduplicated source count.");
    const expectedReferenceCount = sourceRegistry.sources.reduce((total, source) => total + source.references.length, 0);
    assert.equal(Number(await page.locator("#evidenceReferenceCount").textContent()), expectedReferenceCount,
      "Evidence dashboard should show all source-to-record references.");
    assert.ok(await page.locator("#evidenceExplorerContent .evidence-card").count() > 0,
      "Evidence explorer should render source references.");
    const firstSpecSource = sourceRegistry.sources.find((source) => source.references.some((ref) => ref.type === "product_spec"));
    assert.ok(firstSpecSource, "Source registry should contain product-spec evidence.");
    const firstSpecRef = firstSpecSource.references.find((ref) => ref.type === "product_spec");
    await page.locator("#evidenceTypeFilter").selectOption("product_spec");
    assert.ok(await page.locator("#evidenceExplorerContent .evidence-card").count() > 0,
      "Product-spec filter should return claim records.");
    await page.locator("#evidenceSearch").fill(firstSpecRef.label.split(" — ").pop());
    assert.ok((await page.locator("#evidenceExplorerContent").textContent()).includes(firstSpecRef.label.split(" — ").pop()),
      "Evidence search should find a named product specification.");
    await page.locator("#evidenceSearch").fill("");
    await page.locator("#evidenceStatusFilter").selectOption("unverified");
    assert.ok(await page.locator("#evidenceExplorerContent .evidence-status-unverified").count() > 0,
      "Unverified filter should show the explicit unverified status.");
    await page.locator("#evidenceTypeFilter").selectOption("benchmark_result");
    assert.ok(await page.locator("#evidenceExplorerContent .evidence-card").count() > 0,
      "Benchmark-result filter should return source-backed results.");
    await page.locator("#evidenceTypeFilter").selectOption("all");
    await page.locator("#evidenceStatusFilter").selectOption("all");
    await page.locator("#evidenceSearch").fill("");

    // Return to management mode before checking its visibility after the earlier technical-view tests.
    await page.locator("#managementViewButton").click();
    assert.equal(await page.locator("#managementViewButton").getAttribute("aria-pressed"), "true",
      "Management reading mode should be active before checking the executive brief.");
    // Executive brief is a prominent, readable first-page element.
    assert.equal(await page.locator("#managementBrief").isVisible(), true,
      "Management brief should be visible in management reading mode.");
    const briefStyle = await page.locator("#managementBrief").evaluate(el => {
      const style = getComputedStyle(el);
      const headline = el.querySelector("#managementBriefHeadline strong");
      return {
        topRule: parseFloat(style.borderTopWidth),
        leftRule: parseFloat(style.borderLeftWidth),
        topRuleStyle: style.borderTopStyle,
        shadow: style.boxShadow,
        headlineSize: parseFloat(getComputedStyle(headline).fontSize),
        headlineText: headline.textContent.trim()
      };
    });
    assert.ok(briefStyle.topRule >= 1 && briefStyle.topRule <= 3 && briefStyle.topRuleStyle === "solid",
      "Executive brief V2 needs a restrained top rule.");
    assert.equal(briefStyle.leftRule, 0, "Executive brief V2 must not restore the old heavy left edge.");
    assert.equal(briefStyle.shadow, "none", "Executive brief V2 should not use a dashboard shadow.");
    assert.ok(briefStyle.headlineText.length > 0 && briefStyle.headlineSize >= 16,
      "The actual key judgment must be nonempty and readable.");
    // News cards never reserve a blank visual area; local illustrations must load.
    await page.setViewportSize({ width: 390, height: 844 });
    assert.equal(await page.locator(".masthead").isVisible(), false,
      "Mobile report should not repeat the page title in the masthead.");
    assert.equal(await page.locator(".overview").isVisible(), false,
      "Mobile report should hide low-priority edition counters.");
    assert.equal(await page.locator("#editionTitle").isVisible(), true,
      "Mobile report title should remain visible.");
    assert.equal(await page.locator("#mobileEditionTime").isVisible(), true,
      "Mobile report should show a concise update time below the title.");
    assert.equal(await page.locator("#editionSubtitle").isVisible(), false,
      "Mobile report should skip the secondary subtitle.");
    assert.equal(await page.locator("#editionNav").isVisible(), false,
      "Mobile report should prioritize current content over edition navigation.");
    assert.equal(await page.locator("#managementViewButton").evaluate(el => getComputedStyle(el.parentElement).position), "static",
      "Mobile reading switch must not cover news headings while scrolling.");
    assert.equal(await page.locator("#managementBrief").isVisible(), true,
      "Executive brief must remain visible in mobile management mode.");
    const mobileBrief = await page.evaluate(() => ({
      listDisplay: getComputedStyle(document.querySelector("#managementBriefGrid")).display,
      rowCount: document.querySelectorAll("#managementBriefGrid .management-brief-row").length,
      oldCardCount: document.querySelectorAll("#managementBriefGrid .management-brief-card").length,
      verdictSize: parseFloat(getComputedStyle(document.querySelector("#managementBriefGrid .management-verdict")).fontSize),
      verdictWeight: parseInt(getComputedStyle(document.querySelector("#managementBriefGrid .management-verdict")).fontWeight, 10),
      headlineSize: parseFloat(getComputedStyle(document.querySelector("#managementBriefHeadline strong")).fontSize),
      rowBackground: getComputedStyle(document.querySelector("#managementBriefGrid .management-brief-row")).backgroundColor
    }));
    assert.equal(mobileBrief.listDisplay, "block", "Management dimensions should render as an editorial list, not dashboard tiles.");
    assert.ok(mobileBrief.rowCount >= 3, "Management editorial list should include the available dimensions.");
    assert.equal(mobileBrief.oldCardCount, 0, "Legacy large management cards should no longer render.");
    assert.equal(mobileBrief.rowBackground, "rgba(0, 0, 0, 0)", "Editorial rows should not restore individual card backgrounds.");
    assert.ok(mobileBrief.verdictSize >= 14.5, "Management verdict text should remain comfortably readable on phones.");
    assert.ok(mobileBrief.verdictWeight >= 500, "Management verdict text should retain clear emphasis.");
    assert.ok(mobileBrief.headlineSize >= 16, "Executive headline should remain prominent on phones.");
    assert.equal(await page.locator("#storiesGrid .placeholder-mark").count(), 0,
      "News cards must not use blank AI/CHIP placeholders.");
    for (const img of await page.locator("#storiesGrid .editorial-illustration img").all()) {
      await img.scrollIntoViewIfNeeded();
      await img.evaluate(el => el.decode());
      assert.ok(await img.evaluate(el => el.naturalWidth > 0), "Local illustration must load.");
    }
    assert.equal(await page.locator("#storiesGrid .text-only .story-visual").count(), 0,
      "Text-only cards must not reserve image space.");

    // Mobile layout: no page-level horizontal overflow at common phone widths.
    for (const width of [390, 360, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(100);
      const dimensions = await page.evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth
      }));
      assert.ok(dimensions.document <= dimensions.viewport + 1 && dimensions.body <= dimensions.viewport + 1,
        "Unexpected page-level horizontal overflow at " + width + "px: " + JSON.stringify(dimensions));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: path.join(root, "artifacts", "mobile-smoke.png"), fullPage: true });

    assert.deepEqual(pageErrors, [], "Browser runtime errors were reported.");
    assert.deepEqual(failedLocalResponses, [], "Local assets or data returned HTTP errors.");
    process.stdout.write("Browser smoke tests passed: archive, reading modes, news filtering, company coverage, product search/filter/compare, technology tabs/search/compare, benchmark table, evidence registry/claim traceability and 390/360/320px responsive layouts.\n");
  } catch (error) {
    if (page) {
      try {
        fs.mkdirSync(path.join(root, "artifacts"), { recursive: true });
        await page.screenshot({ path: path.join(root, "artifacts", "browser-smoke-failure.png"), fullPage: true });
      } catch (_) {
        // Preserve the original failure.
      }
    }
    throw error;
  } finally {
    if (browser) await browser.close();
    server.kill("SIGTERM");
  }
}

main().catch((error) => {
  process.stderr.write((error.stack || error.message || String(error)) + "\n");
  process.exitCode = 1;
});
