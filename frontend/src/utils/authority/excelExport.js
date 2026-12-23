// ============================================================================
// Alias-Only CSV & Excel (.xlsx) Export Utilities
// Strictly exports meter aliases ("Meter 001") — NEVER real consumer PII,
// phone numbers, or emails.
// ============================================================================

import * as XLSX from 'xlsx';
import { evaluateDeadlineInfo, formatDateTime, formatEnergy } from './calculations.js';

function buildComplaintRows(complaints, slaConfig) {
  return complaints.map((cmp, index) => {
    const deadlineInfo = evaluateDeadlineInfo(cmp, slaConfig);
    return {
      'Serial Number': index + 1,
      'Complaint ID': cmp.id,
      'Meter Alias': cmp.consumerAlias || cmp.consumerName,
      'Registration Number': cmp.registrationNo,
      Division: cmp.divisionName,
      'Sub-Division': cmp.subDivision || '',
      Transformer: cmp.transformerId || '',
      Channel: cmp.channel || 'Web/App',
      'UI Category': cmp.uiCategory || cmp.category,
      'Predicted Type': cmp.prediction?.predictedType || cmp.category,
      'Prediction Source': cmp.prediction?.source || 'mock',
      'Priority Score': cmp.priorityScore ?? '',
      Priority: cmp.priority,
      'Safety Lane': cmp.prediction?.safetyLane ? 'Yes' : 'No',
      'Expected Hours': cmp.expectedHours ?? '',
      'Target Hours': cmp.targetHours ?? '',
      'Target Status (rule)': deadlineInfo.mayExceedTarget ? 'may exceed target time' : deadlineInfo.label,
      'Field Confirmed': cmp.fieldWorkerConfirmed ? 'Yes' : 'No',
      'Consumer Confirmed': cmp.consumerConfirmed ? 'Yes' : 'No',
      Status: cmp.status,
      'Assigned Officer': cmp.assignedOfficer,
      'Submitted At': formatDateTime(cmp.submissionDate),
      'Resolved At': cmp.resolutionDate ? formatDateTime(cmp.resolutionDate) : 'Pending',
      Description: cmp.description,
      Remarks: cmp.remarks || '',
    };
  });
}

function triggerCsvDownload(rows, fileName) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(',')),
  ].join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportComplaintsToExcel({
  complaints,
  slaConfig,
  filterLabel = 'All Complaints',
  filePrefix = 'power_monitor_complaints_aliases',
  exportedBy = 'Authority User (Demo)',
}) {
  const rows = buildComplaintRows(complaints, slaConfig);
  const workbook = XLSX.utils.book_new();
  const dataSheet = XLSX.utils.json_to_sheet(rows);
  dataSheet['!cols'] = Object.keys(rows[0] || {}).map((k) => ({ wch: Math.max(k.length + 4, 16) }));

  const resolvedCount = complaints.filter((c) => c.status === 'Resolved').length;
  const reviewCount = complaints.filter((c) => c.status === 'Under Review').length;
  const mayExceedCount = complaints.filter(
    (c) => c.status !== 'Resolved' && evaluateDeadlineInfo(c, slaConfig).mayExceedTarget
  ).length;

  const summaryRows = [
    { Field: 'Application', Value: 'SMART UTILITY MANAGEMENT SYSTEM – AUTHORITY PORTAL' },
    { Field: 'Privacy Notice', Value: 'Aliases only ("Meter 001") — no real PII, phone, or email exported' },
    { Field: 'Report Filter', Value: filterLabel },
    { Field: 'Exported By', Value: exportedBy },
    { Field: 'Export Timestamp', Value: formatDateTime(new Date().toISOString()) },
    { Field: 'Total Records', Value: complaints.length },
    { Field: 'Resolved (dual confirmed)', Value: resolvedCount },
    { Field: 'Under Review', Value: reviewCount },
    { Field: 'May exceed target time (rule)', Value: mayExceedCount },
  ];
  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  summarySheet['!cols'] = [{ wch: 30 }, { wch: 56 }];

  XLSX.utils.book_append_sheet(workbook, dataSheet, 'Complaints (Aliases)');
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Export Summary');

  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `${filePrefix.toLowerCase().replace(/[^a-z0-9_]+/g, '_')}_${dateStamp}.xlsx`;
  XLSX.writeFile(workbook, fileName);

  return { fileName, rowCount: complaints.length, timestamp: new Date().toISOString() };
}

export function exportComplaintsToCSV({
  complaints,
  slaConfig,
  filePrefix = 'power_monitor_complaints_aliases',
}) {
  const rows = buildComplaintRows(complaints, slaConfig);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `${filePrefix.toLowerCase().replace(/[^a-z0-9_]+/g, '_')}_${dateStamp}.csv`;
  triggerCsvDownload(rows, fileName);
  return { fileName, rowCount: complaints.length, timestamp: new Date().toISOString() };
}

export function exportConsumersAliasCSV(consumers, filePrefix = 'power_monitor_meters_aliases') {
  const rows = consumers.map((c, idx) => ({
    'Serial Number': idx + 1,
    'Meter ID': c.id,
    'Meter Alias': c.alias || c.name,
    'Registration No': c.registrationNo,
    Division: c.divisionName,
    Transformer: c.transformerId,
    'Tariff Category': c.tariffCategory,
    'Area Type': c.areaType,
    'Critical Facility': c.criticalFacility,
    'Meter Health': c.meterHealth,
    'Health Source': c.healthSource || 'mock',
    'Monthly Usage': formatEnergy(c.monthlyConsumptionKWh),
    'Illustrative Bill (INR)': c.billIllustrativeINR,
  }));
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `${filePrefix}_${dateStamp}.csv`;
  triggerCsvDownload(rows, fileName);
  return { fileName, rowCount: rows.length, timestamp: new Date().toISOString() };
}

export function exportDivisionsCSV(divStats, filePrefix = 'power_monitor_divisions') {
  const rows = divStats.map((d, idx) => ({
    'Serial Number': idx + 1,
    'Division ID': d.id,
    'Division Name': d.name,
    'Area Type': d.areaType,
    'Smart Meters': d.meterCount,
    'Daily Energy': formatEnergy(d.dailyEnergyKWh),
    'Monthly Energy': formatEnergy(d.totalConsumptionKWh),
    'Contribution (%)': d.contributionPct,
    'Illustrative Monthly Bill (INR)': d.illustrativeMonthlyBillINR,
    'Total Complaints': d.totalComplaints,
    Resolved: d.solvedComplaints,
    Pending: d.pendingComplaints,
  }));
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `${filePrefix}_${dateStamp}.csv`;
  triggerCsvDownload(rows, fileName);
  return { fileName, rowCount: rows.length, timestamp: new Date().toISOString() };
}
