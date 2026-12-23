async function handleUploadedFiles(fileList) {
const targetDate = $('targetDateInput').value || getTodayStr();
const files = Array.from(fileList);
if (files.length === 0) return;
const batchMergedItems=Object.create(null);
const sources={AD:new Set(),NON:new Set()};
// Keep the two reports independently, with a single inventory observation per ID.
function combine(old,next){
 const ad=next.isAdvertised?next:old?.isAdvertised?old:null;
 const normal=!next.isAdvertised?next:old&&hasNon(old)?old:null;
 const result={...(normal||ad),isAdvertised:!!ad,adStats:ad?.adStats||old?.adStats||null};
 if(normal)result.nonStats=normal.nonStats||legacyNon(normal);
 if(ad&&normal)result.adSnapshot=ad.adSnapshot||{searchCount:ad.searchCount,clicks:ad.clicks,ctr:ad.ctr,cvr:ad.cvr,gmv:ad.gmv,price:ad.price,stock:ad.stock,isSoldOut:ad.isSoldOut,isWinner:ad.isWinner};
 return result;
}
for (const file of files) {
try {
const lower = file.name.toLowerCase();
let res = { isAdTab: false, items: [] };
if (lower.endsWith('.html') || lower.endsWith('.htm')) {
const txt = await file.text();
res = parseCoupangHtml(txt);
} else if (lower.endsWith('.pdf')) {
res = await parseCoupangPdf(file);
}
for(const item of res.items){
 if(!/^\d+$/.test(item.id))continue;
 sources[item.isAdvertised?'AD':'NON'].add(item.id);
 const previous=batchMergedItems[item.id]||historyDb.byDate[targetDate]?.items?.[item.id];
 batchMergedItems[item.id]=combine(previous,item);
}
} catch (err) {
console.error('File parse error:', file.name, err);
}
}
const newItemsList = Object.values(batchMergedItems);
if (newItemsList.length === 0) {
showToast('파일에서 쿠팡 상품 데이터를 찾지 못했습니다. 상품 기회 탐색 페이지를 저장한 HTML인지 확인해 주세요.', 'warning');
return;
}
if (!historyDb.byDate[targetDate]) {
historyDb.byDate[targetDate] = { items: {} };
}
const dayItems = historyDb.byDate[targetDate].items;
newItemsList.forEach(item => {
dayItems[item.id]=item;
if (!productMetaDb[item.id]) {
productMetaDb[item.id] = {
originalName: item.name,
alias: '',
deliveryType: '',
stockGroup: '',
packMultiplier: '',
imageUrl: item.imageUrl || '',
productUrl: item.productUrl || '',
leadTime: '',
memo: '',
starred: false,
hidden: false
};
} else {
productMetaDb[item.id].originalName = item.name;
if (!productMetaDb[item.id].imageUrl && item.imageUrl) {
productMetaDb[item.id].imageUrl = item.imageUrl;
}
if (!productMetaDb[item.id].productUrl && item.productUrl) {
productMetaDb[item.id].productUrl = item.productUrl;
}
}
});
activeDate = targetDate;
saveStateToStorage();
refreshAllUI();
if (currentMainTab === 'products') renderProductManagerTable();
showToast(formatFullDate(targetDate)+' · 광고 중 '+sources.AD.size+'개 · 미광고 '+sources.NON.size+'개 · 고유 옵션 '+newItemsList.length+'개','success');
}
function hasNon(item){return !!item&&(!item.isAdvertised||!!item.nonStats)}
function legacyNon(item){return {SearchCount:item.searchCount,Clicks:item.clicks,CTR:item.ctr,CVR:item.cvr,TotalGMV:item.gmv}}
function gcdTwo(a, b) {
a = Math.abs(Math.round(a)) || 1;
b = Math.abs(Math.round(b)) || 1;
while (b !== 0) {
const t = b;
b = a % b;
a = t;
}
return a || 1;
}
function gcdArray(nums) {
if (!nums || nums.length === 0) return 1;
return nums.reduce((acc, n) => gcdTwo(acc, n), nums[0]);
}
function getAutoGroupAndMultiplier(rawName, deliveryType) {
const cleanName = (rawName || '').trim();
let autoPackQty = 1;
let found = false;
const endRegex = /,\s*(\d+)\s*(개|세트|팩|박스|봉|병|캔|통)$/;
let templateName = cleanName.replace(endRegex, (match, numStr, unit) => {
autoPackQty = Math.max(1, parseInt(numStr, 10) || 1);
found = true;
return `, {#}${unit}`;
});
if (!found) {
const midRegex = /,\s*(\d+)\s*(개|세트|팩|박스)(?=\s*,)/;
templateName = cleanName.replace(midRegex, (match, numStr, unit) => {
autoPackQty = Math.max(1, parseInt(numStr, 10) || 1);
found = true;
return `, {#}${unit}`;
});
}
const autoDisplayBase = templateName
.replace(/,\s*\{#\}(개|세트|팩|박스|봉|병|캔|통)/g, '')
.trim() || cleanName;
const autoGroupKey = `AUTO::${deliveryType || 'NONE'}::${templateName}`;
return { autoGroupKey, autoDisplayBase, autoPackQty };
}
// 판매 구성 수와 창고에서 차감하는 재고 단위가 다른 옵션
const stockUnitDefaults = new Map([['93308597914',1]]);
function defaultStockUnits(id,pack){return stockUnitDefaults.get(String(id))??pack}
function resolveProductGroupInfo(id, rawName) {
const meta = productMetaDb[id] || {};
const deliv = meta.deliveryType || '';
const { autoGroupKey, autoDisplayBase, autoPackQty } = getAutoGroupAndMultiplier(rawName, deliv);
const manualGroup = (meta.stockGroup || '').trim();
const manualMult = (meta.packMultiplier !== '' && meta.packMultiplier !== undefined && !isNaN(Number(meta.packMultiplier)))
? Math.max(1, parseInt(meta.packMultiplier, 10))
: null;
const groupKey = manualGroup ? `MANUAL::${deliv}::${manualGroup}` : autoGroupKey;
const groupDisplayName = manualGroup || autoDisplayBase;
return {
groupKey,
groupDisplayName,
autoDisplayBase,
rawPackQty: autoPackQty,
manualMult,
multiplier: manualMult ?? defaultStockUnits(id,autoPackQty),
isManualGroup: Boolean(manualGroup)
};
}
function getSensitivityThresholds() {
const mode = appSettings.anomalySensitivity || 'STANDARD';
if (mode === 'SENSITIVE') return { surgePct: 30, dropPct: -30, minDelta: 2 };
if (mode === 'CONSERVATIVE') return { surgePct: 70, dropPct: -55, minDelta: 4 };
return { surgePct: 50, dropPct: -40, minDelta: 3 };
}
function calcWindowStats(intervals, cutoffDateStr) {
let totalSold = 0;
let totalDays = 0;
intervals.forEach(iv => {
if (cutoffDateStr && iv.toDate <= cutoffDateStr) return;
if (iv.type === 'SALE') {
totalSold += iv.qty;
totalDays += iv.days;
}
});
return {
velocity: totalDays > 0 ? (totalSold / totalDays) : 0,
saleDays: totalDays,
totalSold
};
}
function calcWindowVelocity(intervals, cutoffDateStr) {
return calcWindowStats(intervals, cutoffDateStr).velocity;
}
function shiftDateStr(dateStr, deltaDays) {
const p = dateStr.split('-').map(Number);
const dt = new Date(Date.UTC(p[0], p[1] - 1, p[2] + deltaDays));
const yyyy = dt.getUTCFullYear();
const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
const dd = String(dt.getUTCDate()).padStart(2, '0');
return `${yyyy}-${mm}-${dd}`;
}
function computeProductMetrics(id, datesUpToActive) {
const series = [];
datesUpToActive.forEach(d => {
const source=historyDb.byDate[d]?.items?.[id];
const rec=source?.adSnapshot&&adScope==='AD'?{...source,...source.adSnapshot,gmv:source.adStats?.adRevenue??0,clicks:source.adStats?.clicks??0,searchCount:source.adStats?.impressions??0,ctr:source.adStats?.ctr??0,cvr:source.adStats?.cvr??0}:source;
if (rec) {
series.push({
date: d,
stock: rec.stock || 0,
price: rec.price || 0,
isSoldOut: Boolean(rec.isSoldOut || rec.stock === 0),
isWinner: rec.isWinner===null?null:rec.isWinner!==false,
isAdvertised: Boolean(rec.isAdvertised),
adStats: rec.adStats || null, nonStats:hasNon(rec)?rec.nonStats||legacyNon(rec):null,
searchCount: rec.searchCount || 0,
clicks: rec.clicks || 0,
ctr: rec.ctr || 0,
cvr: rec.cvr || 0,
gmv: rec.gmv || 0,
name: rec.name || ''
});
}
});
if (series.length === 0) return null;
const latest = series[series.length - 1];
const prev = series.length >= 2 ? series[series.length - 2] : null;
const meta = productMetaDb[id] || {};
const rawName = meta.originalName || latest.name || id;
const groupInfo = resolveProductGroupInfo(id, rawName);
const leadTime = (meta.leadTime !== '' && meta.leadTime !== undefined && !isNaN(Number(meta.leadTime)))
? Math.max(1, parseInt(meta.leadTime, 10))
: (appSettings.leadTime || 7);
const priceDiff = (prev && prev.price > 0 && latest.price > 0) ? (latest.price - prev.price) : 0;
const intervals = [];
for (let i = 1; i < series.length; i++) {
const sPrev = series[i - 1];
const sCurr = series[i];
const days = diffDays(sPrev.date, sCurr.date);
const diff = sCurr.stock - sPrev.stock;
if (diff > 0) {
intervals.push({ fromDate: sPrev.date, toDate: sCurr.date, days, type: 'RESTOCK', qty: diff, dailyRate: 0 });
} else if (sPrev.stock === 0 && sCurr.stock === 0) {
intervals.push({ fromDate: sPrev.date, toDate: sCurr.date, days, type: 'SOLDOUT', qty: 0, dailyRate: 0 });
} else {
const sold = Math.abs(diff);
intervals.push({ fromDate: sPrev.date, toDate: sCurr.date, days, type: 'SALE', qty: sold, dailyRate: sold / days });
}
}
if (typeof window.__addeskSanitizeIntervals === 'function') window.__addeskSanitizeIntervals(intervals, typeof series !== 'undefined' ? series : [], (typeof id !== 'undefined' ? id : ''));
const lastInterval = intervals.length > 0 ? intervals[intervals.length - 1] : null;
const isRestocked = lastInterval ? lastInterval.type === 'RESTOCK' : false;
const cut3 = shiftDateStr(latest.date, -3);
const cut7 = shiftDateStr(latest.date, -7);
const cut10 = shiftDateStr(latest.date, -10);
const v3Stats = calcWindowStats(intervals, cut3);
const v3 = v3Stats.velocity;
const v7 = calcWindowVelocity(intervals, cut7);
const vAll = calcWindowVelocity(intervals, null);
let activeVelocity = v7;
if (appSettings.velocityBasis === 'VELOCITY_3D') activeVelocity = v3;
else if (appSettings.velocityBasis === 'VELOCITY_ALL') activeVelocity = vAll;
let baseSold = 0;
let baseDays = 0;
intervals.forEach(iv => {
if (iv.toDate > cut10 && iv.toDate <= cut3 && iv.type === 'SALE') {
baseSold += iv.qty;
baseDays += iv.days;
}
});
const baselineVelocity = baseDays > 0 ? (baseSold / baseDays) : (v7 > 0 ? v7 : vAll);
let anomalyType = 'NONE';
let anomalyPct = 0;
const dropReasons = [];
if (intervals.length >= 2 && baselineVelocity > 0 && v3Stats.saleDays > 0) {
const rawPct = ((v3 - baselineVelocity) / baselineVelocity) * 100;
const absDiff = Math.abs(v3 - baselineVelocity);
const { surgePct, dropPct, minDelta } = getSensitivityThresholds();
const passesGuard = (absDiff >= minDelta) || (baselineVelocity >= minDelta && Math.abs(rawPct) >= Math.abs(dropPct));
if (passesGuard && rawPct >= surgePct) {
anomalyType = 'SURGE';
anomalyPct = Math.round(rawPct);
} else if (passesGuard && rawPct <= dropPct && latest.stock > 0) {
anomalyType = 'DROP';
anomalyPct = Math.round(rawPct);
if (latest.isWinner===false) dropReasons.push('아이템 위너 미선정');
if (priceDiff > 0) dropReasons.push(`판매가 인상 (+${priceDiff.toLocaleString()}원)`);
if (prev && prev.searchCount > 0 && latest.searchCount < prev.searchCount * 0.8) {
dropReasons.push('👁️ 검색·노출수 감소');
}
if (dropReasons.length === 0) dropReasons.push('최근 3일 출고량 감소');
}
}
const isSoldOut = latest.stock === 0 || latest.isSoldOut;
let dday = null;
if (isSoldOut) {
dday = 0;
} else if (activeVelocity > 0) {
dday = Math.floor(latest.stock / activeVelocity);
}
const isUrgent = (dday !== null && dday > 0 && dday <= leadTime);
return {
isGroupParent: false,
groupKey: groupInfo.groupKey,
groupDisplayName: groupInfo.groupDisplayName,
rawPackQty: groupInfo.rawPackQty,
manualMult: groupInfo.manualMult,
basePackUnit: groupInfo.rawPackQty,
multiplier: groupInfo.multiplier,
sharedGroupSize: 1,
sharedPhysicalStock: latest.stock,
id,
name: meta.alias ? meta.alias : rawName,
originalName: rawName,
alias: meta.alias || '',
deliveryType: meta.deliveryType || '',
imageUrl: meta.imageUrl || '',
productUrl: meta.productUrl || '',
memo: meta.memo || '',
starred: Boolean(meta.starred),
hidden: Boolean(meta.hidden),
leadTime,
price: latest.price,
priceDiff,
stock: latest.stock,
isSoldOut,
isWinner: latest.isWinner,
isAdvertised: Boolean(latest.isAdvertised),
adStats: latest.adStats || null, nonStats:latest.nonStats,
searchCount: latest.searchCount || 0,
clicks: latest.clicks || 0,
ctr: latest.ctr || 0,
cvr: latest.cvr || 0,
gmv: latest.gmv || 0,
lastInterval,
isRestocked,
v3,
v7,
vAll,
activeVelocity,
dday,
isUrgent,
anomalyType,
anomalyPct,
baselineVelocity,
dropReasons,
series,
intervals
};
}

// 같은 재고의 n개입 판매 가능 수량은 floor(실물 / n)이다.
// 서로 다른 두 날짜 이상에서 공통 실물 범위가 겹치고 수량도 함께 변해야 자동 공유한다.
