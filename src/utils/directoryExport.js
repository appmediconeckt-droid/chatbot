export function buildDirectoryCsv(rows, columns) {
  const cell = (value) => {
    let text = String(value ?? '');
    if (/^\s*[=+@-]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  };
  return '\uFEFF' + [
    columns.map(([label]) => cell(label)).join(','),
    ...rows.map(row => columns.map(([, read]) => cell(typeof read === 'function' ? read(row) : row[read])).join(',')),
  ].join('\r\n');
}

export const patientExportColumns = [
  ['Patient ID', 'id'], ['Name', 'name'], ['Phone', 'phone'], ['Age', 'age'],
  ['Gender', 'gender'], ['Blood Group', 'bloodGroup'], ['Last Visit', 'lastVisit'],
  ['Doctor', row => row.records?.[0]?.doctor], ['Total Visits', row => row.records?.length ?? 0],
];

export const appointmentExportColumns = [
  ['Token', 'tokenNumber'], ['Patient', 'patientName'], ['Phone', 'phone'],
  ['Appointment Date', 'rawDate'], ['Time', 'time'], ['Appointment Type', 'appointmentType'],
  ['Consultation Mode', 'type'], ['Doctor', 'doctorName'], ['Clinic', 'clinicName'],
  ['Reason', 'test'], ['Status', 'status'],
];

export const followUpExportColumns = [
  ['Patient', 'name'], ['Phone', 'phone'], ['Age', 'age'], ['Gender', 'gender'],
  ['Follow-up Date', 'followUpDate'], ['Doctor', 'doctor'],
  ['Priority', row => row.followUpType === 'consultation' ? 'Medium' : row.followUpType],
  ['Status', 'followUpStatus'], ['Notes', 'notes'],
];

export function downloadDirectoryCsv(rows, columns, name) {
  let url;
  let link;
  try {
    url = URL.createObjectURL(new Blob([buildDirectoryCsv(rows, columns)], { type: 'text/csv;charset=utf-8;' }));
    link = document.createElement('a');
    link.href = url;
    link.download = `${name}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
  } finally {
    link?.remove();
    if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
