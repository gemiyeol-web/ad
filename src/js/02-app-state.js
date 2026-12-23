
if (window.pdfjsLib) {
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}
const STORAGE_KEY_HISTORY = 'coupang_inv_history_v2';
const STORAGE_KEY_META = 'coupang_inv_meta_v2';
const STORAGE_KEY_SETTINGS = 'coupang_inv_settings_v2';
let historyDb = { byDate: {} };
let productMetaDb = {};
let appSettings = {
leadTime: 7,
velocityBasis: 'VELOCITY_7D',
anomalySensitivity: 'STANDARD',
logoUrl: '',
groupByStock: true
};
let activeDate = '';
let currentMainTab = 'dashboard';
let currentDeliveryFilter = 'ALL';

let adScope='AD',pmStatus='ALL';
const nonFields={SearchCount:'검색량',Clicks:'클릭수',CTR:'클릭률',SDPCVR:'상세 전환율',CVR:'전환율',TotalGMV:'전체 매출',CartCount:'장바구니'};
function metricCell(value,stats,key){
 const delta=stats[key+'Delta']||'',trend=stats[key+'Trend']||'';
 const short=trend.replace(/평균\s*대비\s*/,'');
 const detail=[delta,trend].filter(Boolean).join(' · ');
 const line=[delta,short].filter(Boolean).join(' · ')||'—';
 return '<td class="ad-value" title="'+escHtml([value,detail].filter(Boolean).join(' · '))+'"><strong>'+value+'</strong><small class="'+(/^[+↑▲]/.test(delta)?'rise':/^[-−↓▼]/.test(delta)?'fall':'')+'">'+escHtml(line)+'</small></td>';
}
function signalRank(r){return (r.adStats?.statusWarning?100:0)+(r.adStats?.signals?.length||0)}
function signalCell(r){
 const {statusWarning='',signals=[]}=r.adStats||{};
 const status=statusWarning.replace(/추천 일예산 보기.*$/,'').trim()||'상태 정보 없음';
 const info=signals.map(x=>x.replace('다음주 인기 시즌 카테고리','시즌 인기').replace('광고로 상위 노출 달성','상위 노출')).join(' · ')||'신호 없음';
 const tip=escHtml([statusWarning,...signals,'광고 보고서 열기'].filter(Boolean).join(' · '));
 return `<button type="button" class="ad-signal" title="${tip}" aria-label="${tip}" onclick="openAdReportModal('${escJsAttr(r.id)}')"><strong>${escHtml(status)}</strong><small>${escHtml(info)}</small></button>`;
}
function nonCells(row){
 const stats=row.nonStats||{};
 return Object.keys(nonFields).map(key=>{
 const value=stats[key],suffix=['CTR','SDPCVR','CVR'].includes(key)?'%':key==='TotalGMV'?'원':'';
 return metricCell(value==null?'—':Number(value).toLocaleString('ko-KR')+suffix,stats,key);
 }).join('')
}
const adFields={impressions:'광고 노출',clicks:'광고 클릭',ctr:'클릭률',cvr:'전환율',adRevenue:'광고 전환 매출'};
function adValue(r,key){
 const n=r.adStats?.[key];
 if(n==null)return '—';
 return Number(n).toLocaleString('ko-KR')+(['ctr','cvr'].includes(key)?'%':key==='adRevenue'?'원':'');
}
function pmState(id){
 const item=historyDb.byDate[activeDate]?.items?.[id];
 return !item?'NA':item.isAdvertised?(hasNon(item)?'BOTH':'AD'):'NON';
}
let currentSort={key:'velocity',dir:'desc'};
let lastOptionRows = [];
let lastGroupedRows = [];
let lastDisplayRows = [];
let expandedGroupKeys = new Set();
let activeDetailTarget = null;
let detailChartRangeDays = 30;

const $ = (id) => document.getElementById(id);
function escHtml(str) {
if (str === null || str === undefined) return '';
return String(str)
.replace(/&/g, '&amp;')
.replace(/</g, '&lt;')
.replace(/>/g, '&gt;')
.replace(/"/g, '&quot;')
.replace(/'/g, '&#39;');
}
function escJsAttr(str) {
if (str === null || str === undefined) return '';
const jsEsc = String(str)
.replace(/\\/g, '\\\\')
.replace(/'/g, "\\'")
.replace(/"/g, '\\"')
.replace(/\r/g, '\\r')
.replace(/\n/g, '\\n');
return escHtml(jsEsc);
}
function sanitizeUrl(url) {
const s = (url || '').trim();
if (!s) return '';
return /^https?:\/\//i.test(s) ? s : '';
}
function safeLucideIcons() {
if (window.lucide && typeof window.lucide.createIcons === 'function') {
window.lucide.createIcons();
}
}
function escCsv(val) {
const s = (val === null || val === undefined) ? '' : String(val);
if (s.includes('"') || s.includes(',') || s.includes('\n')) {
return '"' + s.replace(/"/g, '""') + '"';
}
return s;
}
function triggerCsvDownload(filename, csvContent) {
const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
const url = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = filename;
document.body.appendChild(a);
a.click();
document.body.removeChild(a);
URL.revokeObjectURL(url);
}
function showToast(message,type){
 const raw=String(message??'').trim()
 if(!raw||!document.body)return
 const kind=({danger:'error',error:'error',warn:'warning',warning:'warning',success:'success'})[type]||
 (/^(❌|🚫)|실패|오류|하지 못했/.test(raw)?'error':/^⚠|없습니다|해 주세요|해주세요/.test(raw)?'warning':/^✅|완료|되었습니다|했습니다|복사됨/.test(raw)?'success':'info')
 const msg=raw.replace(/^(?:✅|❌|⚠|ℹ|🚫|✔|📋|📂|💾|🎉|⏳|🔄|📥|📤|📝|📁|❗)\uFE0F?\s*/u,'')||raw
 let host=document.getElementById('zd-notices')
 if(!host?.shadowRoot){
  host?.remove()
  host=document.createElement('div')
  host.id='zd-notices'
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`<style>
   :host{all:initial!important;position:fixed!important;inset:auto 0 var(--notice-bottom,20px)!important;margin:auto!important;width:min(460px,calc(100vw - 32px))!important;height:auto!important;overflow:visible!important;pointer-events:none!important;z-index:2147483647!important;display:grid!important;gap:8px!important;justify-items:center!important;font:600 14px/1.5 Pretendard,"Malgun Gothic",sans-serif!important}
   .note{display:flex;align-items:center;gap:10px;box-sizing:border-box;max-width:100%;min-width:0;padding:11px 18px 11px 12px;border-radius:23px;background:linear-gradient(145deg,#fffffff2,#eff7ffce);border:1px solid #ffffffef;box-shadow:inset 0 1px 1px #fff9,0 6px 22px #122b5326,0 1px 4px #162f5715;backdrop-filter:blur(22px) saturate(155%);color:#172941;--tone:#245fcc;animation:appear .23s cubic-bezier(.2,.8,.25,1) both}
   .success{--tone:#07805d}.warning{--tone:#aa5900}.error{--tone:#c82d49}
   :host([data-night]) .note{background:linear-gradient(145deg,#273b55ef,#111e32df);border-color:#dceaff45;box-shadow:inset 0 1px 1px #fff2,0 6px 24px #0004;color:#f5faff;--tone:#8ebaff}
   :host([data-night]) .success{--tone:#63e3b4}:host([data-night]) .warning{--tone:#ffcd76}:host([data-night]) .error{--tone:#ff95a6}
   svg{flex:none;width:18px;height:18px;padding:4px;color:var(--tone);background:color-mix(in srgb,currentColor 12%,transparent);border-radius:50%}
   span{min-width:0;overflow-wrap:anywhere;word-break:keep-all;white-space:pre-line;max-height:22vh;overflow:auto;pointer-events:auto;user-select:text}
   .out{animation:appear .16s ease-in reverse both}
   @keyframes appear{from{opacity:0;transform:translateY(8px) scale(.97)}to{opacity:1;transform:none}}
   @media(prefers-reduced-motion:reduce){.note{animation:none}}
  </style>`
  document.body.append(host)
  const place=()=>{
   const html=document.documentElement,bar=document.getElementById('zalnet-utility-footer')
   const h=bar?.offsetHeight?Math.max(0,innerHeight-bar.getBoundingClientRect().top):parseFloat(getComputedStyle(html).paddingBottom)||0
   host.style.setProperty('--notice-bottom',h+20+'px')
   host.toggleAttribute('data-night',!!document.querySelector('html:is(.theme-dark,.dark,.zalnet-dark,[data-theme="dark"]),body:is(.theme-dark,.dark,.zalnet-dark,[data-theme="dark"])'))
  }
  const ro=new ResizeObserver(place),mo=new MutationObserver(place)
  ro.observe(document.documentElement)
  const footer=document.getElementById('zalnet-utility-footer')
  if(footer)ro.observe(footer)
  for(const el of [document.documentElement,document.body])mo.observe(el,{attributes:true,attributeFilter:['class','data-theme']})
  window.addEventListener('resize',place)
  host.dispose=()=>{ro.disconnect();mo.disconnect();window.removeEventListener('resize',place);host.remove()}
  place()
 }
 const root=host.shadowRoot
 if(host.showPopover){
  host.popover='manual'
  if(host.matches(':popover-open'))host.hidePopover()
  host.showPopover()
 }
 const note=document.createElement('div')
 note.className='note '+kind
 note.setAttribute('role',kind==='error'?'alert':'status')
 const path={success:'M5 12l5 5L20 7',warning:'M12 7v6m0 4v.1',info:'M12 11v6m0-10v.1',error:'M7 7l10 10M7 17 17 7'}[kind]
 note.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg><span></span>`
 note.lastChild.textContent=msg
 for(const old of root.querySelectorAll('.note'))if(old.textContent===msg)old.remove()
 root.append(note)
 while(root.childElementCount>4||root.childElementCount>2&&host.offsetHeight>innerHeight*.55)root.children[1].remove()
 let timer
 const start=()=>{timer=setTimeout(()=>{
   note.classList.add('out')
   setTimeout(()=>{note.remove();if(!root.querySelector('.note'))host.dispose()},170)
 },Math.min(12000,Math.max(kind==='error'?5000:3200,msg.length*75)))}
 note.onmouseenter=()=>clearTimeout(timer)
 note.onmouseleave=start
 start()
}

function showConfirmModal(title, message, onConfirm) {
$('confirmModalTitle').textContent = title;
$('confirmModalMessage').textContent = message;
$('adSettings').close();const modal = $('customConfirmModal');
modal.classList.remove('hidden');
const cleanup = () => {
modal.classList.add('hidden');
$('btnConfirmOk').onclick = null;
$('btnConfirmCancel').onclick = null;
};
$('btnConfirmCancel').onclick = cleanup;
$('btnConfirmOk').onclick = () => {
cleanup();
if (typeof onConfirm === 'function') onConfirm();
};
}
window.copyTextToClipboard = function(text, label = 'ID') {
const clean = String(text || '').trim();
if (!clean) return;
const ta = document.createElement('textarea');
ta.value = clean;
ta.style.position = 'fixed';
ta.style.left = '-9999px';
document.body.appendChild(ta);
ta.select();
try {
document.execCommand('copy');
showToast(`${label} 복사됨: ${clean}`, 'success');
} catch (e) {
showToast('클립보드 복사에 실패했습니다.', 'error');
}
document.body.removeChild(ta);
};
const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];
function getTodayStr() {
const d = new Date();
const yyyy = d.getFullYear();
const mm = String(d.getMonth() + 1).padStart(2, '0');
const dd = String(d.getDate()).padStart(2, '0');
return `${yyyy}-${mm}-${dd}`;
}
function getWeekdayKo(dateStr) {
if (!dateStr) return '';
const parts = dateStr.split('-').map(Number);
if (parts.length !== 3) return '';
const dt = new Date(parts[0], parts[1] - 1, parts[2]);
return WEEKDAYS_KO[dt.getDay()] || '';
}
function formatFullDate(dateStr) {
if (!dateStr) return '';
const w = getWeekdayKo(dateStr);
return `${dateStr.replace(/-/g, '.')}${w ? `(${w})` : ''}`;
}
function formatShortDate(dateStr) {
if (!dateStr) return '';
const parts = dateStr.split('-');
if (parts.length !== 3) return dateStr;
const w = getWeekdayKo(dateStr);
return `${parts[1]}/${parts[2]}${w ? `(${w})` : ''}`;
}
