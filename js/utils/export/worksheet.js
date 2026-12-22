'use strict';

function xmlEscape(value) {
  return String(value)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function columnName(index) {
  var name = '';
  var n = index + 1;
  while (n > 0) {
    var rest = (n - 1) % 26;
    name = String.fromCharCode(65 + rest) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
}

var XLSX_STYLE = { header: 1, text: 2, money: 3, count: 4, totalText: 5, totalMoney: 6, totalCount: 7 };

function xlsxStyles() {
  var border = '<border><left style="thin"><color rgb="FFCBD5CF"/></left><right style="thin"><color rgb="FFCBD5CF"/></right><top style="thin"><color rgb="FFCBD5CF"/></top><bottom style="thin"><color rgb="FFCBD5CF"/></bottom><diagonal/></border>';
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0"/></numFmts>' +
    '<fonts count="3">' +
    '<font><sz val="11"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><name val="Calibri"/></font>' +
    '</fonts>' +
    '<fills count="4">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FF064E32"/><bgColor indexed="64"/></patternFill></fill>' +
    '<fill><patternFill patternType="solid"><fgColor rgb="FFDCFCE7"/><bgColor indexed="64"/></patternFill></fill>' +
    '</fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' + border + '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="8">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
    '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
    '<xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
    '<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>' +
    '<xf numFmtId="164" fontId="2" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>' +
    '<xf numFmtId="3" fontId="2" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"/>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>';
}

function xlsxCell(ref, value, style) {
  if (value === null || value === undefined || value === '') return '<c r="' + ref + '" s="' + style + '"/>';
  if (typeof value === 'number' && isFinite(value)) return '<c r="' + ref + '" s="' + style + '"><v>' + value + '</v></c>';
  return '<c r="' + ref + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + xmlEscape(value) + '</t></is></c>';
}

function xlsxSheet(columns, rows) {
  var lastCol = columnName(columns.length - 1);
  var xml = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    '<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>',
    '<sheetFormatPr defaultRowHeight="18"/>',
    '<cols>'];
  columns.forEach(function (col, i) {
    xml.push('<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + col.width + '" customWidth="1"/>');
  });
  xml.push('</cols><sheetData>');
  xml.push('<row r="1" ht="26" customHeight="1">');
  columns.forEach(function (col, i) {
    xml.push(xlsxCell(columnName(i) + '1', col.header, XLSX_STYLE.header));
  });
  xml.push('</row>');
  rows.forEach(function (row, r) {
    var rowNumber = r + 2;
    xml.push('<row r="' + rowNumber + '">');
    columns.forEach(function (col, i) {
      var style = col.type === 'money' ? XLSX_STYLE.money : col.type === 'count' ? XLSX_STYLE.count : XLSX_STYLE.text;
      xml.push(xlsxCell(columnName(i) + rowNumber, row[i], style));
    });
    xml.push('</row>');
  });
  var totalRow = rows.length + 2;
  var hasTotals = columns.some(function (col) { return col.total; });
  if (hasTotals) {
    xml.push('<row r="' + totalRow + '">');
    columns.forEach(function (col, i) {
      var ref = columnName(i) + totalRow;
      if (i === 0) {
        xml.push(xlsxCell(ref, 'TOTAL', XLSX_STYLE.totalText));
      } else if (col.total) {
        var sum = 0;
        rows.forEach(function (row) { sum += Number(row[i]) || 0; });
        xml.push(xlsxCell(ref, sum, col.type === 'money' ? XLSX_STYLE.totalMoney : XLSX_STYLE.totalCount));
      } else {
        xml.push(xlsxCell(ref, '', XLSX_STYLE.totalText));
      }
    });
    xml.push('</row>');
  }
  xml.push('</sheetData>');
  xml.push('<autoFilter ref="A1:' + lastCol + (rows.length + 1) + '"/>');
  xml.push('<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>');
  xml.push('<pageSetup orientation="landscape" fitToHeight="0"/>');
  xml.push('</worksheet>');
  return xml.join('');
}
