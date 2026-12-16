# AI Chip Daily News

面向 AI 芯片/系统研发人员与非技术管理者的每日产业与技术情报网站。坚持宁缺毋滥，覆盖技术路线、产业格局、经营影响、软件生态与系统级性能证据。使用原生 HTML、CSS、JavaScript 和 JSON，部署到 GitHub Pages，无需后端或构建工具。

## 站点功能

- 每日简报、核心观察与历史日报归档
- 管理层速览与技术深读两种阅读视角
- 近 30 日趋势雷达、持续事件时间线
- 公司情报覆盖矩阵与可搜索的公司证据库
- AI 加速器产品目录：产品形态、架构、内存、互联、规格与来源
- 产品规格并排比较，最多三款；保留精度、单位和测量范围
- V1.0 技术能力与软件生态数据库：架构、软件栈、模型配方、Benchmark
- V1.1 证据追溯中心：按产品规格、架构、软件、模型、Benchmark 和新闻查看来源关联与核验状态
- 架构能力并排比较，最多三款；不生成无依据的综合分数
- 来源健康概览、按声明类型/核验状态筛选、从规格声明回溯原始来源
- Benchmark 结果保留模型、精度、系统规模、并发、软件、TTFT、吞吐、功耗和原始报告
- 正式新闻与待核实线索分离；不以低置信度内容填满日报

## 本地预览

在仓库根目录运行：

```bash
python3 -m http.server 8000
```

访问 http://localhost:8000 。由于浏览器的 fetch 限制，不建议直接双击打开 `index.html`。

## 自动化质量门禁（V1.1）

GitHub Actions 在固定的 Ubuntu 24.04 环境中运行真实 Chromium 浏览器测试，避免使用 `ubuntu-latest` 时系统镜像升级造成 Playwright 浏览器依赖不兼容。Playwright 版本固定为 1.65.2。

浏览器回归覆盖：
- 首页、最新日报和历史归档加载
- 管理层 / 技术阅读视图切换
- 新闻搜索、领域筛选和空日报状态
- 公司情报搜索与产业环节筛选
- 产品搜索、厂商/类型筛选及双产品对比
- 架构搜索、厂商筛选、双架构对比
- 软件、模型适配和 Benchmark 三个技术视图
- 390px、360px、320px 手机宽度下的页面级横向溢出检查
- 浏览器运行时错误和本地资源 HTTP 错误

本地运行浏览器测试：

```bash
npm install --no-save --package-lock=false --no-audit --no-fund playwright@1.65.2
npx playwright install chromium
node tests/browser-smoke.cjs
```

测试会在本地启动静态预览服务器。失败时会生成截图到 `artifacts/`；GitHub Actions 会将截图作为失败工件上传。

## 数据目录

| 文件 | 内容 |
|---|---|
| `data/index.json` | 历史日报索引与最新一期指针 |
| `data/news/YYYY-MM-DD.json` | 每期日报正文 |
| `data/companies.json` | 公司监测名单、规范名称、别名和产业分组 |
| `data/products.json` | GPU / TPU / ASIC 产品目录与规格事实 |
| `data/technology.json` | 芯片架构档案和软件组件注册表 |
| `data/model-support.json` | 模型适配、部署配方及硬件范围 |
| `data/benchmarks.json` | Benchmark 方法、定义与公开结果 |
| `data/source-registry.json` | 统一来源登记、核验状态、复核周期和数据引用关系 |
| `scripts/validate.py` | 日报、产品、技术、模型和 Benchmark 数据质量门禁 |
| `scripts/source_health.py` | 来源引用完整性检查与数据新鲜度报告 |
| `.github/workflows/pages.yml` | GitHub Actions 验证与 GitHub Pages 部署 |

## 技术能力档案（V1.0）

### 架构档案

`data/technology.json → architectureProfiles` 按产品记录计算引擎、支持精度、HBM 容量与带宽、Scale-up 互联、系统扩展和证据覆盖度。未知字段保持 `null` 或明确标记为未公开。

架构对比只并列展示原始事实，不把 GPU、TPU、ASIC 的不同执行模型、内存层级、互联拓扑压缩成单一分数。带宽必须标明单芯片或系统范围；芯片级 Scale-up 不等同于整机 Scale-out。

### 软件生态

`data/technology.json → softwareComponents` 按层记录编程平台、Compiler、Runtime、Kernel Library、Collective Communication、Serving 和训练框架。每个组件包含厂商、适用产品、版本、状态、功能边界和来源。

状态应区分正式可用、正式 GA、Benchmark 中实际使用、厂商文档可查和社区维护。开发分支或社区插件不能自动视为厂商生产级认证。驱动、SDK、框架、Kernel、Serving 和容器版本应作为组合理解。 架构证据覆盖度分为 High / Medium / Limited，定义见 `data/technology.json`；它表示公开证据完整程度，不是芯片性能等级。

### 模型适配

`data/model-support.json → records` 记录模型、工作负载、框架、精度、硬件范围、并行配置、软件版本和原始配方来源。

支持状态：
- `documented_recipe`：文档提供明确模型部署或训练配方
- `catalog_profile`：厂商模型目录列出对应硬件 Profile
- `benchmark_verified`：出现在独立机构验证的公开 Benchmark
- `framework_path`：框架后端路径已公开，但不代表任意模型均验证
- `community_plugin`：社区硬件插件存在，需按具体模型配方核实

硬件范围必须严格区分。例如 MI350P Profile 不自动等同于 MI355X；同一模型的不同精度、并行度和 speculative decoding 配置也属于不同配方。

### Benchmark 数据

`data/benchmarks.json` 分为 `benchmarkDefinitions` 和 `results`。当前纳入：
- SemiAnalysis InferenceX / AgentX：固定序列与长上下文、多轮 Agent 工作负载
- MLPerf Endpoints v1.0：系统吞吐、TTFT、交互速度、并发与功耗
- MLPerf Training v6.1：包括 Qwen3.5-397B GRPO 后训练和 DLRMv4-HSTU
- Artificial Analysis AA-AgentPerf：持续并发 Agentic coding 工作负载

每条结果应保留完整系统、模型、数据集、精度、并发、软件栈、加速器数量、TTFT、System TPS、用户侧交互速度和功耗测量口径。System TPS 是整套系统的总吞吐，不等于单卡吞吐。

**禁止直接比较不同并发点、不同模型/数据集、不同精度、不同系统规模或不同功耗口径的结果。** InferenceX 的 AgentX、固定序列 serving 与 MLPerf Endpoints 的 workload 也不能混成同一排行榜。Benchmark 结果应优先链接到原始 run、日志和报告。


## 来源登记与新鲜度（V1.1）

`data/source-registry.json` 是跨数据集的统一来源索引。每个来源有稳定 ID、规范 URL、发布方、来源类别、引用位置、复核周期和核验状态。产品规格、架构档案、软件组件、模型适配、Benchmark 定义/结果及日报新闻的来源都必须在这里登记。

核验状态：
- `unverified`：来源已登记，但尚未人工或受控流程核验。**这不等于来源已过期。**
- `verified`：已核对来源内容及其支持的具体声明，必须填写 `lastVerifiedAt`。
- `needs_review`：出现内容变化、冲突或证据范围不清，等待复核。
- `retired`：来源已失效或被正式替代，不应再作为当前结论的唯一依据。

`reviewIntervalDays` 默认 90 天；`nextReviewAt` 可显式指定下次复核日期。已验证来源超过复核日期后会标记为 overdue。**登记、URL 可访问、内容核验是三件不同的事**：CI 不会把 HTTP 可访问误当成内容正确，也不会自动将来源标成 verified。

来源健康报告由 `scripts/source_health.py` 生成。它会检查：
- 每个被数据集引用的 URL 是否已登记；
- 登记的来源和引用是否存在重复、缺失、URL 不匹配或孤立记录；
- 核验状态、日期和复核周期是否合法；
- 未核验、待复核、即将到期和已逾期来源的数量。

GitHub Actions 会把 `source-health-report` 作为构建工件保存。当前报告覆盖的是来源登记与复核状态，不执行外网可用性扫描。人工复核后，应更新来源的 `verificationStatus`、`lastVerifiedAt` 和必要时的 `nextReviewAt`，并确认该来源仍支持对应声明的硬件、软件版本和测试口径。

网站的「证据与来源追溯」模块直接读取来源登记和产品/技术/模型/Benchmark 数据集，提供来源数量、声明引用数量、核验状态统计，以及按声明类型、核验状态和关键词筛选。产品规格声明会显示原始值、单位、精度/范围和声明类型；Benchmark 结果会显示系统规模、并发、吞吐、TTFT 和功耗口径。每条关联都可打开原始来源并查看数据记录 ID 与字段路径。前端不自行推断来源是否正确，也不将未核验记录包装成已验证事实。

## 变更检测与复核队列（V1.1）

PR 的 CI 使用目标分支的 commit SHA 比较产品规格快照，输出新增、删除、修改的前后记录（包括值、单位、范围、精度和来源）。报告保存为 Actions 工件 `change-review-report`，Git 历史保留原始版本，不覆盖历史事实。

复核队列按来源去重，优先处理已逾期、明确待复核、内容变化的来源，再按关联记录数量排序。队列是人工审核输入，不会自动修改规格或核验状态。

手动观察公开来源内容（默认不联网执行 CI）：

```bash
python3 scripts/observe_sources.py --limit 10 --output /tmp/observations-a.json
# 在下一次观察时保存到不同文件
python3 scripts/observe_sources.py --limit 10 --output /tmp/observations-b.json
python3 scripts/change_review.py --previous-observations /tmp/observations-a.json --observations /tmp/observations-b.json
```

首次观察仅建立基线；HTTP 失败、重定向、超出大小限制均记录为观察失败，而非来源失效。SHA-256 比较的是原始响应字节，动态页面可能产生噪声，不能判定技术声明发生变化。仅在隔离、无敏感凭据的环境运行网络观察，遵守来源网站访问规则。当前没有自动定时采集、自动冲突裁决或事实更新；历史快照与队列报告可供后续研究流程使用。

## 产品目录规则

`data/products.json` 保存独立产品记录。每项规格必须包含稳定的 `key`、`label`、`value`、`scope`、`claimType` 和 `sourceId`，并引用产品自身的 `sources`。厂商规格、理论峰值、厂商能力声明、公司公告披露和独立 Benchmark 结果必须分开标记。未公开参数不得根据行业惯例补值。

## 日报更新流程

1. 新建 `data/news/YYYY-MM-DD.json`，遵循已有日报结构。
2. 在 `data/index.json` 的 `editions` 数组增加日期记录，并更新 `latest`。
3. 更新数据后运行 `python3 scripts/validate.py` 和 `node --check assets/js/app.js`。
4. 提交到 `main`。GitHub Actions 会再次验证 JSON、日报档案和前端语法，然后部署 GitHub Pages。

日报摘要应为 2–4 句，并至少有一个有效来源。每期最多五条正式新闻；低置信度线索放入 `signals`，不得与正式新闻重复。最新一期正式新闻需要有管理层相关性说明。

趋势标签建议使用稳定英文 slug，例如 `accelerator-architecture`、`memory-hbm`、`advanced-packaging`、`networking-interconnect`、`serving-inference`、`compiler-kernel`、`hyperscaler-capex`、`supply-chain`、`competition`、`funding-ma` 和 `policy-energy`。

持续事件使用稳定的 `eventId` 与 `eventStage`。阶段值：`announced`、`validation`、`sampling`、`production`、`deployment`、`financials`、`regulatory`、`ongoing`。只有出现新的可核实进展时才更新事件。

## GitHub Pages

首次启用时，在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。之后推送到 `main` 或手动运行工作流即可部署。

预期网址：https://basicmi.github.io/AI-Chip-Daily-News/

每日内容是否已更新，以 `data/index.json`、对应日报文件和 GitHub Actions 实际运行状态为准；Pages 工作流本身只负责验证与部署，不代表自动完成新闻研究和内容撰写。
