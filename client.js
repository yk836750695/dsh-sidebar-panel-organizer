/**
 * dsh-sidebar-panel-organizer · 浏览器半（Client）。
 *
 * 两种由 Host volatile 配置 `mode` 驱动的行为：
 *   - unpin ：页面激活后，把左侧栏「全局面板」中可取消固定的面板入口自动取消固定
 *             （复用 DSH 内置的行内“取消固定”按钮，条目收进「更多」）；每次启动/刷新重做。
 *   - topbar：隐藏左侧栏的面板导航；在 Windows 标题栏（「应用」「编辑」所在的原生菜单条）
 *             之后注入「插件」下拉菜单，列出 sidebar.panellist 的全部动态条目；点击调用
 *             ctx.layout.selectPanel(id) 打开对应面板。没有标题栏宿主（浏览器 / macOS / 全屏）
 *             时不隐藏侧栏，避免入口全部消失。
 *             另由 volatile 配置 `settingsMenu`（默认开启）控制：在「插件」右侧再注入「设置」
 *             下拉菜单，列出 settings.section 槽里全部已注册分区（账号与余额、通用设置、
 *             插件添加的分区……），点击调用设置外壳 store 的 actions.openSection(id)，
 *             等价于左下角头像 → 设置 → 某分区。
 *
 * 另注册 `plugins.row.config` 插槽，在「插件」页的本插件行提供模式设置表单，
 * 通过 Host 路由 /sidebar-panel-organizer/config 读取与保存（写入 cordis patch 的 volatile 配置）。
 */
window.__ModuleLoader__.load({
  id: 'dsh-sidebar-panel-organizer',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'sidebar-panel-organizer'
    const ROW_CONFIG_KEY = 'dsh-sidebar-panel-organizer#sidebar-panel-organizer'
    const NAV_ATTR = 'data-dsh-sbo-nav'
    const STYLE_ATTR = 'data-dsh-sbo-style'
    const TRIGGER_ATTR = 'data-dsh-sbo-trigger'
    const MENU_ATTR = 'data-dsh-sbo-menu'
    const SETTINGS_STYLE_ATTR = 'data-dsh-sbo-settings-style'
    const CONFIG_PATH = 'sidebar-panel-organizer/config'
    const MODE_OPTIONS = ['unpin', 'topbar', 'off']
    const DEFAULT_MODE = 'unpin'
    const PANEL_ID = 'sidebar-panel-organizer'
    const PAGE_STYLE_ATTR = 'data-dsh-sbo-page-style'

    const DICTS = {
      zh: {
        menu: '插件',
        settingsMenu: '设置',
        empty: '暂无可用的面板',
        emptySettings: '暂无可用的设置项',
        settingsTitle: '左侧栏面板入口',
        settingsNote: '选择开启后如何处理左侧栏「全局面板」中的入口。保存后立即生效，重启或刷新页面仍保持。',
        modeUnpin: '自动取消固定',
        modeUnpinHint: '每次启动或刷新后，把左侧栏中可取消固定的面板入口（例如「插件市场」「自动化任务」「SSH」）自动收进「更多」菜单。DSH 内置的「插件」是固定入口，会保留在原位。',
        modeTopbar: '移到标题栏「插件」菜单',
        modeTopbarHint: '隐藏左侧栏的面板入口，并在 Windows 标题栏的「应用」「编辑」之后增加「插件」下拉菜单，列出全部面板入口。「新会话」下方直接显示会话列表；仅在 Windows 桌面版生效。',
        modeOff: '关闭',
        modeOffHint: '保持 DSH 默认布局，不做任何处理。',
        settingsMenuTitle: '在标题栏增加「设置」菜单',
        settingsMenuHint: '在 Windows 标题栏「插件」右侧增加「设置」下拉菜单，列出设置里的各个分区（如「账号与余额」「通用设置」以及插件添加的「网络代理」等）。点击后直接打开设置中的对应分区，等价于左下角头像 → 设置 → 某分区。仅在「移到标题栏『插件』菜单」模式下显示。',
        settingsMenuInactive: '「设置」菜单只在「移到标题栏『插件』菜单」模式下显示，当前模式不会出现。',
        save: '保存',
        saving: '保存中…',
        saved: '已保存，立即生效',
        loading: '正在读取当前设置…',
        loadFailed: '读取设置失败：',
        saveFailed: '保存失败：',
        retry: '重试',
        topbarUnavailable: '当前环境没有可用的 Windows 标题栏菜单（例如浏览器、macOS 或全屏时）：「移到标题栏」模式不会隐藏左侧栏，面板入口仍保留在左侧栏。',
        panelEntry: '侧栏面板整理',
        pageTitle: '侧栏面板整理',
        pageIntro: '选择左侧栏「全局面板」入口的处理方式。保存后立即生效；配置保存在当前 DSH profile，重启后保持。',
        pageHint: '提示：要让「新会话」下方直接显示会话列表，请选择「移到标题栏『插件』菜单」（仅 Windows 桌面版）。',
        pageFooter: '更多说明见工作区插件目录：README.md（安装与使用）、docs/原理与实现.md、docs/升级与修复指南.md。',
      },
      en: {
        menu: 'Plugins',
        settingsMenu: 'Settings',
        empty: 'No panels available',
        emptySettings: 'No settings sections available',
        settingsTitle: 'Sidebar panel entries',
        settingsNote: "Choose how the entries under the left sidebar's Global panels are handled. Changes take effect immediately and persist across restarts and reloads.",
        modeUnpin: 'Unpin automatically',
        modeUnpinHint: "After each launch or reload, automatically move the unpinnable panel entries on the left sidebar (such as Plugin market, Scheduled tasks, and SSH) into the More menu. DSH's built-in Plugins entry is fixed and stays in place.",
        modeTopbar: 'Move to the title bar Plugins menu',
        modeTopbarHint: 'Hide the sidebar panel entries and add a Plugins dropdown after Application and Edit in the Windows title bar, listing every panel entry. The session list then sits directly below New Session. Windows desktop only.',
        modeOff: 'Off',
        modeOffHint: 'Keep the DSH default layout and change nothing.',
        settingsMenuTitle: 'Add a Settings menu to the title bar',
        settingsMenuHint: 'Add a Settings dropdown to the right of Plugins in the Windows title bar. It lists every settings section (such as Account and balance, General, and plugin-added sections like Network proxy) and opens that section directly, the same as the sidebar avatar → Settings → section.',
        settingsMenuInactive: 'The Settings menu only appears in the Move to the title bar Plugins menu mode; it is hidden in the current mode.',
        save: 'Save',
        saving: 'Saving…',
        saved: 'Saved and applied',
        loading: 'Loading the current setting…',
        loadFailed: 'Could not load the setting: ',
        saveFailed: 'Could not save the setting: ',
        retry: 'Retry',
        topbarUnavailable: 'No Windows title bar menu is available here (for example in a browser, on macOS, or in full screen). The Move to title bar mode does not hide the sidebar, so its panel entries stay in the sidebar.',
        panelEntry: 'Panel organizer',
        pageTitle: 'Sidebar panel organizer',
        pageIntro: 'Choose how the entries under the left sidebar\'s Global panels are handled. Changes take effect immediately and persist in this DSH profile across restarts.',
        pageHint: 'Tip: to put the session list directly below New Session, choose Move to the title bar Plugins menu (Windows desktop only).',
        pageFooter: 'More notes: README.md (install and use), docs/原理与实现.md, and docs/升级与修复指南.md in the workspace plugin directory.',
      },
    }

    // 注入到 preload 的 Windows 标题栏菜单条（open shadow root）内，只选择带本插件数据属性的节点。
    // 菜单视觉对齐 Windows 标题栏原生子菜单（「应用」「编辑」的 popup，200% 缩放下实测：
    // 菜单宽 94 CSS px、行高 28 CSS px、深色底 #1f1f1f / 文字 #e3e3e3）。
    // 字体用 CSS 系统字体关键字 `font: menu`：Chromium 从系统 NONCLIENTMETRICS.lfMenuFont 取值，
    // 与 Win32 原生菜单（「应用」「编辑」的 popup）完全同源——本机中文 Windows 为 Microsoft YaHei UI 12px。
    // 不能再硬编码 "Segoe UI Variable Text" 优先：那会让英文/数字走 Segoe、中文回退到别的字体，
    // 与原生菜单（全部字符由系统菜单字体渲染）看起来不一致。前面的 font-family 等声明仅作旧内核回退。
    // 并随 prefers-color-scheme 切换明暗（preload 会把 nativeTheme.themeSource 同步为 DSH 主题）。
    const SHADOW_CSS = `
[${TRIGGER_ATTR}] { cursor: default; }
[${MENU_ATTR}] {
  position: fixed; z-index: 1200; box-sizing: border-box;
  display: flex; flex-direction: column; gap: 0;
  min-width: 94px; width: max-content; max-width: min(320px, calc(100vw - 24px));
  max-height: min(320px, calc(100vh - 80px)); overflow-y: auto;
  margin: 0; padding: 4px 6px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 8px;
  background: #f9f9f9;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16);
  color: #1a1a1a;
  font-family: "Microsoft YaHei UI", "Segoe UI", sans-serif;
  font-size: 12px; font-weight: 400; letter-spacing: normal;
  font: menu;
  line-height: 16px;
  text-align: left;
}
@media (prefers-color-scheme: dark) {
  [${MENU_ATTR}] {
    border-color: rgba(255, 255, 255, 0.04);
    background: #1f1f1f;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
    color: #e3e3e3;
  }
}
[${MENU_ATTR}][hidden] { display: none !important; }
[${MENU_ATTR}] > [role="menuitem"] {
  display: flex; align-items: center; box-sizing: border-box;
  width: 100%; height: 28px; flex: none; margin: 0; padding: 0 12px;
  border: 0; border-radius: 4px;
  background: transparent; color: inherit;
  font: inherit; line-height: 16px;
  text-align: left; cursor: default;
}
[${MENU_ATTR}] > [role="menuitem"]:hover,
[${MENU_ATTR}] > [role="menuitem"]:focus-visible,
[${MENU_ATTR}] > [role="menuitem"][aria-current="page"] {
  background: rgba(0, 0, 0, 0.06);
}
@media (prefers-color-scheme: dark) {
  [${MENU_ATTR}] > [role="menuitem"]:hover,
  [${MENU_ATTR}] > [role="menuitem"]:focus-visible,
  [${MENU_ATTR}] > [role="menuitem"][aria-current="page"] {
    background: rgba(255, 255, 255, 0.08);
  }
}
[${MENU_ATTR}] > [role="menuitem"]:focus-visible {
  outline: none;
}
[${MENU_ATTR}] > [role="menuitem"] > span {
  min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
[${MENU_ATTR}] > [data-dsh-sbo-empty] {
  padding: 6px 4px; color: #6b6b6b;
  font: inherit; line-height: 16px;
}
@media (prefers-color-scheme: dark) {
  [${MENU_ATTR}] > [data-dsh-sbo-empty] { color: #b3b3b3; }
}
`

    // 插件行配置页（plugins.row.config）内的表单样式；类名统一带 dsh-sbo- 前缀。
    const SETTINGS_CSS = `
.dsh-sbo-settings {
  display: flex; flex-direction: column; gap: 12px;
  max-width: 720px; color: var(--dsw-alias-label-primary);
  font-size: 14px; line-height: 22px;
}
.dsh-sbo-settings-title { margin: 0; font-size: 14px; font-weight: 600; line-height: 20px; }
.dsh-sbo-settings-note { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
.dsh-sbo-options { display: flex; flex-direction: column; gap: 8px; border: 0; margin: 0; padding: 0; }
.dsh-sbo-option {
  display: flex; align-items: flex-start; gap: 10px;
  padding: 10px 12px; cursor: pointer;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-base);
}
.dsh-sbo-option:hover { background: var(--dsw-alias-interactive-bg-hover); }
.dsh-sbo-option--selected {
  border-color: var(--dsw-alias-state-business-primary);
  background: var(--dsw-alias-interactive-bg-hover);
}
.dsh-sbo-option:has(input:focus-visible) {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 1px;
}
.dsh-sbo-option input {
  margin: 3px 0 0; flex: none;
  accent-color: var(--dsw-alias-state-business-primary);
}
.dsh-sbo-option-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.dsh-sbo-option-title { font-weight: 500; }
.dsh-sbo-option-hint { color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 19px; }
.dsh-sbo-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.dsh-sbo-save {
  height: 36px; padding: 0 14px; border: none; cursor: pointer;
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-button-primary-fill);
  color: var(--dsw-alias-label-primary-foreground);
  font: inherit; font-size: 14px; line-height: 22px;
}
.dsh-sbo-save:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
.dsh-sbo-save:disabled { opacity: 0.45; cursor: not-allowed; }
.dsh-sbo-save:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.dsh-sbo-retry {
  height: 28px; padding: 0 10px; cursor: pointer;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 12px; line-height: 18px;
}
.dsh-sbo-retry:hover { background: var(--dsw-alias-interactive-bg-hover); }
.dsh-sbo-retry:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.dsh-sbo-status { color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; }
.dsh-sbo-status--error { color: var(--dsw-alias-state-error-primary); }
.dsh-sbo-note-warn { margin: 0; color: var(--dsw-alias-state-warn-primary); font-size: 12px; line-height: 18px; }
`

    // 左侧栏本插件入口打开的整页配置界面（main 槽，key = sidebar-panel-organizer）。
    const PAGE_CSS = `
.dsh-sbo-page {
  height: 100%; min-height: 0; overflow-y: auto; box-sizing: border-box;
  padding: calc(28px + var(--dsh-frame-top-clearance, 0px)) 24px 48px;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
}
.dsh-sbo-page-inner {
  display: flex; flex-direction: column; gap: 12px;
  box-sizing: border-box; width: 100%; max-width: 720px; margin: 0 auto;
}
.dsh-sbo-page-title { margin: 0; font-size: 20px; font-weight: 500; line-height: 28px; }
.dsh-sbo-page-intro { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; }
.dsh-sbo-page .dsh-sbo-settings { max-width: none; margin-top: 8px; }
.dsh-sbo-page-hint {
  margin: 0; padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px);
  color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px;
}
.dsh-sbo-page-footer { margin: 4px 0 0; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; }
@media (max-width: 767px) {
  .dsh-sbo-page { padding-left: 14px; padding-right: 14px; }
}
`

    function normalizeMode(value) {
      return MODE_OPTIONS.includes(value) ? value : DEFAULT_MODE
    }

    function readConfigRef(ref) {
      if (ref === undefined || ref === null) return undefined
      if (typeof ref === 'function') {
        try { return ref() } catch { return undefined }
      }
      if (typeof ref === 'object' && typeof ref.get === 'function') {
        try { return ref.get() } catch { return undefined }
      }
      return ref
    }

    function configApiUrl() {
      const relative = CONFIG_PATH
      if (typeof document === 'undefined') return '/' + relative
      try {
        return new URL(relative, document.baseURI).pathname
      } catch {
        return '/' + relative
      }
    }

    function isElementRendered(el) {
      if (!el || !el.isConnected) return false
      try {
        const view = el.ownerDocument?.defaultView
        if (view && view.getComputedStyle(el).display === 'none') return false
        return el.getClientRects().length > 0
      } catch {
        return false
      }
    }

    // 当前 Windows 标题栏菜单条宿主是否存在且实际可见（全屏时 preload 会把它 display:none）。
    function titlebarHostAvailable() {
      if (typeof document === 'undefined') return false
      const host = document.querySelector('[data-windows-menu]')
      return !!(host && host.shadowRoot && isElementRendered(host))
    }

    // 侧面栏中全局面板列表的 <nav>。侧栏根从带 data-sidebar-toggle 的按钮向上定位。
    function findPanelNav(doc) {
      const toggle = doc.querySelector('[data-sidebar-toggle]')
      if (!toggle) return null
      let node = toggle.parentElement
      let root = null
      while (node && node !== doc.body && node !== doc.documentElement) {
        if (node.querySelector('nav')) { root = node; break }
        node = node.parentElement
      }
      if (!root) return null
      // 展开态：面板导航是 scrollport 的直接 <nav> 子元素。
      const scrollport = root.querySelector('[data-sidebar-scrollport]')
      if (scrollport) {
        for (const child of scrollport.children) {
          if (child.tagName === 'NAV') return child
        }
      }
      // 折叠或无 scrollport 属性时退回到侧栏根中第一个 nav（面板导航在 DOM 顺序上位于会话区之前）。
      const navs = root.querySelectorAll('nav')
      return navs.length > 0 ? navs[0] : null
    }

    /**
     * 精确识别一个面板行里内置的“取消固定”按钮：
     * 主按钮带 aria-describedby；取消固定按钮的 aria-label 等于侧栏词典
     * `panels.unpin` 按面板名插值后的结果，当前构建的类名还包含 `panelUnpin`。
     * 只有明确命中这两个信号之一才返回，避免把 sidebar.panel.trailing 等插槽里的
     * 其它按钮误当成取消固定按钮。
     */
    function findRowUnpinButton(row, sidebarT) {
      const buttons = Array.from(row.querySelectorAll('button')).filter(button => button.getAttribute('aria-haspopup') === null)
      if (buttons.length < 2) return null
      const main = buttons.find(button => button.hasAttribute('aria-describedby')) || buttons[0]
      const others = buttons.filter(button => button !== main)
      const mainLabel = main.getAttribute('aria-label')
      if (typeof sidebarT === 'function' && typeof mainLabel === 'string' && mainLabel.length > 0) {
        let expected
        try { expected = sidebarT('panels.unpin', { name: mainLabel }) } catch {}
        if (typeof expected === 'string' && expected.length > 0
          && expected !== 'panels.unpin' && !expected.includes('{name}')) {
          const matched = others.find(button => button.getAttribute('aria-label') === expected)
          if (matched) return matched
        }
      }
      return others.find(button => typeof button.className === 'string' && /panelUnpin/i.test(button.className)) || null
    }

    /**
     * unpin 模式：等侧栏 DOM 连续 250ms 没有新变化后，统一点击各面板行的内置
     * “取消固定”按钮（等价于用户手动取消固定）。每次页面激活/模式切到 unpin 只执行一轮；
     * 之后用户手动重新固定不会被对抗。折叠状态下取消固定按钮尚未渲染，观察器会等到展开。
     */
    function startUnpin(ctx) {
      const doc = document
      let sidebarT = null
      try {
        const bound = ctx.locale.bind('sidebar')
        if (typeof bound === 'function') sidebarT = bound
      } catch {}

      let stopped = false
      let done = false
      let timer = null
      let observer = null

      const collect = () => {
        const nav = findPanelNav(doc)
        if (!nav) return []
        const result = []
        for (const row of nav.children) {
          if (row.tagName !== 'DIV') continue
          const button = findRowUnpinButton(row, sidebarT)
          if (button !== null && button.isConnected && !button.disabled) result.push(button)
        }
        return result
      }

      const stopWatching = () => {
        if (timer !== null) {
          clearTimeout(timer)
          timer = null
        }
        if (observer !== null) {
          observer.disconnect()
          observer = null
        }
      }

      const finish = (buttons) => {
        // DSH 的取消固定处理器会把焦点移到「更多」按钮；记住原焦点并在完成后恢复。
        const previousActive = doc.activeElement
        for (const button of buttons) {
          try {
            button.click()
          } catch (error) {
            console.warn('[sidebar-panel-organizer] failed to unpin a sidebar panel', error)
          }
        }
        const active = doc.activeElement
        const currentNav = findPanelNav(doc)
        if (active !== null && active !== previousActive && currentNav !== null && currentNav.contains(active)) {
          let restored = false
          if (previousActive !== null && previousActive !== doc.body && previousActive.isConnected) {
            try {
              previousActive.focus({ preventScroll: true })
              restored = doc.activeElement === previousActive
            } catch {}
          }
          if (!restored && doc.activeElement === active && typeof active.blur === 'function') {
            active.blur()
          }
        }
        done = true
      }

      const schedule = () => {
        if (stopped || done) return
        if (timer !== null) clearTimeout(timer)
        timer = setTimeout(() => {
          timer = null
          if (stopped || done) return
          const buttons = collect()
          if (buttons.length === 0) return
          finish(buttons)
          stopWatching()
        }, 250)
      }

      observer = new MutationObserver(schedule)
      observer.observe(doc.documentElement, { childList: true, subtree: true })
      schedule()

      return () => {
        stopped = true
        done = true
        stopWatching()
      }
    }

    /**
     * topbar 模式：隐藏左侧栏面板导航，在 Windows 标题栏菜单条末尾加「插件」下拉；
     * 开启 settingsMenu 时，再在「插件」右侧加一个「设置」下拉，列出 settings.section
     * 的全部已注册分区（账号与余额、通用设置、插件添加的分区……），点击后直接打开
     * 设置里的对应分区（等价于左下角头像 → 设置 → 某分区）。
     * 没有可用的标题栏宿主时不隐藏侧栏，保证入口不会丢失。
     */
    function startTopbar(ctx, t, options) {
      const doc = document
      const win = doc.defaultView || window
      const settingsMenuEnabled = !options || options.settingsMenu !== false

      let stopped = false
      let scheduled = false
      let timer = null

      const docStyle = doc.createElement('style')
      docStyle.setAttribute(STYLE_ATTR, '')
      docStyle.textContent = `html:not([data-fullscreen]) [${NAV_ATTR}] { display: none !important; }`
      ;(doc.head || doc.documentElement).appendChild(docStyle)

      const markedNavs = new Set()
      let hostEl = null
      let root = null
      let bar = null
      let barKeyTarget = null
      let pluginsTrigger = null
      let pluginsMenu = null
      let settingsTrigger = null
      let settingsMenu = null
      let shadowStyle = null
      let openKind = null
      let settingsShellSource = null
      let settingsShellInstance = null

      function triggerOf(kind) {
        return kind === 'settings' ? settingsTrigger : pluginsTrigger
      }

      function menuOf(kind) {
        return kind === 'settings' ? settingsMenu : pluginsMenu
      }

      function hostUsable(el) {
        return !!(el && el.shadowRoot && isElementRendered(el))
      }

      function barButtons() {
        if (bar === null) return []
        return Array.from(bar.querySelectorAll(':scope > button[role="menuitem"]'))
      }

      function moveBarFocus(targetButton) {
        const buttons = barButtons()
        for (const button of buttons) button.tabIndex = button === targetButton ? 0 : -1
        try {
          targetButton.focus({ preventScroll: true })
        } catch {
          try { targetButton.focus() } catch {}
        }
      }

      function itemButtons() {
        const menu = menuOf(openKind)
        if (menu === null) return []
        return Array.from(menu.querySelectorAll('[role="menuitem"]'))
      }

      function focusMenuItem(index) {
        const items = itemButtons()
        if (items.length === 0) return
        const nextIndex = ((index % items.length) + items.length) % items.length
        const target = items[nextIndex]
        for (const item of items) item.tabIndex = item === target ? 0 : -1
        try {
          target.focus({ preventScroll: true })
        } catch {
          try { target.focus() } catch {}
        }
      }

      function closeMenu(returnFocus) {
        const kind = openKind
        if (kind === null) return
        openKind = null
        const menu = menuOf(kind)
        const trigger = triggerOf(kind)
        const rootNode = menu !== null && typeof menu.getRootNode === 'function' ? menu.getRootNode() : null
        const active = rootNode && 'activeElement' in rootNode ? rootNode.activeElement : null
        const focusWasInMenu = menu !== null && active !== null && active !== undefined && menu.contains(active)
        if (trigger !== null) trigger.setAttribute('aria-expanded', 'false')
        if (menu !== null) {
          menu.hidden = true
          menu.textContent = ''
        }
        if (returnFocus && focusWasInMenu && trigger !== null) {
          try { trigger.focus({ preventScroll: true }) } catch {}
        }
      }

      function readPanels() {
        let entries = []
        try {
          entries = Array.from(ctx.slots.entriesOfSlot('sidebar.panellist'))
        } catch (error) {
          console.warn('[sidebar-panel-organizer] could not read sidebar.panellist entries', error)
        }
        return entries
          .map((entry) => {
            const options = entry && entry.options ? entry.options : {}
            const id = options.id
            if (typeof id !== 'string' || id.length === 0) return null
            const order = typeof options.order === 'number' ? options.order : 0
            let label = options.label
            if (typeof label === 'function') {
              try { label = label() } catch { label = undefined }
            }
            if (typeof label !== 'string' || label.length === 0) label = id
            return { id, order, label }
          })
          .filter(entry => entry !== null)
          .sort((a, b) => a.order - b.order)
      }

      /**
       * 设置分区列表来自 DSH 的 `settings.section` 槽：内置的「账号与余额」「通用设置」等
       * 以及各插件注册的分区（例如「网络代理」）都会在这里出现。按 order 排序，label 每次
       * 读取时调用（跟随语言切换）。
       */
      function readSettingsSections() {
        let entries = []
        try {
          entries = Array.from(ctx.slots.entriesOfSlot('settings.section'))
        } catch (error) {
          console.warn('[sidebar-panel-organizer] could not read settings.section entries', error)
        }
        return entries
          .map((entry) => {
            const options = entry && entry.options ? entry.options : {}
            const id = options.id
            if (typeof id !== 'string' || id.length === 0) return null
            const order = typeof options.order === 'number' ? options.order : 0
            let label = options.label
            if (typeof label === 'function') {
              try { label = label() } catch { label = undefined }
            }
            if (typeof label !== 'string' || label.length === 0) label = id
            return { id, order, label }
          })
          .filter(entry => entry !== null)
          .sort((a, b) => a.order - b.order)
      }

      /**
       * 设置外壳（sidebar.settings 槽里的 SettingsRoot）通过 `store.create()` 暴露它的共享
       * store 实例，使命令等入口与界面共用同一状态（见 DSH 的 shell-store / SettingsRoot）。
       * 拿到实例后调用 actions.openSection(id) 即可打开设置并切到指定分区。
       * 缓存实例：仅在 store 句柄变化（DSH 重新组合）时重新取。
       */
      function findSettingsShell() {
        try {
          const entries = Array.from(ctx.slots.entriesOfSlot('sidebar.settings'))
          for (const entry of entries) {
            if (entry && entry.store && typeof entry.store.create === 'function') {
              if (settingsShellSource !== entry.store) {
                settingsShellSource = entry.store
                settingsShellInstance = null
              }
              if (settingsShellInstance === null) settingsShellInstance = entry.store.create()
              if (settingsShellInstance && settingsShellInstance.actions) return settingsShellInstance
              return null
            }
          }
        } catch (error) {
          console.warn('[sidebar-panel-organizer] could not resolve the settings shell store', error)
        }
        settingsShellSource = null
        settingsShellInstance = null
        return null
      }

      function openSettingsSection(id) {
        const shell = findSettingsShell()
        if (shell === null) return false
        if (typeof shell.actions.openSection === 'function') {
          shell.actions.openSection(id)
          return true
        }
        if (typeof shell.actions.open === 'function') {
          shell.actions.open()
          return true
        }
        return false
      }

      function settingsMenuAvailable() {
        if (!settingsMenuEnabled) return false
        if (findSettingsShell() === null) return false
        return readSettingsSections().length > 0
      }

      function appendMenuEmpty(menu, text) {
        const empty = doc.createElement('div')
        empty.setAttribute('data-dsh-sbo-empty', '')
        empty.textContent = text
        menu.appendChild(empty)
      }

      function renderPanelItems(menu) {
        menu.textContent = ''
        const entries = readPanels()
        let activeId = null
        try {
          activeId = ctx.layout.panelInfo.getSnapshot().activePanelId
        } catch {}
        if (entries.length === 0) {
          appendMenuEmpty(menu, t('empty'))
          return
        }
        for (const entry of entries) {
          const item = doc.createElement('button')
          item.type = 'button'
          item.setAttribute('role', 'menuitem')
          item.tabIndex = -1
          item.setAttribute('data-dsh-sbo-panel', entry.id)
          if (entry.id === activeId) item.setAttribute('aria-current', 'page')
          const label = doc.createElement('span')
          label.textContent = entry.label
          item.appendChild(label)
          item.addEventListener('click', (event) => {
            event.preventDefault()
            closeMenu(true)
            try {
              ctx.layout.selectPanel(entry.id)
            } catch (error) {
              console.warn('[sidebar-panel-organizer] could not open panel', entry.id, error)
            }
          })
          menu.appendChild(item)
        }
      }

      function renderSettingsItems(menu) {
        menu.textContent = ''
        const entries = readSettingsSections()
        if (entries.length === 0) {
          appendMenuEmpty(menu, t('emptySettings'))
          return
        }
        for (const entry of entries) {
          const item = doc.createElement('button')
          item.type = 'button'
          item.setAttribute('role', 'menuitem')
          item.tabIndex = -1
          item.setAttribute('data-dsh-sbo-setting', entry.id)
          const label = doc.createElement('span')
          label.textContent = entry.label
          item.appendChild(label)
          item.addEventListener('click', (event) => {
            event.preventDefault()
            closeMenu(true)
            if (!openSettingsSection(entry.id)) {
              console.warn('[sidebar-panel-organizer] could not open settings section', entry.id)
            }
          })
          menu.appendChild(item)
        }
      }

      function renderItems(kind) {
        const menu = menuOf(kind)
        if (menu === null) return
        if (kind === 'settings') renderSettingsItems(menu)
        else renderPanelItems(menu)
      }

      function positionMenu(kind) {
        const menu = menuOf(kind)
        const trigger = triggerOf(kind)
        if (menu === null || trigger === null) return
        const gap = 4
        const margin = 8
        const rect = trigger.getBoundingClientRect()
        menu.style.left = '0px'
        menu.style.top = '0px'
        const menuRect = menu.getBoundingClientRect()
        const viewportWidth = win.innerWidth || doc.documentElement.clientWidth || 1024
        const viewportHeight = win.innerHeight || doc.documentElement.clientHeight || 768
        const maxLeft = Math.max(margin, viewportWidth - menuRect.width - margin)
        const left = Math.min(Math.max(margin, rect.left), maxLeft)
        let top = rect.bottom + gap
        if (top + menuRect.height > viewportHeight - margin) {
          top = Math.max(margin, rect.top - gap - menuRect.height)
        }
        menu.style.left = Math.round(left) + 'px'
        menu.style.top = Math.round(top) + 'px'
      }

      function openMenu(kind, options) {
        const menu = menuOf(kind)
        const trigger = triggerOf(kind)
        if (menu === null || trigger === null || bar === null) return
        if (openKind !== null && openKind !== kind) closeMenu(false)
        renderItems(kind)
        menu.hidden = false
        openKind = kind
        trigger.setAttribute('aria-expanded', 'true')
        positionMenu(kind)
        if (options && options.focusFirst) focusMenuItem(0)
      }

      function onMenuKeydown(event) {
        if (openKind === null) return
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          closeMenu(true)
          return
        }
        if (event.key === 'Tab') {
          closeMenu(false)
          return
        }
        const items = itemButtons()
        if (items.length === 0) return
        const menu = menuOf(openKind)
        const rootNode = menu !== null && typeof menu.getRootNode === 'function' ? menu.getRootNode() : null
        const active = rootNode && 'activeElement' in rootNode ? rootNode.activeElement : doc.activeElement
        let index = items.indexOf(active)
        if (index === -1) {
          index = items.findIndex(item => item.tabIndex === 0)
          if (index === -1) index = 0
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          event.stopPropagation()
          focusMenuItem(index + 1)
        } else if (event.key === 'ArrowUp') {
          event.preventDefault()
          event.stopPropagation()
          focusMenuItem(index - 1)
        } else if (event.key === 'Home') {
          event.preventDefault()
          event.stopPropagation()
          focusMenuItem(0)
        } else if (event.key === 'End') {
          event.preventDefault()
          event.stopPropagation()
          focusMenuItem(items.length - 1)
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          event.stopPropagation()
          const buttons = barButtons()
          const triggerIndex = buttons.indexOf(triggerOf(openKind))
          closeMenu(false)
          if (triggerIndex !== -1 && buttons.length > 1) {
            const step = event.key === 'ArrowRight' ? 1 : -1
            moveBarFocus(buttons[(triggerIndex + step + buttons.length) % buttons.length])
          }
        }
      }

      function onBarKeydown(event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        const buttons = barButtons()
        if (buttons.length === 0) return
        const index = buttons.indexOf(event.target)
        if (index === -1) return
        event.preventDefault()
        event.stopPropagation()
        const step = event.key === 'ArrowRight' ? 1 : -1
        const next = buttons[(index + step + buttons.length) % buttons.length]
        closeMenu(false)
        moveBarFocus(next)
      }

      function createMenu(kind) {
        const el = doc.createElement('div')
        el.id = kind === 'settings' ? 'dsh-sbo-settings-menu' : 'dsh-sbo-menu'
        el.setAttribute('role', 'menu')
        el.setAttribute(MENU_ATTR, kind)
        el.hidden = true
        el.tabIndex = -1
        el.addEventListener('pointerdown', (event) => { event.preventDefault() })
        el.addEventListener('mousedown', (event) => { event.preventDefault() })
        el.addEventListener('keydown', onMenuKeydown)
        return el
      }

      function createTrigger(kind) {
        const menuId = kind === 'settings' ? 'dsh-sbo-settings-menu' : 'dsh-sbo-menu'
        const button = doc.createElement('button')
        button.type = 'button'
        button.setAttribute('role', 'menuitem')
        button.setAttribute('aria-haspopup', 'menu')
        button.setAttribute('aria-expanded', 'false')
        button.setAttribute('aria-controls', menuId)
        button.setAttribute(TRIGGER_ATTR, kind)
        button.tabIndex = -1
        button.textContent = kind === 'settings' ? t('settingsMenu') : t('menu')
        button.addEventListener('pointerdown', (event) => { event.preventDefault() })
        button.addEventListener('mousedown', (event) => { event.preventDefault() })
        button.addEventListener('click', (event) => {
          event.preventDefault()
          if (openKind === kind) closeMenu(false)
          else openMenu(kind, { focusFirst: event.detail === 0 })
        })
        button.addEventListener('keydown', (event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault()
            if (openKind === kind) focusMenuItem(0)
            else openMenu(kind, { focusFirst: true })
          } else if (event.key === 'Escape' && openKind === kind) {
            event.preventDefault()
            closeMenu(false)
          }
        })
        return button
      }

      function syncLabel() {
        if (pluginsTrigger !== null) pluginsTrigger.textContent = t('menu')
        if (pluginsMenu !== null) pluginsMenu.setAttribute('aria-label', t('menu'))
        if (settingsTrigger !== null) settingsTrigger.textContent = t('settingsMenu')
        if (settingsMenu !== null) settingsMenu.setAttribute('aria-label', t('settingsMenu'))
      }

      function removeNode(node) {
        if (node !== null && node.parentNode) node.parentNode.removeChild(node)
      }

      function dropSettingsUi() {
        if (openKind === 'settings') closeMenu(false)
        removeNode(settingsTrigger)
        removeNode(settingsMenu)
        settingsTrigger = null
        settingsMenu = null
      }

      function teardownUi() {
        closeMenu(false)
        if (barKeyTarget !== null) {
          try { barKeyTarget.removeEventListener('keydown', onBarKeydown, true) } catch {}
          barKeyTarget = null
        }
        removeNode(pluginsTrigger)
        removeNode(pluginsMenu)
        removeNode(settingsTrigger)
        removeNode(settingsMenu)
        if (shadowStyle !== null && shadowStyle.parentNode) shadowStyle.parentNode.removeChild(shadowStyle)
        pluginsTrigger = null
        pluginsMenu = null
        settingsTrigger = null
        settingsMenu = null
        shadowStyle = null
        bar = null
        root = null
        hostEl = null
        settingsShellSource = null
        settingsShellInstance = null
      }

      function attachUi() {
        if (root === null || bar === null) return
        if (shadowStyle === null || shadowStyle.getRootNode() !== root) {
          shadowStyle = doc.createElement('style')
          shadowStyle.setAttribute(STYLE_ATTR, '')
          shadowStyle.textContent = SHADOW_CSS
          root.appendChild(shadowStyle)
        }
        if (pluginsTrigger === null || pluginsTrigger.getRootNode() !== root) pluginsTrigger = createTrigger('panels')
        if (pluginsTrigger.parentNode !== bar) bar.appendChild(pluginsTrigger)
        if (pluginsMenu === null || pluginsMenu.getRootNode() !== root) pluginsMenu = createMenu('panels')
        if (pluginsMenu.parentNode !== root) root.appendChild(pluginsMenu)
        if (barKeyTarget !== bar) {
          if (barKeyTarget !== null) {
            try { barKeyTarget.removeEventListener('keydown', onBarKeydown, true) } catch {}
          }
          bar.addEventListener('keydown', onBarKeydown, true)
          barKeyTarget = bar
        }
        if (settingsMenuAvailable()) {
          if (settingsTrigger === null || settingsTrigger.getRootNode() !== root) settingsTrigger = createTrigger('settings')
          if (settingsTrigger.parentNode !== bar) bar.appendChild(settingsTrigger)
          // 「设置」始终紧跟在「插件」右侧。
          if (pluginsTrigger.parentNode === bar && pluginsTrigger.nextSibling !== settingsTrigger) {
            bar.insertBefore(settingsTrigger, pluginsTrigger.nextSibling)
          }
          if (settingsMenu === null || settingsMenu.getRootNode() !== root) settingsMenu = createMenu('settings')
          if (settingsMenu.parentNode !== root) root.appendChild(settingsMenu)
        } else if (settingsTrigger !== null || settingsMenu !== null) {
          dropSettingsUi()
        }
        syncLabel()
      }

      function ensureUi() {
        if (stopped) return
        const nextHost = doc.querySelector('[data-windows-menu]')
        const usable = hostUsable(nextHost)
        if (usable) {
          const nextRoot = nextHost.shadowRoot
          const nextBar = nextRoot ? nextRoot.querySelector('[role="menubar"]') : null
          if (nextHost !== hostEl || nextRoot !== root || nextBar !== bar) {
            teardownUi()
            hostEl = nextHost
            root = nextRoot
            bar = nextBar
          }
          if (bar !== null) attachUi()
        } else if (hostEl !== null || pluginsTrigger !== null || pluginsMenu !== null || settingsTrigger !== null || settingsMenu !== null) {
          teardownUi()
        }

        const menuReady = usable && bar !== null && pluginsTrigger !== null && pluginsTrigger.isConnected
        if (menuReady) {
          const nav = findPanelNav(doc)
          if (nav !== null && !markedNavs.has(nav)) {
            markedNavs.add(nav)
            nav.setAttribute(NAV_ATTR, '')
          }
        } else {
          for (const nav of markedNavs) {
            try { nav.removeAttribute(NAV_ATTR) } catch {}
          }
          markedNavs.clear()
        }
        for (const nav of markedNavs) {
          if (!nav.isConnected) markedNavs.delete(nav)
        }
      }

      function schedule() {
        if (stopped || scheduled) return
        scheduled = true
        timer = setTimeout(() => {
          scheduled = false
          timer = null
          try { ensureUi() } catch (error) { console.warn('[sidebar-panel-organizer] top bar update failed', error) }
        }, 40)
      }

      function onDocPointerDown(event) {
        if (openKind === null) return
        const path = typeof event.composedPath === 'function' ? event.composedPath() : []
        const trigger = triggerOf(openKind)
        const menu = menuOf(openKind)
        if (trigger !== null && path.includes(trigger)) return
        if (menu !== null && path.includes(menu)) return
        closeMenu(false)
      }

      function onDocKeyDown(event) {
        if (openKind === null) return
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          closeMenu(true)
        } else if (event.key === 'Tab') {
          // 鼠标打开菜单后焦点可能仍在编辑器里；任何位置的 Tab 都收起菜单，不拦截焦点移动。
          closeMenu(false)
        }
      }

      function onWindowBlur() {
        closeMenu(false)
      }

      function onWindowResize() {
        closeMenu(false)
        schedule()
      }

      let unsubscribeLocale = () => {}
      try {
        if (typeof ctx.locale.subscribe === 'function') {
          unsubscribeLocale = ctx.locale.subscribe(() => {
            syncLabel()
            if (openKind !== null) closeMenu(false)
          })
        }
      } catch {}

      // 设置分区由各插件在运行期注册/撤销（例如登录后出现「账号与余额」）；槽账本变化时刷新「设置」入口。
      const slotOffs = []
      try {
        slotOffs.push(ctx.slots.subscribe('sidebar.settings', schedule))
        slotOffs.push(ctx.slots.subscribe('settings.section', schedule))
      } catch (error) {
        console.warn('[sidebar-panel-organizer] could not subscribe to settings slots', error)
      }

      try { ensureUi() } catch (error) { console.warn('[sidebar-panel-organizer] top bar init failed', error) }

      const mutationObserver = new MutationObserver(schedule)
      mutationObserver.observe(doc.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-fullscreen', 'data-windows-titlebar'],
      })

      doc.addEventListener('pointerdown', onDocPointerDown, true)
      doc.addEventListener('keydown', onDocKeyDown, true)
      win.addEventListener('blur', onWindowBlur)
      win.addEventListener('resize', onWindowResize)

      return () => {
        if (stopped) return
        stopped = true
        if (timer !== null) {
          clearTimeout(timer)
          timer = null
        }
        mutationObserver.disconnect()
        doc.removeEventListener('pointerdown', onDocPointerDown, true)
        doc.removeEventListener('keydown', onDocKeyDown, true)
        win.removeEventListener('blur', onWindowBlur)
        win.removeEventListener('resize', onWindowResize)
        for (const off of slotOffs) {
          try { off() } catch {}
        }
        try { unsubscribeLocale() } catch {}
        closeMenu(false)
        teardownUi()
        for (const nav of markedNavs) {
          try { nav.removeAttribute(NAV_ATTR) } catch {}
        }
        markedNavs.clear()
        if (docStyle.parentNode) docStyle.parentNode.removeChild(docStyle)
      }
    }

    // ---------- 「插件」页的本插件行配置表单（plugins.row.config） ----------

    function ConfigPage(props) {
      const t = props.t
      const showHeading = props.heading !== false
      const tRef = React.useRef(t)
      tRef.current = t
      const alive = React.useRef(true)
      const [selected, setSelected] = React.useState(null)
      const [applied, setApplied] = React.useState(null)
      const [settingsMenu, setSettingsMenu] = React.useState(true)
      const [appliedSettingsMenu, setAppliedSettingsMenu] = React.useState(true)
      const [titlebarAvailable, setTitlebarAvailable] = React.useState(true)
      const [phase, setPhase] = React.useState('loading')
      const [error, setError] = React.useState('')
      const [notice, setNotice] = React.useState('')
      const [reloadKey, setReloadKey] = React.useState(0)

      React.useEffect(() => {
        alive.current = true
        return () => { alive.current = false }
      }, [])

      React.useEffect(() => {
        const style = document.createElement('style')
        style.setAttribute(SETTINGS_STYLE_ATTR, '')
        style.textContent = SETTINGS_CSS
        document.head.appendChild(style)
        return () => { style.remove() }
      }, [])

      React.useEffect(() => {
        setTitlebarAvailable(titlebarHostAvailable())
      }, [reloadKey])

      React.useEffect(() => {
        let cancelled = false
        setPhase('loading')
        setError('')
        fetch(configApiUrl(), { cache: 'no-store', credentials: 'same-origin' })
          .then(async (response) => {
            let data = null
            try { data = await response.json() } catch {}
            if (!response.ok || data === null || typeof data.mode !== 'string') {
              throw new Error(data && typeof data.error === 'string' ? data.error : `HTTP ${response.status}`)
            }
            return data
          })
          .then((data) => {
            if (cancelled || !alive.current) return
            const mode = normalizeMode(data.mode)
            const menu = data.settingsMenu !== false
            setSelected(mode)
            setApplied(mode)
            setSettingsMenu(menu)
            setAppliedSettingsMenu(menu)
            setPhase('ready')
          })
          .catch((err) => {
            if (cancelled || !alive.current) return
            const message = err && err.message ? err.message : String(err)
            setError(tRef.current('loadFailed') + message)
            setPhase('error')
          })
        return () => { cancelled = true }
      }, [reloadKey])

      const chooseMode = (event) => {
        setSelected(normalizeMode(event.target.value))
        setNotice('')
        setError('')
      }

      const chooseSettingsMenu = (event) => {
        setSettingsMenu(!!event.target.checked)
        setNotice('')
        setError('')
      }

      const save = () => {
        const modeDirty = selected !== null && selected !== applied
        const menuDirty = settingsMenu !== appliedSettingsMenu
        if (selected === null || (!modeDirty && !menuDirty) || phase === 'saving' || phase === 'loading') return
        setPhase('saving')
        setError('')
        setNotice('')
        fetch(configApiUrl(), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ mode: selected, settingsMenu }),
        })
          .then(async (response) => {
            let data = null
            try { data = await response.json() } catch {}
            if (!response.ok || data === null || data.ok !== true) {
              throw new Error(data && typeof data.error === 'string' ? data.error : `HTTP ${response.status}`)
            }
            return data
          })
          .then((data) => {
            if (!alive.current) return
            const mode = typeof data.mode === 'string' ? normalizeMode(data.mode) : selected
            const menu = typeof data.settingsMenu === 'boolean' ? data.settingsMenu : settingsMenu
            setSelected(mode)
            setApplied(mode)
            setSettingsMenu(menu)
            setAppliedSettingsMenu(menu)
            setPhase('ready')
            setNotice(tRef.current('saved'))
          })
          .catch((err) => {
            if (!alive.current) return
            const message = err && err.message ? err.message : String(err)
            setPhase('ready')
            setError(tRef.current('saveFailed') + message)
          })
      }

      const retry = () => {
        setPhase('loading')
        setReloadKey(key => key + 1)
      }

      if (phase === 'loading' && selected === null) {
        return h('section', { className: 'dsh-sbo-settings', 'data-dsh-sbo-settings': '' },
          showHeading ? h('h4', { className: 'dsh-sbo-settings-title' }, t('settingsTitle')) : null,
          h('p', { className: 'dsh-sbo-settings-note', role: 'status' }, t('loading')),
        )
      }

      if (phase === 'error' && selected === null) {
        return h('section', { className: 'dsh-sbo-settings', 'data-dsh-sbo-settings': '' },
          showHeading ? h('h4', { className: 'dsh-sbo-settings-title' }, t('settingsTitle')) : null,
          h('p', { className: 'dsh-sbo-status dsh-sbo-status--error', role: 'alert' }, error || t('loadFailed')),
          h('div', { className: 'dsh-sbo-actions' },
            h('button', { type: 'button', className: 'dsh-sbo-retry', onClick: retry }, t('retry')),
          ),
        )
      }

      const busy = phase === 'saving' || phase === 'loading'
      const dirty = selected !== null && (selected !== applied || settingsMenu !== appliedSettingsMenu)
      const showTitlebarWarning = selected === 'topbar' && !titlebarAvailable
      const settingsMenuAvailableInMode = selected === 'topbar'
      const options = [
        ['unpin', 'modeUnpin', 'modeUnpinHint'],
        ['topbar', 'modeTopbar', 'modeTopbarHint'],
        ['off', 'modeOff', 'modeOffHint'],
      ].map(([value, labelKey, hintKey]) => {
        const checked = selected === value
        return h('label', {
          key: value,
          className: 'dsh-sbo-option' + (checked ? ' dsh-sbo-option--selected' : ''),
        },
          h('input', {
            type: 'radio',
            name: 'dsh-sbo-mode',
            value,
            checked,
            disabled: busy || selected === null,
            onChange: chooseMode,
          }),
          h('span', { className: 'dsh-sbo-option-body' },
            h('span', { className: 'dsh-sbo-option-title' }, t(labelKey)),
            h('span', { className: 'dsh-sbo-option-hint' }, t(hintKey)),
          ),
        )
      })

      return h('section', { className: 'dsh-sbo-settings', 'data-dsh-sbo-settings': '' },
        showHeading ? h('h4', { className: 'dsh-sbo-settings-title' }, t('settingsTitle')) : null,
        showHeading ? h('p', { className: 'dsh-sbo-settings-note' }, t('settingsNote')) : null,
        h('div', { className: 'dsh-sbo-options', role: 'radiogroup', 'aria-label': t('settingsTitle') }, options),
        h('label', {
          className: 'dsh-sbo-option dsh-sbo-option--toggle' + (settingsMenu ? ' dsh-sbo-option--selected' : ''),
          'data-dsh-sbo-settings-menu-option': '',
        },
          h('input', {
            type: 'checkbox',
            name: 'dsh-sbo-settings-menu',
            checked: settingsMenu,
            disabled: busy || selected === null,
            onChange: chooseSettingsMenu,
          }),
          h('span', { className: 'dsh-sbo-option-body' },
            h('span', { className: 'dsh-sbo-option-title' }, t('settingsMenuTitle')),
            h('span', { className: 'dsh-sbo-option-hint' }, t('settingsMenuHint')),
          ),
        ),
        showTitlebarWarning
          ? h('p', { className: 'dsh-sbo-note-warn', 'data-dsh-sbo-warning': '' }, t('topbarUnavailable'))
          : null,
        settingsMenu && !settingsMenuAvailableInMode
          ? h('p', { className: 'dsh-sbo-status', 'data-dsh-sbo-settings-menu-inactive': '' }, t('settingsMenuInactive'))
          : null,
        h('div', { className: 'dsh-sbo-actions' },
          h('button', {
            type: 'button',
            className: 'dsh-sbo-save',
            disabled: busy || !dirty,
            onClick: save,
          }, busy ? t('saving') : t('save')),
          h('span', {
            className: error ? 'dsh-sbo-status dsh-sbo-status--error' : 'dsh-sbo-status',
            role: error ? 'alert' : 'status',
            'aria-live': 'polite',
          }, error || notice),
        ),
      )
    }

    function ConfigSlot(props) {
      if (!props || props.view !== 'page') return null
      return h(ConfigPage, props)
    }

    // 左侧栏「侧栏面板整理」条目的图标（16/18px，跟随侧栏前景色）。
    function OrganizerPanelIcon(props) {
      const size = typeof props === 'number' ? props : (props && typeof props.size === 'number' ? props.size : 18)
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: '1.8', strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
        h('rect', { x: 3.5, y: 4.5, width: 7, height: 15, rx: 2 }),
        h('path', { d: 'M5.8 8.5h2.4M5.8 12h2.4' }),
        h('rect', { x: 13, y: 4.5, width: 7.5, height: 4, rx: 1.5 }),
        h('path', { d: 'M15 6.5h3.5' }),
        h('path', { d: 'M13.2 14.2c2-0.8 3.4-2.7 3.9-5.1' }),
        h('path', { d: 'M15.3 10.2l1.8-1.2 1.5 1.6' }),
        h('path', { d: 'M13 18.2h7.5M13 21h5' }),
      )
    }

    // 左侧栏条目对应的整页配置界面；复用 ConfigPage，去掉重复的小标题。
    function OrganizerPage(props) {
      const t = props.t
      React.useEffect(() => {
        const style = document.createElement('style')
        style.setAttribute(PAGE_STYLE_ATTR, '')
        style.textContent = PAGE_CSS
        document.head.appendChild(style)
        return () => { style.remove() }
      }, [])
      return h('div', { className: 'dsh-sbo-page', 'data-dsh-sbo-page': '' },
        h('div', { className: 'dsh-sbo-page-inner' },
          h('h2', { className: 'dsh-sbo-page-title' }, t('pageTitle')),
          h('p', { className: 'dsh-sbo-page-intro' }, t('pageIntro')),
          h(ConfigPage, { t, heading: false }),
          h('p', { className: 'dsh-sbo-page-hint' }, t('pageHint')),
          h('p', { className: 'dsh-sbo-page-footer' }, t('pageFooter')),
        ),
      )
    }

    // ---------- 插件入口 ----------

    function apply(ctx, config) {
      ctx.effect(() => ctx.locale.register(NS, DICTS), 'sidebar-panel-organizer: dictionaries')
      const t = ctx.locale.bind(NS)

      // 在「插件」页本插件的行页注册配置表单；slot 未声明时由 slots.inject 等待。
      ctx.effect(() => {
        const off = ctx.slots.inject('plugins.row.config', () => ctx.slots.register({
          name: 'plugins.row.config',
          key: ROW_CONFIG_KEY,
          locale: NS,
        }, ConfigSlot))
        return typeof off === 'function' ? off : () => {}
      }, 'sidebar-panel-organizer: configuration slot')

      // 在左侧栏「全局面板」列表里注册本插件自己的入口与整页配置界面。
      ctx.effect(() => {
        const offPanel = ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, OrganizerPage))
        const offRow = ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 2,
          label: () => t('panelEntry'),
          locale: NS,
        }, OrganizerPanelIcon))
        return () => {
          if (typeof offPanel === 'function') offPanel()
          if (typeof offRow === 'function') offRow()
        }
      }, 'sidebar-panel-organizer: sidebar entry and page')

      const modeRef = config && config.mode
      const settingsMenuRef = config && config.settingsMenu
      let disposeBehavior = null
      let lastAppliedMode
      let lastAppliedSettingsMenu = true

      const stopBehavior = () => {
        if (disposeBehavior === null) return
        const dispose = disposeBehavior
        disposeBehavior = null
        try { dispose() } catch (error) { console.warn('[sidebar-panel-organizer] cleanup failed', error) }
      }

      const applyCurrentMode = () => {
        const mode = normalizeMode(readConfigRef(modeRef))
        const settingsMenu = readConfigRef(settingsMenuRef) !== false
        if (mode === lastAppliedMode && settingsMenu === lastAppliedSettingsMenu) return
        lastAppliedMode = mode
        lastAppliedSettingsMenu = settingsMenu
        stopBehavior()
        if (mode === 'off') return
        try {
          disposeBehavior = mode === 'topbar' ? startTopbar(ctx, t, { settingsMenu }) : startUnpin(ctx)
        } catch (error) {
          console.error('[sidebar-panel-organizer] failed to apply mode', mode, error)
          disposeBehavior = null
        }
      }

      ctx.effect(() => {
        const unsubscribers = []
        for (const ref of [modeRef, settingsMenuRef]) {
          if (ref && typeof ref.subscribe === 'function') unsubscribers.push(ref.subscribe(applyCurrentMode))
        }
        applyCurrentMode()
        return () => {
          for (const unsubscribe of unsubscribers) {
            try { unsubscribe() } catch {}
          }
          stopBehavior()
        }
      }, 'sidebar-panel-organizer: mode behaviour')
    }

    return {
      inject: ['slots', 'layout', 'locale'],
      apply,
    }
  },
})
