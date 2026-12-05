// Runs in an isolated JS context outside the WebView (no DOM, no localStorage).
// State comes from the main app via 'syncData' (see syncBackgroundRunnerState() in index.html).
// The OS calls 'checkNotifications' on the schedule set in capacitor.config.json
// (every ~6 hours on Android, best-effort — the OS decides exact timing).

const STATE_KEY = 'daftar_state';

function readState() {
  try {
    const raw = CapacitorKV.get(STATE_KEY);
    return raw && raw.value ? JSON.parse(raw.value) : null;
  } catch (e) {
    return null;
  }
}

function markerGet(key) {
  try {
    const raw = CapacitorKV.get(key);
    return raw && raw.value ? raw.value : null;
  } catch (e) {
    return null;
  }
}

function markerSet(key, value) {
  try { CapacitorKV.set(key, String(value)); } catch (e) {}
}

let _id = 1000;
function nextId() {
  _id = (_id + 1) % 2147480000;
  return _id + 1;
}

addEventListener('syncData', (resolve, reject, args) => {
  try {
    CapacitorKV.set(STATE_KEY, JSON.stringify(args || {}));
    resolve();
  } catch (e) {
    reject(e);
  }
});

addEventListener('checkNotifications', (resolve, reject) => {
  try {
    const state = readState();
    if (!state) { resolve(); return; }
    const isAr = state.lang === 'ar';
    const curr = state.curr || '';

    // ── Budget alert — same 80% / 100% thresholds as the foreground check ──
    if (state.notifBudget !== false && state.limit > 0) {
      const pct = state.spent / state.limit;
      let threshold = 0;
      if (pct >= 1) threshold = 100;
      else if (pct >= 0.8) threshold = 80;
      const budgetMarkerKey = 'notif_budget_' + state.mk;
      const lastNotified = parseInt(markerGet(budgetMarkerKey) || '0', 10);
      if (threshold > lastNotified) {
        const isOver = threshold >= 100;
        const title = isAr ? 'تنبيه الميزانية' : 'Budget Alert';
        const body = isAr
          ? (isOver ? `لقد تجاوزت ميزانية هذا الشهر (${curr} ${state.spent} من ${state.limit}).` : 'لقد استخدمت 80% من ميزانية هذا الشهر.')
          : (isOver ? `You've gone over this month's budget (${curr} ${state.spent} of ${state.limit}).` : `You've used 80% of this month's budget.`);
        CapacitorNotifications.schedule([{ id: nextId(), title, body }]);
        markerSet(budgetMarkerKey, threshold);
      }
    }

    // ── Service reminders ──
    if (state.notifService !== false && Array.isArray(state.dueServices)) {
      state.dueServices.forEach(svc => {
        const key = 'notif_svc_' + (svc.vehicleId || '') + '_' + svc.task.replace(/\s+/g, '_') + '_' + svc.nextAt;
        if (markerGet(key)) return;
        const label = svc.label || svc.task;
        const title = isAr ? 'تذكير صيانة' : 'Service Reminder';
        const body = isAr
          ? `${label} ${svc.overdue ? 'متأخرة' : 'مستحقة قريباً'} (عند ${svc.nextAt} كم).`
          : `${label} ${svc.overdue ? 'is overdue' : 'is due soon'} (at ${svc.nextAt} km).`;
        CapacitorNotifications.schedule([{ id: nextId(), title, body }]);
        markerSet(key, '1');
      });
    }

    // ── Registration/insurance renewal reminders ──
    if (!state.scheduledAhead && state.notifRegistration !== false && Array.isArray(state.dueRegistrations)) {
      state.dueRegistrations.forEach(reg => {
        const key = 'notif_reg_' + reg.vehicleId + '_' + reg.dueDate;
        if (markerGet(key)) return;
        const vehicleLabel = reg.label ? ` (${reg.label})` : '';
        const title = isAr ? 'تذكير التسجيل' : 'Registration Reminder';
        const body = isAr
          ? `تجديد التسجيل${vehicleLabel} ${reg.overdue ? 'متأخر' : 'مستحق قريباً'} (${reg.overdue ? 'منذ ' + Math.abs(reg.daysLeft) + ' يوم' : 'خلال ' + reg.daysLeft + ' يوم'}).`
          : `Registration renewal${vehicleLabel} ${reg.overdue ? 'is overdue' : 'is due soon'} (${reg.overdue ? Math.abs(reg.daysLeft) + ' days ago' : 'in ' + reg.daysLeft + ' days'}).`;
        CapacitorNotifications.schedule([{ id: nextId(), title, body }]);
        markerSet(key, '1');
      });
    }

    // ── Toll balance reminders ──
    if (state.notifTollBalance !== false && Array.isArray(state.dueTolls)) {
      state.dueTolls.forEach(toll => {
        const key = 'notif_toll_' + toll.vehicleId + '_' + toll.balance;
        if (markerGet(key)) return;
        const vehicleLabel = toll.label ? ` (${toll.label})` : '';
        const title = isAr ? 'رصيد الملصق منخفض' : 'Low Toll Balance';
        const body = isAr
          ? `رصيد الملصق${vehicleLabel} منخفض (${curr} ${toll.balance}) — قم بالتعبئة قريباً.`
          : `Toll balance${vehicleLabel} is low (${curr} ${toll.balance}) — top up soon.`;
        CapacitorNotifications.schedule([{ id: nextId(), title, body }]);
        markerSet(key, '1');
      });
    }

    // ── Recurring bill reminders ──
    if (!state.scheduledAhead && state.notifRecurring !== false) {
      if (Array.isArray(state.dueBills)) {
        state.dueBills.forEach(bill => {
          const key = 'notif_recur_due_' + bill.id + '_' + bill.dueKey;
          if (markerGet(key)) return;
          const title = isAr ? 'فاتورة متكررة مستحقة' : 'Recurring Bill Due';
          const body = isAr
            ? `${bill.label} (${curr} ${bill.amount}) مستحقة الآن.`
            : `${bill.label} (${curr} ${bill.amount}) is due now.`;
          CapacitorNotifications.schedule([{ id: nextId(), title, body }]);
          markerSet(key, '1');
        });
      }
      if (Array.isArray(state.upcomingBills)) {
        state.upcomingBills.forEach(bill => {
          const key = 'notif_recur_soon_' + bill.id + '_' + bill.nextDue;
          if (markerGet(key)) return;
          const title = isAr ? 'فاتورة متكررة قريباً' : 'Upcoming Recurring Bill';
          const daysLbl = bill.daysUntil === 1
            ? (isAr ? 'غداً' : 'tomorrow')
            : (isAr ? `خلال ${bill.daysUntil} أيام` : `in ${bill.daysUntil} days`);
          const body = isAr
            ? `${bill.label} (${curr} ${bill.amount}) مستحقة ${daysLbl}.`
            : `${bill.label} (${curr} ${bill.amount}) is due ${daysLbl}.`;
          CapacitorNotifications.schedule([{ id: nextId(), title, body }]);
          markerSet(key, '1');
        });
      }
    }

    // ── Monthly summary ──
    if (state.notifSummary !== false && state.prevMk) {
      const lastSeen = markerGet('notif_summary_month');
      if (lastSeen !== state.mk) {
        if (lastSeen && state.prevSpent > 0) {
          const title = isAr ? 'الملخص الشهري جاهز' : 'Monthly Summary Ready';
          const body = isAr
            ? `أنفقت ${curr} ${state.prevSpent} الشهر الماضي${state.prevTopCat ? ` — أكثرها في ${state.prevTopCat}` : ''}.`
            : `You spent ${curr} ${state.prevSpent} last month${state.prevTopCat ? ` — most on ${state.prevTopCat}` : ''}.`;
          CapacitorNotifications.schedule([{ id: nextId(), title, body }]);
        }
        markerSet('notif_summary_month', state.mk);
      }
    }

    // ── Logging reminder — nothing added for 5+ days. Daytime only (09:00–21:00 device time),
    // and at most once per 5 days. ──
    if (!state.scheduledAhead && state.notifInactive !== false && state.lastEntryTs > 0) {
      const now = Date.now();
      const hr = new Date().getHours();
      const idleDays = Math.floor((now - state.lastEntryTs) / 86400000);
      const lastRem = parseInt(markerGet('notif_idle_last') || '0', 10) || 0;
      if (idleDays >= 5 && hr >= 9 && hr < 21 && now - lastRem >= 5 * 86400000) {
        const title = isAr ? 'حان وقت التحديث' : 'Time to catch up';
        const body = isAr
          ? `لم تسجّل أي شيء منذ ${idleDays} أيام. أضف مصاريفك الأخيرة لتبقى ميزانيتك دقيقة.`
          : `You haven't logged anything in ${idleDays} days. Add your recent spending to keep your budget accurate.`;
        CapacitorNotifications.schedule([{ id: nextId(), title, body }]);
        markerSet('notif_idle_last', now);
      }
    }

    // ── Monthly statement ready — fires once when the calendar month rolls over and last
    // month had activity; mirrors the Monthly Summary block above but for the new Statements
    // feature. Generation itself happens in the foreground (checkAndGenerateStatements in
    // index.html); this just makes sure the person is told even if the app stays closed. ──
    if (!state.scheduledAhead && state.notifMonthlyReport !== false && state.mk) {
      const lastSeenStmtMonth = markerGet('notif_stmt_month');
      if (lastSeenStmtMonth !== state.mk) {
        if (lastSeenStmtMonth && state.prevSpent > 0 && state.prevMonthLabel) {
          const title = isAr ? '📄 كشف حسابك الشهري جاهز' : '📄 Your Monthly Statement Is Ready';
          const body = isAr
            ? `كشف ${state.prevMonthLabel} جاهز — افتح دفتر لعرضه.`
            : `Your ${state.prevMonthLabel} statement is ready — open Daftar to view it.`;
          CapacitorNotifications.schedule([{ id: nextId(), title, body }]);
        }
        markerSet('notif_stmt_month', state.mk);
      }
    }

    // ── Yearly statement ready — fires once when the calendar year rolls over and the
    // prior year had activity. ──
    if (!state.scheduledAhead && state.notifYearlyStatement !== false && state.yr) {
      const yrKey = String(state.yr);
      const lastSeenStmtYear = markerGet('notif_stmt_year');
      if (lastSeenStmtYear !== yrKey) {
        if (lastSeenStmtYear && state.prevYrHasData) {
          const prevYr = state.yr - 1;
          const title = isAr ? '📅 كشفك السنوي جاهز' : '📅 Your Year in Review Is Ready';
          const body = isAr
            ? `كشف ${prevYr} السنوي جاهز — افتح دفتر لعرضه.`
            : `Your ${prevYr} yearly statement is ready — open Daftar to view it.`;
          CapacitorNotifications.schedule([{ id: nextId(), title, body }]);
        }
        markerSet('notif_stmt_year', yrKey);
      }
    }

    resolve();
  } catch (e) {
    reject(e);
  }
});
