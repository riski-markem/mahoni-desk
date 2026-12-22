'use strict';

function currentReportRange() {
  var periodInput = byId('reportPeriod');
  return periodRange(periodInput ? periodInput.value : 'DAY', byId('reportDate').value);
}

function shiftsForReportDate(date) {
  var range = date ? periodRange('DAY', date) : currentReportRange();
  return getData().shifts.filter(function (shift) {
    var day = shift.openedAt.slice(0, 10);
    return day >= range.from && day <= range.to;
  }).sort(function (a, b) {
    return a.openedAt < b.openedAt ? -1 : 1;
  });
}
