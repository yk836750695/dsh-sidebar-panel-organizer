# 侧栏面板整理（dsh-sidebar-panel-organizer）

DSH 插件：整理左侧栏「全局面板」里的入口（本机为「插件」「插件市场」「自动化任务」「SSH」「更多」），让「新会话」下方也可以直接显示会话列表；并可在标题栏「插件」右侧加一个「设置」下拉，直接打开设置里的各个分区（账号与余额、通用设置、插件添加的「网络代理」等）。

- 本机 `desktop` profile 已安装并启用（`link:` 到本目录）。
- 支持 DSH `0.3.x` 与 `0.4.x`（含 rc 预发布）；`topbar` 模式仅 Windows 桌面版有效。

## 安装

- 本机：无需再装，直接在 **插件** 页使用。
- **通过 GitHub 安装**（其他设备）：**插件** → 添加插件 → 输入仓库地址，例如 `https://github.com/<user>/dsh-sidebar-panel-organizer` 或 `github:<user>/dsh-sidebar-panel-organizer`；或命令行 `dsh plugin add --profile desktop "github:<user>/dsh-sidebar-panel-organizer"`，然后在 **插件** 页启用。
  - 目标设备的 DSH 需为 `0.3.x` 或 `0.4.x`；GitHub 地址不经过安装源，本机需能直连 GitHub 或已配置 Git 代理。
  - 仓库更新后如需升级：在 **插件** 页更新/重装同一仓库地址（或 `dsh plugin add` 重新执行）；提交号可用 `github:<user>/dsh-sidebar-panel-organizer#<commit>` 固定版本。
- 本地目录安装：**插件** → 添加插件 → 本地目录，选择本目录；或 `dsh plugin add --profile <profile> "本目录"`。
- 无构建步骤；`index.js` 是 Host 端，`client.js` 是浏览器端。

## 使用

打开 **插件** 页 → 找到「侧栏面板整理」卡片 → 进入包页 → 点 `sidebar-panel-organizer` 行右侧的进入/配置箭头；或直接点左侧栏「全局面板」里的「侧栏面板整理」条目（`topbar` 模式下在标题栏「插件」下拉里）。选择模式并点「保存」（立即生效，重启保留）：

| 模式 | 效果 |
|---|---|
| 自动取消固定（`unpin`，默认） | 每次启动/刷新后自动把左侧栏中可取消固定的面板入口收进「更多」。DSH 内置的「插件」是固定项，会保留原位。 |
| 移到标题栏「插件」菜单（`topbar`） | 隐藏左侧栏面板导航；Windows 标题栏「应用」「编辑」后新增「插件」下拉菜单，列出全部面板入口；「新会话」下方直接是会话列表。 |
| 关闭（`off`） | 保持 DSH 默认布局。 |

在 `topbar` 模式下，配置页还会出现「在标题栏增加『设置』菜单」开关（默认开启，对应配置字段 `settingsMenu`）：

| 开关 | 效果 |
|---|---|
| 开启（默认） | 标题栏「插件」右侧新增「设置」下拉菜单。菜单项来自 DSH 的 `settings.section` 槽，与设置面板左侧导航完全一致（按 `order` 排序、跟随语言切换），例如「账号与余额」「通用设置」「模型」以及插件添加的「网络代理」「Command Code」「状态文案」等。点击某一项 = 左下角头像 → 设置 → 对应分区：直接打开设置面板并切到该分区。 |
| 关闭 | 只保留「插件」下拉，不显示「设置」。 |

「设置」菜单只在 `topbar` 模式下出现；`unpin` / `off` 模式下开关可以保存但不会显示菜单（配置页会给出提示）。

想恢复原布局：在同一配置页选「关闭」或停用插件。

## 注意

- `topbar` 模式在找不到可用 Windows 标题栏宿主（浏览器、macOS、全屏）时不会隐藏左侧栏，并会在配置页提示。
- 「设置」菜单直接读取 DSH 的设置外壳（`sidebar.settings` 槽的共享 store），调用其 `actions.openSection(id)`，与设置面板左侧导航走同一条路径；菜单项是实时的：插件运行期注册/撤销设置分区（例如登录后出现「账号与余额」）时，「设置」入口会在下一次刷新时出现/更新，无需重载插件。
- 若 DSH 升级改了设置外壳的 store 契约，`scripts/check-compat.mjs` 的「设置外壳 store 与 settings.section」组会失败；此时「设置」菜单自动隐藏（不会隐藏左侧栏），按 `docs/升级与修复指南.md` 修复后再启用。
- `unpin` 每个启动/刷新只做一轮；DSH 固定「插件」入口无法被取消固定。
- 标题栏「插件」下拉是插件渲染的 HTML 菜单（非 Electron 原生菜单），已按 Windows 原生子菜单的系统字体与风格实现；原生 `应用`/`编辑` 菜单由主进程硬编码，插件无法直接追加。
- DSH 升级后若失效，请按 `docs/升级与修复指南.md` 排查，并先运行 `node scripts/check-compat.mjs`。

## 文档与维护文件（本目录）

| 文件 | 用途 |
|---|---|
| `docs/原理与实现.md` | 实现原理、DOM/配置契约、限制（不放在插件详情页） |
| `docs/升级与修复指南.md` | DSH 版本更新后的排查、契约清单、修复步骤、回滚 |
| `scripts/check-compat.mjs` | 对当前 app.asar 运行契约检查（8 组 28 个标记） |
| `scripts/asar-read.mjs` | 从 app.asar 读取某个内部文件（升级排查用） |
| `CHANGELOG.md` | 版本变更记录 |
| `package.json`、`cordis.patch.yml` | 包清单与 profile 插入行（`sidebar-panel-organizer`） |
| `index.js` | Host：volatile `mode` / `settingsMenu` 配置、`/sidebar-panel-organizer/config` 路由 |
| `client.js` | 浏览器端：unpin / topbar（「插件」+「设置」下拉）/ 配置表单 |
| `locale/zh.json`、`locale/en.json` | 插件展示标题与一句话描述 |
| `icon.svg` | 插件图标 |
| `README.md` | 本文件（插件详情页兜底文档，只保留安装与使用） |

## 验证状态

- 已验证（DSH 0.4.0-rc.1，2026-12-28）：本插件 0.1.9 在 `desktop` profile 下 Host 行 `fiberPhase=active`（此前 0.1.8 因 `engines.dsh: 0.3.x` 被 `incompatible-version` 拒绝）；`Config.listConfigs` 返回 `mode`（`unpin`/`topbar`/`off`，默认 `unpin`）与 `settingsMenu`（默认 `true`）两个 `x-cordis.volatile: true` 字段；Client `Slots.listSubTree` 中 `plugins.row.config` key `dsh-sidebar-panel-organizer#sidebar-panel-organizer`、`sidebar.panellist` id `sidebar-panel-organizer`、`main` key `sidebar-panel-organizer` 均 active；`settings.section` 有 9 个分区（account、general、models、commandcode、agent-presets、cost-meter、qq、status-rotator、dsh-proxy）；`sidebar.settings` 占位仍为 `create: () => shellInstance` 单例包装；`scripts/check-compat.mjs` 对 0.4.0-rc.1 的 `app.asar` 28/28 通过；JS 语法与清单解析通过。
- 未验证：本会话未做页面视觉与鼠标交互实测（配置页保存往返、标题栏「插件」「设置」下拉点击、取消固定动画），需在 DSH 界面确认。

## 许可

本项目从 `0.1.6` 起采用 **MITNC-1.0（MIT + NO CLAUDE License）**，完整条款见 [LICENSE](LICENSE)。该协议在 MIT 风格条款上排除 Anthropic, PBC 及其关联方/代表/爬虫与训练管线，并保留文本与数据挖掘权利；属于 source-available（非 OSI 开源 / FSF 自由软件），SPDX 标识符为 `LicenseRef-MITNC-1.0`（npm 的 `license` 字段按协议说明写为 `SEE LICENSE IN LICENSE`）。协议原文来自 <https://github.com/the-shop/mitnc>（Copyright (c) 2026 The Shop），本项目仅替换了版权持有者一行。

## 来源

- 会话：`session-ffe3d36e-6ab1-4f82-9734-dccd626e7770`（2026-12-16）
- 参考：本机 DSH 0.3.0-rc.2 与 0.4.0-rc.1 安装包（`dsh-client-ui-sidebar`、`dsh-client-ui-entry-customization`、`dsh-client-modules`、preload 的 Windows 标题栏菜单）
- 相关技能：`dsh-doc`
