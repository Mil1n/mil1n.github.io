// Wrap one high-resolution JPEG in a single A4 PDF page. Byte offsets must include
// the image stream, so use Blob sizes rather than the length of a decoded string.
function pdfPage(jpeg, width, height) {
  const page = 'q 595 0 0 842 0 0 cm /Report Do Q\n';
  const objects = [
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
    ['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Report 4 0 R >> >> /Contents 5 0 R >>'],
    [`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream\n`, jpeg, '\nendstream'],
    [`<< /Length ${page.length} >>\nstream\n`, page, 'endstream']
  ];

  const parts = [new Blob(['%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'])];
  let size = parts[0].size;
  const count = objects.length + 1;
  let xref = `xref\n0 ${count}\n0000000000 65535 f \n`;
  objects.forEach((body, i) => {
    xref += String(size).padStart(10, '0') + ' 00000 n \n';
    const part = new Blob([i + 1, ' 0 obj\n', ...body, '\nendobj\n']);
    size += part.size;
    parts.push(part);
  });
  parts.push(xref, `trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${size}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

async function createReport(result, current, previous, recent, fmt) {
  const logo = document.querySelector('.brand img');
  const trail = document.querySelector('.intro img');
  await Promise.all([document.fonts.ready, logo.decode(), trail.decode()]);
  const canvas = document.createElement('canvas');
  canvas.width = 1785;
  canvas.height = 2526;
  const ctx = canvas.getContext('2d');
  ctx.scale(3, 3);
  const { t } = fmt;
  const ink = '#172f39';
  const muted = '#506773';
  const teal = '#007a6c';

  function text(value, x, y, size, weight = 600, color = ink, align = 'left') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px Manrope, sans-serif`;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }

  function paragraph(value, y) {
    ctx.font = '500 12px Manrope, sans-serif';
    let line = '';
    for (const word of value.split(' ')) {
      if (ctx.measureText(line + word).width > 503) {
        text(line, 46, y, 12, 500, muted);
        y += 18;
        line = '';
      }
      line += word + ' ';
    }
    text(line, 46, y, 12, 500, muted);
  }

  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 595, 842);
  ctx.drawImage(logo, 46, 39, 25, 25);
  text('BMI Calculator', 80, 57, 14, 800);
  text(fmt.date(current.createdAt), 549, 56, 11, 600, muted, 'right');
  ctx.drawImage(trail, 299, 74, 260, 75);
  text(t.report, 46, 123, 27, 800);

  ctx.fillStyle = '#e6f7f3';
  ctx.beginPath();
  ctx.roundRect(46, 158, 503, 138, 16);
  ctx.fill();
  text(t.bmi, 66, 187, 11, 800, teal);
  text(fmt.number(current.bmi), 65, 241, 42, 800);
  text(fmt.category(current), 66, 273, 13, 750, teal);
  const stats = [
    [t.height, fmt.height(current.height)],
    [t.weight, fmt.weight(current.weight)]
  ];
  if (!result.isChildOrTeen) stats.push([t.range, fmt.range(result.healthyWeightRange)]);
  if (previous) stats.push([t.comparison, fmt.comparison(current, previous)]);
  stats.forEach(([label, value], i) => {
    const y = 232 + (i - (stats.length - 1) / 2) * 28;
    text(label, 229, y, 10.5, 550, muted);
    text(value, 529, y, 11, 750, ink, 'right');
  });

  text(t.interpret, 46, 339, 16, 800);
  paragraph(result.isChildOrTeen ? result.personalNotes[0] : result.category.tone, 364);
  text(t.recent, 46, 442, 16, 800);
  const columns = [46, 192, 283, 381, 438];
  [t.date, t.height, t.weight, t.bmi, t.category].forEach((label, i) => {
    text(label, columns[i], 473, 10, 700, teal);
  });
  recent.forEach((item, index) => {
    const y = 503 + 36 * index;
    ctx.fillStyle = '#dfebec';
    ctx.fillRect(46, y - 19, 503, 1);
    const row = [fmt.date(item.createdAt), fmt.height(item.height), fmt.weight(item.weight),
      fmt.number(item.bmi), fmt.category(item)];
    row.forEach((value, i) => text(value, columns[i], y, 10.5, i === 3 ? 800 : 550));
  });

  text(t.formula, 46, 733, 12, 700, teal);
  paragraph(t.caution, 758);
  ctx.fillStyle = teal;
  ctx.fillRect(46, 800, 503, 2);
  const jpeg = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.96));
  if (jpeg?.type !== 'image/jpeg') throw new Error('JPEG encoding failed');
  return pdfPage(jpeg, canvas.width, canvas.height);
}
