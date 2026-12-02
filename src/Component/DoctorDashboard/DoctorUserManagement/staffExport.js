const columns = [
  ['Staff ID', 'id'], ['Name', 'name'], ['Email', 'email'],
  ['Clinic / Hospital', 'clinicName'], ['Department', 'department'],
  ['Role', 'role'], ['Shift', 'shift'], ['Shift Timing', 'shiftTime'],
  ['Verification', 'verification'], ['Status', 'status'], ['Last Login', 'lastLogin'],
];

const csvCell = (value) => {
  let text = String(value ?? '');
  // Keep spreadsheet applications from interpreting user data as formulas.
  if (/^\s*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export function buildStaffCsv(rows) {
  return '\uFEFF' + [
    columns.map(([label]) => csvCell(label)).join(','),
    ...rows.map((row) => columns.map(([, key]) => csvCell(row[key])).join(',')),
  ].join('\r\n');
}
