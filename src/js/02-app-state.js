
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
if (document.querySelector('i[data-lucide]')) window.lucide.createIcons();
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
{{shared:toast.js}}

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
