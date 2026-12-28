function parseCsvText(rawText) {
const text = rawText.replace(/^\uFEFF/, '');
const rows = [];
let row = [];
let cur = '';
let inQuotes = false;
for (let i = 0; i < text.length; i++) {
const ch = text[i];
if (inQuotes) {
if (ch === '"' && text[i + 1] === '"') {
cur += '"';
i++;
} else if (ch === '"') {
inQuotes = false;
} else {
cur += ch;
}
} else {
if (ch === '"') {
inQuotes = true;
} else if (ch === ',') {
row.push(cur);
cur = '';
} else if (ch === '\r' || ch === '\n') {
if (ch === '\r' && text[i + 1] === '\n') i++;
row.push(cur);
if (row.some(c => c.trim() !== '')) rows.push(row);
row = [];
cur = '';
} else {
cur += ch;
}
}
}
if (cur !== '' || row.length > 0) {
row.push(cur);
if (row.some(c => c.trim() !== '')) rows.push(row);
}
return rows;
}
async function handleProductMasterCsvUpload(file) {
if (!file) return;
try {
const text = await file.text();
const parsedRows = parseCsvText(text);
if (parsedRows.length < 2) {
showToast('CSV 파일에 유효한 데이터가 없습니다.', 'warning');
return;
}
let updated = 0;
for (let i = 1; i < parsedRows.length; i++) {
const cols = parsedRows[i];
const id = (cols[0] || '').trim();
if (!id) continue;
if (!productMetaDb[id]) productMetaDb[id] = {};
if (cols[1]) productMetaDb[id].originalName = cols[1].trim();
productMetaDb[id].stockGroup = (cols[2] || '').trim();
const mult = (cols[3] || '').trim();
productMetaDb[id].packMultiplier = mult === '' ? '' : Math.max(1, parseInt(mult, 10) || 1);
productMetaDb[id].alias = (cols[4] || '').trim();
const delivRaw = (cols[5] || '').trim().toUpperCase();
productMetaDb[id].deliveryType = (delivRaw === 'ROCKET' || delivRaw.includes('로켓배송'))
? 'ROCKET'
: ((delivRaw === 'FRESH' || delivRaw.includes('프레시')) ? 'FRESH' : '');
productMetaDb[id].imageUrl = (cols[6] || '').trim();
productMetaDb[id].productUrl = (cols[7] || '').trim();
const lt = (cols[8] || '').trim();
productMetaDb[id].leadTime = lt === '' ? '' : Math.max(1, parseInt(lt, 10) || 7);
productMetaDb[id].memo = (cols[9] || '').trim();
productMetaDb[id].starred = (cols[10] || '').trim().toUpperCase() === 'Y';
productMetaDb[id].hidden = (cols[11] || '').trim().toUpperCase() === 'Y';
updated++;
}
saveStateToStorage();
renderProductManagerTable();
refreshAllUI();
showToast(`제품 리스트 ${updated}건 일괄 반영 완료!`, 'success');
} catch (e) {
showToast('CSV 업로드 중 오류가 발생했습니다.', 'error');
}
}
window.loadSampleDemoData = function() {
const dates = ['2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'];
const sampleProducts = [
{
id: '72441269781',
name: '로앤 퓨어 바닐라 익스트랙, 118ml, 1개',
deliv: 'ROCKET',
price: 24770,
stocks: [340, 328, 315, 302, 275, 267, 254, 240],
winner: [true, true, true, true, true, true, true, true],
ad: true,
adWarn: '최근 7일 연속 예산 부족',
signals: ['다음주 인기 시즌 카테고리', '광고로 상위 노출 달성'],
starred: true
},
{
id: '72441269786',
name: '로앤 퓨어 바닐라 익스트랙, 118ml, 6개',
deliv: 'ROCKET',
price: 138000,
stocks: [56, 54, 52, 50, 45, 44, 42, 40],
winner: [true, true, true, true, true, true, true, true],
ad: false,
adWarn: '',
signals: [],
starred: true
},
{
id: '5616843547',
name: '쿠킹플러스 머핀 유산지 55mm 200p, 화이트, 3개',
deliv: 'ROCKET',
price: 7750,
stocks: [1080, 1055, 1030, 1005, 950, 918, 860, 795],
winner: [true, true, true, true, true, true, true, true],
ad: true,
adWarn: '',
signals: ['광고로 상위 노출 달성'],
starred: false
},
{
id: '81672438721',
name: '이지에스 진공포장기 Z VS30A, VS30A(블루)',
deliv: 'ROCKET',
price: 28900,
stocks: [45, 39, 33, 27, 16, 11, 6, 3],
winner: [true, true, true, true, true, true, true, true],
ad: true,
adWarn: '최근 3일 이상 노출 부족',
signals: [],
starred: true
},
{
id: '94073531620',
name: '닥터외트커 바닐라빈페이스트, 1개, 50g',
deliv: 'FRESH',
price: 16350,
stocks: [110, 96, 82, 68, 52, 49, 47, 45],
winner: [true, true, true, true, false, false, false, false],
ad: false,
adWarn: '',
signals: [],
starred: false
},
{
id: '86695365332',
name: '쿠킹플러스 코팅 머핀컵 100p, 크래프트, 1개',
deliv: 'ROCKET',
price: 5010,
stocks: [420, 405, 390, 375, 350, 335, 669, 650],
winner: [true, true, true, true, true, true, true, true],
ad: true,
adWarn: '',
signals: ['다음주 인기 시즌 카테고리'],
starred: false
}
];
historyDb = { byDate: {} };
productMetaDb = {};
dates.forEach((d, idx) => {
historyDb.byDate[d] = { items: {} };
sampleProducts.forEach(sp => {
if (!productMetaDb[sp.id]) {
productMetaDb[sp.id] = {
originalName: sp.name,
alias: '',
deliveryType: sp.deliv,
stockGroup: '',
packMultiplier: '',
imageUrl: '',
productUrl: `https://www.coupang.com/vp/products/${sp.id}`,
leadTime: '',
memo: '',
starred: sp.starred,
hidden: false
};
}
const st = sp.stocks[idx];
const win = sp.winner[idx];
historyDb.byDate[d].items[sp.id] = {
id: sp.id,
name: sp.name,
price: sp.price,
stock: st,
isSoldOut: st === 0,
isWinner: win,
searchCount: 18500 + idx * 1200,
clicks: 320 + idx * 25,
ctr: 1.72,
cvr: 8.4,
gmv: sp.price * (12 + idx * 2),
isAdvertised: sp.ad,
adStats: sp.ad ? {
impressions: 64000 + idx * 3500,
impressionsDelta: idx % 2 === 0 ? '+14.2%' : '-6.5%',
clicks: 310 + idx * 18,
clicksDelta: '+16.0%',
ctr: 0.52,
ctrDelta: '+12.4%',
ctrTrend: '평균 대비 높음',
cvr: 14.8,
cvrDelta: '+5.7%',
cvrTrend: '평균 대비 높음',
adRevenue: sp.price * (18 + idx * 3),
adRevenueDelta: '+19.8%',
statusWarning: sp.adWarn,
signals: sp.signals
} : null
};
});
});
activeDate = dates[dates.length - 1];
saveStateToStorage();
refreshAllUI();
showToast('샘플 데이터를 불러왔습니다. 사이드바에서 광고 상태별로 확인하세요.', 'success');
};
function bindAllEvents() {
const today = getTodayStr();
const dateInp = $('targetDateInput');
dateInp.value = today;
const updateDateLabels = (val) => {
$('customDateLabel').textContent = formatFullDate(val);
$('uploadBtnDateText').textContent = '파일 업로드';
};
updateDateLabels(today);
dateInp.addEventListener('change', (e) => {
if (e.target.value) updateDateLabels(e.target.value);
});
$('fileUploadInput').addEventListener('change', (e) => {
if (e.target.files && e.target.files.length > 0) {
handleUploadedFiles(e.target.files);
e.target.value = '';
}
});
const dropBar = $('dropZoneBar');
dropBar.querySelector('label').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('fileUploadInput').click()}};
['dragenter', 'dragover'].forEach(evtName => {
dropBar.addEventListener(evtName, (e) => {
e.preventDefault();
dropBar.classList.add('border-blue-500', 'bg-blue-50/40');
});
});
['dragleave', 'drop'].forEach(evtName => {
dropBar.addEventListener(evtName, (e) => {
e.preventDefault();
dropBar.classList.remove('border-blue-500', 'bg-blue-50/40');
});
});
dropBar.addEventListener('drop', (e) => {
if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
handleUploadedFiles(e.dataTransfer.files);
}
});
$('leadTimeInput').value = appSettings.leadTime || 7;
$('leadTimeInput').addEventListener('change', (e) => {
appSettings.leadTime = Math.max(1, Math.min(90, parseInt(e.target.value, 10) || 7));
e.target.value = appSettings.leadTime;
saveStateToStorage();
refreshAllUI();
});
$('anomalySensitivitySelect').value = appSettings.anomalySensitivity || 'STANDARD';
$('anomalySensitivitySelect').addEventListener('change', (e) => {
appSettings.anomalySensitivity = e.target.value;
saveStateToStorage();
refreshAllUI();
});
$('velocityBasisSelect').value = appSettings.velocityBasis || 'VELOCITY_7D';
$('velocityBasisSelect').addEventListener('change', (e) => {
appSettings.velocityBasis = e.target.value;
saveStateToStorage();
refreshAllUI();
});
$('searchInput').addEventListener('input', (e) => {
if (e.target.value.trim()) $('btnClearSearch').classList.remove('hidden');
else $('btnClearSearch').classList.add('hidden');
clearTimeout(adSearchTimer);
adSearchTimer=setTimeout(refreshAllUI,150);
});
$('filterSelect').addEventListener('change', () => refreshAllUI());
$('btnExportCsv').addEventListener('click', exportDashboardCsv);
$('uploadProductMasterCsvInput').addEventListener('change', (e) => {
if (e.target.files && e.target.files[0]) {
handleProductMasterCsvUpload(e.target.files[0]);
e.target.value = '';
}
});
$('btnBackupJson').addEventListener('click', () => {
const payload = {
version: '2.9',
exportedAt: new Date().toISOString(),
historyDb,
productMetaDb,
appSettings
};
const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
const url = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = `coupang_inventory_backup_${getTodayStr()}.json`;
document.body.appendChild(a);
a.click();
document.body.removeChild(a);
URL.revokeObjectURL(url);
showToast('전체 데이터 JSON 백업이 완료되었습니다.', 'success');
});
$('restoreJsonInput').addEventListener('change', async (e) => {
const f = e.target.files && e.target.files[0];
if (!f) return;
$('adSettings').close();
try {
const obj = JSON.parse(await f.text());
if (obj && obj.historyDb && obj.historyDb.byDate) {
historyDb = obj.historyDb;
productMetaDb = obj.productMetaDb || {};
if (obj.appSettings) appSettings = { ...appSettings, ...obj.appSettings };
const dates = Object.keys(historyDb.byDate).sort();
activeDate = dates.length > 0 ? dates[dates.length - 1] : '';
saveStateToStorage();

$('leadTimeInput').value = appSettings.leadTime || 7;
$('velocityBasisSelect').value = appSettings.velocityBasis || 'VELOCITY_7D';
$('anomalySensitivitySelect').value = appSettings.anomalySensitivity || 'STANDARD';
expandedGroupKeys.clear();
refreshAllUI();
if (currentMainTab === 'products') renderProductManagerTable();
showToast('JSON 백업 데이터 복원이 완료되었습니다.', 'success');
} else {
showToast('올바른 백업 JSON 파일 형식이 아닙니다.', 'error');
}
} catch (err) {
showToast('JSON 파일을 읽는 중 오류가 발생했습니다.', 'error');
}
e.target.value = '';
});
$('btnResetAllData').addEventListener('click', () => {
showConfirmModal(
'전체 누적 데이터 초기화',
'저장된 모든 날짜별 재고/판매 기록과 제품 설정을 완전히 삭제하시겠습니까? (복구 불가)',
() => {
historyDb = { byDate: {} };
productMetaDb = {};
activeDate = '';
expandedGroupKeys.clear();
saveStateToStorage();
refreshAllUI();
if (currentMainTab === 'products') renderProductManagerTable();
showToast('모든 데이터가 초기화되었습니다.', 'info');
}
);
});
$('detailModal').addEventListener('click', (e) => {
if (e.target === $('detailModal')) closeDetailModal();
});
$('adReportModal').addEventListener('click', (e) => {
if (e.target === $('adReportModal')) closeAdReportModal();
});

document.addEventListener('keydown', (e) => {
if (e.key === 'Escape') {
if (!$('detailModal').classList.contains('hidden')) closeDetailModal();
if (!$('adReportModal').classList.contains('hidden')) closeAdReportModal();

} else if (!$('detailModal').classList.contains('hidden') && document.activeElement.tagName !== 'INPUT') {
if (e.key === 'ArrowLeft') navigateDetailProduct(-1);
if (e.key === 'ArrowRight') navigateDetailProduct(1);
}
});
}
window.onload = function() {
loadStateFromStorage();

bindAllEvents();
refreshAllUI();
};
(function ui(){
const rail=$('adRail'),shell=$('adShell'),lens=$('adLens'),fold=$('adFold'),root=document.documentElement;
const nav=[...rail.querySelectorAll('.ad-nav')],reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
const headers=[...$('adCols').children];
const hints={ALL:'재고와 판매 추이 · 실물 묶음 또는 옵션별 조회',AD:'상태 / 신호를 누르면 광고 보고서가 열립니다.',NON:'옵션별 판매 흐름과 재고 · 검색 노출과 매출을 비교하세요.',settings:'분석 기준 및 백업 관리'};
function move(mark,btn,ms,animate){
 if(!btn||!btn.offsetWidth)return;
 if(mark.offsetLeft===btn.offsetLeft&&mark.offsetTop===btn.offsetTop&&mark.offsetWidth===btn.offsetWidth&&mark.offsetHeight===btn.offsetHeight)return;
 const prev=mark.getBoundingClientRect();
 mark.getAnimations().forEach(a=>a.cancel());
 Object.assign(mark.style,{left:btn.offsetLeft+'px',top:btn.offsetTop+'px',width:btn.offsetWidth+'px',height:btn.offsetHeight+'px'});
 if(!animate||reduced()||!prev.width)return;
 const next=mark.getBoundingClientRect(),dx=prev.x-next.x,dy=prev.y-next.y;
 if(Math.hypot(dx,dy)<1)return;
 mark.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:`translate(${dx*.45}px,${dy*.45}px) scale(${dy ? .96 : 1.18},${dy?1.18:.96})`,offset:.38},{transform:`translate(${-Math.sign(dx)*4}px,${-Math.sign(dy)*4}px)`,offset:.75},{transform:'none'}],{duration:ms,easing:'cubic-bezier(.24,.64,.3,1)'});
 mark.animate([{filter:'brightness(1)'},{filter:'brightness(1.22)'},{filter:'brightness(1)'}],490)
}
function setTrack(id,selected,animate){
 const track=$(id);
 let mark=track.querySelector('.ad-marker');
 if(!mark){mark=document.createElement('span');mark.className='ad-marker';track.prepend(mark)}
 for(const b of track.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===selected));
 move(mark,selected,340,animate)
}
function sync(animate=false){
 move(lens,rail.querySelector('[aria-current="page"]'),420,animate);
 setTrack('adTheme',rail.querySelector(`[data-theme-pref="${root.dataset.zalnetPref||'sync'}"]`),animate);
 setTrack('adDelivery',$('shipTab_'+currentDeliveryFilter),animate);
 setTrack('pmScope',$('pmScope').querySelector(`[data-status="${pmStatus}"]`),animate)
}
function show(view,animate=true){
 const tab=view==='products'?view:'dashboard';
 const btn=nav.find(b=>b.dataset.view===view);
 nav.forEach(b=>b.setAttribute('aria-current',b===btn?'page':'false'));
 $('adTitle').textContent=btn.getAttribute('aria-label');
 $('adHint').textContent=hints[view]||`광고 상태 기준일 ${activeDate||'없음'} · 제품 정보는 모든 날짜에 공통 적용`;
 if(tab==='dashboard'){
if(adScope!==view)currentSort={key:'velocity',dir:'desc'};
 adScope=shell.dataset.scope=view;
 const metrics=Object.entries(view==='NON'?nonFields:adFields).map(([key,label])=>{
 const th=document.createElement('th');th.className='ad-value';th.innerHTML=label+` <span id="sort_${key}"></span>`;th.onclick=()=>toggleSort(key);return th
 });
 const status=document.createElement('th');
 status.innerHTML='<button type="button" onclick="toggleSort(\'signal\')">상태 / 신호 <span id="sort_signal"></span></button>';
const widths={AD:[32,'product',1.18,1,.8,1.05,.92,.86,.79,.81,1.17,1.35],NON:[32,'product',.9,1.16,1,.8,1,.84,.73,.75,.87,.78,1.12,.94]}[view];
 const total=widths.slice(2).reduce((a,b)=>a+b,0);
 $('adWidths').replaceChildren(...widths.map((n,i)=>{
 const col=document.createElement('col');
 col.style.width=i===0?'32px':i===1?'var(--product-width)':'calc((100% - 32px - var(--product-width)) * '+n/total+')';
 return col;
 }));
$('adCols').replaceChildren(headers[0],headers[1],...(view==='NON'?[headers[2]]:[]),...headers.slice(3,7),...metrics,...(view==='AD'?[status]:[]));
headers[6].title='최근 14회 · 빨강 품절 / 파랑 감소 / 초록 증가 / 회색 유지';
 }
 if(tab==='products')pmStatus=adScope;
 if(animate){switchMainTab(tab);window.scrollTo(0,0);rail.scrollTop=0}
 sync(animate)
}
const dialog=$('adSettings'),pop=$('railPopup'),tools=$('railTools');
for(const panel of [dialog,pop])panel.onclick=e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()}};
$('railShortcut').onclick=()=>{pop.append(tools);pop.showModal()};
pop.onclose=()=>$('railShortcut').after(tools);
tools.addEventListener('click',e=>{if(pop.open&&e.target.closest('#anomalyBriefingBanner button,#dateNavigatorContainer button'))pop.close()},true);
const summary=$('summaryToggle');
function summaryView(on){$('adCards').hidden=!on;summary.setAttribute('aria-expanded',String(on))}
try{summaryView(localStorage.getItem('ad_summary')!=='off')}catch{}
summary.onclick=()=>{summaryView($('adCards').hidden);try{localStorage.setItem('ad_summary',$('adCards').hidden?'off':'on')}catch{}};
nav.forEach(b=>b.onclick=()=>{if(b.dataset.view==='settings'){dialog.showModal();return}if(b.getAttribute('aria-current')!=='page')show(b.dataset.view)});
$('pmScope').onclick=e=>{const b=e.target.closest('button');if(b){pmStatus=b.dataset.status;renderProductManagerTable();sync(true)}};
$('adDelivery').addEventListener('click',()=>sync(true));$('btnResetFilters').addEventListener('click',()=>sync(true));
new MutationObserver(()=>sync(true)).observe(root,{attributes:true,attributeFilter:['data-zalnet-pref']});
let timer;
function layout(){
 const cs=getComputedStyle(root);
 document.body.style.setProperty('--top',cs.paddingTop);
 document.body.style.setProperty('--bottom',cs.paddingBottom);
 const mini=shell.classList.contains('folded')||matchMedia('(max-width:900px)').matches;
 fold.setAttribute('aria-expanded',String(!mini));fold.setAttribute('aria-label',mini?'사이드바 펼치기':'사이드바 접기');
 nav.forEach(b=>{if(mini)b.title=b.getAttribute('aria-label');else b.removeAttribute('title')});
 sync()
}
fold.onclick=()=>{
 shell.classList.add('moving');shell.classList.toggle('folded');clearTimeout(timer);
 timer=setTimeout(()=>shell.classList.remove('moving'),260);layout()
};
const watchRail=new ResizeObserver(()=>sync());watchRail.observe(rail);watchRail.observe($('railTools'));watchRail.observe($('adTheme'));
window.addEventListener('resize',layout);
window.addEventListener('load',layout);
// Only the host inset stylesheet can change the launcher offsets.
let insetFrame=0;
new MutationObserver(records=>{
 if(insetFrame||!records.some(r=>r.target.id==='z-v70-child-pad'||r.target.parentElement?.id==='z-v70-child-pad'||[...r.addedNodes,...r.removedNodes].some(el=>el.id==='z-v70-child-pad')))return;
 insetFrame=requestAnimationFrame(()=>{insetFrame=0;layout()})
}).observe(document.head,{childList:true,subtree:true,characterData:true});
show('AD',false);layout()
})();
