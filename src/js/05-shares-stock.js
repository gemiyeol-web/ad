function sharesStock(a,b){
 const recent=a.series.slice(-10), peer=new Map(b.series.slice(-10).map(p=>[p.date,p.stock]));
 const evidence=new Set();
 for(const p of recent){
   if(!peer.has(p.date)) continue;
   const lo=p.stock*a.multiplier, other=peer.get(p.date)*b.multiplier;
   if(Math.max(lo,other)>=Math.min(lo+a.multiplier,other+b.multiplier))return false;
   if(lo>0&&other>0)evidence.add(Math.min(p.stock,peer.get(p.date)));
 }
 return evidence.size>=2;
}
function stockPools(rows){
 const pools=[];
 for(const row of rows.slice().sort((a,b)=>a.multiplier-b.multiplier||a.id.localeCompare(b.id))){
   let pool=pools.find(list=>list.every(m=>sharesStock(m,row)));
   if(!pool)pools.push(pool=[]);
   pool.push(row);
 }
 return pools;
}
function reportStats(rows,ad){
 const data=rows.map(r=>ad?r.adStats:r.nonStats);
 const result={};
 const keys=ad?['impressions','clicks','adRevenue']:['SearchCount','Clicks','TotalGMV','CartCount'];
 const samePeriod=new Set(data.map(d=>d?.period||'')).size===1;
 for(const k of keys)result[k]=samePeriod&&data.every(d=>d?.[k]!=null)?data.reduce((n,d)=>n+Number(d[k]),0):null;
 if(result[keys[0]]&&result[keys[1]]!=null)result[ad?'ctr':'CTR']=+(100*result[keys[1]]/result[keys[0]]).toFixed(2);
 result.period=samePeriod?data[0]?.period:'기간 혼재';
 if(ad){
   result.statusWarning=[...new Set(data.map(d=>d?.statusWarning).filter(Boolean))].join(' · ');
   result.signals=[...new Set(data.flatMap(d=>d?.signals||[]))];
 }
 return result;
}
function preparePools(rows){
 const families=new Map();
 for(const row of rows){

   if(!families.has(row.groupKey))families.set(row.groupKey,[]);
   families.get(row.groupKey).push(row);
 }
 for(const family of families.values()){
   const pools=stockPools(family);
   const total=pools.reduce((n,[m])=>n+m.activeVelocity*m.multiplier,0);
   for(const pool of pools)for(const row of pool){
     row.poolId=pool[0].id;
     row.familyRate=total;
     row.familyCount=family.length;
     row.familyInfo=pools.map(([m,...others])=>m.id+' × '+m.multiplier+' = '+(m.activeVelocity*m.multiplier).toFixed(1)+'개/일'+(others.length?' (공유 '+others.map(o=>o.id).join(', ')+')':'')).join('\n');
   }
 }
}
function rateCell(row){
 const combined=row.isGroupParent;
 const other=appSettings.groupByStock!==false&&row.familyCount>(combined?row.members.length:1);
 const hint=other?'전체 '+row.familyRate.toFixed(1)+'개/일':row.anomalyType!=='NONE'?'<span class="'+(row.anomalyPct>0?'rise':'fall')+'">'+(row.anomalyPct>0?'+':'')+row.anomalyPct+'%</span>':combined?row.poolCount+'개 재고 추정':row.rawPackQty>1&&row.multiplier===1?row.rawPackQty+'개입 = 재고 1':row.multiplier>1?'재고 × '+row.multiplier:'3일 '+row.v3.toFixed(1);
 const unit=combined||row.rawPackQty===1?'개':'세트';
 const tip=(!combined?row.rawPackQty+'개입 1세트 = 재고 '+row.multiplier+'개\n':'')+(other?'전체 = 광고 중과 미광고를 합친 일평균 출고 (같은 재고 한 번만 반영)\n':'')+(combined?'독립 재고별 대표 옵션을 입수로 환산해 합산':'해당 옵션의 재고 감소 추정치')+'\n'+row.familyInfo;
 return '<td class="ad-value" title="'+escHtml(tip)+'"><strong>'+row.activeVelocity.toFixed(1)+unit+'/일</strong><small>'+hint+'</small></td>';
}

function buildSharedInventoryGroups(optionRows, datesUpToActive) {
const groupsMap = {};
optionRows.forEach(opt => {
if (!groupsMap[opt.groupKey]) groupsMap[opt.groupKey] = [];
groupsMap[opt.groupKey].push(opt);
});
const resultRows = [];
Object.entries(groupsMap).forEach(([gKey, members]) => {
const basePackUnit=1;












members.sort((a, b) => (a.multiplier - b.multiplier) || (a.rawPackQty - b.rawPackQty) || a.id.localeCompare(b.id));
const pools=Object.values(Object.groupBy(members,m=>m.poolId));
const leaders=pools.map(p=>p[0]);
const sumRate=k=>leaders.reduce((total,m)=>total+m[k]*m.multiplier,0);
const observations=new Map(members.map(m=>[m.id,new Map(m.series.map(p=>[p.date,p]))]));
const groupSeries=[];
datesUpToActive.forEach(d => {
let maxPhysStock=0;for(const leader of leaders){const p=observations.get(leader.id).get(d);if(!p)return;maxPhysStock+=p.stock*leader.multiplier}
let allWinnerOnDay = true;
let anyAd = false;
let sumSearch = 0;
let sumClicks = 0;
let sumGmv = 0;
let repPrice = 0;
members.forEach(m => {
const rec=observations.get(m.id).get(d);
if (rec) {


if (rec.isWinner === false) allWinnerOnDay = false;
if (rec.isAdvertised) anyAd = true;
sumSearch += (rec.searchCount || 0);
sumClicks += (rec.clicks || 0);
sumGmv += (rec.gmv || 0);
if (repPrice === 0 && rec.price > 0) repPrice = rec.price;
}
});
if (maxPhysStock >= 0) {
groupSeries.push({
date: d,
stock: maxPhysStock,
price: repPrice,
isWinner: allWinnerOnDay,
isAdvertised: anyAd,
searchCount: sumSearch,
clicks: sumClicks,
gmv: sumGmv
});
}
});
const latestPhysStock = groupSeries.length > 0 ? groupSeries[groupSeries.length - 1].stock : 0;
members.forEach(m => {
m.sharedGroupSize = members.length;
m.sharedPhysicalStock = latestPhysStock;
});
if(members.length===1 && (members[0].multiplier===1 || !appSettings.groupByStock)){
resultRows.push(members[0]);
return;
}
const primary = members[0];
const groupIntervals = [];
for (let i = 1; i < groupSeries.length; i++) {
const sPrev = groupSeries[i - 1];
const sCurr = groupSeries[i];
const days = diffDays(sPrev.date, sCurr.date);
const diff = sCurr.stock - sPrev.stock;
if (diff > 0) {
groupIntervals.push({ fromDate: sPrev.date, toDate: sCurr.date, days, type: 'RESTOCK', qty: diff, dailyRate: 0 });
} else if (sPrev.stock === 0 && sCurr.stock === 0) {
groupIntervals.push({ fromDate: sPrev.date, toDate: sCurr.date, days, type: 'SOLDOUT', qty: 0, dailyRate: 0 });
} else {
const sold = Math.abs(diff);
groupIntervals.push({ fromDate: sPrev.date, toDate: sCurr.date, days, type: 'SALE', qty: sold, dailyRate: sold / days });
}
}
window.__addeskSanitizeIntervals?.(groupIntervals,groupSeries,primary.id);
const lastInterval = groupIntervals.length > 0 ? groupIntervals[groupIntervals.length - 1] : null;
const isRestocked = lastInterval ? lastInterval.type === 'RESTOCK' : false;
const latestGrpDate = groupSeries.length > 0 ? groupSeries[groupSeries.length - 1].date : activeDate;
const cut3 = shiftDateStr(latestGrpDate, -3);
const cut7 = shiftDateStr(latestGrpDate, -7);
const cut10 = shiftDateStr(latestGrpDate, -10);
const groupV3Stats = calcWindowStats(groupIntervals, cut3);
const groupV3=sumRate('v3'),groupV7=sumRate('v7'),groupVAll=sumRate('vAll');
const groupActiveVel=sumRate('activeVelocity'),groupBaselineVel=sumRate('baselineVelocity');
for(const m of members){
 m.estimatedPhysicalVel=leaders.includes(m)?m.activeVelocity*m.multiplier:0;
 m.consumptionSharePct=groupActiveVel?Math.round(m.estimatedPhysicalVel/groupActiveVel*100):0;
 m.sharedPhysicalVelocity=groupActiveVel;
}























const groupLeadTime = Math.max(...members.map(m => m.leadTime));
const isSoldOut = latestPhysStock === 0;
let groupDday = null;
if (isSoldOut) {
groupDday = 0;
} else if (groupActiveVel > 0) {
groupDday = Math.floor(latestPhysStock / groupActiveVel);
}
const isUrgent = (groupDday !== null && groupDday > 0 && groupDday <= groupLeadTime);
let anomalyType = 'NONE';
let anomalyPct = 0;
let dropReasons = [];
if (groupIntervals.length >= 2 && groupBaselineVel > 0 && groupV3Stats.saleDays > 0) {
const rawPct = ((groupV3 - groupBaselineVel) / groupBaselineVel) * 100;
const absDiff = Math.abs(groupV3 - groupBaselineVel);
const { surgePct, dropPct, minDelta } = getSensitivityThresholds();
const passesGuard = (absDiff >= minDelta) || (groupBaselineVel >= minDelta && Math.abs(rawPct) >= Math.abs(dropPct));
if (passesGuard && rawPct >= surgePct) {
anomalyType = 'SURGE';
anomalyPct = Math.round(rawPct);
} else if (passesGuard && rawPct <= dropPct && !isSoldOut) {
anomalyType = 'DROP';
anomalyPct = Math.round(rawPct);
const nonWinOpts = members.filter(m => m.isWinner===false).map(m => `${m.rawPackQty}개입`);
if (nonWinOpts.length > 0) dropReasons.push(`위너 미선정 옵션 (${nonWinOpts.join(', ')})`);
const raisedOpts = members.filter(m => m.priceDiff > 0).map(m => `${m.rawPackQty}개입`);
if (raisedOpts.length > 0) dropReasons.push(`판매가 인상 (${raisedOpts.join(', ')})`);
if (dropReasons.length === 0) dropReasons.push('옵션 합산 실물 출고량 감소');
}
}
const anyWinner = members.some(m => m.isWinner);
const allWinner = members.every(m => m.isWinner);
const anyAd = members.some(m => m.isAdvertised);
const anyStarred = members.some(m => m.starred);
const totalSearch = members.reduce((acc, m) => acc + m.searchCount, 0);
const totalClicks = members.reduce((acc, m) => acc + m.clicks, 0);
const totalGmv = members.reduce((acc, m) => acc + m.gmv, 0);
const avgCtr = totalSearch > 0 ? Number(((totalClicks / totalSearch) * 100).toFixed(2)) : primary.ctr;
const avgCvr=null;
const memos = members.map(m => m.memo).filter(Boolean);
resultRows.push({
isGroupParent: true,
groupKey: gKey,
groupDisplayName: primary.groupDisplayName,
basePackUnit,
members,
sharedGroupSize: members.length,
sharedPhysicalStock: latestPhysStock,
multiplier: 1,
id: primary.id,
name: primary.alias ? primary.alias : primary.groupDisplayName,
originalName: primary.groupDisplayName,
alias: primary.alias || '',
deliveryType: primary.deliveryType || '',
imageUrl: members.find(m => m.imageUrl)?.imageUrl || '',
productUrl: primary.productUrl || '',
memo: memos.join(' / '),
starred: anyStarred,
hidden: false,
leadTime: groupLeadTime,
price: primary.price,
priceDiff: primary.priceDiff,
stock: latestPhysStock,
isSoldOut,
isWinner: members.some(m=>m.isWinner===false)?false:allWinner?true:null,
anyWinner,
isAdvertised: anyAd,
poolCount:pools.length,familyInfo:primary.familyInfo,familyCount:primary.familyCount,familyRate:primary.familyRate,
childIds:members.map(m=>m.id),adStats:adScope==='AD'?reportStats(members,true):null,nonStats:adScope==='NON'?reportStats(members,false):null,
searchCount: totalSearch,
clicks: totalClicks,
ctr: avgCtr,
cvr: avgCvr,
gmv: totalGmv,
lastInterval,
isRestocked,
v3: groupV3,
v7: groupV7,
vAll: groupVAll,
activeVelocity: groupActiveVel,poolLeaderIds:leaders.map(m=>m.id),
dday: groupDday,
isUrgent,
anomalyType,
anomalyPct,
baselineVelocity: groupBaselineVel,
dropReasons,
series: groupSeries,
intervals: groupIntervals
});
});
return resultRows;
}
let adSearchTimer;
function refreshAllUI() {
clearTimeout(adSearchTimer);
adSearchTimer=null;
const allDates = Object.keys(historyDb.byDate).sort();
if (allDates.length > 0 && (!activeDate || !historyDb.byDate[activeDate])) {
activeDate = allDates[allDates.length - 1];
}
renderDateTimeline(allDates);
const allMasterIds = new Set(Object.keys(productMetaDb));
allDates.forEach(d => Object.keys(historyDb.byDate[d]?.items || {}).forEach(id => allMasterIds.add(id)));
$('masterCountPill').textContent = allMasterIds.size;
const isGroupMode = appSettings.groupByStock !== false;
const grpBtn = $('btnToggleGroupMode');
const grpBadge = $('groupModeBadge');
if (grpBtn && grpBadge) {
grpBtn.setAttribute('aria-checked',String(isGroupMode));



}
if (!activeDate || allDates.length === 0) {
deskRows.clear($('dashboardTableBody'));
$('dashboardTableBody').innerHTML = '';
lastDisplayRows=[];lastOptionRows=[];lastGroupedRows=[];$('adOnCount').textContent=$('adOffCount').textContent='0';
$('emptyStateBox').classList.remove('hidden');
$('visibleCountLabel').textContent = '0';
$('activeDateRangeHint').textContent = '데이터를 업로드해 주세요'; $('adHelp').textContent='재고 감소로 추정한 출고량입니다.';

updateKpiCards([], []);
updateKpiAndChipHighlights();
safeLucideIcons();
return;
}
$('emptyStateBox').classList.add('hidden');
const activeIdx = allDates.indexOf(activeDate);
const datesUpToActive = allDates.slice(0, activeIdx + 1);
const activeItemsMap = historyDb.byDate[activeDate]?.items || {};
const optionRows = [];
Object.keys(activeItemsMap).forEach(id => {
if (productMetaDb[id]?.hidden) return;
const metrics = computeProductMetrics(id, datesUpToActive);
if (metrics) optionRows.push(metrics);
});
lastOptionRows = optionRows;
preparePools(optionRows);

const onCount=optionRows.filter(r=>r.isAdvertised).length;
$('adOnCount').textContent=onCount;$('adOffCount').textContent=optionRows.filter(hasNon).length;
const scoped=adScope==='ALL'?optionRows:optionRows.filter(r=>adScope==='AD'?r.isAdvertised:hasNon(r));
const groupedRows=buildSharedInventoryGroups(scoped,datesUpToActive);lastGroupedRows=groupedRows;
const baseRows=isGroupMode?groupedRows:scoped;
updateKpiCards(baseRows,scoped);
const query = ($('searchInput').value || '').trim().toLowerCase();
const statusFilter = $('filterSelect').value;
let filtered = baseRows.filter(r => {
if (query) {
const memberText = r.isGroupParent
? r.members.map(m => `${m.name} ${m.originalName} ${m.id} ${m.memo}`).join(' ')
: '';
const hay = `${r.name} ${r.originalName} ${r.alias} ${r.id} ${r.memo} ${memberText}`.toLowerCase();
if (!hay.includes(query)) return false;
}
if (currentDeliveryFilter === 'ROCKET' && r.deliveryType !== 'ROCKET') return false;
if (currentDeliveryFilter === 'FRESH' && r.deliveryType !== 'FRESH') return false;

if (statusFilter === 'ORDER_URGENT' && !r.isUrgent) return false;
if (statusFilter === 'NOT_WINNER' && r.isWinner!==false) return false;
if (statusFilter === 'RESTOCKED' && !r.isRestocked) return false;
if (statusFilter === 'ANOMALY_ALL' && r.anomalyType === 'NONE') return false;
if (statusFilter === 'SURGE_ONLY' && r.anomalyType !== 'SURGE') return false;
if (statusFilter === 'DROP_ONLY' && r.anomalyType !== 'DROP') return false;
if (statusFilter === 'STARRED' && !r.starred) return false;
if (statusFilter === 'LOW_STOCK' && !(r.stock > 0 && r.stock <= 10)) return false;
if (statusFilter === 'SOLD_OUT' && !r.isSoldOut) return false;
if (statusFilter === 'HIGH_VELOCITY' && r.activeVelocity < 5) return false;

return true;
});
filtered.sort((a, b) => {
const dir = currentSort.dir === 'asc' ? 1 : -1;
if(Object.hasOwn(nonFields,currentSort.key)){
const x=a.nonStats?.[currentSort.key],y=b.nonStats?.[currentSort.key];
return x==null?(y==null?0:1):y==null?-1:(x-y)*dir;
}
switch (currentSort.key) {
case 'impressions': case 'clicks': case 'ctr': case 'cvr': case 'adRevenue':
if(a.adStats?.[currentSort.key]==null)return b.adStats?.[currentSort.key]==null?0:1;
if(b.adStats?.[currentSort.key]==null)return -1;
return (a.adStats[currentSort.key]-b.adStats[currentSort.key])*dir;
case 'name':
return a.name.localeCompare(b.name, 'ko') * dir;
case 'price':
return (a.price - b.price) * dir;
case 'stock':
return (a.stock - b.stock) * dir;
case 'velocity':
return (a.activeVelocity - b.activeVelocity) * dir;
case 'search':
return (a.searchCount - b.searchCount) * dir;
case 'gmv':
return (a.gmv - b.gmv) * dir;
case 'signal':return (signalRank(a)-signalRank(b))*dir;
case 'ad': {
const adA = a.isAdvertised ? 1 : 0;
const adB = b.isAdvertised ? 1 : 0;
if (adA !== adB) return (adB - adA) * dir;
return b.activeVelocity - a.activeVelocity;
}
case 'dday':
default: {
const da = a.isSoldOut ? -1 : (a.dday === null ? 999999 : a.dday);
const db = b.isSoldOut ? -1 : (b.dday === null ? 999999 : b.dday);
if (da !== db) return (da - db) * dir;
return b.activeVelocity - a.activeVelocity;
}
}
});
lastDisplayRows = filtered;
[...Object.keys(nonFields),...Object.keys(adFields),'name', 'price', 'stock', 'velocity', 'dday', 'search', 'gmv', 'ad','signal'].forEach(k => {
const el = $(`sort_${k}`);
if (!el) return;
el.textContent = currentSort.key === k ? (currentSort.dir === 'asc' ? '▲' : '▼') : '';
});
$('visibleCountLabel').textContent = `${filtered.length}${isGroupMode ? '품목' : '개'}`;
const firstDate = datesUpToActive[0];
$('activeDateRangeHint').textContent = datesUpToActive.length > 1
? `${formatShortDate(firstDate)} ~ ${formatShortDate(activeDate)} (${datesUpToActive.length}일 누적 · ${isGroupMode ? '재고 단위 합산 기준' : '개별 옵션 기준'})`
: `${formatFullDate(activeDate)} 단일 스냅샷`;
const periods=new Set(scoped.map(m=>(adScope==='AD'?m.adStats:m.nonStats)?.period||'기간 미확인'));
$('adHelp').textContent='재고 기준 '+activeDate+' · 출고는 재고 감소 추정치 · '+(adScope==='AD'?'광고':'매출')+' 집계 '+([...periods].join(' / ')||'자료 없음');
if(currentMainTab==='dashboard')renderDashboardRows(filtered);
updateKpiAndChipHighlights();
safeLucideIcons();
}
