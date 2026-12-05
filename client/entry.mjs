/**
 * 浏览器半侧入口：向 dsh-better-sidebar 注册「My DSH」页签。
 *
 * 页签只在打开时请求宿主接口；所有状态由宿主负责，客户端不缓存跨会话选择。
 * 只渲染三个区块：ARS、MathWorks 组件、Windows MCP 组件。
 */
var ZR_TAB_ID = 'dsh-zrwang-plugin'
var ZR_PACKAGE = 'dsh-zrwang-plugin'

function ZrIcon(size) {
  return h('img', {
    src: ZR_ICON_DATA,
    width: size,
    height: size,
    alt: '',
    style: { display: 'block', objectFit: 'contain', borderRadius: '4px' },
  })
}

function ZrPanel(props) {
  var scope = props.scope
  var query = '/state?sessionId=' + encodeURIComponent(scope.sessionId)
  var pair = zrUseAsync(function () { return zrRequest(query) }, [scope.sessionId])
  var state = pair[0]
  var setState = pair[1]
  var reload = pair[2]
  var busyPair = React.useState(false)
  var busy = busyPair[0]
  var setBusy = busyPair[1]
  var actionErrorPair = React.useState(null)
  var actionError = actionErrorPair[0]
  var setActionError = actionErrorPair[1]

  var mergePayload = function (payload) {
    setState({ loading: false, error: null, value: payload })
  }

  var post = function (path, body, optimistic) {
    var previous = state.value
    if (optimistic !== undefined && previous !== null) {
      setState({ loading: false, error: null, value: optimistic(previous) })
    }
    setBusy(true)
    setActionError(null)
    return zrRequest(path, body).then(mergePayload, function (reason) {
      if (previous !== null) setState({ loading: false, error: null, value: previous })
      setActionError(zrErrorText(reason))
    }).then(function () { setBusy(false); refreshUntilMcpSettled() })
  }

  // MCP 组件是异步启动的：勾选/切换后轮询到“已启动 / 启动失败”。
  // 重连和自动恢复可能持续几分钟，所以不在 20 次后放弃；有明确结论才停。
  var pollRef = React.useRef(null)
  var refreshUntilMcpSettled = function () {
    if (pollRef.current !== null) return
    var attempts = 0
    var tick = function () {
      attempts += 1
      pollRef.current = null
      zrRequest('/resync', { sessionId: scope.sessionId }).then(function (payload) {
        mergePayload(payload)
        var components = payload.components || []
        var pending = false
        var slow = false
        for (var i = 0; i < components.length; i += 1) {
          var item = components[i]
          if (item.enabled !== true) continue
          if (item.phase === 'starting' || item.phase === 'idle') pending = true
          else if (item.phase === 'failed' && item.recovering === true) { pending = true; slow = true }
        }
        if (pending && attempts < 360) pollRef.current = setTimeout(tick, slow ? 4000 : 1500)
      }, function () {
        if (attempts < 360) pollRef.current = setTimeout(tick, 3000)
      })
    }
    pollRef.current = setTimeout(tick, 600)
  }

  React.useEffect(function () {
    return function () {
      if (pollRef.current !== null) clearTimeout(pollRef.current)
    }
  }, [])

  // 打开面板时如果组件还处于启动中/刚启用，也自动轮询到结果。
  React.useEffect(function () {
    if (state.value === null) return
    var components = state.value.components || []
    for (var i = 0; i < components.length; i += 1) {
      var item = components[i]
      if (item.enabled === true && (item.phase === 'starting' || item.phase === 'idle'
        || (item.phase === 'failed' && item.recovering === true))) {
        refreshUntilMcpSettled()
        return
      }
    }
  }, [state.value])

  var mcpAction = function (componentId, action) {
    setActionError(null)
    zrRequest('/mcp', { action: action, component: componentId }).then(function (payload) {
      if (payload !== undefined && payload !== null && payload.ok === false && payload.detail !== undefined) {
        setActionError(String(payload.detail))
      }
      return zrRequest('/resync', { sessionId: scope.sessionId })
    }).then(mergePayload, function (reason) {
      setActionError(zrErrorText(reason))
    }).then(function () { refreshUntilMcpSettled() })
  }

  var toggleGate = function (id, value) {
    // 只提交被点的这一个开关，由服务端合并；不要用整份快照，避免连点时互相覆盖。
    var gates = {}
    gates[id] = value
    post('/session', { sessionId: scope.sessionId, gates: gates }, function (previous) {
      var copy = {}
      for (var field in previous) copy[field] = previous[field]
      copy.session = {}
      for (var item in previous.session) copy.session[item] = previous.session[item]
      copy.session.gates = {}
      for (var nodeId in previous.session.gates) copy.session.gates[nodeId] = previous.session.gates[nodeId]
      copy.session.gates[id] = value
      return copy
    })
  }

  var openRepo = function (url) {
    zrRequest('/open-url', { url: url }).catch(function (reason) {
      setActionError(zrT('打开 GitHub 项目失败：') + zrErrorText(reason))
    })
  }

  var header = h('div', { className: 'zr-head' },
    h('h3', { title: 'dsh-zrwang-plugin' }, 'My DSH'),
    h('button', { className: 'zr-btn', onClick: reload, disabled: busy, title: zrT('重新读取') }, zrT('刷新'))
  )

  if (state.loading && state.value === null) return h('div', { className: 'zr-root' }, header, h('div', { className: 'zr-note' }, zrT('正在读取组件状态…')))
  if (state.error !== null) {
    return h('div', { className: 'zr-root' }, header,
      h('div', { className: 'zr-err' }, zrT('读取失败：') + state.error),
      h('div', { className: 'zr-actions', style: { padding: '0 10px' } },
        h('button', { className: 'zr-btn', onClick: reload }, zrT('重试')))
    )
  }
  var data = state.value
  return h('div', { className: 'zr-root' },
    header,
    actionError !== null
      ? h('div', { className: 'zr-err' },
        actionError,
        h('div', { className: 'zr-actions', style: { marginTop: '4px' } },
          h('button', {
            className: 'zr-btn',
            onClick: function () {
              setActionError(null)
              reload()
            },
          }, zrT('重试/刷新'))))
      : null,
    h(ZrComponentsView, {
      data: data,
      busy: busy,
      // 开关不跟 busy 锁：连点两个组件时不能丢第二次点击，服务端会合并并串行写入。
      locked: false,
      actionError: null,
      onToggleGate: toggleGate,
      onMcpAction: mcpAction,
      onOpenRepo: openRepo,
    })
  )
}

/** 旧版本页签 id 是 `dsh-zrwang-plugin:skills`，把浏览器里保存的侧栏布局迁移到新 id。 */
function migrateSidebarLayout() {
  var oldId = 'dsh-zrwang-plugin:skills'
  var migrated = 0
  try {
    for (var index = 0; index < localStorage.length; index += 1) {
      var key = localStorage.key(index)
      if (key === null || key.indexOf('dsh.sidebar-right') !== 0) continue
      var value = localStorage.getItem(key)
      if (value === null || value.indexOf(oldId) < 0) continue
      localStorage.setItem(key, value.split(oldId).join(ZR_TAB_ID))
      migrated += 1
    }
  } catch (error) {
    migrated = -1
  }
  if (migrated !== 0) zrRequest('/event', { kind: 'tab-id-migrated', detail: { migrated: migrated } }).catch(function () {})
}

/**
 * 没有 dsh-better-sidebar 时的回退：注册成 DSH 原生右侧栏页签。
 * 页签类型先在 sidebarRightTabs 注册，内容再挂到 sidebar.right.pane.tab（按类型 id 关联）。
 */
function registerNativeSidebar(ctx, report) {
  var scope = ctx.inject(['slots', 'sidebarRightTabs', 'sidebarRight'], function (inner) {
    zrEffect(inner, function () {
      var disposer = inner.sidebarRightTabs.register({
        id: ZR_PACKAGE,
        kind: 'dsh-zrwang-plugin',
        priority: 'extension',
        title: function () { return 'My DSH' },
        guide: [{
          id: 'open',
          order: 60,
          title: function () { return 'My DSH' },
          description: function () { return zrT('按会话开关 ARS 与两个 MCP 组件') },
        }],
      })
      report(true)
      zrRequest('/event', { kind: 'native-tab-registered' }).catch(function () {})
      return disposer
    }, 'dsh-zrwang-plugin: native sidebar type')
    zrEffect(inner, function () {
      return inner.slots.inject('sidebar.right.pane.tab', function () {
        return inner.slots.register({ name: 'sidebar.right.pane.tab', key: ZR_PACKAGE }, function ZrNativePanelHost(props) {
          return h(ZrPanel, { scope: { sessionId: props.sessionId, cwd: props.cwd || '' } })
        })
      })
    }, 'dsh-zrwang-plugin: native sidebar body')
  })
  return scope
}

function apply(ctx) {
  zrEffect(ctx, function () { return installStyle() }, 'dsh-zrwang-plugin: style')
  zrRequest('/event', { kind: 'client-apply', detail: { version: ZR_VERSION } }).catch(function () {})
  migrateSidebarLayout()
  var nativeScope = null
  var nativeRegistered = false
  var betterReady = false
  var registerNative = function () {
    if (betterReady || nativeRegistered) return
    nativeScope = registerNativeSidebar(ctx, function (ok) { nativeRegistered = ok === true })
  }
  var register = function (scope) {
    var service = scope.betterSidebar !== undefined ? scope.betterSidebar : (typeof scope.get === 'function' ? scope.get('betterSidebar') : undefined)
    if (service === undefined || typeof service.registerTab !== 'function') return
    betterReady = true
    // 原生回退页签如果已经建好，切换成 better-sidebar 页签并撤掉回退，避免两个入口。
    if (nativeScope !== null) {
      try { if (typeof nativeScope.dispose === 'function') nativeScope.dispose() } catch (error) { /* 忽略 */ }
      nativeScope = null
      nativeRegistered = false
    }
    zrEffect(scope, function () {
      var disposer = service.registerTab({
        id: ZR_TAB_ID,
        title: function () { return 'My DSH' },
        description: function () { return zrT('按会话开关 ARS 与两个 MCP 组件') },
        icon: function (size) { return ZrIcon(size) },
        order: 40,
        single: true,
        onOpen: function () {
          zrRequest('/event', { kind: 'tab-open' }).catch(function () {})
        },
        // 用一层无 hooks 的宿主组件包住，保证 hooks 属于本页签自己的 fiber
        component: function ZrPanelHost(props) { return h(ZrPanel, props) },
      })
      zrRequest('/event', { kind: 'tab-registered', detail: { id: ZR_TAB_ID } }).catch(function () {})
      return disposer
    }, 'dsh-zrwang-plugin: sidebar tab')
  }
  if (typeof ctx.inject === 'function') ctx.inject(['betterSidebar'], register)
  else if (ctx.betterSidebar !== undefined) register(ctx)
  // betterSidebar 可能比本插件晚就绪：等 2 秒；仍没有就退回 DSH 原生右侧栏页签。
  if (typeof setTimeout === 'function') {
    setTimeout(function () { registerNative() }, 2000)
  }
}

var zrPlugin = {
  inject: ['slots'],
  apply: apply,
}
