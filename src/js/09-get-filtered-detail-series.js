function getFilteredDetailSeries(row) {
if (!detailChartRangeDays || detailChartRangeDays <= 0) return row.series;
return row.series.slice(-detailChartRangeDays);
}
function renderDetailChart(row) {
const box = $('detailChartContainer');
const pts = getFilteredDetailSeries(row);
if (pts.length < 2) {
box.innerHTML = `<span class="text-xs text-slate-400">2일 이상 데이터가 누적되면 추이 그래프가 표시됩니다.</span>`;
return;
}
const W = 760;
const H = 175;
const padL = 42;
const padR = 24;
const padT = 18;
const padB = 26;
const plotW = W - padL - padR;
const plotH = H - padT - padB;
const stocks = pts.map(p => p.stock);
const maxStock = Math.max(...stocks, 10);
const dailySales = pts.map((p, i) => {
if (i === 0) return 0; if(row.intervals?.find(iv=>iv.toDate===p.date)?.type!=='SALE')return 0;
const d = diffDays(pts[i - 1].date, p.date);
const diff = pts[i - 1].stock - p.stock;
return diff > 0 ? (diff / d) : 0;
});
const maxSale = Math.max(...dailySales, 5);
const lineCoords = pts.map((p, i) => {
const x = padL + (i / (pts.length - 1)) * plotW;
const y = padT + plotH - (p.stock / maxStock) * plotH;
return { x, y, p, sale: dailySales[i] };
});
const barsSvg = lineCoords.map((c, i) => {
if (i === 0 || c.sale <= 0) return '';
const bh = Math.max(3, (c.sale / maxSale) * (plotH * 0.55));
const bx = c.x - 6;
const by = padT + plotH - bh;
return `<rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="12" height="${bh.toFixed(1)}" rx="2" fill="#f97316" opacity="0.32" />`;
}).join('');
const polylineStr = lineCoords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
const labelStep = lineCoords.length > 10 ? Math.ceil(lineCoords.length / 8) : 1;
const dotsSvg = lineCoords.map((c, idx) => {
const showLabel = (idx === 0 || idx === lineCoords.length - 1 || idx % labelStep === 0);
return `
                <g>
                    <title>${formatFullDate(c.p.date)} | 재고: ${c.p.stock}개${idx > 0 ? ` | 일출고: ${c.sale.toFixed(1)}개` : ''}</title>
                    <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.5" fill="#2563eb" stroke="#ffffff" stroke-width="1.5" />
                    ${showLabel ? `<text x="${c.x.toFixed(1)}" y="${(c.y - 7).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#1e293b">${c.p.stock}</text>` : ''}
                    ${showLabel ? `<text x="${c.x.toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="9.5" fill="#64748b">${formatShortDate(c.p.date)}</text>` : ''}
                </g>
            `;
}).join('');
box.innerHTML = `
                <svg viewBox="0 0 ${W} ${H}" class="w-full h-full">
                    <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#cbd5e1" stroke-width="1" />
                    <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" font-size="9.5" fill="#94a3b8">${maxStock}</text>
                    <text x="${padL - 6}" y="${padT + plotH}" text-anchor="end" font-size="9.5" fill="#94a3b8">0</text>
                    ${barsSvg}
                    <polyline fill="none" stroke="#2563eb" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${polylineStr}" />
                    ${dotsSvg}
                </svg>
            `;
}
function renderDetailHistoryTable(row) {
const tbody = $('detailHistoryTableBody');
const isGroup = Boolean(row.isGroupParent);
const pts = [...getFilteredDetailSeries(row)].reverse();
const __ivMap = (typeof window.__addeskBuildHistoryIntervalMap === 'function') ? window.__addeskBuildHistoryIntervalMap(row) : {};
const __rowIdAttr = String(row.id || row.groupKey || '').replace(/"/g, '&quot;');
const __childCsvAttr=(row.poolLeaderIds||[]).join(',');
tbody.innerHTML = pts.map((p, idx) => {
const older = pts[idx + 1];
let deltaHtml = `<span class="text-slate-400">-</span>`;
let velHtml = `<span class="text-slate-400">-</span>`;
if (older) {
const days = diffDays(older.date, p.date);
const diff = p.stock - older.stock;
if (diff > 0) {
deltaHtml = `<span class="font-bold text-emerald-600 tabular-nums">+${diff.toLocaleString()} 입고 (${days}일)</span>`;
velHtml = `<span class="text-slate-400">입고구간</span>`;
} else if (older.stock === 0 && p.stock === 0) {
deltaHtml = `<span class="text-rose-400 font-semibold">품절 유지 (${days}일)</span>`;
velHtml = `<span class="text-slate-400">산출제외</span>`;
} else if (diff < 0) {
const sold = Math.abs(diff);
const ivInfo = __ivMap[p.date] || null;
const dAttr = String(p.date || "").replace(/"/g, "&quot;");
if (ivInfo && (ivInfo.type === "TRANSFER" || ivInfo.type === "OUTLIER" || ivInfo.type === "MANUAL_EXCLUDE")) {
const tagTxt = ivInfo.type === "TRANSFER" ? "이고추정" : (ivInfo.type === "OUTLIER" ? "이상치" : "수동제외");
const tagCls = ivInfo.type === "MANUAL_EXCLUDE" ? "bg-slate-200 text-slate-600" : "bg-amber-100 text-amber-800 border border-amber-200";
const actMode = ivInfo.type === "MANUAL_EXCLUDE" ? "RESET" : "INCLUDE";
const actLabel = ivInfo.type === "MANUAL_EXCLUDE" ? "복원" : "포함";
const tipTxt = String(ivInfo.excludeReason || "평균 산출에서 제외됨").replace(/"/g, "&quot;");
deltaHtml = `<span class="text-slate-400 line-through tabular-nums">▼ ${sold.toLocaleString()}개 출고 (${days}일)</span> <span class="inline-block ml-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold ${tagCls}" title="${tipTxt}">${tagTxt}</span>`;
velHtml = `<span class="text-slate-400 text-[11px] font-semibold">산출제외</span> <button type="button" data-row-id="${__rowIdAttr}" data-date="${dAttr}" data-action="${actMode}" data-children="${__childCsvAttr}" onclick="window.__addeskToggleInterval(this)" class="ml-1 px-1.5 py-0.5 rounded border border-slate-300 bg-white hover:bg-blue-50 text-[10px] font-bold text-slate-600 hover:text-blue-700 cursor-pointer" title="이 날짜를 평균 판매량 계산에 다시 포함">${actLabel}</button>`;
} else {
const incTag = (ivInfo && ivInfo.manualInclude) ? ` <span class="inline-block ml-1 px-1 py-0.5 rounded bg-blue-50 text-blue-600 text-[9px] font-bold">수동포함</span>` : "";
deltaHtml = `<span class="font-semibold text-slate-700 tabular-nums">▼ ${sold.toLocaleString()}개 출고 (${days}일)</span>${incTag}`;
velHtml = `<span class="font-extrabold text-blue-700 tabular-nums">${(sold / days).toFixed(1)}개/일</span> <button type="button" data-row-id="${__rowIdAttr}" data-date="${dAttr}" data-action="EXCLUDE" data-children="${__childCsvAttr}" onclick="window.__addeskToggleInterval(this)" class="ml-1 px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 hover:bg-rose-50 hover:border-rose-200 text-[10px] font-bold text-slate-400 hover:text-rose-600 cursor-pointer" title="재고이동/이상치 등으로 평균 판매량에서 제외">제외</button>`;
}
} else {
deltaHtml = `<span class="text-slate-400">0개 (${days}일)</span>`;
velHtml = `<span class="text-slate-500 tabular-nums">0.0개/일</span>`;
}
}
const winTag = p.isWinner===null?'<span class="uniform-badge">위너 미확인</span>':p.isWinner
? `<span class="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold">위너</span>`
: `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">미선정</span>`;
const adTag = p.isAdvertised
? `<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-extrabold ml-1">광고중</span>`
: '';
const stockCellHtml = isGroup
? `<span class="font-extrabold text-slate-900 tabular-nums">실물 ${p.stock.toLocaleString()}개</span>`
: `<button type="button" onclick="startInlineStockEdit('${escHtml(row.id)}', '${p.date}', this)" class="inline-flex items-center gap-1 px-2 py-0.5 rounded hover:bg-blue-50 font-extrabold text-slate-900 tabular-nums cursor-pointer" title="클릭하여 재고 수량 직접 수정">
                            <span>${p.stock.toLocaleString()}개</span>
                            <span class="text-[10px] text-slate-400">✎</span>
                       </button>`;
return `
                    <tr class="hover:bg-slate-50">
                        <td class="py-2 px-3 font-bold text-slate-800 whitespace-nowrap">${formatFullDate(p.date)}</td>
                        <td class="py-2 px-3 text-right tabular-nums">${p.price > 0 ? p.price.toLocaleString() + '원' : '-'}</td>
                        <td class="py-2 px-3 text-right whitespace-nowrap">${stockCellHtml}</td>
                        <td class="py-2 px-3 text-right whitespace-nowrap">${deltaHtml}</td>
                        <td class="py-2 px-3 text-right whitespace-nowrap">${velHtml}</td>
                        <td class="py-2 px-3 text-center whitespace-nowrap">${winTag}${adTag}</td>
                        <td class="py-2 px-3 text-right tabular-nums">${(p.searchCount || 0).toLocaleString()}</td>
                        <td class="py-2 px-3 text-right font-bold tabular-nums">${(p.gmv || 0).toLocaleString()}원</td>
                    </tr>
                `;
}).join('');
}
window.startInlineStockEdit = function(id, dateStr, btnEl) {
const savedItem = historyDb.byDate[dateStr]?.items?.[id];const rec=adScope==='AD'&&savedItem?.adSnapshot||savedItem;
if (!rec) return;
const td = btnEl.parentElement;
const inp = document.createElement('input');
inp.type = 'number';
inp.min = '0';
inp.value = rec.stock;
inp.className = 'w-20 text-right bg-white border border-blue-500 rounded px-1.5 py-0.5 text-xs font-extrabold text-blue-700 tabular-nums focus:outline-none';
let handled = false;
inp.addEventListener('keydown', (e) => {
if (e.key === 'Enter') {
e.preventDefault();
e.stopPropagation();
if (handled) return;
handled = true;
commitInlineStockEdit(id, dateStr, inp.value);
} else if (e.key === 'Escape') {
e.preventDefault();
e.stopPropagation();
if (handled) return;
handled = true;
openProductDetail(id);
}
});
inp.addEventListener('blur', () => {
if (handled) return;
handled = true;
commitInlineStockEdit(id, dateStr, inp.value);
});
td.innerHTML = '';
td.appendChild(inp);
inp.focus();
inp.select();
};
window.commitInlineStockEdit = function(id, dateStr, rawVal) {
const savedItem = historyDb.byDate[dateStr]?.items?.[id];const rec=adScope==='AD'&&savedItem?.adSnapshot||savedItem;
if (!rec) return;
const parsed = parseInt(rawVal, 10);
const newStock = isNaN(parsed) ? rec.stock : Math.max(0, parsed);
const changed = (newStock !== rec.stock);
rec.stock = newStock;
rec.isSoldOut = newStock === 0;
if (changed) saveStateToStorage();
refreshAllUI();
if (activeDetailTarget && !activeDetailTarget.isGroup && activeDetailTarget.id === id) {
openProductDetail(id);
}
if (changed) {
showToast(`${formatShortDate(dateStr)} 재고량이 ${newStock.toLocaleString()}개로 보정되었습니다.`, 'success');
}
};
window.switchMainTab = function(tabName){
 currentMainTab=tabName;
 $('viewDashboard').classList.toggle('hidden',tabName!=='dashboard');
 $('viewProducts').classList.toggle('hidden',tabName!=='products');
 $('summaryToggle').hidden=tabName!=='dashboard';
$('railTools').hidden=tabName!=='dashboard';$('railShortcut').hidden=tabName!=='dashboard';
 if(tabName==='dashboard')refreshAllUI();
 if(tabName==='products')renderProductManagerTable();

safeLucideIcons();
};
