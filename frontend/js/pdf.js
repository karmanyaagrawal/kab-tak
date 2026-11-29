// Renders a letter object to an A4 PDF in the browser with jsPDF. Nothing is uploaded.

export function letterToPDF(letter) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const left = 22;
  const width = 210 - left * 2;
  const bottom = 297 - 22;
  let y = 24;
  const lh = 5.6;

  const write = (text, { bold = false, size = 11, gap = 0 } = {}) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    for (const para of String(text).split("\n")) {
      const lines = doc.splitTextToSize(para, width);
      for (const line of lines) {
        if (y > bottom) { doc.addPage(); y = 24; }
        doc.text(line, left, y);
        y += lh;
      }
    }
    y += gap;
  };

  // jsPDF's built-in fonts only cover Latin-1; swap the rupee sign and smart quotes.
  const clean = (s) => String(s).replace(/₹/g, "Rs ").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-");

  for (const l of letter.from) write(clean(l));
  y += 4;
  write(`Date: ${letter.date}`, { gap: 4 });
  write("To,");
  for (const l of letter.to) write(clean(l));
  y += 4;
  write(`Subject: ${clean(letter.subject)}`, { bold: true, gap: 4 });
  write("Sir / Madam,", { gap: 2 });
  for (const p of letter.body) write(clean(p), { gap: 3 });
  y += 2;
  for (const l of letter.signoff) write(clean(l));
  if (letter.enclosures.length) {
    y += 6;
    write("Enclosures:", { bold: true });
    letter.enclosures.forEach((e, i) => write(`${i + 1}. ${clean(e)}`));
  }
  return doc.output("blob");
}

export function letterToText(letter) {
  return [
    ...letter.from, "", `Date: ${letter.date}`, "", "To,", ...letter.to, "",
    `Subject: ${letter.subject}`, "", "Sir / Madam,", "", ...letter.body.flatMap((p) => [p, ""]),
    ...letter.signoff,
    ...(letter.enclosures.length ? ["", "Enclosures:", ...letter.enclosures.map((e, i) => `${i + 1}. ${e}`)] : []),
  ].join("\n");
}
