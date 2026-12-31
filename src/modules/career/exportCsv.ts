import { EMPLOYMENT_TYPE_LABELS, JOB_STATUS_LABELS } from './constants';
import type { JobApplication } from './types';

function esc(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportJobApplicationsCsv(rows: JobApplication[]): void {
  const headers = [
    'Company',
    'Job Title',
    'Category / Industry',
    'Employment Type',
    'Location',
    'Date Found',
    'Deadline',
    'Date Applied',
    'Status',
    'Recruitment Stage',
    'Salary',
    'Channel',
    'Contact / Recruiter',
    'Next Follow-up',
    'Job URL',
    'Application URL',
    'Notes',
  ];

  const lines = [
    headers.map(esc).join(','),
    ...rows.map((a) =>
      [
        a.company,
        a.jobTitle,
        a.category,
        EMPLOYMENT_TYPE_LABELS[a.employmentType],
        a.location,
        a.dateFound,
        a.deadline ?? '',
        a.dateApplied ?? '',
        JOB_STATUS_LABELS[a.status],
        a.recruitmentStage,
        a.salary,
        a.applicationChannel,
        a.contact,
        a.nextFollowUpDate ?? '',
        a.jobUrl,
        a.applicationUrl,
        a.notes,
      ]
        .map(esc)
        .join(','),
    ),
  ];

  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `lifeos-job-applications-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}