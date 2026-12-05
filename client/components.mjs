/**
 * 侧栏组件视图：ARS 区块 + 两个 MCP 组件。
 *
 * 技能树已移除；这里只渲染三行开关，以及 ARS 的用法文档与 MCP 的运行状态。
 */

var ZR_PHASE_CLASS = { running: ' zr-ok', starting: ' zr-warn', failed: ' zr-bad', unavailable: ' zr-blocked' }

function ZrCheckbox(props) {
  return h('input', {
    type: 'checkbox',
    className: 'zr-check',
    checked: props.checked === true,
    disabled: props.disabled === true,
    onChange: props.onChange,
    'aria-label': props.label,
  })
}

/** 下一次重连/自愈还剩几秒；宿主算过一次，这里按本地时间再算，轮询间隙也能显示。 */
function zrRetryText(component) {
  var server = component.server || {}
  var at = component.recover !== undefined && component.recover.pendingAt !== undefined
    ? component.recover.pendingAt
    : server.nextRetryAtMs
  if (at === undefined || at === null) return ''
  var seconds = Math.max(1, Math.ceil((at - Date.now()) / 1000))
  return zrT('约 {s} 秒后', { s: seconds })
}

/** 控制健康：MCP 连接正常但桌面控制后端可能已挂，单独显示。 */
function zrControlBroken(control) {
  return control !== undefined && (control.state === 'unavailable' || control.state === 'timeout' || (control.state === 'unknown' && control.error !== undefined))
}

/** 组件行状态文案：用本地模板拼，避免宿主返回的中文状态串在英文界面里露出来。 */
function zrComponentStatus(component) {
  var phase = component.phase === undefined ? 'idle' : component.phase
  var server = component.server || {}
  var control = component.control || {}
  if (phase === 'running') {
    var base = component.toolCount === undefined ? zrT('已启动') : zrT('已启动（{count} 个工具）', { count: component.toolCount })
    if (zrControlBroken(control)) return base + zrT(' · 控制不可用')
    if (control.state === 'user') return base + zrT(' · 你正在操作')
    return base
  }
  if (phase === 'starting') {
    if (server.state === 'reconnecting') {
      var budget = server.maxAttempts === undefined ? '' : '/' + server.maxAttempts
      var wait = zrRetryText(component)
      return wait === ''
        ? zrT('重连中（第 {n}{budget} 次）', { n: (server.attempt || 0) + 1, budget: budget })
        : zrT('重连中（第 {n}{budget} 次，{wait}重试）', { n: (server.attempt || 0) + 1, budget: budget, wait: wait })
    }
    return component.attempt > 0 ? zrT('启动中（第 {n} 次尝试）', { n: component.attempt + 1 }) : zrT('启动中…')
  }
  if (phase === 'failed') {
    if (component.recovering === true && component.recover !== undefined && component.recover.pendingAt !== undefined) {
      return zrT('连接失败，{wait}自动恢复（第 {n} 次）', { wait: zrRetryText(component), n: (component.recover.count || 0) + 1 })
    }
    if (server.reason === 'cleanup') return zrT('上次连接未确认关闭，需要重启 DSH')
    if (server.reason === 'load') return zrT('启动失败（组件加载出错）')
    return zrT('启动失败')
  }
  if (phase === 'unavailable') return zrT('当前 profile 不支持')
  return zrT('未启动')
}

/** ARS 区块行：开关 + 用法文档。 */
function ZrArsRow(props) {
  var ars = props.data.ars
  var openPair = React.useState(false)
  var open = openPair[0]
  var setOpen = openPair[1]
  var docPair = React.useState(null)
  var doc = docPair[0]
  var setDoc = docPair[1]
  if (ars === undefined) return null
  var enabled = props.gates.ars === true
  var toggle = function () {
    var next = !open
    setOpen(next)
    if (next && doc === null) {
      setDoc({ loading: true })
      zrRequest('/ars/doc').then(function (payload) {
        setDoc({ text: payload.text, title: payload.title })
      }, function (reason) {
        setDoc({ failed: reason })
      })
    }
  }
  var badge = ars.injected + '/' + ars.skillCount
  var row = h('div', { className: 'zr-row', 'data-kind': 'group', 'data-blocked': '0', style: { paddingLeft: '6px' } },
    h('button', { className: 'zr-chev', 'data-empty': '1', tabIndex: -1, 'aria-hidden': 'true', onClick: function () { toggle() } }, '▸'),
    h(ZrCheckbox, {
      checked: enabled,
      disabled: props.locked === true,
      label: ars.label,
      onChange: function () { if (props.locked !== true) props.onToggleGate('ars', !enabled) },
    }),
    h('div', { className: 'zr-text' },
      h('div', { className: 'zr-title' },
        h('span', { title: ars.license }, ars.label),
        h('span', { className: 'zr-badge' }, badge),
        enabled !== true ? h('span', { className: 'zr-tag' }, zrT('未注入')) : null
      ),
      h('div', { className: 'zr-desc' }, zrT('论文流水线 · ') + ars.commandCount + zrT(' 个 /ars-* 命令'))
    ),
    h('div', { className: 'zr-row-actions' },
      typeof ars.repo === 'string' && ars.repo.length > 0
        ? h('button', {
          className: 'zr-repobtn',
          title: zrT('在浏览器打开上游 GitHub 项目：') + ars.repo,
          type: 'button',
          onClick: function (event) {
            event.stopPropagation()
            if (props.onOpenRepo !== undefined) props.onOpenRepo('https://github.com/' + ars.repo)
          },
        }, '↗')
        : null,
      h('button', {
        className: 'zr-detailbtn' + (open ? ' zr-active' : ''),
        type: 'button',
        onClick: function (event) { event.stopPropagation(); toggle() },
      }, zrT('详情')))
  )
  if (!open) return row
  var card = h('div', { className: 'zr-detail-card' },
    doc === null || doc.loading === true
      ? h('div', { className: 'zr-detail-loading' }, zrT('正在读取用法…'))
      : (doc.failed !== undefined
        ? h('div', { className: 'zr-detail-body' }, zrT('用法文档读取失败：') + String(doc.failed))
        : h('div', { className: 'zr-ars-doc' }, h(ZrMarkdown, { text: doc.text }))))
  return h(React.Fragment, null, row, card)
}

/** MCP 组件行：开关、状态、重启。 */
function ZrComponentRow(props) {
  var component = props.component
  if (component === undefined) return null
  var locked = props.locked === true
  var toggle = function () {
    if (locked) return
    if (props.onToggleGate !== undefined) props.onToggleGate(component.id, !component.enabled)
  }
  var phase = component.phase || 'idle'
  var control = component.control || {}
  var tagTitle = ''
  if (component.configured !== true) tagTitle = zrT('本机固定落点不可用：') + (component.hint || zrT('缺少可执行文件'))
  else if (zrControlBroken(control)) tagTitle = control.error !== undefined ? control.error : zrT('windows-mcp 的桌面控制后端不可用，点「重启」重建实例')
  else if (control.state === 'user') tagTitle = zrT('windows-mcp 检测到你最近在操作电脑，空闲约 10 秒后恢复')
  else if (control.state === 'ai') tagTitle = zrT('windows-mcp 正由 AI 控制桌面')
  else if (control.state === 'ready') tagTitle = zrT('桌面控制就绪，可以操作鼠标键盘和截图')
  else if (component.server && component.server.lastError) tagTitle = component.server.lastError
  else if (component.server && component.server.error) tagTitle = component.server.error
  else if (component.recover && component.recover.error) tagTitle = component.recover.error
  else if (phase === 'running') tagTitle = zrT('已注册到当前 DSH：MCP 工具会在当前对话的下一条消息起出现在工具表，不需要新开会话')
  else if (phase === 'starting') tagTitle = zrT('启动完成后，MCP 工具从当前对话的下一条消息起生效，不需要新开会话')
  var tagClass = ZR_PHASE_CLASS[phase] || ''
  if (component.configured !== true) tagClass = ' zr-blocked'
  else if (phase === 'running' && zrControlBroken(control)) tagClass = ' zr-bad'
  else if (phase === 'running' && control.state === 'user') tagClass = ' zr-warn'
  var statusText = component.configured !== true ? zrT('未安装') : zrComponentStatus(component)
  var tag = component.enabled === true
    ? h('span', { className: 'zr-tag' + tagClass, title: tagTitle }, statusText)
    : (component.globallyActive === true
      ? h('span', {
        className: 'zr-tag ' + (zrControlBroken(control) ? 'zr-bad' : 'zr-ok'),
        title: zrControlBroken(control)
          ? zrT('其它会话仍在使用，但桌面控制后端不可用；点「重启」重建实例')
          : zrT('其它会话仍在使用，组件保持注册'),
      }, zrControlBroken(control) ? zrT('全局已启动 · 控制不可用') : zrT('全局已启动'))
      : h('span', { className: 'zr-tag' + tagClass, title: tagTitle }, statusText))
  var actions = []
  if (component.restartable === true && props.onMcpAction !== undefined) {
    actions.push(h('button', {
      className: 'zr-bulkbtn',
      type: 'button',
      title: zrT('重建这个 MCP 服务器实例（重置重连预算；MATLAB 重开会话后也用它）'),
      onClick: function (event) {
        event.stopPropagation()
        props.onMcpAction(component.id, 'restart')
      },
    }, zrT('重启')))
  }
  return h('div', { className: 'zr-row', 'data-kind': 'group', 'data-blocked': '0', style: { paddingLeft: '6px' } },
    h('button', { className: 'zr-chev', 'data-empty': '1', tabIndex: -1, 'aria-hidden': 'true' }, '▸'),
    h(ZrCheckbox, {
      checked: component.enabled === true,
      disabled: locked || component.configured !== true,
      label: zrT(component.label),
      onChange: toggle,
    }),
    h('div', { className: 'zr-text' },
      h('div', { className: 'zr-title' },
        h('span', null, zrT(component.label)),
        tag
      ),
      h('div', { className: 'zr-desc' }, zrT(component.desc) + ' · ' + zrT('手动开关'))
    ),
    actions.length > 0 ? h('div', { className: 'zr-row-actions' }, actions) : null
  )
}

/** 三个区块的容器。 */
function ZrComponentsView(props) {
  var data = props.data
  return h(React.Fragment, null,
    h('div', { className: 'zr-tree' },
      h(ZrArsRow, {
        data: data,
        gates: data.session.gates,
        locked: props.locked,
        onToggleGate: props.onToggleGate,
        onOpenRepo: props.onOpenRepo,
      }),
      (data.components || []).map(function (component) {
        return h(ZrComponentRow, {
          key: component.id,
          component: component,
          locked: props.locked,
          onToggleGate: props.onToggleGate,
          onMcpAction: props.onMcpAction,
        })
      }),
      props.actionError !== null && props.actionError !== undefined
        ? h('div', { className: 'zr-note' }, props.actionError)
        : null
    )
  )
}
