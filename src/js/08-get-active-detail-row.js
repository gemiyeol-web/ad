function getActiveDetailRow() {
if (!activeDetailTarget) return null;
if (activeDetailTarget.isGroup) {
return lastGroupedRows.find(r => r.isGroupParent && r.groupKey === activeDetailTarget.key)
|| lastDisplayRows.find(r => r.isGroupParent && r.groupKey === activeDetailTarget.key)
|| null;
}
return lastOptionRows.find(r => r.id === activeDetailTarget.id) || null;
}
window.openGroupDetail = function(groupKey) {
const grp = lastGroupedRows.find(r => r.isGroupParent && r.groupKey === groupKey)
|| lastDisplayRows.find(r => r.isGroupParent && r.groupKey === groupKey);
if (!grp) return;
activeDetailTarget = { isGroup: true, key: groupKey, id: grp.id };
renderDetailModalContent(grp);
};
window.openProductDetail = function(id) {
const opt = lastOptionRows.find(r => r.id === id);
if (!opt) return;
activeDetailTarget = { isGroup: false, key: opt.groupKey, id: opt.id };
renderDetailModalContent(opt);
};
function renderDetailModalContent(row) {
const isGroup = Boolean(row.isGroupParent);
const thumbBox = $('detailThumbBox');
thumbBox.innerHTML = row.imageUrl
? `<img src="${escHtml(row.imageUrl)}" alt="" class="w-[52px] h-[52px] max-w-[52px] max-h-[52px] object-cover" onerror="this.style.display='none'">`
: `<i data-lucide="${isGroup ? 'boxes' : 'package'}" class="w-6 h-6 text-slate-300"></i>`;
const delivBadge = row.deliveryType === 'ROCKET'
? `<span class="rocket detail-badge bg-sky-50 text-sky-700 border-sky-200">로켓배송</span>`
: (row.deliveryType === 'FRESH'
? `<span class="fresh detail-badge bg-emerald-50 text-emerald-700 border-emerald-200">로켓프레시</span>`
: `<span class="detail-badge bg-slate-100 text-slate-500 border-slate-200">배송 미지정</span>`);
const winnerBadge = row.isWinner===null?'<span class="uniform-badge">위너 미확인</span>':row.isWinner
? `<span class="detail-badge bg-blue-50 text-blue-700 border-blue-200">위너 선정</span>`
: `<span class="detail-badge bg-amber-100 text-amber-800 border-amber-300">위너 미선정</span>`;
let idOrGroupBadge = '';
let linkBadge = '';
if (isGroup) {
idOrGroupBadge = `<span class="detail-badge bg-sky-600 text-white border-sky-700">모아보기 (${row.members.length}개 옵션)</span>`;
linkBadge = '';
} else {
idOrGroupBadge = `<button type="button" onclick="copyTextToClipboard('${escHtml(row.id)}', '상품 ID')" class="detail-badge bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 tabular-nums cursor-pointer" title="클릭하여 순수 숫자 ID 복사">${escHtml(row.id)}</button>`;
linkBadge = row.productUrl
? `<a href="${escHtml(row.productUrl)}" target="_blank" rel="noopener noreferrer" class="detail-badge bg-white hover:bg-blue-50 text-blue-600 border-blue-200">쿠팡 판매 페이지 ↗</a>`
: `<span class="detail-badge bg-slate-50 text-slate-400 border-slate-200">링크 미등록</span>`;
}
const adBadge = (!isGroup && row.isAdvertised)
? `<button type="button" onclick="closeDetailModal(); openAdReportModal('${escHtml(row.id)}')" class="detail-badge bg-purple-600 hover:bg-purple-700 text-white border-purple-700 cursor-pointer">광고중 성과 ↗</button>`
: '';
$('detailBadgeRow').innerHTML = `${idOrGroupBadge}${delivBadge}${winnerBadge}${linkBadge}${adBadge}`;
$('detailProductName').textContent = isGroup
? `${row.name} (실물 재고 통합 분석)`
: (row.alias ? `${row.alias} (${row.originalName})` : row.originalName);
const anomalyBox = $('detailAnomalyAlertBox');
if (row.anomalyType === 'SURGE') {
const surgeDday = row.v3 > 0 ? Math.floor(row.stock / row.v3) : null;
anomalyBox.className = 'rounded-xl p-3 border bg-rose-50 border-rose-200 text-rose-900 text-xs';
anomalyBox.innerHTML = `
                    <div class="font-extrabold flex items-center gap-1.5">
                        <span>판매 속도 급증 감지 (+${row.anomalyPct}%)</span>
                    </div>
                    <p class="mt-1 text-rose-800">
                        최근 3일 평균 출고속도가 <strong>${row.v3.toFixed(1)}개/일</strong>로 평소 기준선(${row.baselineVelocity.toFixed(1)}개/일)보다 급증했습니다.
                        ${surgeDday !== null ? `현재 급증 속도 유지 시 <strong>약 D-${surgeDday}일 후 품절</strong>이 예상되니 선제 발주를 검토하세요.` : ''}
                    </p>
                `;
anomalyBox.classList.remove('hidden');
} else if (row.anomalyType === 'DROP') {
anomalyBox.className = 'rounded-xl p-3 border bg-indigo-50 border-indigo-200 text-indigo-900 text-xs';
anomalyBox.innerHTML = `
                    <div class="font-extrabold flex items-center gap-1.5">
                        <span>판매 속도 급감 감지 (${row.anomalyPct}%)</span>
                    </div>
                    <p class="mt-1 text-indigo-800">
                        최근 3일 평균 출고속도가 <strong>${row.v3.toFixed(1)}개/일</strong>로 평소 기준선(${row.baselineVelocity.toFixed(1)}개/일) 대비 하락했습니다.
                        <strong>추정 원인:</strong> ${row.dropReasons.join(' / ')}
                    </p>
                `;
anomalyBox.classList.remove('hidden');
} else {
anomalyBox.classList.add('hidden');
}
$('detailCardStockLabel').textContent = isGroup ? '현재 실물 보유 재고량' : '현재 보유 재고량';
$('detailCardStock').textContent = row.isSoldOut ? '품절 (0개)' : `${row.stock.toLocaleString()}개`;
$('detailCardStock').className = `text-lg font-extrabold tabular-nums whitespace-nowrap mt-1 ${row.isSoldOut ? 'text-rose-600' : 'text-slate-900'}`;
if (row.lastInterval) {
$('detailCardStockSub').textContent = row.lastInterval.type === 'RESTOCK'
? `직전 대비 +${row.lastInterval.qty.toLocaleString()}개 입고 (${row.lastInterval.days}일)`
: `직전 대비 -${row.lastInterval.qty.toLocaleString()}개 출고 (${row.lastInterval.days}일)`;
} else {
$('detailCardStockSub').textContent = '단일 날짜 측정 데이터';
}
$('detailCardVelLabel').textContent = isGroup ? '통합 일평균 출고 속도' : '추정 일평균 출고';
$('detailCardVelocity').textContent = `${row.activeVelocity.toFixed(1)}개/일`;
$('detailCardVelocitySub').textContent = `3일 ${row.v3.toFixed(1)} · 7일 ${row.v7.toFixed(1)} · 전체 ${row.vAll.toFixed(1)}`;
if (row.isSoldOut) {
$('detailCardDday').textContent = '즉시 발주 (품절)';
$('detailCardDday').className = 'text-lg font-extrabold text-rose-600 tabular-nums whitespace-nowrap mt-1';
} else if (row.dday !== null) {
$('detailCardDday').textContent = `D-${row.dday}일 후 소진`;
$('detailCardDday').className = `text-lg font-extrabold tabular-nums whitespace-nowrap mt-1 ${row.isUrgent ? 'text-rose-600' : 'text-slate-900'}`;
} else {
$('detailCardDday').textContent = '판매 데이터 대기';
$('detailCardDday').className = 'text-lg font-extrabold text-slate-400 tabular-nums whitespace-nowrap mt-1';
}
$('detailCardDdaySub').textContent = `적용 리드타임: ${row.leadTime}일`;
const shareBox = $('detailOptionShareBox');
const groupMembers = isGroup
? row.members
: (lastGroupedRows.find(g=>g.members?.includes(row))?.members||[row]);
if (groupMembers.length > 1) {
const totalPhysVel = isGroup
? row.activeVelocity
: (groupMembers[0].sharedPhysicalVelocity !== undefined
? groupMembers[0].sharedPhysicalVelocity
: Math.max(...groupMembers.map(m => m.activeVelocity * m.multiplier)));
const barColors = ['bg-blue-600', 'bg-sky-500', 'bg-indigo-500', 'bg-emerald-500', 'bg-amber-500'];
$('detailOptionShareSummary').textContent='재고별 대표 출고 합계 '+totalPhysVel.toFixed(1)+'개/일 · 공유 추정 옵션 중복 제외';
$('detailOptionShareBar').innerHTML = groupMembers.map((m, idx) => {
const uVel = m.estimatedPhysicalVel !== undefined ? m.estimatedPhysicalVel : (totalPhysVel / groupMembers.length);
const pct=m.consumptionSharePct||0;
return `<div class="${barColors[idx % barColors.length]} h-full transition-all" style="width:${pct}%" title="${m.rawPackQty}개입: 출고 기여 ${uVel.toFixed(1)}개/일 (${m.consumptionSharePct || 0}%)"></div>`;
}).join('');
$('detailOptionShareList').innerHTML = groupMembers.map((m, idx) => {
const uVel = m.estimatedPhysicalVel !== undefined ? m.estimatedPhysicalVel : (totalPhysVel / groupMembers.length);
const pct = m.consumptionSharePct !== undefined ? m.consumptionSharePct : 0;
const dotColor = barColors[idx % barColors.length];
const convText = m.multiplier > 1 ? `환산 ${m.stock}세트 (${m.multiplier}배)` : `${m.stock}개 (기준)`;
return `
                        <div class="bg-white rounded-lg border border-sky-200/80 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                            <div class="flex items-center gap-1.5 min-w-0">
                                <span class="w-2.5 h-2.5 rounded-full ${dotColor} shrink-0"></span>
                                <span class="font-extrabold text-slate-800 shrink-0">${m.rawPackQty}개입</span>
                                <button type="button" onclick="copyTextToClipboard('${escHtml(m.id)}', '옵션 ID')" class="text-[10px] text-slate-400 hover:text-blue-600 tabular-nums cursor-pointer">(${escHtml(m.id)})</button>
                                ${m.isAdvertised ? `<button type="button" onclick="closeDetailModal(); openAdReportModal('${escHtml(m.id)}')" class="px-1 py-0.5 rounded bg-purple-100 text-purple-700 text-[9px] font-extrabold cursor-pointer">광고</button>` : ''}
                            </div>
                            <div class="text-right shrink-0 tabular-nums">
                                <span class="font-bold text-slate-700">${convText}</span>
                                <span class="text-slate-300 mx-1">|</span>
                                <span class="font-extrabold text-blue-700">${!(isGroup?row:lastGroupedRows.find(g=>g.members?.includes(row)))?.poolLeaderIds?.includes(m.id)?"공유 추정":uVel.toFixed(1)+"개/일 ("+pct+"%)"}</span>
                            </div>
                        </div>
                    `;
}).join('');
shareBox.classList.remove('hidden');
} else {
shareBox.classList.add('hidden');
}
const ltInput = $('detailQuickLeadTime');
const memoInput = $('detailQuickMemo');
if (isGroup) {
const ltVals = new Set(row.members.map(m => String(productMetaDb[m.id]?.leadTime ?? '')));
const memoVals = new Set(row.members.map(m => String(productMetaDb[m.id]?.memo || '')));
if (ltVals.size === 1) {
ltInput.value = [...ltVals][0];
ltInput.placeholder = '기본';
ltInput.dataset.mixed = '0';
} else {
ltInput.value = '';
ltInput.placeholder = '상이';
ltInput.dataset.mixed = '1';
}
if (memoVals.size === 1) {
memoInput.value = [...memoVals][0];
memoInput.placeholder = '발주 주기, 최소발주수량(MOQ), 특이사항 입력...';
memoInput.dataset.mixed = '0';
} else {
memoInput.value = '';
memoInput.placeholder = '옵션별 메모 상이 (입력 시 전체 일괄 적용)';
memoInput.dataset.mixed = '1';
}
} else {
const meta = productMetaDb[row.id] || {};
ltInput.value = meta.leadTime !== undefined ? meta.leadTime : '';
ltInput.placeholder = '기본';
ltInput.dataset.mixed = '0';
memoInput.value = meta.memo || '';
memoInput.placeholder = '발주 주기, 최소발주수량(MOQ), 특이사항 입력...';
memoInput.dataset.mixed = '0';
}
$('detailChartTitle').textContent = isGroup ? '실물 보유 재고량 & 통합 출고량 추이' : '재고량 & 추정 판매량 추이';
$('detailHistoryHint').innerHTML = isGroup
? `실물 재고 통합 추이입니다. 개별 날짜 재고 숫자 보정은 하위 옵션을 클릭해 수정할 수 있습니다.`
: `<strong>당시 재고량</strong> 숫자를 클릭하면 오타/누락 수량을 직접 수정할 수 있습니다.`;
recalcDetailOrderQty();
renderDetailChart(row);
renderDetailHistoryTable(row);
$('detailModal').classList.remove('hidden');
safeLucideIcons();
}
window.closeDetailModal = function() {
$('detailModal').classList.add('hidden');
activeDetailTarget = null;
};
window.navigateDetailProduct = function(step) {
if (!activeDetailTarget || lastDisplayRows.length === 0) return;
const idx = lastDisplayRows.findIndex(r =>
activeDetailTarget.isGroup ? (r.isGroupParent && r.groupKey === activeDetailTarget.key) : (r.id === activeDetailTarget.id)
);
const list = idx !== -1 ? lastDisplayRows : lastOptionRows;
const curIdx = idx !== -1 ? idx : lastOptionRows.findIndex(r => r.id === activeDetailTarget.id);
if (curIdx === -1) return;
const nextRow = list[(curIdx + step + list.length) % list.length];
if (nextRow.isGroupParent) openGroupDetail(nextRow.groupKey);
else openProductDetail(nextRow.id);
};
window.recalcDetailOrderQty = function() {
const row = getActiveDetailRow();
if (!row) return;
const targetDays = parseInt($('detailTargetDaysSelect').value, 10) || 30;
const neededTotal = Math.ceil(row.activeVelocity * (targetDays + row.leadTime));
const orderQty = Math.max(0, neededTotal - row.stock);
$('detailCardOrderQty').textContent = `${orderQty.toLocaleString()}개 발주 권장`;
$('detailCardOrderSub').textContent = `필요 ${neededTotal.toLocaleString()}개 - 현재고 ${row.stock.toLocaleString()}개`;
};
window.saveDetailQuickMeta = function() {
const row = getActiveDetailRow();
if (!row) return;
const targetIds = row.isGroupParent ? row.members.map(m => m.id) : [row.id];
const ltEl = $('detailQuickLeadTime');
const memoEl = $('detailQuickMemo');
const ltRaw = ltEl.value.trim();
const parsedLt = ltRaw === '' ? '' : Math.max(1, parseInt(ltRaw, 10) || 7);
const memoVal = memoEl.value.trim();
const skipLt = (ltEl.dataset.mixed === '1' && ltRaw === '');
const skipMemo = (memoEl.dataset.mixed === '1' && memoVal === '');
targetIds.forEach(id => {
if (!productMetaDb[id]) productMetaDb[id] = {};
if (!skipLt) productMetaDb[id].leadTime = parsedLt;
if (!skipMemo) productMetaDb[id].memo = memoVal;
});
saveStateToStorage();
refreshAllUI();
if (row.isGroupParent) openGroupDetail(row.groupKey);
else openProductDetail(row.id);
showToast('개별 리드타임 및 발주 메모가 저장되었습니다.', 'success');
};
window.setDetailRange = function(days) {
detailChartRangeDays = days;
[7, 30, 0].forEach(d => {
const btn = $(`detailRange_${d}`);
if (!btn) return;
btn.className = (d === days)
? 'px-2 py-0.5 rounded font-extrabold bg-white text-blue-700 shadow-sm cursor-pointer'
: 'px-2 py-0.5 rounded font-bold text-slate-600 cursor-pointer';
});
const row = getActiveDetailRow();
if (row) {
renderDetailChart(row);
renderDetailHistoryTable(row);
}
};
