/**
 * 页签样式：只用 --dsw-alias-* 主题令牌，自绘控件，不引入任何 Harness Client 包。
 *
 * 技能树与设置页都已移除，这里只保留三行组件、ARS 详情与状态样式。
 */
var ZR_STYLE_ID = 'dsh-zrwang-plugin-style'

var ZR_CSS = [
  '.zr-root{display:flex;flex-direction:column;height:100%;min-height:0;font-size:14px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base)}',
  '.zr-head{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid var(--dsw-alias-border-l1);background:var(--dsw-specific-sidebar-fill)}',
  '.zr-head h3{margin:0;font-size:13px;font-weight:600;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
  '.zr-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;padding:5px 12px;font-size:12.5px;font-weight:500;line-height:18px;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);box-shadow:0 1px 2px rgba(15,18,24,.05);cursor:pointer;transition:background .16s ease,border-color .16s ease,box-shadow .16s ease,transform .06s ease}',
  '.zr-btn:hover{background:var(--dsw-alias-bg-layer-2);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 32%,var(--dsw-alias-border-l1))}',
  '.zr-btn:active{transform:translateY(1px);box-shadow:none}',
  '.zr-btn:focus-visible{outline:none;border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-brand-primary) 20%,transparent)}',
  '.zr-btn:disabled{opacity:.55;cursor:default;transform:none;box-shadow:none}',
  '.zr-tree{flex:1;min-height:0;overflow:auto;padding:6px 4px 12px}',
  '.zr-row{display:flex;align-items:flex-start;gap:4px;padding:4px 6px;border-radius:6px;line-height:1.35}',
  '.zr-row:hover{background:var(--dsw-alias-bg-layer-2)}',
  '.zr-row[data-kind="group"]{font-weight:600}',
  '.zr-chev{flex:0 0 18px;width:18px;height:16px;margin-top:1px;border:none;background:none;color:var(--dsw-alias-label-secondary);cursor:pointer;padding:0;font-size:11px;line-height:16px;text-align:center}',
  '.zr-chev[data-empty="1"]{visibility:hidden}',
  '.zr-check{flex:0 0 auto;width:15px;height:15px;margin:2px 0 0;accent-color:var(--dsw-alias-brand-primary);cursor:pointer}',
  '.zr-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}',
  '.zr-title{display:flex;align-items:center;gap:6px;flex-wrap:wrap}',
  '.zr-desc{color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.35;word-break:break-word}',
  '.zr-badge{font-size:12px;color:var(--dsw-alias-label-secondary)}',
  '.zr-tag{display:inline-flex;align-items:center;border-radius:999px;padding:1px 8px;font-size:11px;font-weight:500;line-height:16px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}',
  '.zr-tag.zr-ok{color:var(--dsw-alias-state-success-primary);border-color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 10%,transparent)}',
  '.zr-tag.zr-warn{color:var(--dsw-alias-state-warning-primary);border-color:var(--dsw-alias-state-warning-primary);background:color-mix(in srgb,var(--dsw-alias-state-warning-primary) 10%,transparent)}',
  '.zr-tag.zr-bad{color:var(--dsw-alias-state-error-primary);border-color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,transparent)}',
  '.zr-tag.zr-blocked{color:var(--dsw-alias-state-idle-primary);border-color:var(--dsw-alias-state-idle-primary)}',
  '.zr-row-actions{flex:0 0 auto;display:flex;gap:4px;margin:1px 0 0 4px}',
  '.zr-detailbtn,.zr-repobtn,.zr-bulkbtn{border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-secondary);border-radius:7px;padding:1px 8px;font-size:11px;line-height:18px;cursor:pointer;opacity:.7;transition:opacity .14s ease,color .14s ease,border-color .14s ease,background .14s ease}',
  '.zr-row:hover .zr-detailbtn,.zr-row:hover .zr-repobtn,.zr-row:hover .zr-bulkbtn{opacity:1}',
  '.zr-detailbtn:hover,.zr-repobtn:hover,.zr-bulkbtn:hover{color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}',
  '.zr-repobtn{font-weight:600;opacity:.85}',
  '.zr-detailbtn.zr-active{opacity:1;color:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary);background:var(--dsw-alias-bg-layer-2)}',
  '.zr-detail-card{margin:3px 10px 10px 30px;padding:10px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-2);font-size:12px;line-height:1.6;color:var(--dsw-alias-label-primary);white-space:pre-wrap;word-break:break-word;overflow-wrap:anywhere}',
  '.zr-detail-body{white-space:normal}',
  '.zr-detail-loading{font-size:11.5px;color:var(--dsw-alias-label-secondary)}',
  '.zr-ars-doc{font-size:12px;line-height:1.6;color:var(--dsw-alias-label-primary);max-height:460px;overflow:auto}',
  '.zr-md h3{font-size:13.5px;font-weight:600;margin:8px 0 4px;padding:0}',
  '.zr-md h4{font-size:12.5px;font-weight:600;margin:7px 0 3px;padding:0}',
  '.zr-md p{margin:4px 0;white-space:pre-wrap;word-break:break-word}',
  '.zr-md ul,.zr-md ol{margin:4px 0;padding-left:20px}',
  '.zr-md li{margin:1px 0;line-height:1.55}',
  '.zr-md table{border-collapse:collapse;width:100%;margin:6px 0;font-size:11.5px}',
  '.zr-md th,.zr-md td{border:1px solid var(--dsw-alias-border-l1);padding:3px 6px;text-align:left;vertical-align:top;word-break:break-word}',
  '.zr-md th{background:var(--dsw-alias-bg-layer-2);font-weight:600}',
  '.zr-md code{background:var(--dsw-alias-bg-layer-2);border-radius:3px;padding:0 3px;font-size:11px}',
  '.zr-md pre{margin:5px 0;padding:6px 8px;border-radius:6px;background:var(--dsw-alias-bg-layer-2);overflow:auto;font-size:11px}',
  '.zr-md pre code{padding:0;background:transparent}',
  '.zr-md blockquote{margin:4px 0;padding-left:8px;border-left:2px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-secondary)}',
  '.zr-md hr{border:none;border-top:1px solid var(--dsw-alias-border-l1);margin:8px 0}',
  '.zr-md a{color:var(--dsw-alias-brand-primary);text-decoration:none}',
  '.zr-md a:hover{text-decoration:underline}',
  '.zr-note{padding:8px 10px;font-size:12px;color:var(--dsw-alias-label-secondary)}',
  '.zr-err{margin:6px 10px;padding:6px 8px;border-radius:6px;font-size:12px;color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent)}',
  '.zr-actions{display:flex;gap:8px;margin-top:10px;align-items:center;flex-wrap:wrap}',
]

function installStyle() {
  if (document.getElementById(ZR_STYLE_ID) !== null) return function () {}
  var style = document.createElement('style')
  style.id = ZR_STYLE_ID
  style.textContent = ZR_CSS.join('\n')
  document.head.appendChild(style)
  return function () {
    if (style.parentNode !== null) style.parentNode.removeChild(style)
  }
}
