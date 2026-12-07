# AI Chip Daily News

面向 AI 芯片/系统研发人员与非技术管理者的每日产业与技术情报网站。坚持宁缺毋滥，同时覆盖技术路线、产业格局、经营影响与战略信号。使用原生 HTML、CSS、JavaScript 和 JSON，部署到 GitHub Pages，无需后端或构建工具。

## 站点功能

- 每日简报与核心观察
- 历史日报按日期归档
- 按技术领域筛选、关键词搜索
- 新闻图片、事实摘要、重要性判断、研发启发、管理层视角和来源链接
- 技术、产品与市场、资本开支、供应链、客户部署、政策监管、融资并购等多维度观察
- 为管理者说明竞争格局、商业化进度、资本强度、供应风险与潜在战略影响，区分事实与推断
- 双层阅读：管理层速览（3–5 分钟）与技术深读（15–20 分钟），共享同一事实与来源
- 将待核实线索与正式收录新闻分开显示
- 近 30 日趋势雷达：仅从正式新闻统计主题与公司/机构的出现期数，不将提及频次误读为市场份额或技术领先程度
- 持续事件时间线：通过稳定 eventId 汇总同一事件在不同日报中的阶段性进展
- 公司情报覆盖矩阵：固定监测名单与规范别名，统计近 30 期正式新闻覆盖、最近出现日期和相关日报
- 公司证据探索器：按公司/产业环节搜索近 30 期正式新闻，查看关联报道、主题标签和原始来源时间线
- AI 加速器产品目录：独立维护 GPU/TPU/ASIC 产品、架构、内存、互联、软件栈、产品阶段及来源
- 产品检索与最多三款产品并排比较；保留原始精度和厂商规格口径，不把不同精度的理论峰值混成排名
- 公司覆盖仅表示本站报道频次，不构成公司排名、市场份额或技术实力判断
- 前后一期快捷导航，便于按时间顺序复盘
- 编辑质量门禁：检查摘要句数、来源链接、重复标题、管理层视角和事件阶段字段
- 当日没有高置信度新闻时，明确显示空状态，不凑数

## 本地预览

在仓库根目录运行任意静态文件服务器，例如：

\`\`\`bash
python3 -m http.server 8000
\`\`\`

然后访问 http://localhost:8000 。由于浏览器的 fetch 限制，不建议直接双击打开 index.html。

## 每日更新流程

1. 新建 \`data/news/YYYY-MM-DD.json\`，遵循下方数据结构。
2. 在 \`data/index.json\` 的 \`editions\` 数组中增加该日期记录，并更新 \`latest\`。
3. 提交到 \`main\`。GitHub Actions 会自动部署 GitHub Pages。

趋势标注：每条正式新闻尽量提供 1–3 个 `themes` 和 0–5 个 `entities`。主题建议使用稳定标签，例如 `accelerator-architecture`、`memory-hbm`、`advanced-packaging`、`networking-interconnect`、`serving-inference`、`compiler-kernel`、`hyperscaler-capex`、`supply-chain`、`competition`、`funding-ma`、`policy-energy`。`entities` 使用公司/机构的规范名称。趋势雷达只统计正式收录新闻，按“出现于多少期日报”排序；不统计待核实线索，不推断市场份额、技术领先程度或趋势强度。旧档案缺少这些字段时应兼容。

事件追踪：当一条正式新闻属于一个持续发展的事件（例如产品从发布、验证、送样到量产/部署，或并购从宣布到交割），使用稳定的 `eventId`（小写英文 slug）标识同一事件，并设置 `eventStage`。允许阶段值：`announced`、`validation`、`sampling`、`production`、`deployment`、`financials`、`regulatory`、`ongoing`。只有出现新的可核实进展时才在新一期再次记录；重复背景不构成更新。事件时间线按发布日期倒序显示，最多回看最近 30 期。

质量门禁：每条正式新闻摘要必须为 2–4 句，至少有一个带标签的有效来源链接；同一期不得出现重复新闻标题，也不得把同一正式新闻同时放入 `signals`。最新一期正式新闻必须有 `managementRelevance`。`eventId` 与 `eventStage` 必须成对出现，阶段必须来自允许值。

日报数据必须与当日实际核实的研究结果一致。不要为了填满五条而降低门槛；低置信度信息应放入 \`signals\`，并明确标注待核实。

## 日报 JSON 结构

\`\`\`json
{
  "schemaVersion": 1,
  "date": "2026-12-08",
  "timezone": "Asia/Shanghai",
  "window": "2026-12-07 09:00 — 2026-12-08 09:00（北京时间）",
  "title": "AI 芯片每日简报",
  "subtitle": "面向 AI 芯片与系统架构研发",
  "executiveSummary": "本期核心观察。",
  "managementBrief": {
    "headline": "本期管理层核心判断。",
    "demand": "需求与市场变化；没有新增证据时明确说明。",
    "competition": "竞争格局与客户部署。",
    "capital": "资本开支与商业化。",
    "supplyChain": "供应链与交付。",
    "policy": "政策与外部风险。"
  },
  "emptyMessage": "今日无更多高置信度重要信号。",
  "stories": [
    {
      "id": "unique-story-id",
      "title": "结论式标题",
      "category": "GPU / ASIC",
      "themes": ["accelerator-architecture", "hyperscaler-capex"],
      "entities": ["NVIDIA", "Google"],
      "eventId": "example-accelerator-deployment",
      "eventStage": "validation",
      "confidence": "high",
      "publishedAt": "2026-12-08",
      "imageUrl": "https://example.com/image.jpg",
      "imageAlt": "图片说明",
      "summary": ["事实摘要第一句。", "事实摘要第二句。"],
      "whyItMatters": "为什么重要。",
      "impact": "对 AI 芯片公司的影响或研发启发。",
      "managementRelevance": "对竞争格局、客户需求、资本开支、商业模式、供应链或公司战略的影响；如不适用可省略。",
      "sources": [
        { "label": "官方公告", "url": "https://example.com/source" }
      ]
    }
  ],
  "signals": [
    {
      "title": "待跟踪线索",
      "status": "待核实",
      "note": "当前证据边界与后续核实方向。",
      "managementRelevance": "对产业竞争、市场、投资、经营或战略的潜在含义；如不适用可省略。",
      "source": { "label": "原始来源", "url": "https://example.com/source" }
    }
  ],
  "researchNote": "可选的研发观察。"
}
\`\`\`

## AI 加速器产品目录

`data/products.json` 保存独立的产品与技术规格目录。每个产品使用稳定 `id`，记录厂商、产品形态、架构、制程（未公开则为 `null`）、产品阶段、内存、互联、软件栈、用途、规格事实和来源。

规格事实必须包含 `key`、`label`、`value`、`scope`、`claimType` 和 `sourceId`。`claimType` 区分厂商规格、厂商理论峰值、厂商能力声明、公司公告披露和独立基准。每项规格必须引用该产品 `sources` 中的一个来源。产品状态使用 `announced`、`listed`、`generally_available`、`shipping`、`delivered`，状态含义及边界见 JSON 文件中的 `statusDefinitions`。

前端支持按产品/架构/软件关键词搜索，按厂商和产品类型筛选，最多选择三款产品并排比较。比较表展示原始数值和精度标注，不自动换算成统一排名。不同精度、稀疏性、芯片与系统级范围、功耗边界及测试条件不一致时，不得直接比较。缺失参数保持 `null` 并显示“未公开”，不得根据行业惯例补值。

产品目录的初始记录是可追溯的公开资料样本，不代表对所有厂商和产品的完整覆盖。新增产品或更新规格时，应优先使用厂商官方产品页、规格表、技术博客和正式公告；独立性能数据应另行记录测试条件、模型、软件版本、系统规模和来源，不得混入厂商理论峰值。

## 公司监测名单

`data/companies.json` 保存固定监测名单、规范名称、别名、地区和观察分组。前端只统计正式新闻 `entities` 中能够匹配到规范名称/别名的实体；待跟踪线索和背景回顾不计入。未出现在统计结果中只表示近 30 期日报没有正式收录，不代表公司没有活动。修改名单时应检查别名冲突，并在正式新闻中优先使用规范名称。该名单不设置新闻配额，不要求每家公司每天都有报道。

公司覆盖卡片显示的是日报报道覆盖期数、新闻条数和最近相关标题；展开后可查看最近 5 条新闻证据、主题标签与来源链接。支持按规范名称/别名、产业环节及相关报道关键词搜索。只有正式 `stories` 会进入公司证据库；`signals`、背景回顾和待核实线索不会计入。当前没有报道记录仅表示近 30 期档案中没有匹配的正式新闻，不代表公司没有活动。系统不生成公司实力分数或自动竞争排名。

## GitHub Pages

仓库包含 \`.github/workflows/pages.yml\`。首次启用时，在 GitHub 仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。之后推送到 \`main\` 或手动运行工作流即可部署。

每日内容目标更新时间：北京时间 07:00（Asia/Shanghai，GMT+8）。每日简报自动生成并发布；若 GitHub 提交或 Pages 部署失败，必须如实报告，不能宣称已更新。

预期网址： https://basicmi.github.io/AI-Chip-Daily-News/

## 目录结构

- \`index.html\`：页面结构
- \`assets/css/style.css\`：响应式视觉样式
- \`assets/js/app.js\`：读取索引、渲染日报、搜索与筛选
- \`data/index.json\`：历史日报索引
- \`data/news/\`：按日期保存的日报 JSON
`data/companies.json` 保存固定监测名单、规范名称、别名、地区和观察分组。前端只统计正式新闻 `entities` 中能够匹配到规范名称/别名的实体；待跟踪线索和背景回顾不计入。未出现在统计结果中只表示近 30 期日报没有正式收录，不代表公司没有活动。修改名单时应检查别名冲突，并在正式新闻中优先使用规范名称。该名单不设置新闻配额，不要求每家公司每天都有报道。
`data/products.json` 保存独立的产品与技术规格目录。每个产品使用稳定 `id`，记录厂商、产品形态、架构、制程（未公开则为 `null`）、产品阶段、内存、互联、软件栈、用途、规格事实和来源。
- \`.github/workflows/pages.yml\`：GitHub Pages 自动部署
