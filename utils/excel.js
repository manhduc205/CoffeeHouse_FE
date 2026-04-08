
export function exportToExcel({ filename, sheetName = 'Sheet1', title, subtitle, headers, rows }) {
    if (!headers?.length || !rows) {
        console.error('[exportToExcel] Thiếu headers hoặc rows.');
        return;
    }

    const now     = new Date();
    const dateStr = now.toLocaleDateString('vi-VN');
    const timeStr = now.toLocaleTimeString('vi-VN');

    let html = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office"
              xmlns:x="urn:schemas-microsoft-com:office:excel"
              xmlns="http://www.w3.org/TR/REC-html40">
        <head>
            <meta http-equiv="Content-Type" content="text/html; charset=utf-8">
            <!--[if gte mso 9]>
            <xml>
                <x:ExcelWorkbook>
                    <x:ExcelWorksheets>
                        <x:ExcelWorksheet>
                            <x:Name>${_escapeXml(sheetName)}</x:Name>
                            <x:WorksheetOptions>
                                <x:DisplayGridlines/>
                                <x:DoNotOptimizeWidth/>
                            </x:WorksheetOptions>
                        </x:ExcelWorksheet>
                    </x:ExcelWorksheets>
                </x:ExcelWorkbook>
            </xml>
            <![endif]-->
            <style>
                body  { font-family: Arial, sans-serif; font-size: 11pt; color: #000000; }
                table { border-collapse: collapse; }
                td    { vertical-align: middle; mso-number-format:"\\@"; }
            </style>
        </head>
        <body>
    `;

    // Khởi tạo bảng với viền mỏng đơn giản
    html += '<table border="1" cellpadding="5" cellspacing="0" style="border-collapse: collapse; font-family: Arial, sans-serif; font-size: 11pt; color: #000000;">';

    // Dòng Tiêu đề đơn giản (chữ đậm)
    if (title) {
        html += `<tr>
            <td colspan="${headers.length}" style="font-size: 14pt; font-weight: bold; padding: 10px 0; border: none;">
                ${_escapeHtml(title)}
            </td>
        </tr>`;
    }

    // Thời gian xuất
    html += `<tr>
        <td colspan="${headers.length}" style="font-size: 9pt; color: #555555; padding-bottom: 10px; border: none;">
            Xuất lúc: ${dateStr} ${timeStr}`;
    if (subtitle) html += ` &nbsp;|&nbsp; ${_escapeHtml(subtitle)}`;
    html += `</td></tr>`;

    // Dòng Header (Nền xám nhạt, viền đen)
    html += '<tr>';
    for (const h of headers) {
        html += `<td style="background-color: #f2f2f2; font-weight: bold; text-align: center; border: 1px solid #000000; padding: 5px; white-space: nowrap;">${_escapeHtml(String(h))}</td>`;
    }
    html += '</tr>';

    // Các dòng dữ liệu (Trắng toàn bộ, viền đen)
    for (const row of rows) {
        html += '<tr>';
        for (const cell of row) {
            const val = cell === null || cell === undefined ? '' : cell;
            // mso-number-format:"\@" ép Excel coi ô này là Text, giữ lại số 0 ở đầu
            html += `<td style="border: 1px solid #000000; padding: 5px; vertical-align: middle; white-space: nowrap; mso-number-format:'\\@';">${_escapeHtml(String(val))}</td>`;
        }
        html += '</tr>';
    }

    html += '</table></body></html>';

    _downloadFile(
        html,
        `${filename}_${_dateForFilename(now)}.xls`,
        'application/vnd.ms-excel;charset=utf-8'
    );
}

export function exportToCsv({ filename, headers, rows, delimiter = ',' }) {
    if (!headers?.length || !rows) {
        console.error('[exportToCsv] Thiếu headers hoặc rows.');
        return;
    }

    const now   = new Date();
    const lines = [];

    lines.push(headers.map(_csvCell).join(delimiter));
    for (const row of rows) {
        lines.push(row.map(c => _csvCell(c === null || c === undefined ? '' : c)).join(delimiter));
    }

    // UTF-8 BOM (\uFEFF) để Excel mở đúng tiếng Việt
    const content = '\uFEFF' + lines.join('\r\n');
    _downloadFile(content, `${filename}_${_dateForFilename(now)}.csv`, 'text/csv;charset=utf-8');
}

function _downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href          = url;
    a.download      = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }, 200);
}

/** Escape HTML để an toàn khi nhúng vào HTML table */
function _escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/** Escape XML cho tên sheet */
function _escapeXml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}

/** Wrap ô CSV trong dấu nháy kép an toàn */
function _csvCell(val) {
    const s = String(val).replace(/"/g, '""');
    return /[,"\n\r]/.test(s) ? `"${s}"` : s;
}

/** Định dạng ngày giờ tiếng Việt */
export function formatDateVN(dateStr) {
    if (!dateStr) return '';
    try {
        return new Intl.DateTimeFormat('vi-VN', {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit',
        }).format(new Date(dateStr));
    } catch {
        return dateStr;
    }
}

/** Suffix ngày cho tên file: YYYY-MM-DD */
function _dateForFilename(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}
