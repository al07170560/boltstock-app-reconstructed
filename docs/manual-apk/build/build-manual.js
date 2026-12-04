/*
 * Genera el manual completo en HTML a partir de las partes en Markdown.
 * El HTML se convierte luego a DOCX y PDF con Microsoft Word.
 *
 * Uso: node docs/manual-apk/build/build-manual.js
 */
const fs = require('fs');
const path = require('path');

const dir = path.resolve(__dirname, '..');
const outDir = __dirname;
const parts = [
  '01_instalacion_y_acceso.md',
  '02_pantallas_y_botones.md',
  '03_operaciones_paso_a_paso.md',
  '04_equipo_roles_y_permisos.md',
  '05_sincronizacion_seguridad_y_limites.md',
  '06_problemas_y_glosario.md',
  '07_guion_de_demostracion.md',
];

function read(file) {
  return fs
    .readFileSync(path.join(dir, file), 'utf8')
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n');
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttr(text) {
  return escapeHtml(text).replace(/"/g, '&quot;');
}

function inline(text) {
  const codes = [];
  let value = String(text).replace(/`([^`]+)`/g, (_, code) => {
    codes.push(code);
    return `\u0000${codes.length - 1}\u0000`;
  });

  value = escapeHtml(value);

  value = value.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label, url) => {
    if (/\.md(?:#|$)/i.test(url) || url.startsWith('../')) return label;
    return `<a href="${escapeAttr(url)}">${label}</a>`;
  });

  value = value.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  value = value.replace(/\u0000(\d+)\u0000/g, (_, index) => {
    return `<code>${escapeHtml(codes[Number(index)])}</code>`;
  });

  return value;
}

function isTableSeparator(line) {
  const cells = splitRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell.trim()));
}

function splitRow(line) {
  let value = line.trim();
  if (value.startsWith('|')) value = value.slice(1);
  if (value.endsWith('|')) value = value.slice(0, -1);

  const cells = [];
  let current = '';
  let inCode = false;

  for (const char of value) {
    if (char === '`') inCode = !inCode;
    if (char === '|' && !inCode) {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current.trim());
  return cells;
}

function renderTable(lines, start) {
  const header = splitRow(lines[start]);
  let index = start + 2;
  const rows = [];

  while (index < lines.length && /^\s*\|/.test(lines[index])) {
    rows.push(splitRow(lines[index]));
    index += 1;
  }

  const hasHeader = header.some((cell) => cell.trim() !== '');
  let html = '<table>';

  if (hasHeader) {
    html += '<thead><tr>';
    for (const cell of header) html += `<th>${inline(cell)}</th>`;
    html += '</tr></thead>';
  }

  html += '<tbody>';

  rows.forEach((row, rowIndex) => {
    const className = rowIndex % 2 === 1 ? ' class="alt"' : '';
    html += `<tr${className}>`;
    for (let column = 0; column < header.length; column += 1) {
      html += `<td>${inline(row[column] ?? '')}</td>`;
    }
    html += '</tr>';
  });

  html += '</tbody></table>';
  return { html, next: index };
}

function parseList(lines, start) {
  const root = { children: [] };
  const stack = [];
  let index = start;

  while (index < lines.length) {
    const line = lines[index];

    if (line.trim() === '') {
      const next = lines[index + 1] ?? '';
      if (/^\s*([-*]|\d+\.)\s+/.test(next)) {
        index += 1;
        continue;
      }
      break;
    }

    const match = line.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
    if (!match) {
      if (/^\s{2,}\S/.test(line) && stack.length > 0) {
        const last = stack[stack.length - 1].node;
        last.text = `${last.text} ${line.trim()}`;
        index += 1;
        continue;
      }
      break;
    }

    const indent = match[1].replace(/\t/g, '    ').length;
    const ordered = /^\d+\.$/.test(match[2]);
    let text = match[3].trim();

    if (/^\[ \]\s+/.test(text)) text = `☐ ${text.replace(/^\[ \]\s+/, '')}`;
    if (/^\[[xX]\]\s+/.test(text)) text = `☑ ${text.replace(/^\[[xX]\]\s+/, '')}`;

    while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
      stack.pop();
    }

    const node = { text, ordered, children: [] };
    const parent = stack.length > 0 ? stack[stack.length - 1].node : root;
    parent.children.push(node);
    stack.push({ indent, node });
    index += 1;
  }

  return { html: renderListNodes(root.children), next: index };
}

function renderListNodes(nodes) {
  let html = '';
  let index = 0;

  while (index < nodes.length) {
    const type = nodes[index].ordered ? 'ol' : 'ul';
    html += `<${type}>`;

    while (index < nodes.length && (nodes[index].ordered ? 'ol' : 'ul') === type) {
      const node = nodes[index];
      html += `<li>${inline(node.text)}${renderListNodes(node.children)}</li>`;
      index += 1;
    }

    html += `</${type}>`;
  }

  return html;
}

function renderBlockquote(lines, start) {
  const paragraphs = [];
  let current = [];
  let index = start;

  while (index < lines.length && /^>/.test(lines[index])) {
    const content = lines[index].replace(/^>\s?/, '').trim();
    if (content === '') {
      if (current.length > 0) {
        paragraphs.push(current.join(' '));
        current = [];
      }
    } else {
      current.push(content);
    }
    index += 1;
  }

  if (current.length > 0) paragraphs.push(current.join(' '));

  const html = paragraphs.map((text) => `<p>${inline(text)}</p>`).join('');
  return { html: `<blockquote>${html}</blockquote>`, next: index };
}

function renderMarkdown(markdown) {
  const lines = markdown.split('\n');
  const output = [];
  let paragraph = [];
  let index = 0;

  function flushParagraph() {
    if (paragraph.length > 0) {
      output.push(`<p>${inline(paragraph.join(' '))}</p>`);
      paragraph = [];
    }
  }

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (trimmed === '') {
      flushParagraph();
      index += 1;
      continue;
    }

    if (/^```/.test(trimmed)) {
      flushParagraph();
      const code = [];
      index += 1;
      while (index < lines.length && !/^```/.test(lines[index].trim())) {
        code.push(lines[index]);
        index += 1;
      }
      index += 1;

      const codeLines = code
        .map((line) => (line === '' ? '&nbsp;' : escapeHtml(line).replace(/ /g, '&nbsp;')))
        .map((line) => `<p class="code-line">${line}</p>`)
        .join('');
      output.push(`<table class="code-table"><tbody><tr><td>${codeLines}</td></tr></tbody></table>`);
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushParagraph();
      const level = heading[1].length;
      output.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      index += 1;
      continue;
    }

    if (/^\s*\|/.test(line) && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
      flushParagraph();
      const table = renderTable(lines, index);
      output.push(table.html);
      index = table.next;
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      flushParagraph();
      if (output[output.length - 1] !== '<hr>') output.push('<hr>');
      index += 1;
      continue;
    }

    if (/^>/.test(line)) {
      flushParagraph();
      const quote = renderBlockquote(lines, index);
      output.push(quote.html);
      index = quote.next;
      continue;
    }

    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      flushParagraph();
      const list = parseList(lines, index);
      output.push(list.html);
      index = list.next;
      continue;
    }

    paragraph.push(trimmed);
    index += 1;
  }

  flushParagraph();
  return output.join('\n');
}

function removeSection(lines, heading) {
  const start = lines.findIndex((line) => line.trim() === heading);
  if (start === -1) return lines;

  let end = start + 1;
  while (end < lines.length && !/^##\s+/.test(lines[end])) end += 1;

  const before = lines.slice(0, start);
  const after = lines.slice(end);
  while (before.length > 0 && before[before.length - 1].trim() === '') before.pop();
  if (before[before.length - 1] === '---') before.pop();
  while (before.length > 0 && before[before.length - 1].trim() === '') before.pop();

  return [...before, '', ...after];
}

function readmeAsIntroduction() {
  let lines = read('README.md').split('\n');
  lines = lines.filter((line) => !/^#\s+/.test(line));
  lines = removeSection(lines, '## Contenido del manual');
  lines = removeSection(lines, '## Documentos relacionados');
  while (lines.length > 0 && lines[0].trim() === '') lines.shift();
  return ['# Presentación', '', ...lines].join('\n');
}

const cover = `
<div class="cover">
  <div class="cover-brand">BOLTSTOCK INDUSTRIAL</div>
  <div class="cover-bar"></div>
  <div class="cover-title">Manual de uso</div>
  <div class="cover-subtitle">Aplicación Android para inventario, pedidos, mermas,<br>mantenimiento, costos y accesos por rol</div>
  <table class="cover-meta">
    <tr><td>Versión documentada</td><td>1.0.4 (versionCode 4)</td></tr>
    <tr><td>Aplicación</td><td>BoltStock Industrial</td></tr>
    <tr><td>Paquete Android</td><td><code>com.al07170560.boltstockindustrial</code></td></tr>
    <tr><td>Plataforma</td><td>Android · Supabase</td></tr>
    <tr><td>Fecha del manual</td><td>3 de diciembre de 2026</td></tr>
  </table>
  <div class="cover-note">
    Documento generado a partir de las partes del manual incluidas en
    <code>docs/manual-apk/</code>. Explica la instalación, cada pantalla y botón,
    las operaciones diarias, los roles y permisos, la sincronización con Supabase
    y la solución de problemas.
  </div>
</div>
`;

const sections = [];
sections.push(`<section class="part">\n${renderMarkdown(readmeAsIntroduction())}\n</section>`);
for (const file of parts) {
  sections.push(`<section class="part">\n${renderMarkdown(read(file))}\n</section>`);
}

const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>BoltStock Industrial — Manual de uso 1.0.4</title>
<meta name="author" content="BoltStock Industrial">
<style>
  @page { size: A4; margin: 2cm 2.1cm 2cm 2.1cm; }
  body {
    font-family: "Segoe UI", Calibri, Arial, sans-serif;
    font-size: 10.5pt;
    line-height: 1.45;
    color: #1f2937;
    margin: 0;
  }
  p { margin: 0 0 7pt 0; text-align: justify; }
  h1 {
    font-family: "Segoe UI", Calibri, Arial, sans-serif;
    font-size: 22pt;
    color: #0f172a;
    margin: 0 0 14pt 0;
    padding: 0 0 7pt 0;
    border-bottom: 3pt solid #f59e0b;
    page-break-before: always;
    page-break-after: avoid;
  }
  h2 {
    font-family: "Segoe UI", Calibri, Arial, sans-serif;
    font-size: 15pt;
    color: #0f172a;
    margin: 18pt 0 7pt 0;
    padding: 0 0 0 8pt;
    border-left: 4pt solid #f59e0b;
    page-break-after: avoid;
  }
  h3 {
    font-family: "Segoe UI", Calibri, Arial, sans-serif;
    font-size: 12pt;
    color: #334155;
    margin: 13pt 0 5pt 0;
    page-break-after: avoid;
  }
  h4, h5, h6 {
    font-family: "Segoe UI", Calibri, Arial, sans-serif;
    font-size: 11pt;
    color: #334155;
    margin: 11pt 0 4pt 0;
    page-break-after: avoid;
  }
  strong { color: #0f172a; }
  a { color: #b45309; text-decoration: underline; }
  code {
    font-family: Consolas, "Courier New", monospace;
    font-size: 9pt;
    background: #f1f5f9;
    color: #0f172a;
    padding: 0 2pt;
  }
  pre {
    font-family: Consolas, "Courier New", monospace;
    font-size: 8.2pt;
    line-height: 1.3;
    color: #e2e8f0;
    background: #0f172a;
    padding: 9pt 11pt;
    margin: 8pt 0 10pt 0;
    white-space: pre-wrap;
    page-break-inside: avoid;
  }
  pre code { background: transparent; color: #e2e8f0; padding: 0; font-size: 8.2pt; }
  table.code-table {
    width: 100%;
    margin: 8pt 0 10pt 0;
    border-collapse: collapse;
    page-break-inside: avoid;
  }
  table.code-table td {
    background: #f8fafc;
    border: 0.75pt solid #cbd5e1;
    padding: 7pt 9pt;
  }
  p.code-line {
    font-family: Consolas, "Courier New", monospace;
    font-size: 7.2pt;
    line-height: 1.25;
    color: #0f172a;
    margin: 0;
    text-align: left;
    white-space: nowrap;
  }
  table {
    border-collapse: collapse;
    width: 100%;
    margin: 8pt 0 11pt 0;
    font-size: 9.2pt;
  }
  th {
    background: #0f172a;
    color: #ffffff;
    text-align: left;
    padding: 5pt 6pt;
    border: 0.75pt solid #0f172a;
    font-size: 9.2pt;
  }
  td {
    border: 0.75pt solid #cbd5e1;
    padding: 4.5pt 6pt;
    vertical-align: top;
  }
  tr.alt td { background: #f8fafc; }
  ul, ol { margin: 4pt 0 9pt 16pt; padding: 0; }
  li { margin: 2.5pt 0; }
  li > ul, li > ol { margin-top: 2pt; margin-bottom: 3pt; }
  blockquote {
    margin: 9pt 0;
    padding: 7pt 11pt;
    border-left: 4pt solid #f59e0b;
    background: #fffbeb;
    page-break-inside: avoid;
  }
  blockquote p { margin: 0 0 5pt 0; }
  blockquote p:last-child { margin-bottom: 0; }
  hr { border: none; border-top: 0.75pt solid #e2e8f0; margin: 13pt 0; }
  .cover { padding-top: 90pt; }
  .cover-brand {
    font-size: 12pt;
    letter-spacing: 4pt;
    color: #b45309;
    font-weight: bold;
  }
  .cover-bar {
    width: 90pt;
    height: 4pt;
    background: #f59e0b;
    margin: 9pt 0 26pt 0;
  }
  .cover-title {
    font-size: 44pt;
    line-height: 1.05;
    font-weight: bold;
    color: #0f172a;
    margin-bottom: 10pt;
  }
  .cover-subtitle {
    font-size: 14pt;
    line-height: 1.4;
    color: #475569;
    margin-bottom: 42pt;
  }
  table.cover-meta { width: 100%; margin: 0 0 34pt 0; font-size: 10pt; }
  table.cover-meta td { border: none; border-bottom: 0.75pt solid #e2e8f0; padding: 5pt 4pt; }
  table.cover-meta td:first-child { width: 38%; color: #64748b; }
  .cover-note {
    font-size: 9.5pt;
    color: #64748b;
    line-height: 1.5;
    border-top: 0.75pt solid #e2e8f0;
    padding-top: 10pt;
  }
  .toc-title {
    font-size: 24pt;
    font-weight: bold;
    color: #0f172a;
    margin: 0 0 4pt 0;
    padding-bottom: 7pt;
    border-bottom: 3pt solid #f59e0b;
    page-break-before: always;
  }
  .toc-placeholder { color: #94a3b8; font-size: 9pt; }
</style>
</head>
<body>
${cover}
<p class="toc-title">[[TOC_TITLE]]</p>
<p class="toc-placeholder">[[TOC]]</p>
${sections.join('\n')}
</body>
</html>`;

fs.mkdirSync(outDir, { recursive: true });
const htmlPath = path.join(outDir, 'manual-completo.html');
fs.writeFileSync(htmlPath, html, 'utf8');
console.log(`HTML generado: ${htmlPath}`);
console.log(`Secciones: ${sections.length}`);
console.log(`Tamaño: ${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB`);
