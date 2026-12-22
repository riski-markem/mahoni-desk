'use strict';

function exportWorkbook(filename, sheets) {
  var used = {};
  var names = sheets.map(function (sheet, i) {
    var base = String(sheet.name).replace(/[\\\/\?\*\[\]:]/g, ' ').slice(0, 28) || 'Sheet ' + (i + 1);
    var name = base;
    var n = 2;
    while (used[name.toLowerCase()]) name = base + ' ' + n++;
    used[name.toLowerCase()] = true;
    return xmlEscape(name);
  });
  var overrides = sheets.map(function (sheet, i) {
    return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
  }).join('');
  var sheetTags = names.map(function (name, i) {
    return '<sheet name="' + name + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
  }).join('');
  var rels = sheets.map(function (sheet, i) {
    return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>';
  }).join('');
  var files = [
    {
      name: '[Content_Types].xml',
      content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + overrides + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'
    },
    {
      name: '_rels/.rels',
      content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'
    },
    {
      name: 'xl/workbook.xml',
      content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheetTags + '</sheets></workbook>'
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'
    },
    { name: 'xl/styles.xml', content: xlsxStyles() }
  ];
  sheets.forEach(function (sheet, i) {
    files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', content: xlsxSheet(sheet.columns, sheet.rows) });
  });
  triggerDownload(filename, buildZip(files), XLSX_MIME);
}

function exportXLSX(filename, sheetName, columns, rows) {
  exportWorkbook(filename, [{ name: sheetName, columns: columns, rows: rows }]);
}
