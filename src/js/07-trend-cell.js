function trendCell(m){return '<td class="stockTrend" title="최근 14회 · 빨강 품절 / 파랑 감소 / 초록 증가 / 회색 유지">'+buildMiniSparkline(m.series.slice(-14))+'</td>'}
function buildMiniSparkline(points) {
if (!points || points.length < 2) {
return `<span class="text-[10px] text-slate-300">-</span>`;
}
const w = 148;
const h = 24;
const pad = 2.5;
const vals = points.map(p => p.stock);
const minV = Math.min(...vals);
const maxV = Math.max(...vals);
const span = maxV - minV || 1;
const coords = vals.map((v, i) => {
const x = pad + (i / (vals.length - 1)) * (w - pad * 2);
const y = h - pad - ((v - minV) / span) * (h - pad * 2);
return `${x.toFixed(1)},${y.toFixed(1)}`;
});
const lastVal = vals[vals.length - 1];
const firstVal = vals[0];
const stroke = lastVal === 0 ? '#e11d48' : (lastVal < firstVal ? '#2563eb' : lastVal>firstVal?'#059669':'#8593a7');
const lastCoord = coords[coords.length - 1].split(',');
return `
                <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" class="overflow-visible">
                    <polyline fill="none" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" points="${coords.join(' ')}" />
                    <circle cx="${lastCoord[0]}" cy="${lastCoord[1]}" r="2.4" fill="${stroke}" />
                </svg>
            `;
}
window.toggleGroupByStockMode = function() {
appSettings.groupByStock = !(appSettings.groupByStock !== false);
saveStateToStorage();
refreshAllUI();
};
window.toggleKpiCardFilter = function(targetVal) {
const sel = $('filterSelect');
if (targetVal === 'ALL') {
sel.value = 'ALL';
} else {
if (!Array.from(sel.options).some(o => o.value === targetVal)) {
const labels = {
ORDER_URGENT: '발주 시급 (리드타임 내)',
NOT_WINNER: '아이템 위너 미선정',
RESTOCKED: '최근 추가 입고 발생',
ANOMALY_ALL: '판매 급증·급감 전체',
SURGE_ONLY: '판매 급증 상품만',
DROP_ONLY: '판매 급감 상품만'
};
const opt = document.createElement('option');
opt.value = targetVal;
opt.textContent = labels[targetVal] || targetVal;
sel.appendChild(opt);
}
sel.value = (sel.value === targetVal) ? 'ALL' : targetVal;
}
refreshAllUI();
};
window.setDeliveryTypeFilter = function(type) {
currentDeliveryFilter = type;
['ALL', 'ROCKET', 'FRESH'].forEach(k => {
const el = $(`shipTab_${k}`);
if (!el) return;
el.className = (k === type)
? 'px-2 py-1 rounded-md font-extrabold bg-white text-slate-800 shadow-sm transition-all cursor-pointer'
: 'px-2 py-1 rounded-md font-bold text-slate-600 hover:text-slate-900 transition-all cursor-pointer';
});
refreshAllUI();
};


window.resetAllDashboardFilters = function() {
$('searchInput').value = '';
$('btnClearSearch').classList.add('hidden');
$('filterSelect').value = 'ALL';
currentDeliveryFilter = 'ALL';

['ALL', 'ROCKET', 'FRESH'].forEach(k => {
const el = $(`shipTab_${k}`);
if (!el) return;
el.className = (k === 'ALL')
? 'px-2 py-1 rounded-md font-extrabold bg-white text-slate-800 shadow-sm transition-all cursor-pointer'
: 'px-2 py-1 rounded-md font-bold text-slate-600 hover:text-slate-900 transition-all cursor-pointer';
});
refreshAllUI();
};
function syncResetFilterButtonUI() {
const btn = $('btnResetFilters');
if (!btn) return;
const hasSearch = Boolean(($('searchInput')?.value || '').trim());
const hasFilter = ($('filterSelect')?.value || 'ALL') !== 'ALL';
const hasDeliv = currentDeliveryFilter !== 'ALL';

const isAnyActive = hasSearch || hasFilter || hasDeliv;
btn.className = isAnyActive
? 'inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-extrabold border border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100 shadow-sm transition-all whitespace-nowrap cursor-pointer'
: 'inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-extrabold border border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-all whitespace-nowrap cursor-pointer';
}
function updateKpiAndChipHighlights() {
const val = $('filterSelect').value;
const setCardRing = (id, active, ringCls) => {
const el = $(id);
if (!el) return;
el.classList.remove('ring-2', 'ring-slate-800', 'ring-rose-500', 'ring-amber-500', 'ring-emerald-500', 'ring-indigo-500');
if (active) el.classList.add('ring-2', ringCls);
};
setCardRing('kpiCardTotal', val === 'SOLD_OUT', 'ring-rose-500');
setCardRing('kpiCardUrgent', val === 'ORDER_URGENT', 'ring-rose-500');
setCardRing('kpiCardWinner', val === 'NOT_WINNER', 'ring-amber-500');
setCardRing('kpiCardRestock', val === 'RESTOCKED', 'ring-emerald-500');
setCardRing('kpiCardAnomaly', ['ANOMALY_ALL', 'SURGE_ONLY', 'DROP_ONLY'].includes(val), 'ring-indigo-500');

$('chipFilterSurge').setAttribute('aria-pressed',String(val==='SURGE_ONLY'));
$('chipFilterDrop').setAttribute('aria-pressed',String(val==='DROP_ONLY'));
syncResetFilterButtonUI();
}
window.clearSearchInput = function() {
$('searchInput').value = '';
$('btnClearSearch').classList.add('hidden');
refreshAllUI();
};
window.toggleSort = function(key) {
if (currentSort.key === key) {
currentSort.dir = currentSort.dir === 'asc' ? 'desc' : 'asc';
} else {
currentSort.key = key;
currentSort.dir = (key === 'dday' || key === 'stock' || key === 'name') ? 'asc' : 'desc';
}
refreshAllUI();
};
window.toggleStarProduct = function(id, btnEl) {
if (!productMetaDb[id]) productMetaDb[id] = {};
productMetaDb[id].starred = !productMetaDb[id].starred;
saveStateToStorage();
if (currentMainTab === 'products' && btnEl) {
const sp = btnEl.querySelector('span');
if (sp) sp.className = productMetaDb[id].starred ? 'text-amber-400' : 'text-slate-300';
} else {
refreshAllUI();
if (currentMainTab === 'products') renderProductManagerTable();
}
};
window.toggleStarGroup = function(groupKey) {
const grp = lastGroupedRows.find(g => g.isGroupParent && g.groupKey === groupKey);
if (!grp || !grp.members) return;
const nextState = !grp.members.some(m => productMetaDb[m.id]?.starred);
grp.members.forEach(m => {
if (!productMetaDb[m.id]) productMetaDb[m.id] = {};
productMetaDb[m.id].starred = nextState;
});
saveStateToStorage();
refreshAllUI();
if (currentMainTab === 'products') renderProductManagerTable();
};
window.openAdReportModal = function(id) {
const row = lastOptionRows.find(r => r.id === id);
if (!row) return;
$('adModalProductName').textContent = row.name;
$('adModalDateBadge').textContent='광고 집계 '+(row.adStats?.period||'기간 미확인');
const siblingAdOpts = lastOptionRows.filter(m => m.groupKey === row.groupKey && m.isAdvertised);
const optTabsEl = $('adModalOptionTabs');
if (siblingAdOpts.length > 1) {
optTabsEl.innerHTML = siblingAdOpts.map(opt => {
const active = opt.id === id;
return `<button type="button" onclick="openAdReportModal('${escHtml(opt.id)}')" class="px-2 py-0.5 rounded-md text-[10px] font-extrabold cursor-pointer ${active ? 'bg-purple-700 text-white' : 'bg-white text-purple-700 border border-purple-200 hover:bg-purple-100'}">${opt.rawPackQty}개입</button>`;
}).join('');
} else {
optTabsEl.innerHTML = '';
}
const thumbBox = $('adModalThumbBox');
thumbBox.innerHTML = row.imageUrl
? `<img src="${escHtml(row.imageUrl)}" class="w-full h-full object-cover" onerror="this.style.display='none'">`
: `<i data-lucide="megaphone" class="w-5 h-5 text-purple-600"></i>`;
$('btnSwitchToStockDetail').onclick = () => {
closeAdReportModal();
openProductDetail(id);
};
const alerts = [];
if (row.isSoldOut || row.isUrgent) {
const dTxt = row.isSoldOut ? '현재 품절 상태' : `품절 임박 (D-${row.dday} / 리드타임 ${row.leadTime}일)`;
alerts.push(`
                    <div class="bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 text-xs text-rose-800 flex items-center gap-2 font-bold">
                        <span></span>
                        <span>재고 주의 (${dTxt}): 품절 전 긴급 발주 또는 광고 예산 조절을 권장합니다.</span>
                    </div>
                `);
}
const ad = row.adStats || {
impressions: row.searchCount,
impressionsDelta: '',
clicks: row.clicks,
clicksDelta: '',
ctr: row.ctr,
ctrDelta: '',
ctrTrend: '',
cvr: row.cvr,
cvrDelta: '',
cvrTrend: '',
adRevenue: row.gmv,
adRevenueDelta: '',
statusWarning: '',
signals: []
};
if (ad.statusWarning || (ad.signals && ad.signals.length > 0)) {
const warnTag = ad.statusWarning
? `<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 font-extrabold">${escHtml(ad.statusWarning)}</span>`
: '';
const sigTags = (ad.signals || []).map(s =>
`<span class="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200 font-bold">✨ ${escHtml(s)}</span>`
).join('');
alerts.push(`
                    <div class="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs flex flex-wrap items-center gap-1.5">
                        <span class="font-bold text-slate-500 mr-1">쿠팡 진단 신호:</span>
                        ${warnTag}
                        ${sigTags}
                    </div>
                `);
}
$('adModalAlertsArea').innerHTML = alerts.join('');
const fmtDelta = (d) => {
if (!d) return `<span class="text-slate-400">전일 비교 없음</span>`;
const isUp = d.startsWith('+');
const cls = isUp ? 'text-rose-600' : 'text-blue-600';
return `<span class="font-extrabold ${cls}">${isUp ? '▲' : '▼'} ${escHtml(d)}</span>`;
};
const kpiCards = [
{ label: '광고 노출수', val: `${(ad.impressions || 0).toLocaleString()}회`, sub: fmtDelta(ad.impressionsDelta) },
{ label: '광고 클릭수', val: `${(ad.clicks || 0).toLocaleString()}회`, sub: fmtDelta(ad.clicksDelta) },
{ label: '광고 클릭률 (CTR)', val: `${ad.ctr || 0}%`, sub: `${fmtDelta(ad.ctrDelta)} ${ad.ctrTrend ? `· ${escHtml(ad.ctrTrend)}` : ''}` },
{ label: '광고 전환율 (CVR)', val: `${ad.cvr || 0}%`, sub: `${fmtDelta(ad.cvrDelta)} ${ad.cvrTrend ? `· ${escHtml(ad.cvrTrend)}` : ''}` },
{ label: '광고 전환 매출', val: `${(ad.adRevenue || 0).toLocaleString()}원`, sub: fmtDelta(ad.adRevenueDelta), highlight: true }
];
$('adModalKpiGrid').innerHTML = kpiCards.map(c => `
                <div class="${c.highlight ? 'bg-purple-50/70 border-purple-200' : 'bg-slate-50 border-slate-200'} rounded-xl border p-3">
                    <div class="text-[11px] font-bold text-slate-500 whitespace-nowrap">${c.label}</div>
                    <div class="text-base font-extrabold ${c.highlight ? 'text-purple-700' : 'text-slate-900'} tabular-nums whitespace-nowrap mt-1">${row.adStats?c.val:'—'}</div>
                    <div class="text-[10px] mt-1 truncate">${c.sub}</div>
                </div>
            `).join('');
const adDates = Object.keys(historyDb.byDate).filter(d => !activeDate || d <= activeDate).sort().reverse();
const adRowsHtml = [];
adDates.forEach(d => {
const it = historyDb.byDate[d]?.items?.[id];
if (!it || !it.isAdvertised) return;
const st = it.adStats || {
impressions: it.searchCount,
clicks: it.clicks,
ctr: it.ctr,
cvr: it.cvr,
adRevenue: it.gmv,
statusWarning: '',
signals: []
};
const note = [st.statusWarning, ...(st.signals || [])].filter(Boolean).join(' · ') || '-';
adRowsHtml.push(`
                    <tr class="hover:bg-slate-50">
                        <td class="py-2 px-3 font-bold text-slate-800 whitespace-nowrap">${formatFullDate(d)}</td>
                        <td class="py-2 px-3 text-right tabular-nums">${adValue(it,"impressions")} </td>
                        <td class="py-2 px-3 text-right tabular-nums">${adValue(it,"clicks")} </td>
                        <td class="py-2 px-3 text-right tabular-nums font-bold text-slate-700">${adValue(it,"ctr")} </td>
                        <td class="py-2 px-3 text-right tabular-nums font-bold text-slate-700">${adValue(it,"cvr")} </td>
                        <td class="py-2 px-3 text-right tabular-nums font-extrabold text-purple-700">${adValue(it,"adRevenue")} </td>
                        <td class="py-2 px-3 text-[11px] text-slate-500 max-w-[200px] truncate" title="${escHtml(note)}">${escHtml(note)}</td>
                    </tr>
                `);
});
$('adModalHistoryBody').innerHTML = adRowsHtml.length > 0
? adRowsHtml.join('')
: `<tr><td colspan="7" class="py-6 text-center text-slate-400">광고 성과 이력이 없습니다.</td></tr>`;
$('adReportModal').classList.remove('hidden');
safeLucideIcons();
};
window.closeAdReportModal = function() {
$('adReportModal').classList.add('hidden');
};
