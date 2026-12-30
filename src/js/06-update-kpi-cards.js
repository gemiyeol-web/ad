function updateKpiCards(baseRows, optionRows) {
const isGroupMode = appSettings.groupByStock !== false;
const total = baseRows.length;
const soldOut = baseRows.filter(r => r.isSoldOut).length;
const urgent = baseRows.filter(r => r.isUrgent).length;
const nonWinner = baseRows.filter(r => r.isWinner===false).length;
const winnerCount=baseRows.filter(r=>r.isWinner===true).length;
const unknown=total-winnerCount-nonWinner;
const winnerPct = total > 0 ? Math.round((winnerCount / total) * 100) : 0;
const restock = baseRows.filter(r => r.isRestocked).length;
const adCount = baseRows.filter(r => r.isAdvertised).length;
const surgeCount = baseRows.filter(r => r.anomalyType === 'SURGE').length;
const dropCount = baseRows.filter(r => r.anomalyType === 'DROP').length;
const anomalyTotal = surgeCount + dropCount;
$('kpiTotalTitle').textContent = isGroupMode ? '실물 관리 품목' : '전체 옵션 상품';
$('kpiTotalTitle').textContent=(adScope==='AD'?'광고 중':'미광고')+(isGroupMode?' 품목':' 옵션');
$('kpiTotalItems').textContent = total;
$('kpiSoldOutCount').textContent = soldOut;
$('kpiTotalSubText').textContent = isGroupMode
? `개별 옵션 총 ${optionRows.length}개 자동 통합`
: '개별 옵션 ID 기준 표시 중';
$('kpiUrgentCount').textContent = urgent;
$('kpiNonWinnerCount').textContent = nonWinner;
$('kpiWinnerShareText').textContent = unknown?`선정 ${winnerCount} · 미확인 ${unknown}`:`위너 선정 ${winnerCount}개 (${winnerPct}%)`;
$('kpiRestockCount').textContent = restock;
$('kpiAnomalyTotal').textContent = anomalyTotal;
$('kpiAnomalySubText').textContent = `급증 ${surgeCount}개 · 급감 ${dropCount}개`;

$('chipSurgeCount').textContent = String(surgeCount);
$('chipDropCount').textContent = String(dropCount);
}
window.toggleExpandGroup = function(groupKey, ev) {
if (ev) ev.stopPropagation();
if (expandedGroupKeys.has(groupKey)) {
expandedGroupKeys.delete(groupKey);
} else {
expandedGroupKeys.add(groupKey);
}
renderDashboardRows(lastDisplayRows);
};
function renderDashboardRows(rows) {
const tbody = $('dashboardTableBody');
if (rows.length === 0) {
deskRows.clear(tbody);
tbody.innerHTML = `<tr><td colspan="${adScope==='NON'?14:12}" class="py-10 text-center text-xs font-bold text-slate-400">현재 필터 조건에 일치하는 상품이 없습니다. 상단 [필터 초기화] 버튼을 눌러 전체 상품을 확인해 보세요.</td></tr>`;
return;
}
deskRows.render(tbody,rows,r => {
const htmlParts = [];
const isGroup = Boolean(r.isGroupParent);
const isExpanded = isGroup && expandedGroupKeys.has(r.groupKey);
let delivBadge = `<span class="uniform-badge bg-slate-100 text-slate-400 border-slate-200">미지정</span>`;
if (r.deliveryType === 'ROCKET') {
delivBadge = `<span class="rocket uniform-badge bg-sky-50 text-sky-700 border-sky-200">로켓</span>`;
} else if (r.deliveryType === 'FRESH') {
delivBadge = `<span class="fresh uniform-badge bg-emerald-50 text-emerald-700 border-emerald-200">프레시</span>`;
}
const winnerBadge = r.isWinner===null?'<span class="uniform-badge">위너 미확인</span>':r.isWinner
? `<span class="uniform-badge bg-blue-50 text-blue-700 border-blue-200">위너 선정</span>`
: `<span class="uniform-badge bg-amber-100 text-amber-800 border-amber-300">미선정</span>`;
let idOrGroupBadge = '';
if (isGroup) {
const packLabels = r.members.length > 3
? `${r.members[0].rawPackQty}~${r.members[r.members.length - 1].rawPackQty}개`
: r.members.map(m => `${m.rawPackQty}개`).join('·');
idOrGroupBadge = `
                        <button type="button" onclick="toggleExpandGroup('${escJsAttr(r.groupKey)}', event)" class="inline-flex items-center gap-1 h-[22px] px-2 rounded-[5px] text-[11px] font-extrabold border transition-colors cursor-pointer whitespace-nowrap ${isExpanded ? 'bg-blue-600 text-white border-blue-700' : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-300'}" title="공유 재고 옵션 펼치기/접기 · ${escHtml(packLabels)}">
                            <span>옵션 ${r.members.length}종</span>
                            <span>${isExpanded ? '▴' : '▾'}</span>
                        </button>
                    `;
} else {
idOrGroupBadge = `<button type="button" onclick="event.stopPropagation(); copyTextToClipboard('${escJsAttr(r.id)}', '상품 ID')" class="uniform-badge bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 tabular-nums cursor-pointer" title="클릭하여 숫자 ID 복사">${escHtml(r.id)}</button>`;
}
const safeProdUrl = sanitizeUrl(r.productUrl);
let coupangBadge = '';
if (isGroup) {
coupangBadge = safeProdUrl
? `<a href="${escHtml(safeProdUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="uniform-badge bg-white hover:bg-blue-50 text-blue-600 border-blue-200">대표 ↗</a>`
: `<span class="uniform-badge bg-slate-50 text-slate-400 border-slate-200">실물통합</span>`;
} else {
coupangBadge = safeProdUrl
? `<a href="${escHtml(safeProdUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="uniform-badge bg-white hover:bg-blue-50 text-blue-600 border-blue-200">쿠팡 ↗</a>`
: `<span class="uniform-badge bg-slate-50 text-slate-300 border-slate-200">링크없음</span>`;
}
const rowBg = r.isSoldOut
? 'bg-rose-50/40 hover:bg-rose-50/70'
: (r.isUrgent ? 'bg-amber-50/30 hover:bg-amber-50/60' : 'hover:bg-slate-50/90');
const clickAttr = isGroup
? `openGroupDetail('${escJsAttr(r.groupKey)}')`
: `openProductDetail('${escJsAttr(r.id)}')`;
const safeImgUrl = sanitizeUrl(r.imageUrl);
const thumbHtml = safeImgUrl
? `<img src="${escHtml(safeImgUrl)}" alt="" class="w-11 h-11 rounded-lg object-cover border border-slate-200 bg-white shrink-0" onerror="this.style.display='none'">`
: `<div class="w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 text-slate-400"><i data-lucide="${isGroup ? 'boxes' : 'package'}" class="w-5 h-5"></i></div>`;
let priceCellHtml = '';
if (isGroup) {
const validPrices = r.members.map(m => m.price).filter(p => p > 0);
const minP = validPrices.length > 0 ? Math.min(...validPrices) : 0;
const maxP = validPrices.length > 0 ? Math.max(...validPrices) : 0;
priceCellHtml = minP > 0
? `<div class="text-xs font-extrabold text-slate-900 tabular-nums">${minP.toLocaleString()}원${maxP > minP ? '~' : ''}</div>
                           ${maxP > minP ? `<div class="text-[10px] text-slate-400 tabular-nums">최대 ${maxP.toLocaleString()}원</div>` : ''}`
: `<span class="text-xs text-slate-400">-</span>`;
} else {
const pDiffHtml = r.priceDiff !== 0
? `<div class="text-[10px] font-bold tabular-nums ${r.priceDiff > 0 ? 'rise' : 'fall'}">${r.priceDiff > 0 ? '▲ +' : '▼ '}${r.priceDiff.toLocaleString()}</div>`
: '';
priceCellHtml = `<div class="text-xs font-extrabold text-slate-900 tabular-nums">${r.price > 0 ? r.price.toLocaleString() + '원' : '-'}</div>${pDiffHtml}`;
}
let stockMainHtml = '';
if (r.isSoldOut) {
stockMainHtml = `<span class="text-sm font-extrabold text-rose-600 tabular-nums">품절 (0개)</span>`;
} else if (isGroup) {
stockMainHtml = `<span class="text-sm font-extrabold text-slate-900 tabular-nums">실물 ${r.stock.toLocaleString()}개</span>`;
} else {
stockMainHtml = `<span class="text-sm font-extrabold text-slate-900 tabular-nums">${r.stock.toLocaleString()}개</span>`;
}
let stockSubHtml = '';
if (!isGroup && r.sharedGroupSize > 1) {
stockSubHtml='<span>같은 상품 '+r.sharedGroupSize+'종</span>';
} else if (r.lastInterval) {
if (r.lastInterval.type === 'RESTOCK') {
stockSubHtml = `<span class="text-[11px] font-bold rise tabular-nums">+${r.lastInterval.qty.toLocaleString()} 증가 (${r.lastInterval.days}일)</span>`;
} else if (r.lastInterval.type === 'SOLDOUT') {
stockSubHtml = `<span class="text-[11px] font-semibold text-rose-400 tabular-nums">품절 유지 (${r.lastInterval.days}일)</span>`;
} else if (r.lastInterval.qty > 0) {
stockSubHtml = `<span class="text-[11px] font-semibold fall tabular-nums">−${r.lastInterval.qty.toLocaleString()} 감소 (${r.lastInterval.days}일)</span>`;
} else {
stockSubHtml = `<span class="text-[11px] text-slate-400 tabular-nums">- 0 변동 (${r.lastInterval.days}일)</span>`;
}
} else {
stockSubHtml = `<span class="text-[10px] text-slate-400">첫 측정일</span>`;
}






let ddayBadge = '';
if (r.isSoldOut) {
ddayBadge = `<span class="inline-block px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-extrabold">품절</span>`;
} else if (r.dday !== null) {
if (r.isUrgent) {
ddayBadge = `<span class="inline-block px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 border border-rose-300 text-[11px] font-extrabold tabular-nums">D-${r.dday}</span>`;
} else if (r.dday <= r.leadTime * 2) {
ddayBadge = `<span class="inline-block px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-extrabold tabular-nums">D-${r.dday}</span>`;
} else {
ddayBadge = `<span class="inline-block px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold tabular-nums">D-${r.dday}</span>`;
}
} else {
ddayBadge = `<span class="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-400 text-[11px] font-bold">여유</span>`;
}
























htmlParts.push(`
                    <tr onclick="${clickAttr}" class="${rowBg} transition-colors cursor-pointer">
                        <td class="py-2.5 px-1.5 text-center" onclick="event.stopPropagation()">
                            <button type="button" onclick="${isGroup ? `toggleStarGroup('${escJsAttr(r.groupKey)}')` : `toggleStarProduct('${escJsAttr(r.id)}')`}" class="p-1 rounded hover:bg-amber-50 transition-colors cursor-pointer" title="즐겨찾기 토글">
                                <span class="text-sm ${r.starred ? 'text-amber-400' : 'text-slate-300 hover:text-amber-300'}">★</span>
                            </button>
                        </td>
                        <td class="py-2.5 px-2.5 min-w-0">
                            <div class="flex items-center gap-2.5 min-w-0">
                                ${thumbHtml}
                                <div class="min-w-0 flex-1">
                                    <div class="flex items-center gap-1.5 min-w-0">
                                        <span class="font-extrabold text-slate-900 text-[13px] truncate min-w-0" title="${escHtml(r.originalName)}">${escHtml(r.name)}</span>
                                        ${r.memo ? `<span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold shrink-0 max-w-[90px] truncate" title="${escHtml(r.memo)}">📝 ${escHtml(r.memo)}</span>` : ''}
                                    </div>
                                    <div class="productChips">
                                        ${delivBadge}
                                        ${winnerBadge}
                                        ${idOrGroupBadge}
                                        ${coupangBadge}
                                    </div>
                                </div>
                            </div>
                        </td>
${adScope==='AD'?`                        <td class="py-2.5 px-2 text-right whitespace-nowrap">
                            <div>${stockMainHtml}</div>
                            <div class="mt-0.5">${stockSubHtml}</div>
                        </td>${rateCell(r)}                        <td class="py-2.5 px-1.5 text-center whitespace-nowrap">
                            <div>${ddayBadge}</div>
                            <div class="text-[10px] text-slate-400 mt-0.5 tabular-nums">리드 ${r.leadTime}일</div>
                        </td>${trendCell(r)}${Object.keys(adFields).map(k=>metricCell(adValue(r,k),r.adStats||{},k)).join('')}`:`                        <td class="py-2.5 px-2 text-right whitespace-nowrap">
                            ${priceCellHtml}
                        </td>
                        <td class="py-2.5 px-2 text-right whitespace-nowrap">
                            <div>${stockMainHtml}</div>
                            <div class="mt-0.5">${stockSubHtml}</div>
                        </td>
${rateCell(r)}



                        <td class="py-2.5 px-1.5 text-center whitespace-nowrap">
                            <div>${ddayBadge}</div>
                            <div class="text-[10px] text-slate-400 mt-0.5 tabular-nums">리드 ${r.leadTime}일</div>
</td>${trendCell(r)}${nonCells(r)}`}













${adScope==='NON'?'':`                        <td class="py-2.5 px-1.5 text-center whitespace-nowrap" onclick="event.stopPropagation()">
${signalCell(r)}
                        </td>`}


                    </tr>
                `);
if (isExpanded) {
r.members.forEach((m, mIdx) => {
const isLastChild = mIdx === r.members.length - 1;
const optPackBadge = `${m.rawPackQty}개입`;
const mWinBadge = m.isWinner===null?'<span class="uniform-badge">위너 미확인</span>':m.isWinner
? `<span class="uniform-badge bg-blue-50 text-blue-700 border-blue-200">위너</span>`
: `<span class="uniform-badge bg-amber-100 text-amber-800 border-amber-300">미선정</span>`;
const mIdBtn = `<button type="button" onclick="event.stopPropagation(); copyTextToClipboard('${escHtml(m.id)}', '옵션 ID')" class="uniform-badge bg-white hover:bg-slate-200 text-slate-700 border-slate-300 tabular-nums cursor-pointer" title="클릭하여 숫자 ID 복사">${escHtml(m.id)}</button>`;
const mLinkBtn = m.productUrl
? `<a href="${escHtml(m.productUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="uniform-badge bg-white hover:bg-blue-50 text-blue-600 border-blue-200">쿠팡 ↗</a>`
: '';
const optStockLabel = m.isSoldOut
? '품절 (0개)'
: (m.multiplier > 1 ? `환산 ${m.stock.toLocaleString()}세트` : `${m.stock.toLocaleString()}개`);




htmlParts.push(`
                            <tr onclick="openProductDetail('${escHtml(m.id)}')" class="bg-slate-50/90 hover:bg-blue-50/50 transition-colors cursor-pointer ${isLastChild ? 'border-b-2 border-slate-200' : ''}">
                                <td class="py-2 px-1.5 text-center text-slate-300 font-bold select-none">└</td>
                                <td class="py-2 px-2.5 pl-6 min-w-0">
                                    <div class="flex items-center gap-1.5 min-w-0">
                                        <span class="px-1.5 py-0.5 rounded bg-slate-800 text-white text-[10px] font-extrabold shrink-0">${optPackBadge}</span>
                                        <span class="font-bold text-slate-700 text-xs truncate min-w-0" title="${escHtml(m.originalName)}">${escHtml(m.originalName)}</span>
                                    </div>
                                    <div class="productChips">
                                        ${mWinBadge}
                                        ${mIdBtn}
                                        ${mLinkBtn}
                                    </div>
                                </td>
${adScope==='NON'?`                                <td class="py-2 px-2 text-right whitespace-nowrap text-xs font-bold text-slate-700 tabular-nums">
                                    ${m.price > 0 ? m.price.toLocaleString() + '원' : '-'}
                                </td>`:''}
                                <td class="py-2 px-2 text-right whitespace-nowrap">
                                    <div class="text-xs font-extrabold ${m.isSoldOut ? 'text-rose-600' : 'text-slate-700'} tabular-nums">${optStockLabel}</div>
                                    <div class="text-[10px] text-slate-400 tabular-nums">기준 ${(m.stock * m.multiplier).toLocaleString()}개분</div>
                                </td>
${rateCell(m)}
<td class="text-center">${m.estimatedPhysicalVel===0 && m.poolId!==m.id?"공유 추정":m.dday==null?"—":"D-"+m.dday}</td>
${trendCell(m)}${adScope==="NON"?nonCells(m):Object.keys(adFields).map(k=>metricCell(adValue(m,k),m.adStats||{},k)).join("")+'<td onclick="event.stopPropagation()">'+signalCell(m)+"</td>"}


















                            </tr>
                        `);
});
}
return htmlParts.join('');
},68,()=>{if(tbody.querySelector('i[data-lucide]'))safeLucideIcons()});
}
