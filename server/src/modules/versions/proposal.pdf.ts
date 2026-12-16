import PDFDocument from 'pdfkit';
import type { Writable } from 'stream';
import type { proposal } from './versions.service';

export function writeProposalPdf(data: Awaited<ReturnType<typeof proposal>>, out: Writable) {
  const s = data.snapshot;
  const doc = new PDFDocument({ size: 'A4', margin: 56, info: { Title: `${s.title} - Project proposal` } });
  doc.pipe(out);
  const accent = '#6757D9', ink = '#252C3A', muted = '#687386';
  // Logo: an idea (dot) resting in a nest (two arcs).
  doc.circle(68, 60, 6).fill(accent);
  doc.lineWidth(2.5).strokeColor(accent).moveTo(56, 68).bezierCurveTo(58, 82, 78, 82, 80, 68).stroke();
  doc.fillColor(ink).font('Helvetica-Bold').fontSize(14).text('ThinkNest', 90, 62);
  doc.font('Helvetica').fontSize(10).fillColor(muted).text('PROJECT PROPOSAL', 56, 110);
  doc.font('Helvetica-Bold').fontSize(24).fillColor(ink).text(s.title, { width: 483 });
  doc.moveDown(0.3).font('Helvetica').fontSize(10).fillColor(muted)
    .text(`Version ${data.versionNumber}  |  Published ${data.createdAt.toISOString().slice(0, 10)}  |  ${s.category}`);
  const section = (title: string, body: () => void) => {
    if (doc.y > 700) doc.addPage();
    doc.moveDown(1.2).font('Helvetica-Bold').fontSize(13).fillColor(accent).text(title, 56);
    doc.moveDown(0.4).font('Helvetica').fontSize(11).fillColor(ink);
    body();
  };
  const para = (text: string) => () => { doc.text(text || 'Not specified', { lineGap: 3 }); };
  const bullets = (items: { title: string; description: string }[]) => () => {
    if (!items.length) { doc.text('None recorded'); return; }
    for (const item of items) {
      doc.font('Helvetica-Bold').text(`•  ${item.title}`);
      doc.font('Helvetica').fillColor(muted).text(item.description, { indent: 14, lineGap: 2 }).fillColor(ink).moveDown(0.4);
    }
  };
  section('1. Project overview', para(s.shortDescription));
  section('2. Problem statement', para(s.problemStatement));
  section('3. Proposed solution', para(s.proposedSolution));
  section('4. Target audience', para(s.targetAudience));
  section('5. Project objectives', para(s.objectives));
  section('6. Approved features', bullets(s.features));
  section('7. Technical suggestions', bullets(s.technicalSuggestions));
  section('8. Contributors', para(s.contributors.map((c) => `${c.user?.fullName ?? 'Deleted user'} (${c.role.toLowerCase()})`).join('\n')));
  section('9. Final version', para(`${data.title} (v${data.versionNumber}), published by ${data.author.fullName}.\n${data.changeSummary}${data.notes ? `\n\n${data.notes}` : ''}`));
  doc.end();
}
