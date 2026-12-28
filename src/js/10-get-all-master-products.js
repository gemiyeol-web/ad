function getAllMasterProducts() {
const map = {};
const dates = Object.keys(historyDb.byDate).sort();
dates.forEach(d => {
const items = historyDb.byDate[d]?.items || {};
Object.keys(items).forEach(id => {
if (!map[id]) {
map[id] = { id, originalName: items[id].name };
} else if (items[id].name) {
map[id].originalName = items[id].name;
}
});
});
Object.keys(productMetaDb).forEach(id => {
if (!map[id]) {
map[id] = { id, originalName: productMetaDb[id].originalName || id };
}
});
const list = Object.values(map).map(base => {
const m = productMetaDb[base.id] || {};
const orig = m.originalName || base.originalName || base.id;
const gInfo = resolveProductGroupInfo(base.id, orig);
return {
id: base.id,
originalName: orig,
alias: m.alias || '',
deliveryType: m.deliveryType || '',
stockGroup: m.stockGroup || '',
packMultiplier: m.packMultiplier !== undefined ? m.packMultiplier : '',
resolvedGroupKey: gInfo.groupKey,
autoDisplayBase: gInfo.autoDisplayBase,
rawPackQty: gInfo.rawPackQty,
autoMult: 1,
imageUrl: m.imageUrl || '',
productUrl: m.productUrl || '',
leadTime: m.leadTime !== undefined ? m.leadTime : '',
memo: m.memo || '',
starred: Boolean(m.starred),
hidden: Boolean(m.hidden)
};
});
const byGrp = {};
list.forEach(p => {
if (!byGrp[p.resolvedGroupKey]) byGrp[p.resolvedGroupKey] = [];
byGrp[p.resolvedGroupKey].push(p);
});
Object.values(byGrp).forEach(members => {
const baseUnit = members.length > 1 ? gcdArray(members.map(x => x.rawPackQty)) : members[0].rawPackQty;
members.forEach(x => {
x.groupMemberCount = members.length;
x.autoMult=defaultStockUnits(x.id,x.rawPackQty);
});
});
return list;
}
window.renderProductManagerTable = function() {
if (currentMainTab!=='products')return;
const list = getAllMasterProducts();
const q = ($('pmSearchInput')?.value || '').trim().toLowerCase();
const f = $('pmFilterSelect')?.value || 'ALL';
const filtered = list.filter(p => {
if(pmStatus!=='ALL'&&pmState(p.id)!==pmStatus&&!(pmState(p.id)==='BOTH'&&pmStatus!=='NA'))return false;
if (q) {
const hay = `${p.originalName} ${p.alias} ${p.stockGroup} ${p.autoDisplayBase} ${p.id} ${p.memo}`.toLowerCase();
if (!hay.includes(q)) return false;
}
if (f === 'GROUPED' && p.groupMemberCount <= 1) return false;
if (f === 'STARRED' && !p.starred) return false;
if (f === 'ROCKET' && p.deliveryType !== 'ROCKET') return false;
if (f === 'FRESH' && p.deliveryType !== 'FRESH') return false;
if (f === 'HIDDEN' && !p.hidden) return false;
return true;
});
$('pmVisibleCount').textContent = filtered.length;
const tbody = $('productManagerTableBody');
if (filtered.length === 0) {
tbody.innerHTML = `<tr><td colspan="12" class="py-10 text-center text-xs text-slate-400">표시할 상품이 없습니다.</td></tr>`;
return;
}
tbody.innerHTML = filtered.map(p => {
const sharedBadge = p.groupMemberCount > 1
? `<span class="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-extrabold">${p.groupMemberCount}종 같은 상품</span>`
: '';
return `
                    <tr data-pm-id="${escHtml(p.id)}" class="${p.hidden ? 'bg-slate-50/70 opacity-70' : 'hover:bg-slate-50'}">
                        <td class="py-2 px-2 text-center">
                            <button type="button" onclick="toggleStarProduct('${escJsAttr(p.id)}', this)" class="p-1 text-sm cursor-pointer">
                                <span class="${p.starred ? 'text-amber-400' : 'text-slate-300'}">★</span>
                            </button>
                        </td>
                        <td class="py-2 px-3 min-w-[340px] max-w-[420px]">
                            <div class="font-bold text-slate-900 leading-snug break-keep">${escHtml(p.originalName)}</div>
                            <div class="flex items-center gap-1.5 mt-1 flex-wrap"><span class="ad-state" data-kind="${pmState(p.id)}">${({AD:'광고 중',NON:'미광고',NA:'자료 없음',BOTH:'광고 중 · 미광고'})[pmState(p.id)]}</span>
                                <button type="button" onclick="copyTextToClipboard('${escHtml(p.id)}', '상품 ID')" class="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 text-[10px] font-bold tabular-nums cursor-pointer" title="클릭하여 숫자 ID 복사">${escHtml(p.id)}</button>
                                ${sharedBadge}
                                ${p.productUrl ? `<a href="${escHtml(p.productUrl)}" target="_blank" rel="noopener noreferrer" class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 text-[10px] font-bold">쿠팡 ↗</a>` : ''}
                            </div>
                        </td>
                        <td class="py-2 px-2.5">
                            <input type="text" data-field="stockGroup" value="${escHtml(p.stockGroup)}" placeholder="${escHtml(p.autoDisplayBase)}" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-medium text-slate-800" title="비워두면 자동 인식 그룹(${escHtml(p.autoDisplayBase)})으로 묶입니다">
                        </td>
                        <td class="py-2 px-2 text-center">
                            <input type="number" min="1" title="1세트 출고 시 차감 재고 · 빈칸이면 자동" data-field="packMultiplier" value="${escHtml(p.packMultiplier)}" placeholder="${p.autoMult}" class="w-16 text-center bg-white border border-slate-300 rounded px-1.5 py-1 text-xs font-extrabold text-slate-800 tabular-nums" title="세트 1개 판매 시 차감되는 실물 낱개 수량">
                        </td>
                        <td class="py-2 px-2.5">
                            <input type="text" data-field="alias" value="${escHtml(p.alias)}" placeholder="별칭 입력" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs font-medium text-slate-800">
                        </td>
                        <td class="py-2 px-2.5">
                            <select data-field="deliveryType" class="w-full bg-white border border-slate-300 rounded px-1.5 py-1 text-xs font-bold text-slate-700">
                                <option value="" ${p.deliveryType === '' ? 'selected' : ''}>미지정</option>
                                <option value="ROCKET" ${p.deliveryType === 'ROCKET' ? 'selected' : ''}>로켓배송</option>
                                <option value="FRESH" ${p.deliveryType === 'FRESH' ? 'selected' : ''}>로켓프레시</option>
                            </select>
                        </td>
                        <td class="py-2 px-2.5">
                            <input type="url" data-field="imageUrl" value="${escHtml(p.imageUrl)}" placeholder="https://..." class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-600">
                        </td>
                        <td class="py-2 px-2.5">
                            <input type="url" data-field="productUrl" value="${escHtml(p.productUrl)}" placeholder="https://www.coupang.com/..." class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-600">
                        </td>
                        <td class="py-2 px-2 text-center">
                            <input type="number" min="1" max="90" data-field="leadTime" value="${escHtml(p.leadTime)}" placeholder="${appSettings.leadTime}" class="w-14 text-center bg-white border border-slate-300 rounded px-1.5 py-1 text-xs font-bold tabular-nums">
                        </td>
                        <td class="py-2 px-2.5">
                            <input type="text" data-field="memo" value="${escHtml(p.memo)}" placeholder="메모" class="w-full bg-white border border-slate-300 rounded px-2 py-1 text-xs text-slate-800">
                        </td>
                        <td class="py-2 px-2 text-center">
                            <input type="checkbox" data-field="hidden" ${p.hidden ? 'checked' : ''} class="w-4 h-4 accent-slate-700 cursor-pointer">
                        </td>
                        <td class="py-2 px-2.5 text-center">
                            <button type="button" onclick="saveSingleProductMasterRow('${escHtml(p.id)}')" class="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold cursor-pointer">저장</button>
                        </td>
                    </tr>
                `;
}).join('');
};
function extractRowMetaFromTr(tr) {
const id = tr.getAttribute('data-pm-id');
if (!id) return null;
if (!productMetaDb[id]) productMetaDb[id] = {};
const getVal = (f) => tr.querySelector(`[data-field="${f}"]`).value.trim();
productMetaDb[id].stockGroup = getVal('stockGroup');
const multStr = getVal('packMultiplier');
productMetaDb[id].packMultiplier = multStr === '' ? '' : Math.max(1, parseInt(multStr, 10) || 1);
productMetaDb[id].alias = getVal('alias');
productMetaDb[id].deliveryType = getVal('deliveryType');
productMetaDb[id].imageUrl = getVal('imageUrl');
productMetaDb[id].productUrl = getVal('productUrl');
const ltStr = getVal('leadTime');
productMetaDb[id].leadTime = ltStr === '' ? '' : Math.max(1, parseInt(ltStr, 10) || 7);
productMetaDb[id].memo = getVal('memo');
productMetaDb[id].hidden = tr.querySelector('[data-field="hidden"]').checked;
return id;
}
window.saveSingleProductMasterRow = function(id) {
const tr = document.querySelector(`tr[data-pm-id="${CSS.escape(id)}"]`);
if (!tr) return;
extractRowMetaFromTr(tr);
saveStateToStorage();
showToast('상품 설정이 저장되었습니다.', 'success');
};
window.saveAllProductMasterRows = function() {
const rows = document.querySelectorAll('#productManagerTableBody tr[data-pm-id]');
rows.forEach(tr => extractRowMetaFromTr(tr));
saveStateToStorage();
renderProductManagerTable();
showToast(`총 ${rows.length}개 상품의 설정이 일괄 저장되었습니다.`, 'success');
};
window.copyUrgentOrderList = function() {
if(adSearchTimer)refreshAllUI();
const urgentItems = lastDisplayRows.filter(r => r.isUrgent || r.isSoldOut);
if (urgentItems.length === 0) {
showToast('현재 발주 시급 또는 품절 상태인 상품이 없습니다.', 'info');
return;
}
const lines = urgentItems.map(r => {
const need30 = Math.ceil(r.activeVelocity * (30 + r.leadTime));
const orderQty = Math.max(0, need30 - r.stock);
const statusTag = r.isSoldOut ? '품절' : `D-${r.dday}`;
return `• [${statusTag}] ${r.name} | 실물재고: ${r.stock}개 | 출고: ${r.activeVelocity.toFixed(1)}개/일 | 30일 권장발주: ${orderQty}개`;
});
const header = `[쿠팡 발주 필요 목록 - ${formatFullDate(activeDate)} 기준 (${urgentItems.length}건)]`;
copyTextToClipboard(`${header}\n${lines.join('\n')}`, '발주 목록');
};
function exportDashboardCsv() {
if(adSearchTimer)refreshAllUI();
if (lastDisplayRows.length === 0) {
showToast('내보낼 데이터가 없습니다.', 'warning');
return;
}
const headers = [
'기준일', '구분', '상품명/그룹명', '옵션ID', '배송구분', '위너상태', '광고여부',
'판매가', '현재재고(실물)', '직전변동', '일평균출고속도', '품절예상D-Day',
'리드타임', '30일권장발주량', '검색노출수', '전체매출', '발주메모'
];
if(adScope==='NON')headers.splice(14,2,...Object.values(nonFields),'클릭률 추세','전환율 추세');
if(adScope==='AD')headers.splice(14,2,...Object.values(adFields),'클릭률 추세','전환율 추세','상태 및 추천','매출 상승 신호');
headers.push('보고서 집계 기간');
const csvRows = [headers.map(escCsv).join(',')];
lastDisplayRows.forEach(r => {
const need30 = Math.ceil(r.activeVelocity * (30 + r.leadTime));
const orderQty = Math.max(0, need30 - r.stock);
const delivName = r.deliveryType === 'ROCKET' ? '로켓배송' : (r.deliveryType === 'FRESH' ? '로켓프레시' : '미지정');
const deltaTxt = r.lastInterval
? (r.lastInterval.type === 'RESTOCK'
? `입고 ${r.lastInterval.qty}`
: (r.lastInterval.type === 'SOLDOUT' ? '품절 유지' : `재고 감소 ${r.lastInterval.qty}`))
: '0';
csvRows.push([
activeDate,
r.isGroupParent ? `모아보기(${r.members.length}종)` : '단독상품',
r.name,
r.isGroupParent ? r.members.map(m => m.id).join('/') : r.id,
delivName,
r.isWinner===null?'확인 안 됨':r.isWinner ? '선정' : '미선정',
adScope==='NON'?'미진행':r.isAdvertised ? '광고중' : '미진행',
r.price,
r.stock,
deltaTxt,
r.activeVelocity.toFixed(1),
r.isSoldOut ? '품절' : (r.dday !== null ? `D-${r.dday}` : '여유'),
r.leadTime,
orderQty,
...(adScope==='AD'?[...Object.keys(adFields).map(k=>r.adStats?.[k]??''),r.adStats?.ctrTrend||'',r.adStats?.cvrTrend||'',r.adStats?.statusWarning||'',(r.adStats?.signals||[]).join(' · ')]:adScope==='NON'?[...Object.keys(nonFields).map(k=>r.nonStats?.[k]??''),r.nonStats?.CTRTrend||'',r.nonStats?.CVRTrend||'']:[r.searchCount,r.gmv]),

r.memo, (adScope==='AD'?r.adStats:r.nonStats)?.period||'기간 미확인'
].map(escCsv).join(','));
});
triggerCsvDownload(`쿠팡_${{AD:'광고중',NON:'미광고',ALL:'재고판매분석'}[adScope]}_${activeDate}.csv`,csvRows.join('\n'));
showToast('대시보드 엑셀(CSV) 다운로드가 완료되었습니다.', 'success');
}
window.downloadProductMasterCsv = function() {
const list = getAllMasterProducts();
if (list.length === 0) {
showToast('등록된 제품이 없습니다.', 'warning');
return;
}
const headers = ['상품ID', '원본상품명', '실물재고그룹명', '배수(입수)', '관리용별칭', '배송구분(ROCKET/FRESH)', '이미지URL', '쿠팡판매페이지URL', '개별리드타임', '발주메모', '즐겨찾기(Y/N)', '숨김(Y/N)'];
const rows = [headers.map(escCsv).join(',')];
list.forEach(p => {
rows.push([
p.id,
p.originalName,
p.stockGroup,
p.packMultiplier,
p.alias,
p.deliveryType,
p.imageUrl,
p.productUrl,
p.leadTime,
p.memo,
p.starred ? 'Y' : 'N',
p.hidden ? 'Y' : 'N'
].map(escCsv).join(','));
});
triggerCsvDownload(`쿠팡_제품마스터리스트_${getTodayStr()}.csv`, rows.join('\n'));
showToast('제품 리스트 엑셀(CSV) 다운로드 완료!', 'success');
};
