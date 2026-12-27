/* Makes the PDF summary of a visit: the questions asked, the answers, and the job check if there was one.
   It's written here in the browser, so nothing is sent anywhere. Call window.makeSummary({ chat }) to get the file. */
{
  const WIDE = 595, TALL = 842, EDGE = 56, ROOM = WIDE - 2 * EDGE;      // an A4 page, measured in points
  const INK = '0.09 0.09 0.11', SOFT = '0.33 0.33 0.37', BLUE = '0.06 0.32 0.86';
  const SITE = 'https://morithi.cloudclub.io', LINKEDIN = 'https://www.linkedin.com/in/morithi';

  // The fonts built into every PDF reader know these characters. Anything else loses its accent or becomes a question mark
  const CODES = { '€': 128, '…': 133, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '–': 150, '—': 151 };
  const known = c => c in CODES || (c >= ' ' && c <= '~') || (c >= '\u00a1' && c <= '\u00ff');
  const clean = text => [...String(text).replace(/\s+/g, ' ').trim()].map(c => {
    if (known(c)) return c;
    const plain = c.normalize('NFD')[0];
    return known(plain) ? plain : '?';
  }).join('');
  // Written as hex, so nothing a visitor types can become part of the file's own code
  const hex = text => '<' + [...text].map(c => (CODES[c] || c.charCodeAt(0)).toString(16).padStart(2, '0')).join('') + '>';

  const ruler = document.createElement('canvas').getContext('2d');
  const measure = (text, size, bold) => { ruler.font = `${bold ? 'bold ' : ''}${size}px Helvetica, Arial, sans-serif`; return ruler.measureText(text).width * 1.03; };
  function wrap(text, size, bold, room) {
    const lines = [];
    let line = '';
    for (let word of clean(text).split(' ')) {
      if (line && measure(line + ' ' + word, size, bold) > room) { lines.push(line); line = ''; }
      while (measure(word, size, bold) > room) {                         // one very long word, such as a web address
        let n = word.length - 1;
        while (n > 1 && measure(word.slice(0, n), size, bold) > room) n--;
        lines.push(word.slice(0, n));
        word = word.slice(n);
      }
      line = line ? line + ' ' + word : word;
    }
    return line ? [...lines, line] : lines;
  }

  window.makeSummary = ({ chat }) => {
    const pages = [];
    let page, y;
    const turn = () => { page = { draw: [], links: [] }; pages.push(page); y = TALL - EDGE; };
    const put = (text, x, at, size, bold, colour) => page.draw.push(`BT /${bold ? 'B' : 'R'} ${size} Tf ${colour} rg ${x} ${at.toFixed(1)} Td ${hex(text)} Tj ET`);
    // keep is how much room must follow, so a heading never sits alone at the bottom of a page
    function write(text, { size = 11, bold = false, colour = INK, before = 0, indent = 0, link, keep = 0 } = {}) {
      const step = size * 1.42, lines = wrap(text, size, bold, ROOM - indent);
      y -= before;
      if (y - lines.length * step - keep < EDGE + 20 && lines.length * step + keep < TALL / 2) turn();
      for (const line of lines) {
        if (y - step < EDGE + 20) turn();
        y -= step;
        put(line, EDGE + indent, y, size, bold, colour);
        if (link) page.links.push([EDGE + indent, y - 3, EDGE + indent + measure(line, size, bold), y + size, link]);
      }
    }
    const heading = text => write(text, { size: 15, bold: true, before: 24, keep: 50 });

    turn();
    write('Morithi Makgoba', { size: 25, bold: true });
    write('AWS Solutions Architect', { size: 13, colour: SOFT });
    write(window.assistantRules.read('Give me the quick facts').fact[1], { before: 12 });
    write('Message him on LinkedIn', { before: 10, colour: BLUE, link: LINKEDIN });
    write('Download his CV', { colour: BLUE, link: SITE + '/morithi-makgoba-cv.pdf' });

    if (chat.length) {
      heading('Your questions');
      for (const { question, answer } of chat) {
        write(question, { bold: true, before: 10, keep: 16 });
        write(answer, { before: 2 });
      }
    }
    write('Answers come from Morithi’s public facts, and some were written by AI. Check anything important with him.', { size: 9.5, colour: SOFT, before: 24 });

    const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    pages.forEach((p, i) => {
      page = p;
      put(clean(`morithi.cloudclub.io. Made on ${date}. Page ${i + 1} of ${pages.length}`), EDGE, 34, 9, false, SOFT);
    });

    // The file itself: a numbered list of parts, then a table saying where each one starts
    const parts = ['<< /Type /Catalog /Pages 2 0 R /Lang (en-GB) /ViewerPreferences << /DisplayDocTitle true >> >>', '',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      `<< /Title ${hex('Morithi Makgoba: summary')} >>`];
    const kids = pages.map(p => {
      const code = p.draw.join('\n');
      parts.push(`<< /Length ${code.length} >>\nstream\n${code}\nendstream`);
      const links = p.links.map(([a, b, c, d, to]) => `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${[a, b, c, d].map(n => n.toFixed(1)).join(' ')}] /A << /S /URI /URI (${to}) >> >>`);
      parts.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${WIDE} ${TALL}] /Resources << /Font << /R 3 0 R /B 4 0 R >> >> /Contents ${parts.length} 0 R /Annots [${links.join(' ')}] >>`);
      return `${parts.length} 0 R`;
    });
    parts[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}] >>`;
    let file = '%PDF-1.4\n';
    const starts = parts.map((part, i) => { const at = file.length; file += `${i + 1} 0 obj\n${part}\nendobj\n`; return at; });
    const table = file.length;
    file += `xref\n0 ${parts.length + 1}\n${'0'.repeat(10)} 65535 f \n${starts.map(n => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`
      + `trailer\n<< /Size ${parts.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${table}\n%%EOF\n`;
    return new Blob([file], { type: 'application/pdf' });              // every character is plain ASCII, so lengths are right
  };
}
