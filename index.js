/**
 * Host 半：声明可实时同步到浏览器端的配置 schema，并提供读写该配置的本地 HTTP 路由。
 * 页面行为完全在 client.js 中实现；Host 端只有配置与配置读写。
 */
import z from '@deepseek-ai/schemastery'

export const name = 'sidebar-panel-organizer'

const MODES = ['unpin', 'topbar', 'off']
const DEFAULT_MODE = 'unpin'
const DEFAULT_SETTINGS_MENU = true
const CONFIG_PATH = '/sidebar-panel-organizer/config'
const MAX_BODY_BYTES = 8192

/**
 * 插件配置。mode 是 volatile 字段：保存后实时推送到浏览器端，无需重载插件。
 * 页面的设置表单通过下方路由写入该字段；也可以直接改 profile 的 patch。
 */
export const Config = z.object({
  mode: z.union(MODES)
    .default(DEFAULT_MODE)
    .volatile()
    .description('左侧栏全局面板入口的处理方式：unpin = 启动后自动取消固定（收进「更多」）；topbar = 隐藏左侧面板导航并移入 Windows 标题栏的「插件」下拉菜单；off = 不做处理。'),
  settingsMenu: z.boolean()
    .default(DEFAULT_SETTINGS_MENU)
    .volatile()
    .description('topbar 模式下，是否在 Windows 标题栏「插件」右侧再增加一个「设置」下拉菜单，列出设置中的各个分区并直接打开对应分区。'),
})

/** 读取 volatile 引用或普通值的当前配置值。 */
function readModeField(field) {
  let raw = field
  if (raw !== null && typeof raw === 'object' && typeof raw.get === 'function') {
    try {
      raw = raw.get()
    } catch {
      raw = undefined
    }
  }
  return MODES.includes(raw) ? raw : DEFAULT_MODE
}

/** 读取 volatile 引用或普通值的当前布尔配置值。 */
function readSettingsMenuField(field) {
  let raw = field
  if (raw !== null && typeof raw === 'object' && typeof raw.get === 'function') {
    try {
      raw = raw.get()
    } catch {
      raw = undefined
    }
  }
  return typeof raw === 'boolean' ? raw : DEFAULT_SETTINGS_MENU
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
  })
  response.end(JSON.stringify(payload))
}

/**
 * patched endpoint 的同源判断，兼容 Desktop 代理剥离 Origin/Host 的情况。
 * 若请求带 sec-fetch-site: cross-site 或 Origin 与 Host 不同则拒绝。
 */
function sameOrigin(request) {
  const headers = request.headers ?? {}
  if (headers['sec-fetch-site'] === 'cross-site') return false
  const host = headers.host
  const origin = headers.origin
  if (origin === undefined) return true
  if (host === undefined) return true
  try {
    const parsed = new URL(origin)
    if (parsed.host === host) return true
    // Chrome 151+ 省略 loopback 的显式端口：仅在本机回环地址上放宽端口比较。
    if (parsed.port === '') {
      const hostName = host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.split(':')[0]
      if ((hostName === '127.0.0.1' || hostName === 'localhost' || hostName === '[::1]') && parsed.hostname === hostName) {
        return true
      }
    }
    return false
  } catch {
    return false
  }
}

async function readJsonBody(request, response) {
  request.setTimeout?.(15_000, () => { request.destroy() })
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > MAX_BODY_BYTES) {
      sendJson(response, 413, { error: 'request body too large' })
      return { ok: false }
    }
    chunks.push(buffer)
  }
  try {
    return { ok: true, value: JSON.parse(Buffer.concat(chunks, size).toString('utf8')) }
  } catch {
    sendJson(response, 400, { error: 'invalid JSON body' })
    return { ok: false }
  }
}

/**
 * @param ctx - Host 上下文。
 * @param config - Loader 解析后的插件配置；volatile 字段是实时引用。
 */
export function apply(ctx, config) {
  const currentMode = () => readModeField(config?.mode)
  const currentSettingsMenu = () => readSettingsMenuField(config?.settingsMenu)

  // webServer 是可选服务：没有 Web 端的 profile 中插件仍然激活，只是不注册路由。
  ctx.inject(['webServer'], (scope) => {
    scope.effect(() => scope.webServer.register({
      kind: 'exact',
      path: CONFIG_PATH,
      handler: async (request, response) => {
        try {
          if (request.method === 'GET') {
            sendJson(response, 200, { mode: currentMode(), settingsMenu: currentSettingsMenu() })
            return
          }
          if (request.method !== 'POST') {
            response.writeHead(405, { allow: 'GET, POST' })
            response.end()
            return
          }
          if (!sameOrigin(request)) {
            sendJson(response, 403, { error: 'untrusted origin' })
            return
          }
          const body = await readJsonBody(request, response)
          if (!body.ok) return
          const mode = body.value?.mode
          const settingsMenu = body.value?.settingsMenu
          const hasMode = mode !== undefined
          const hasSettingsMenu = settingsMenu !== undefined
          if (!hasMode && !hasSettingsMenu) {
            sendJson(response, 400, { error: 'mode or settingsMenu is required' })
            return
          }
          if (hasMode && (typeof mode !== 'string' || !MODES.includes(mode))) {
            sendJson(response, 400, { error: `mode must be one of: ${MODES.join(', ')}` })
            return
          }
          if (hasSettingsMenu && typeof settingsMenu !== 'boolean') {
            sendJson(response, 400, { error: 'settingsMenu must be a boolean' })
            return
          }
          const entry = ctx.fiber?.entry
          const editor = ctx.get('configEditor')
          if (entry === undefined || editor === undefined) {
            sendJson(response, 503, { error: 'Configuration editor is unavailable in this profile' })
            return
          }
          await editor.edit(entry, (current) => ({
            ...(current !== null && typeof current === 'object' && !Array.isArray(current) ? current : {}),
            ...(hasMode ? { mode } : {}),
            ...(hasSettingsMenu ? { settingsMenu } : {}),
          }))
          sendJson(response, 200, {
            ok: true,
            mode: hasMode ? mode : currentMode(),
            settingsMenu: hasSettingsMenu ? settingsMenu : currentSettingsMenu(),
          })
        } catch (error) {
          sendJson(response, 500, { error: error instanceof Error ? error.message : String(error) })
        }
      },
    }), 'sidebar-panel-organizer: configuration route')
  })
}
