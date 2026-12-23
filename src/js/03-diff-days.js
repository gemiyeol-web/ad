function diffDays(d1, d2) {
const p1 = d1.split('-').map(Number);
const p2 = d2.split('-').map(Number);
const t1 = Date.UTC(p1[0], p1[1] - 1, p1[2]);
const t2 = Date.UTC(p2[0], p2[1] - 1, p2[2]);
return Math.max(1, Math.round((t2 - t1) / 86400000));
}
function loadStateFromStorage() {
try {
const h = localStorage.getItem(STORAGE_KEY_HISTORY);
if (h) {
const parsed = JSON.parse(h);
if (parsed && parsed.byDate) historyDb = parsed;
}
const m = localStorage.getItem(STORAGE_KEY_META);
if (m) productMetaDb = JSON.parse(m) || {};
const s = localStorage.getItem(STORAGE_KEY_SETTINGS);
if (s) appSettings = { ...appSettings, ...(JSON.parse(s) || {}) };
} catch (e) {
console.error('Storage load error:', e);
}
}
function saveStateToStorage() {
try {
localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(historyDb));
localStorage.setItem(STORAGE_KEY_META, JSON.stringify(productMetaDb));
localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(appSettings));
} catch (e) {
showToast('브라우저 저장 용량이 가득 찼습니다. JSON 백업 후 오래된 날짜를 정리해 주세요.', 'warning');
}
}

function renderDateTimeline(allDates) {
$('dbCountBadge').textContent = `${allDates.length}일`;
const container = $('dateNavigatorContainer');
if (!container) return;
if (!allDates || allDates.length === 0) {
container.innerHTML = `<span class="text-xs text-slate-400">저장된 날짜 없음</span>`;
return;
}
const curIdx = allDates.indexOf(activeDate);
const hasPrev = curIdx > 0;
const hasNext = curIdx >= 0 && curIdx < allDates.length - 1;
const optionsHtml = [...allDates].reverse().map(d => {
const cnt = Object.keys(historyDb.byDate[d]?.items || {}).length;
return `<option value="${d}" ${d === activeDate ? 'selected' : ''} title="${formatFullDate(d)} · ${cnt}개">${d.replaceAll('-','.')}</option>`;
}).join('');
container.innerHTML = `
                <span class="ad-day-count">${Object.keys(historyDb.byDate[activeDate]?.items||{}).length}개</span>
                <button type="button" onclick="stepActiveDate(-1)" ${hasPrev ? '' : 'disabled'} class="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none text-slate-700 transition-colors cursor-pointer" title="이전 누적일">
                    <i data-lucide="chevron-left" class="w-3.5 h-3.5"></i>
                </button>
                <select aria-label="저장된 자료 날짜" onchange="selectActiveDate(this.value)" class="bg-blue-50/70 border border-blue-200 rounded-lg px-2.5 py-1 text-xs font-extrabold text-blue-800 focus:outline-none focus:border-blue-600 tabular-nums cursor-pointer">
                    ${optionsHtml}
                </select>
                <button type="button" onclick="stepActiveDate(1)" ${hasNext ? '' : 'disabled'} class="p-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-35 disabled:pointer-events-none text-slate-700 transition-colors cursor-pointer" title="다음 누적일">
                    <i data-lucide="chevron-right" class="w-3.5 h-3.5"></i>
                </button>
                <button type="button" onclick="deleteSnapshotDate('${activeDate}')" class="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer" title="현재 선택된 날짜(${formatFullDate(activeDate)}) 데이터만 삭제">
                    <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
            `;
}
window.selectActiveDate = function(dateStr) {
if (!historyDb.byDate[dateStr]) return;
activeDate = dateStr;
refreshAllUI();
};
window.stepActiveDate = function(offset) {
const allDates = Object.keys(historyDb.byDate).sort();
const idx = allDates.indexOf(activeDate);
if (idx === -1) return;
const nextIdx = idx + offset;
if (nextIdx >= 0 && nextIdx < allDates.length) {
activeDate = allDates[nextIdx];
refreshAllUI();
}
};
window.deleteSnapshotDate = function(dateStr) {
if (!dateStr || !historyDb.byDate[dateStr]) return;
showConfirmModal(
'선택 날짜 데이터 삭제',
`${formatFullDate(dateStr)}에 저장된 스냅샷 데이터를 삭제하시겠습니까?`,
() => {
delete historyDb.byDate[dateStr];
const rem = Object.keys(historyDb.byDate).sort();
activeDate = rem.length > 0 ? rem[rem.length - 1] : '';
saveStateToStorage();
refreshAllUI();
showToast(`${formatShortDate(dateStr)} 데이터가 삭제되었습니다.`, 'info');
}
);
};
function parseNumberSafe(str) {
if (!str) return 0;
const cleaned = String(str).replace(/[^0-9.-]/g, '');
const num = parseFloat(cleaned);
return isNaN(num) ? 0 : num;
}
function parseCoupangHtml(htmlText) {
const parser = new DOMParser();
const doc = parser.parseFromString(htmlText, 'text/html');
const period=(doc.body.textContent.match(/(\d{4}\.\d{1,2}\.\d{1,2})\s*[~～]\s*(\d{4}\.\d{1,2}\.\d{1,2})\)?\s*기준/)||[]).slice(1).join(' ~ ');
const selectedTab = doc.querySelector('.tabs-item--selected');
const selected=selectedTab?.getAttribute('data-bigfoot-component');
const isAdTab=selected==='ad'||(selected!=='non_ad'&&!!doc.querySelector('.advertised-ad-table,[col-id="vendorItem"]'));
const leftCells = doc.querySelectorAll('.ag-pinned-left-cols-container .ag-cell[col-id="Product"], .ag-pinned-left-cols-container .ag-cell[col-id="vendorItem"]');
const centerRows = doc.querySelectorAll('.ag-center-cols-container [role="row"]');
const centerMapByRowId = {};
const centerListByIdx = [];
centerRows.forEach(rowEl => {
const rid = rowEl.getAttribute('row-id');
if (rid) centerMapByRowId[rid] = rowEl;
centerListByIdx.push(rowEl);
});
const parsedItems = [];
leftCells.forEach((cell, idx) => {
const rowEl = cell.closest('[role="row"]');
const rowId = rowEl ? rowEl.getAttribute('row-id') : '';
const textContent = cell.textContent || '';
const idMatch = textContent.match(/ID:\s*(\d+)/);
const id = (idMatch ? idMatch[1] : rowId || '').trim();
if (!id) return;
const nameEl = cell.querySelector('.himwwq');
const name = nameEl ? nameEl.textContent.trim() : `상품 ${id}`;
const imgEl = cell.querySelector('a img') || cell.querySelector('img[src*="coupangcdn"]');
let imageUrl = '';
if (imgEl) {
const rawSrc = imgEl.getAttribute('src') || '';
if (rawSrc.startsWith('http')) imageUrl = rawSrc;
}
const linkEl = cell.querySelector('a[href*="coupang.com/vp/products"]');
const productUrl = linkEl ? (linkEl.getAttribute('href') || '').trim() : '';
const priceMatch = textContent.match(/([\d,]+)\s*원/);
const price = priceMatch ? parseNumberSafe(priceMatch[1]) : 0;
let stock = 0;
let isSoldOut = false;
if (/재고량:\s*품절/.test(textContent)) {
stock = 0;
isSoldOut = true;
} else {
const stockMatch = textContent.match(/재고량:\s*([\d,]+)\s*개/);
if (stockMatch) {
stock = parseNumberSafe(stockMatch[1]);
isSoldOut = stock === 0;
}
}
const isWinner = /아이템 위너:\s*확인\s*안\s*됨/.test(textContent)?null:!/아이템 위너:\s*미선정/.test(textContent);
const cRow = (rowId && centerMapByRowId[rowId]) ? centerMapByRowId[rowId] : centerListByIdx[idx];
let searchCount = 0;
let clicks = 0;
let ctr = 0;
let cvr = 0;
let gmv = 0;
let adStats = null,nonStats=null;
if (cRow) {
const getCellVal = (colIds) => {
for (const cid of colIds) {
const c = cRow.querySelector(`[col-id="${cid}"]`);
if (c) {
const mainVal = c.querySelector('.hQcyre');
return mainVal ? mainVal.textContent.trim() : c.textContent.trim();
}
}
return '';
};
const getCellDelta = (colIds) => {
for (const cid of colIds) {
const c = cRow.querySelector(`[col-id="${cid}"]`);
if (c) {
const dEl = c.querySelector('[class*="sc-17pnlmf-0"]');
return dEl ? dEl.textContent.trim() : '';
}
}
return '';
};
const getTrendLabel = (colId) => {
const c = cRow.querySelector(`[col-id="${colId}"]`);
if (!c) return '';
const sp = c.querySelector('.ag-sparkline-label-wrapper,section span')||c;
const txt = sp ? sp.textContent.trim() : '';
return (txt && txt !== '-') ? txt : '';
};
const rawImp = getCellVal(['AdImpressions', 'SearchCount']);
const rawClk = getCellVal(['AdClicks', 'Clicks']);
const rawCtr = getCellVal(['AdCtr', 'CTR']);
const rawCvr = getCellVal(['AdCvr', 'CVR']);
const rawGmv = getCellVal(['AdConversionRevenue', 'TotalGMV']);
searchCount = parseNumberSafe(rawImp);
clicks = parseNumberSafe(rawClk);
ctr = parseNumberSafe(rawCtr);
cvr = parseNumberSafe(rawCvr);
gmv = parseNumberSafe(rawGmv);
if (isAdTab) {
const warnEl=cRow.querySelector('[col-id="StatusAndRecommendation"]');
const statusWarning = warnEl ? warnEl.innerText.trim().replace(/\s+/g,' ') : '';
const signalEls = cRow.querySelectorAll('[col-id="RevenueIncreaseSignal"] [type^="badge-"]');
const signals = Array.from(signalEls).map(el => el.textContent.trim()).filter(Boolean);
adStats = {
impressions: searchCount,
impressionsDelta: getCellDelta(['AdImpressions']),
clicks,
clicksDelta: getCellDelta(['AdClicks']),
ctr,
ctrDelta: getCellDelta(['AdCtr']),
ctrTrend: getTrendLabel('AdCtrTrend'),
cvr,
cvrDelta: getCellDelta(['AdCvr']),
cvrTrend: getTrendLabel('AdCvrTrend'),
adRevenue: gmv,
adRevenueDelta: getCellDelta(['AdConversionRevenue']),
statusWarning,
signals
};
}else{
 const values=['SearchCount','Clicks','CTR','SDPCVR','CVR','TotalGMV','CartCount'];
 nonStats={};
 for(const key of values){
 const raw=getCellVal([key]);
 nonStats[key]=/\d/.test(raw)?parseNumberSafe(raw):null;
 nonStats[key+'Delta']=getCellDelta([key]);
 }
 nonStats.CTRTrend=getTrendLabel('CTRComparisonChart');
 nonStats.CVRTrend=getTrendLabel('CVRComparisonChart');
}
}
if(adStats)adStats.period=period;if(nonStats)nonStats.period=period;
parsedItems.push({
id,
name,
price,
stock,
isSoldOut,
isWinner,
searchCount,
clicks,
ctr,
cvr,
gmv,
imageUrl,
productUrl,
isAdvertised: isAdTab,
nonStats,adStats
});
});
return { isAdTab, items: parsedItems };
}
async function parseCoupangPdf(file) {
if (!window.pdfjsLib) return { isAdTab: false, items: [] };
const arrayBuffer = await file.arrayBuffer();
const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
let fullText = '';
for (let p = 1; p <= pdf.numPages; p++) {
const page = await pdf.getPage(p);
const content = await page.getTextContent();
fullText += content.items.map(it => it.str).join(' ') + '\n';
}
const isAdTab = fullText.includes('광고 전환 매출') || fullText.includes('광고 노출수');
const items = [];
const idRegex = /ID:\s*(\d+)/g;
let match;
const matches = [];
while ((match = idRegex.exec(fullText)) !== null) {
matches.push({ id: match[1], index: match.index });
}
for (let i = 0; i < matches.length; i++) {
const cur = matches[i];
const prevEnd = i === 0 ? Math.max(0, cur.index - 180) : matches[i - 1].index + 20;
const nextStart = i + 1 < matches.length ? matches[i + 1].index : Math.min(fullText.length, cur.index + 250);
const beforeTxt = fullText.slice(prevEnd, cur.index).trim();
const afterTxt = fullText.slice(cur.index, nextStart);
const nameParts = beforeTxt.split(/\s{2,}/).filter(s => s.length > 2 && !/원|개|선정|검색/.test(s));
const name = nameParts.length > 0 ? nameParts[nameParts.length - 1].trim() : `상품 ${cur.id}`;
const priceMatch = afterTxt.match(/([\d,]+)\s*원/);
const price = priceMatch ? parseNumberSafe(priceMatch[1]) : 0;
let stock = 0;
let isSoldOut = false;
if (/재고량:\s*품절/.test(afterTxt)) {
isSoldOut = true;
} else {
const sm = afterTxt.match(/재고량:\s*([\d,]+)\s*개/);
if (sm) {
stock = parseNumberSafe(sm[1]);
isSoldOut = stock === 0;
}
}
const isWinner = !/아이템 위너:\s*미선정/.test(afterTxt);
items.push({
id: cur.id,
name,
price,
stock,
isSoldOut,
isWinner,
searchCount: 0,
clicks: 0,
ctr: 0,
cvr: 0,
gmv: 0,
imageUrl: '',
productUrl: '',
isAdvertised: isAdTab,
adStats: null
});
}
return { isAdTab, items };
}
