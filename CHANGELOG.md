# 变更记录

## 0.1.9 — 2026-12-28

- **兼容 DSH 0.4.x**：`package.json` 的 `engines.dsh` 从 `0.3.x` 放宽为 `0.3.x || 0.4.x`（SemVer 范围；DSH 用 `includePrerelease: true` 匹配，因此含 0.4 的 alpha/rc 预发布）。修复 0.4.0-rc.1 下插件被 `incompatible-version` 拒绝、整包不加载的问题。
- **0.4 契约核对结论（无代码改动）**：逐项核对 0.4.0-rc.1 的 `app.asar` 源码，本插件依赖的 8 组契约全部兼容：
  - `dsh-client-ui-slots` 的 `lib/client.js` 与 0.3.0-rc.2 逐字节一致（13353 字节）；`entriesOfSlot`、`subscribe`、槽 entry 顶层 `store` 均未变。
  - `dsh-client-ui-sidebar` 的 `SidebarRoot.tsx` 在面板导航/取消固定部分与 0.3 一致（`data-sidebar-toggle`、`data-sidebar-scrollport`、`sidebar.panellist`、`panelUnpin`、`panels.unpin`、`FIXED_PANEL_ID='plugins'` 都在）；差异仅在滚动条 quietBars 与 pointer 跟踪。
  - `dsh-client-ui-layout` 仍提供 `selectPanel`、`panelInfo`（`getSnapshot`/`subscribe`）。
  - `dsh-client-ui-plugin-manager` 仍按 `rowConfigKey(pkg.name, row.rowId)` 以 `plugins.row.config` 渲染 `view: 'page' | 'summary'`；本插件的 key `dsh-sidebar-panel-organizer#sidebar-panel-organizer` 不变。
  - `dsh-client-modules` 与 0.3 逐字节一致，`SyncedConfigReference` / `internal/config` 不变；`schemastery` 0.4 内置 3.21.0，`volatile()` 仍在。
  - Desktop `lib/preload-app.cjs`：`[data-windows-menu]` 的 open shadow root、`[role=menubar]`、「应用」「编辑」按钮与 `DESKTOP_IPC.windowsMenu` 调用不变（函数名 0.3 `installWindowsMenu` → 0.4 `installCaptionMenu`，仅多 Linux 终端菜单分支）。
  - Desktop `lib/main.js` 的 `windowsMenu` handler 仍只接受 `application`/`edit`（Linux 另有 `terminal`）。
  - `dsh-client-ui-settings-general` 仍以 `create: () => shellInstance` 包装 `sidebar.settings` 的共享 store，`actions.openSection(id)` 仍在；`settings.section` 注册形状不变。
  - 已通读 0.4 升级指南（v0.3.0-rc.4、v0.4.0-alpha.1/2/3 共 45 条），无一条涉及本插件所用接口。
- **文档**：README 的支持版本改为 `0.3.x` / `0.4.x`；《升级与修复指南》《原理与实现》补充 0.4.0-rc.1 的核对结论与函数改名说明。
- **验证**：`check-compat.mjs` 对 0.4.0-rc.1 的 `app.asar` 28/28 通过；JS 语法、清单解析、`engines.dsh` 经 semver 实测（0.3.0-rc.2、0.4.0-rc.1、0.4.0、0.4.9 均匹配，0.5.0 不匹配）。

## 0.1.8 — 2026-12-22

- **修复标题栏下拉菜单字体与原生子菜单不一致**：`SHADOW_CSS` 不再硬编码 `"Segoe UI Variable Text"` 优先，改为使用 CSS 系统字体关键字 `font: menu`（Chromium 从 `NONCLIENTMETRICS.lfMenuFont` 取值，与 Win32 原生菜单同源；本机中文 Windows 为 `Microsoft YaHei UI` 12px）。旧写法会让英文/数字走 Segoe UI、中文回退微软雅黑，与原生菜单（全部字符同一系统菜单字体）看起来不同。
  - 菜单项 `[role="menuitem"]` 与空状态改为 `font: inherit`（继承菜单容器的系统菜单字体）；`line-height: 16px` 与 28px 行高、边距不变。
  - 保留 `"Microsoft YaHei UI", "Segoe UI", sans-serif` 作为不支持 `font: menu` 时的回退。
- 兼容性检查不变（8 组 28 个标记）；本机无界面自动化授权，未做原生菜单并排截图实测，用 Edge headless 验证了 `font: menu` 的计算字体（`12px "Microsoft YaHei UI"`）与菜单渲染。

## 0.1.7 — 2026-12-22

- **标题栏新增「设置」下拉菜单（默认开启）**：`topbar` 模式下，Windows 标题栏「插件」右侧新增「设置」主菜单，子菜单列出 DSH 设置里的全部已注册分区（`settings.section` 槽：内置的「账号与余额」「通用设置」「模型」「Agent 预设」，以及插件添加的「网络代理」「Command Code」「状态文案」等），点击后直接打开设置面板并切到对应分区，等价于「左下角头像 → 设置 → 某分区」。
  - 实现：读取 `sidebar.settings` 槽里设置外壳的共享 store（`store.create()` 返回的单例），调用 `actions.openSection(id)`——与设置面板左侧导航、快捷键 `settings.open` 同一条路径；菜单项按 `order` 排序、`label` 每次读取时求值（跟随语言切换）。
  - 菜单项实时：订阅 `settings.section` / `sidebar.settings` 槽变更；设置外壳不可用或没有任何分区时自动隐藏「设置」入口（不隐藏左侧栏）。
- **新配置字段 `settingsMenu`（volatile，默认 `true`）**：Host `Config` 增加布尔开关；`/sidebar-panel-organizer/config` 的 GET 返回 `{ mode, settingsMenu }`，POST 可只更新 `mode`、只更新 `settingsMenu` 或两者一起（保持向后兼容）。
- **配置页**：`plugins.row.config` 表单增加「在标题栏增加『设置』菜单」勾选项，与模式一起保存；保存/加载/错误状态沿用原有逻辑；非 `topbar` 模式下勾选会给出「当前模式不会显示」的提示。
- **键盘与无障碍**：两个下拉共用一套键盘处理（←/→ 在「应用」「编辑」「插件」「设置」间循环；↓ 打开并聚焦首项；↑/↓/Home/End 移动；Esc 关闭并归还焦点；Tab/点击外部/blur/resize 关闭）；触发按钮带 `aria-haspopup="menu"`、`aria-expanded`、`aria-controls`，菜单项带 `data-dsh-sbo-setting="<分区 id>"`。
- **兼容性检查**：`scripts/check-compat.mjs` 增加「设置外壳 store 与 settings.section」「槽账本读取 API（ctx.slots）」两组，共 8 组 28 个标记；当前 app.asar（@deepseek-ai/dsh-desktop 0.3.0-rc.4）全部通过。

## 0.1.6 — 2026-12-21

- **更换许可证为 MITNC-1.0（MIT + NO CLAUDE License）**：`LICENSE` 替换为 <https://github.com/the-shop/mitnc> 的 `MITNC-1.0` 原文（版权行改为 `Copyright (c) 2026 yukang`），保留其 `SPDX-License-Identifier: LicenseRef-MITNC-1.0`；`package.json` 的 `license` 按该协议 README 的要求改为 `SEE LICENSE IN LICENSE`；README 增加「许可」一节。
- MITNC-1.0 属 source-available（非 OSI 开源）：在 MIT 风格条款基础上排除 Anthropic, PBC 及其关联方、代表人员、爬虫与训练/评测管线，并保留 TDM 权利。

## 0.1.5 — 2026-12-18

- 准备 GitHub 发布：移除 `private`，补充 `license: MIT`、`repository`/`homepage`/`bugs` 占位字段（发布前把 `<your-github-user>` 改成实际用户名）；新增 `LICENSE`（MIT）、`.gitignore`（忽略截图 `系统子窗口.png`、node_modules、*.tgz 等）；`files` 加入 `LICENSE`。
- README 增加「通过 GitHub 安装」说明与命令。

## 0.1.4 — 2026-12-18

- `engines.dsh` 从 `^0.3.0-rc.2` 改为 `0.3.x`，覆盖整个 0.3 系列（DSH 的兼容性检查用 `semver.satisfies(version, range, { includePrerelease: true })`，因此 0.3 的 rc 预发布版本也包含在内）。

## 0.1.3 — 2026-12-17

- 顶部「插件」下拉菜单加宽左右留白：菜单容器 `padding: 4px 6px`、菜单项 `padding: 0 12px`，文字左右到边缘各约 16-18 CSS px（接近原生菜单一个字符宽度的留白），不再贴边。
- 新增插件自己的左侧栏入口：注册 `sidebar.panellist`（id `sidebar-panel-organizer`，order 2，图标为自绘 24 网格线性图标）+ `main` 整页配置界面（标题、说明、模式选择表单、本模式提示、文档指引）。点击左侧栏「侧栏面板整理」即可直接配置，不必再进「插件」页的行配置；`topbar` 模式下标题栏「插件」下拉也会自动列出它。
- `ConfigPage` 支持 `heading: false` 以便复用；中英文文案补全（23 键一致）。

## 0.1.2 — 2026-12-16

- 按用户提供的原生「编辑」子菜单截图（200% 缩放）重新校准顶部「插件」菜单：
  - 深色背景改为 `#1f1f1f`（原为 `#2b2b2b`）、启用文字 `#e3e3e3`、深色边框降至 `rgba(255,255,255,0.04)`；
  - 菜单最小宽从 168px 改为 `94px`（截图中原生菜单为 188 物理像素 = 94 CSS px），`max-width` 320px；
  - 菜单内边距改为 `4px 2px`，菜单项左右内边距改为 `4px`（文字起始约在 6px 处，贴近截图的 6.5 CSS px）；
  - 保持实测行高 28 CSS px（截图文本行间距 56 物理像素）、12px 系统字体、4px 菜单项圆角、8px 菜单圆角；
  - 深色 hover/active 背景改为 `rgba(255,255,255,0.08)`。

## 0.1.1 — 2026-12-16

- **精简插件详情页**：`README.md` 与 `locale/*.json` 的 `meta.description` 只保留安装与使用说明；实现原理移到 `docs/原理与实现.md`。
- **标题栏「插件」菜单视觉对齐原生子菜单**：改用 Windows 系统 UI 字体（`Segoe UI Variable Text` / `Segoe UI` / `Microsoft YaHei UI`，12px）、28px 行高、4px 内边距、8px 圆角、浅灰/深灰两套配色（随 `prefers-color-scheme`，与 preload 同步的 `nativeTheme.themeSource` 一致）、原生式 hover 背景；去掉 DSH 蓝色焦点描边。
- **健壮性**：
  - 取消固定按钮改为 `aria-label`（`panels.unpin` 模板）+ `panelUnpin` 类名精确匹配，避免误点 `sidebar.panel.trailing` 等插槽按钮；找不到安全跳过。
  - 等侧栏 DOM 静默约 250ms 后统一执行一批取消固定；折叠时等待展开。
  - 菜单 Tab 可关闭，补 `aria-label` / `aria-controls`；保留编辑器焦点。
  - 配置表单：dirty 跟踪（未修改禁用保存）、错误 `role=alert`、loading/save 状态反馈；保存同模式不重跑 `unpin`；无标题栏宿主时给出提示。
  - `@deepseek-ai/schemastery` 改到 `peerDependencies`，修复本地 `link:` 安装时 Host 导入 `ERR_MODULE_NOT_FOUND`。
- **维护文件**：
  - 新增 `docs/原理与实现.md`、`docs/升级与修复指南.md`、`CHANGELOG.md`。
  - 新增 `scripts/check-compat.mjs`（对 app.asar 的契约检查，当前 22/22 通过）与 `scripts/asar-read.mjs`（asar 内文件读取）。
- **验证**：JS 语法、manifest/locale/patch/schema 校验通过；recompose 后 Host/Client 激活正常；页面视觉与保存往返未目视验证（本会话无浏览器控制）。

## 0.1.0 — 2026-12-16

- 初版：Host 端 volatile `mode` 配置 + `/sidebar-panel-organizer/config` 路由；Client 端 `unpin`/`topbar`/`off` 三种模式 + `plugins.row.config` 配置表单；本地安装于 `desktop` profile（`link:`）。
