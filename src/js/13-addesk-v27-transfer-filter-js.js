
(function(){
const OVERRIDE_LS_KEY = "addesk_v27_interval_overrides_v1";
const AUTO_LS_KEY     = "addesk_v27_auto_transfer_exclude_v1";
function loadOverrides() {
if (typeof appSettings !== "undefined" && appSettings && typeof appSettings.manualIntervalOverrides === "object" && appSettings.manualIntervalOverrides) {
return appSettings.manualIntervalOverrides;
}
try {
const s = localStorage.getItem(OVERRIDE_LS_KEY);
if (s) {
const o = JSON.parse(s);
if (o && typeof o === "object") {
if (typeof appSettings !== "undefined" && appSettings) appSettings.manualIntervalOverrides = o;
return o;
}
}
} catch (_) {}
const empty = {};
if (typeof appSettings !== "undefined" && appSettings) appSettings.manualIntervalOverrides = empty;
return empty;
}
function saveOverrides(map) {
if (typeof appSettings !== "undefined" && appSettings) appSettings.manualIntervalOverrides = map;
try { localStorage.setItem(OVERRIDE_LS_KEY, JSON.stringify(map)); } catch (_) {}
try { if (typeof saveStateToStorage === "function") saveStateToStorage(); } catch (_) {}
}
function isAutoExcludeEnabled() {
if (typeof appSettings !== "undefined" && appSettings && typeof appSettings.autoExcludeTransfer === "boolean") {
return appSettings.autoExcludeTransfer;
}
try {
const s = localStorage.getItem(AUTO_LS_KEY);
if (s === "0" || s === "false") return false;
} catch (_) {}
return true;
}
function setAutoExcludeEnabled(on) {
const val = !!on;
if (typeof appSettings !== "undefined" && appSettings) appSettings.autoExcludeTransfer = val;
try { localStorage.setItem(AUTO_LS_KEY, val ? "1" : "0"); } catch (_) {}
try { if (typeof saveStateToStorage === "function") saveStateToStorage(); } catch (_) {}
}
function getOverride(itemKey, dateStr) {
const map = loadOverrides();
return map[String(itemKey) + "|" + String(dateStr)] || "";
}
window.__addeskSanitizeIntervals = function(intervals, series, itemKey) {
if (!Array.isArray(intervals) || !intervals.length) return intervals;
const byDate = {};
if (Array.isArray(series)) series.forEach(s => { if (s && s.date) byDate[s.date] = s; });
const posRates = intervals
.filter(iv => iv && iv.type === "SALE" && iv.qty > 0 && iv.dailyRate > 0)
.map(iv => iv.dailyRate)
.sort((a, b) => a - b);
let baseMedian = 0;
if (posRates.length >= 4) {
const trimmed = posRates.slice(0, posRates.length - 1);
baseMedian = trimmed[Math.floor(trimmed.length / 2)];
} else if (posRates.length >= 1) {
baseMedian = posRates[Math.floor((posRates.length - 1) / 2)];
}
const autoOn = isAutoExcludeEnabled();
for (let k = 0; k < intervals.length; k++) {
const iv = intervals[k];
if (!iv || iv.type !== "SALE" || iv.qty <= 0) continue;
const ov = itemKey ? getOverride(itemKey, iv.toDate) : "";
if (ov === "EXCLUDE") {
iv.origType = "SALE";
iv.type = "MANUAL_EXCLUDE";
iv.excludeReason = "사용자가 평균 산출에서 수동 제외";
continue;
}
if (ov === "INCLUDE") {
iv.manualInclude = true;
continue;
}
if (!autoOn) continue;
const isLargeDrop = iv.qty >= 30 && (
(baseMedian > 0 && iv.dailyRate >= Math.max(baseMedian * 2.5, baseMedian + 20)) ||
(baseMedian === 0 && iv.qty >= 50)
);
if (isLargeDrop) {
let reboundQty = 0, reboundDays = 0;
for (let j = k + 1; j < intervals.length; j++) {
const nxt = intervals[j];
const gap = typeof diffDays === "function" ? diffDays(iv.toDate, nxt.toDate) : 99;
if (gap > 7) break;
if (nxt.type === "RESTOCK" && nxt.qty > 0) {
reboundQty += nxt.qty;
reboundDays = gap;
if (reboundQty >= iv.qty * 0.45) break;
}
}
if (reboundQty >= iv.qty * 0.45) {
iv.origType = "SALE";
iv.type = "TRANSFER";
iv.excludeReason = "재고이동(이고) 추정: " + reboundDays + "일 후 +" + reboundQty.toLocaleString() + "개 재입고";
continue;
}
}
if (posRates.length >= 3 && baseMedian > 0) {
const thresh = Math.max(baseMedian * 3.5, baseMedian + 50, 40);
if (iv.dailyRate >= thresh && iv.qty >= 30) {
const sCurr = byDate[iv.toDate] || {};
const gmv = Number(sCurr.gmv || 0);
const price = Number(sCurr.price || 0);
const gmvConfirmed = (gmv > 0 && price > 0 && gmv >= iv.qty * price * 0.65);
if (!gmvConfirmed) {
const ratio = (iv.dailyRate / Math.max(0.1, baseMedian)).toFixed(1);
iv.origType = "SALE";
iv.type = "OUTLIER";
iv.excludeReason = "이상치 자동제외: 평소(" + baseMedian.toFixed(1) + "개/일) 대비 " + ratio + "배";
continue;
}
}
}
}
return intervals;
};
window.__addeskBuildHistoryIntervalMap = function(row) {
const map = {};
if (!row) return map;
window.__addeskLastDetailRowId = row.id || row.groupKey || "";
let srcSeries = null;
if (Array.isArray(row.series) && row.series.length >= 2) srcSeries = row.series;
else if (typeof getFilteredDetailSeries === "function") srcSeries = getFilteredDetailSeries(row);
if (!Array.isArray(srcSeries) || srcSeries.length < 2) return map;
const ivs = [];
for (let i = 1; i < srcSeries.length; i++) {
const sPrev = srcSeries[i - 1], sCurr = srcSeries[i];
const days = typeof diffDays === "function" ? diffDays(sPrev.date, sCurr.date) : 1;
const diff = (sCurr.stock || 0) - (sPrev.stock || 0);
if (diff > 0) ivs.push({ fromDate: sPrev.date, toDate: sCurr.date, days, type: "RESTOCK", qty: diff, dailyRate: 0 });
else if ((sPrev.stock || 0) === 0 && (sCurr.stock || 0) === 0) ivs.push({ fromDate: sPrev.date, toDate: sCurr.date, days, type: "SOLDOUT", qty: 0, dailyRate: 0 });
else {
const sold = Math.abs(diff);
ivs.push({ fromDate: sPrev.date, toDate: sCurr.date, days, type: "SALE", qty: sold, dailyRate: sold / Math.max(1, days) });
}
}
window.__addeskSanitizeIntervals(ivs, srcSeries, row.id || row.groupKey || "");
ivs.forEach(iv => { map[iv.toDate] = iv; });
return map;
};
function refreshAllViews(reopenRowId) {
try {
if (typeof window.__addeskRefreshDashFn === "function") window.__addeskRefreshDashFn();
} catch (_) {}
if (reopenRowId) {
try {
if (typeof window.__addeskReopenDetailFn === "function") window.__addeskReopenDetailFn(reopenRowId);
} catch (_) {}
}
}
window.__addeskToggleInterval = function(btn) {
if (!btn) return;
const rowId = btn.getAttribute("data-row-id") || "";
const dateStr = btn.getAttribute("data-date") || "";
const action = btn.getAttribute("data-action") || "EXCLUDE";
const childCsv = btn.getAttribute("data-children") || "";
if (!rowId || !dateStr) return;
const keys = [rowId];
if (childCsv) childCsv.split(",").forEach(cid => { if (cid && !keys.includes(cid)) keys.push(cid); });
const map = loadOverrides();
keys.forEach(k => {
const fullKey = k + "|" + dateStr;
if (action === "RESET") delete map[fullKey];
else map[fullKey] = action;
});
saveOverrides(map);
refreshAllViews(rowId);
};
function injectToolbarToggle() {
const sel = document.getElementById("anomalySensitivitySelect");
if (!sel || !sel.parentElement || document.getElementById("addeskAutoTransferWrap")) return;
const wrap = document.createElement("label");
wrap.id = "addeskAutoTransferWrap";
wrap.className = "inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 cursor-pointer select-none";
wrap.title = "쿠팡 센터 재고이동(V자 재입고) 및 비정상 이상치 출고일을 평균 판매량 계산에서 자동 제외합니다.";
wrap.innerHTML =
'<input type="checkbox" id="addeskAutoTransferChk" class="w-3.5 h-3.5 accent-blue-600 cursor-pointer" ' + (isAutoExcludeEnabled() ? "checked" : "") + ' />' +
'<span class="text-[11px] font-bold text-slate-600 whitespace-nowrap">이고·이상치 자동제외</span>';
sel.parentElement.insertAdjacentElement("afterend", wrap);
document.getElementById("addeskAutoTransferChk").addEventListener("change", e => {
setAutoExcludeEnabled(e.target.checked);
refreshAllViews(window.__addeskLastDetailRowId || "");
});
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", injectToolbarToggle);
else injectToolbarToggle();
})();
window.__addeskRefreshDashFn = function(){
refreshAllUI();
};
window.__addeskReopenDetailFn = function(rid){
if (!rid) return;
const modal = document.getElementById('detailModal') || document.getElementById('detailHistoryTableBody')?.closest('.fixed');
if (modal && modal.classList && modal.classList.contains('hidden')) return;
if(activeDetailTarget?.isGroup)openGroupDetail(activeDetailTarget.key);else openProductDetail(rid);
};
