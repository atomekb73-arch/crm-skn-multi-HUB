/**
 * Zabezpieczenie przed atakiem Spreadsheet / CSV Formula Injection:
 * neutralizuje wartości tekstowe zaczynające się od znaków formuł (=, +, -, @, \t, \r).
 */
export function sanitizeExcelCellValue(value) {
  if (typeof value !== 'string') return value;
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

function sanitizeRowsForExcel(rows) {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  return rows.map((row) => {
    if (!row || typeof row !== 'object') return row;
    const clean = {};
    for (const [key, val] of Object.entries(row)) {
      clean[key] = sanitizeExcelCellValue(val);
    }
    return clean;
  });
}

export async function exportArrayToXlsx(data, fileName, sheetName = 'Raport') {
  const XLSX = await import('xlsx');
  const rawRows = Array.isArray(data) && data.length > 0 ? data : [{ Informacja: 'Brak danych do wyświetlenia' }];
  const safeData = sanitizeRowsForExcel(rawRows);
  const worksheet = XLSX.utils.json_to_sheet(safeData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, String(sheetName || 'Raport').slice(0, 31));
  const cleanFileName = String(fileName || 'Raport').replace(/\.xlsx$/i, '');
  XLSX.writeFile(workbook, `${cleanFileName}.xlsx`);
}

export async function exportMultipleSheetsToXlsx(sheetsMap = {}, fileName = 'Raport') {
  const XLSX = await import('xlsx');
  const workbook = XLSX.utils.book_new();
  const entries = Object.entries(sheetsMap);
  if (entries.length === 0) {
    const ws = XLSX.utils.json_to_sheet([{ Informacja: 'Brak danych' }]);
    XLSX.utils.book_append_sheet(workbook, ws, 'Raport');
  } else {
    entries.forEach(([rawSheetName, rows]) => {
      const sheetName = String(rawSheetName || 'Arkusz').slice(0, 31).replace(/[\\/?*[\]]/g, '_');
      const rawRows = Array.isArray(rows) && rows.length > 0 ? rows : [{ Informacja: 'Brak danych dla tego zestawienia' }];
      const safeRows = sanitizeRowsForExcel(rawRows);
      const worksheet = XLSX.utils.json_to_sheet(safeRows);
      XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
    });
  }
  const cleanFileName = String(fileName || 'Raport').replace(/\.xlsx$/i, '');
  XLSX.writeFile(workbook, `${cleanFileName}.xlsx`);
}
