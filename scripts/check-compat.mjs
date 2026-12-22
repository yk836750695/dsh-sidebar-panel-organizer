#!/usr/bin/env node
/**
 * 兼容性检查：读取 DSH 安装目录的 app.asar，核对本插件依赖的 DSH 内部契约标记。
 * 用法：
 *   node scripts/check-compat.mjs [app.asar 路径]
 * 默认路径：C:\Users\admin\AppData\Local\Programs\DeepSeek Harness\resources\app.asar
 * 退出码：0 = 全部通过；1 = 有契约不匹配（请看 docs/升级与修复指南.md）；2 = 用法/文件错误。
 */
import fs from 'node:fs'

const DEFAULT_ASAR = 'C:\\Users\\admin\\AppData\\Local\\Programs\\DeepSeek Harness\\resources\\app.asar'
const asarPath = process.argv[2] ?? DEFAULT_ASAR
if (!fs.existsSync(asarPath)) {
  console.error('app.asar not found:', asarPath)
  process.exit(2)
}

const fd = fs.openSync(asarPath, 'r')
const sizeBuf = Buffer.alloc(8)
fs.readSync(fd, sizeBuf, 0, 8, 0)
const headerSize = sizeBuf.readUInt32LE(4)
const headerBuf = Buffer.alloc(headerSize)
fs.readSync(fd, headerBuf, 0, headerSize, 8)
const jsonLen = headerBuf.readUInt32LE(4)
const header = JSON.parse(headerBuf.subarray(8, 8 + jsonLen).toString('utf8'))
const dataOffset = 8 + headerSize

function readAsarFile(innerPath) {
  let node = header
  for (const part of innerPath.split('/').filter(Boolean)) {
    if (!node.files || !node.files[part]) return null
    node = node.files[part]
  }
  if (!node || node.files || node.unpacked) return null
  const buf = Buffer.alloc(node.size)
  fs.readSync(fd, buf, 0, node.size, dataOffset + Number(node.offset))
  return buf.toString('utf8')
}

const asarPackage = JSON.parse(readAsarFile('package.json') ?? 'null')

const checks = [
  {
    name: '侧栏面板行 / pin / DOM 标识',
    file: 'dsh/node_modules/@deepseek-ai/dsh-client-ui-sidebar/lib/client.js',
    patterns: [
      ['sidebar.panellist 槽', /sidebar\.panellist/],
      ['固定面板 plugins（FIXED_PANEL_ID）', /FIXED_PANEL_ID\s*=\s*[`'" ]?plugins['"` ]?/],
      ['data-sidebar-toggle（侧栏根定位）', /data-sidebar-toggle/],
      ['data-sidebar-scrollport（展开态面板导航）', /data-sidebar-scrollport/],
      ['panels.unpin 文案（取消固定 aria-label）', /panels\.unpin/],
      ['panelUnpin 类名（取消固定按钮回退识别）', /panelUnpin/],
      ['aria-haspopup（「更多」按钮）', /aria-haspopup/],
      ['aria-describedby（主按钮识别）', /aria-describedby/],
    ],
    hint: '同步更新 client.js 的 findPanelNav / findRowUnpinButton / startUnpin；参考 SidebarRoot.tsx 与 panel-pins.ts。',
  },
  {
    name: '布局服务 ctx.layout',
    file: 'dsh/node_modules/@deepseek-ai/dsh-client-ui-layout/lib/client.js',
    patterns: [
      ['selectPanel 方法', /selectPanel/],
      ['panelInfo 当前面板信息', /panelInfo/],
    ],
    hint: '同步更新 client.js 菜单点击处的 ctx.layout.selectPanel / panelInfo.getSnapshot()。',
  },
  {
    name: '插件行配置插槽 plugins.row.config',
    file: 'dsh/node_modules/@deepseek-ai/dsh-client-ui-plugin-manager/lib/client.js',
    patterns: [
      ['plugins.row.config 槽', /plugins\.row\.config/],
    ],
    hint: '同步更新 client.js 的 ROW_CONFIG_KEY 与 ctx.slots.register 选项；参考 PluginManagerPage.tsx 与 slot-contract.ts。',
  },
  {
    name: 'volatile 配置同步（Client）',
    file: 'dsh/node_modules/@deepseek-ai/dsh-client-modules/lib/client.js',
    patterns: [
      ['SyncedConfigReference（同步配置引用 API）', /SyncedConfigReference/],
      ['internal/config（Client 端替换配置的钩子）', /internal\/config/],
    ],
    hint: '检查 Host Config 的 volatile 字段与 Client apply(ctx, config) 的取值方式；参考 dsh-client-modules/src/config-projection.ts 与 src/client/synced-config.ts。',
  },
  {
    name: 'Windows 标题栏菜单条（preload shadow DOM）',
    file: 'lib/preload-app.cjs',
    patterns: [
      ['host.dataset.windowsMenu（[data-windows-menu] 宿主）', /host\.dataset\.windowsMenu\s*=\s*""/],
      ['attachShadow open（插件可访问 shadowRoot）', /attachShadow\(\{\s*mode:\s*"open"\s*\}\)/],
      ['menubar role（菜单条容器）', /bar\.setAttribute\("role",\s*"menubar"\)/],
      ['application 菜单按钮', /createButton\("application"/],
      ['edit 菜单按钮', /createButton\("edit"/],
      ['windowsMenu IPC 调用', /ipcRenderer\.invoke\(DESKTOP_IPC\.windowsMenu/],
    ],
    hint: '同步更新 client.js 的 startTopbar（宿主/菜单条定位、注入、键盘接管）与 SHADOW_CSS 的按钮样式复用。',
  },
  {
    name: 'Windows 原生菜单 IPC 限制（main）',
    file: 'lib/main.js',
    patterns: [
      ['windowsMenu ipcMain handler', /ipcMain\.handle\(DESKTOP_IPC\.windowsMenu/],
      ['仅接受 application/edit', /name !== "application"\s*&&\s*name !== "edit"/],
      ['原生菜单 popup', /Menu\.buildFromTemplate\(items\)\.popup\(/],
    ],
    hint: '若 main 放开了菜单扩展，考虑改用原生 Menu；否则继续 HTML 菜单并核对 client.js 的菜单样式与交互。',
  },
  {
    name: '设置外壳 store 与 settings.section（打开设置分区）',
    file: 'dsh/node_modules/@deepseek-ai/dsh-client-ui-settings-general/lib/client.js',
    patterns: [
      ['sidebar.settings 槽注册', /sidebar\.settings/],
      ['settings.section 槽', /settings\.section/],
      ['共享 store 单例包装（create 返回同一实例）', /create:\s*\(\)\s*=>\s*shellInstance/],
      ['openSection 动作', /openSection/],
    ],
    hint: '同步更新 client.js 的 startTopbar / findSettingsShell / readSettingsSections；参考 dsh-client-ui-settings-general 的 SettingsRoot.tsx、shell-store.ts 与 dsh-client-ui-settings 的 contract/slots.ts。',
  },
  {
    name: '槽账本读取 API（ctx.slots）',
    file: 'dsh/node_modules/@deepseek-ai/dsh-client-ui-slots/lib/client.js',
    patterns: [
      ['entriesOfSlot 方法', /entriesOfSlot/],
      ['subscribe(key, fn) 方法', /subscribe\(/],
    ],
    hint: '同步更新 client.js 的 readSettingsSections / findSettingsShell 与槽订阅；参考 dsh-client-ui-slots 的 index.ts（SlotCore.entriesOfSlot / SlotCore.subscribe）。',
  },
]

let failed = 0
let passed = 0
console.log('DSH:', asarPath)
if (asarPackage) console.log('asar package:', asarPackage.name, asarPackage.version, 'commit:', asarPackage.dshBuildCommit ?? 'unknown')
console.log('')

for (const check of checks) {
  const text = readAsarFile(check.file)
  if (text === null) {
    failed += 1
    console.log(`[FAIL] ${check.name} — 文件缺失：${check.file}`)
    console.log(`       提示：${check.hint}`)
    continue
  }
  const missing = []
  for (const [label, regex] of check.patterns) {
    if (regex.test(text)) passed += 1
    else missing.push(label)
  }
  if (missing.length === 0) {
    console.log(`[ OK ] ${check.name} (${check.file})`)
  } else {
    failed += 1
    console.log(`[FAIL] ${check.name} (${check.file})`)
    for (const m of missing) console.log(`       缺少：${m}`)
    console.log(`       提示：${check.hint}`)
  }
}

console.log('')
console.log(`summary: ${passed} patterns passed, ${failed} check group(s) failed`)
fs.closeSync(fd)
if (failed > 0) {
  console.log('下一步：打开 docs/升级与修复指南.md，按失败项核对新版 DSH 源码并更新插件。')
  process.exit(1)
}
console.log('所有已知契约标记仍存在；升级后请再做一次 DSH 页面手动验证。')
