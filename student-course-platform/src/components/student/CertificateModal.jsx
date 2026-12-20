import { useState } from 'react';
import { Award, Download, Printer, ShieldCheck, X } from 'lucide-react';

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatCertDate = (dateValue) => {
  const date = new Date(dateValue || Date.now());
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const drawWrappedText = (ctx, text, x, y, maxWidth, lineHeight) => {
  const words = String(text || '').split(' ');
  let line = '';
  let currentY = y;
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    if (ctx.measureText(testLine).width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, currentY);
      line = words[n] + ' ';
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line.trim()) ctx.fillText(line.trim(), x, currentY);
  return currentY;
};

const CertificateModal = ({ isOpen, onClose, certificate }) => {
  const [downloading, setDownloading] = useState(false);

  if (!isOpen || !certificate) return null;

  const orgName = certificate.organization || 'linnetclasses';
  const isAchievement = certificate.certificateType === 'achievement' || certificate.bestScore >= 60;
  const certHeading = isAchievement
    ? 'Certificate of Achievement'
    : 'Certificate of Participation';
  const formattedDate = formatCertDate(certificate.issuedAt);

  const handleDownloadPNG = () => {
    setDownloading(true);
    try {
      const width = 1600;
      const height = 1130;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      // Background
      ctx.fillStyle = '#fffdf9';
      ctx.fillRect(0, 0, width, height);

      // Subtle corner tint gradients
      const topGrad = ctx.createRadialGradient(width / 2, 0, 50, width / 2, 0, 900);
      topGrad.addColorStop(0, 'rgba(79, 70, 229, 0.08)');
      topGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, width, height);

      // Outer border
      ctx.strokeStyle = '#312e81';
      ctx.lineWidth = 14;
      ctx.strokeRect(36, 36, width - 72, height - 72);

      // Inner gold accent border
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3;
      ctx.strokeRect(58, 58, width - 116, height - 116);

      // Corner ornaments
      const drawCorner = (cx, cy) => {
        ctx.fillStyle = '#d97706';
        ctx.beginPath();
        ctx.arc(cx, cy, 8, 0, Math.PI * 2);
        ctx.fill();
      };
      drawCorner(58, 58);
      drawCorner(width - 58, 58);
      drawCorner(58, height - 58);
      drawCorner(width - 58, height - 58);

      // Organization badge
      ctx.fillStyle = '#312e81';
      ctx.font = 'bold 46px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(orgName, width / 2, 165);

      ctx.fillStyle = '#d97706';
      ctx.fillRect(width / 2 - 120, 188, 240, 4);

      ctx.fillStyle = '#64748b';
      ctx.font = '600 18px Arial, sans-serif';
      ctx.fillText('ONLINE LEARNING & MOCK TEST ASSESSMENT', width / 2, 224);

      // Certificate heading
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 62px Georgia, serif';
      ctx.fillText(certHeading, width / 2, 330);

      ctx.fillStyle = '#475569';
      ctx.font = 'italic 26px Georgia, serif';
      ctx.fillText('This certificate is proudly presented to', width / 2, 405);

      // Student name
      ctx.fillStyle = '#312e81';
      ctx.font = 'bold 66px Georgia, serif';
      drawWrappedText(ctx, certificate.studentName, width / 2, 495, 1180, 74);

      // Underline beneath name
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(width / 2 - 360, 526);
      ctx.lineTo(width / 2 + 360, 526);
      ctx.stroke();

      // Body copy
      ctx.fillStyle = '#334155';
      ctx.font = '26px Arial, sans-serif';
      const bodyText = isAchievement
        ? `for successfully completing the chapter mock test "${certificate.chapterTitle}" under the course "${certificate.courseTitle}" with outstanding dedication.`
        : `for actively participating in the chapter mock test "${certificate.chapterTitle}" under the course "${certificate.courseTitle}".`;
      drawWrappedText(ctx, bodyText, width / 2, 595, 1120, 40);

      // Metrics cards
      const metrics = [
        { label: 'BEST SCORE', value: `${certificate.bestScore}% (${certificate.correctAnswers}/${certificate.totalQuestions})` },
        { label: 'CLASS RANK', value: certificate.rank ? `#${certificate.rank} of ${certificate.totalParticipants}` : '—' },
        { label: 'ATTEMPTS', value: `${certificate.attemptsCount}` },
      ];
      const boxW = 300;
      const boxH = 110;
      const gap = 40;
      const startX = (width - (boxW * 3 + gap * 2)) / 2;
      const boxY = 710;

      metrics.forEach((m, i) => {
        const x = startX + i * (boxW + gap);
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, boxY, boxW, boxH, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 16px Arial, sans-serif';
        ctx.fillText(m.label, x + boxW / 2, boxY + 38);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 30px Arial, sans-serif';
        ctx.fillText(m.value, x + boxW / 2, boxY + 80);
      });

      // Signature / Footer row
      const sigY = 955;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;

      // Left: Date
      ctx.beginPath();
      ctx.moveTo(180, sigY);
      ctx.lineTo(480, sigY);
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillText(formattedDate, 330, sigY - 14);
      ctx.fillStyle = '#64748b';
      ctx.font = '18px Arial, sans-serif';
      ctx.fillText('Date Issued', 330, sigY + 28);

      // Center: Seal
      ctx.beginPath();
      ctx.arc(width / 2, sigY - 10, 56, 0, Math.PI * 2);
      ctx.fillStyle = '#312e81';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(width / 2, sigY - 10, 46, 0, Math.PI * 2);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.fillText('VERIFIED', width / 2, sigY - 14);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px Arial, sans-serif';
      ctx.fillText('CERTIFICATE', width / 2, sigY + 6);

      // Right: Organization signature
      ctx.strokeStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(width - 480, sigY);
      ctx.lineTo(width - 180, sigY);
      ctx.stroke();
      ctx.fillStyle = '#312e81';
      ctx.font = 'italic bold 26px Georgia, serif';
      ctx.fillText(orgName, width - 330, sigY - 14);
      ctx.fillStyle = '#64748b';
      ctx.font = '18px Arial, sans-serif';
      ctx.fillText('Authorized Organization', width - 330, sigY + 28);

      // Certificate ID
      ctx.fillStyle = '#94a3b8';
      ctx.font = '16px monospace';
      ctx.fillText(`Certificate ID: ${certificate.certificateId}`, width / 2, height - 78);

      const link = document.createElement('a');
      link.download = `${orgName}-certificate-${certificate.certificateId}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('Certificate download failed:', err);
      alert('Could not download certificate. Please try Print / Save PDF instead.');
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    const printWin = window.open('', '_blank', 'noopener,noreferrer');
    if (!printWin) {
      alert('Please allow pop-ups to print or save your certificate as PDF.');
      return;
    }

    const doc = printWin.document;
    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(orgName)} - ${escapeHtml(certHeading)}</title>
  <style>
    @page { size: landscape; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, sans-serif; background: #fff; color: #0f172a; }
    .sheet { border: 10px solid #312e81; padding: 10px; }
    .inner { border: 2px solid #d97706; padding: 36px 40px; text-align: center; background: #fffdf9; }
    .org { font-family: Georgia, serif; font-size: 32px; font-weight: bold; color: #312e81; margin: 0; }
    .line { width: 160px; height: 3px; background: #d97706; margin: 10px auto 8px; }
    .sub { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #64748b; margin-bottom: 24px; }
    h1 { font-family: Georgia, serif; font-size: 40px; margin: 0 0 12px; color: #0f172a; }
    .presented { font-family: Georgia, serif; font-style: italic; font-size: 18px; color: #475569; margin: 12px 0; }
    .name { font-family: Georgia, serif; font-size: 42px; font-weight: bold; color: #312e81; border-bottom: 1px solid #cbd5e1; display: inline-block; padding: 4px 36px 8px; margin-bottom: 18px; }
    .body { max-width: 680px; margin: 0 auto 28px; font-size: 16px; line-height: 1.6; color: #334155; }
    .metrics { display: flex; justify-content: center; gap: 20px; margin-bottom: 36px; }
    .box { border: 1px solid #cbd5e1; border-radius: 10px; background: #f8fafc; padding: 14px 24px; min-width: 170px; }
    .box .lbl { font-size: 10px; font-weight: bold; letter-spacing: 1px; color: #64748b; }
    .box .val { font-size: 20px; font-weight: bold; margin-top: 6px; color: #0f172a; }
    .footer { display: flex; justify-content: space-between; align-items: flex-end; max-width: 760px; margin: 0 auto; }
    .sig { width: 220px; border-top: 1px solid #94a3b8; padding-top: 8px; }
    .sig strong { display: block; font-size: 15px; margin-bottom: 4px; color: #312e81; }
    .sig span { font-size: 11px; color: #64748b; }
    .cert-id { margin-top: 24px; font-family: monospace; font-size: 11px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="inner">
      <p class="org">${escapeHtml(orgName)}</p>
      <div class="line"></div>
      <p class="sub">Online Learning &amp; Mock Test Assessment</p>
      <h1>${escapeHtml(certHeading)}</h1>
      <p class="presented">This certificate is proudly presented to</p>
      <div class="name">${escapeHtml(certificate.studentName)}</div>
      <p class="body">
        ${isAchievement ? 'For successfully completing' : 'For actively participating in'} the chapter mock test
        <strong>&ldquo;${escapeHtml(certificate.chapterTitle)}&rdquo;</strong> under the course
        <strong>&ldquo;${escapeHtml(certificate.courseTitle)}&rdquo;</strong>.
      </p>
      <div class="metrics">
        <div class="box"><div class="lbl">BEST SCORE</div><div class="val">${escapeHtml(certificate.bestScore)}% (${escapeHtml(certificate.correctAnswers)}/${escapeHtml(certificate.totalQuestions)})</div></div>
        <div class="box"><div class="lbl">CLASS RANK</div><div class="val">${certificate.rank ? `#${escapeHtml(certificate.rank)} of ${escapeHtml(certificate.totalParticipants)}` : '—'}</div></div>
        <div class="box"><div class="lbl">ATTEMPTS</div><div class="val">${escapeHtml(certificate.attemptsCount)}</div></div>
      </div>
      <div class="footer">
        <div class="sig"><strong>${escapeHtml(formattedDate)}</strong><span>Date Issued</span></div>
        <div class="sig"><strong>${escapeHtml(orgName)}</strong><span>Authorized Organization</span></div>
      </div>
      <p class="cert-id">Certificate ID: ${escapeHtml(certificate.certificateId)}</p>
    </div>
  </div>
</body>
</html>`);
    doc.close();
    printWin.focus();
    printWin.print();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[94vh] overflow-y-auto shadow-2xl">
        {/* Modal Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-4 py-3 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Award className="w-5 h-5 text-amber-500 flex-shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
              Your Certificate
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close certificate"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Certificate Preview */}
        <div className="p-3 sm:p-6">
          <div className="border-[6px] sm:border-[10px] border-indigo-950 p-1.5 sm:p-2.5 bg-white shadow-lg">
            <div className="border-2 border-amber-500 bg-[#fffdf9] px-4 py-7 sm:px-10 sm:py-10 text-center">
              <p className="font-serif text-xl sm:text-3xl font-bold text-indigo-950 tracking-wide">
                {orgName}
              </p>
              <div className="w-28 sm:w-40 h-0.5 bg-amber-500 mx-auto my-2" />
              <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Online Learning &amp; Mock Test Assessment
              </p>

              <h3 className="font-serif text-2xl sm:text-4xl font-bold text-slate-900 mt-5 sm:mt-7 leading-tight">
                {certHeading}
              </h3>

              <p className="font-serif italic text-sm sm:text-base text-slate-500 mt-3 sm:mt-4">
                This certificate is proudly presented to
              </p>

              <p className="font-serif text-2xl sm:text-4xl font-bold text-indigo-900 border-b border-slate-300 inline-block px-4 sm:px-10 pb-1.5 mt-2 break-words max-w-full">
                {certificate.studentName}
              </p>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xl mx-auto mt-4">
                {isAchievement
                  ? 'For successfully completing'
                  : 'For actively participating in'}{' '}
                the chapter mock test{' '}
                <strong className="text-slate-900">&ldquo;{certificate.chapterTitle}&rdquo;</strong>{' '}
                under the course{' '}
                <strong className="text-slate-900">&ldquo;{certificate.courseTitle}&rdquo;</strong>.
              </p>

              {/* Score / Rank / Attempts */}
              <div className="grid grid-cols-3 gap-2 sm:gap-4 max-w-lg mx-auto mt-6">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 sm:p-3">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Best Score
                  </p>
                  <p className="text-sm sm:text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                    {certificate.bestScore}%
                  </p>
                  <p className="text-[10px] text-slate-500 tabular-nums">
                    {certificate.correctAnswers}/{certificate.totalQuestions}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 sm:p-3">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Class Rank
                  </p>
                  <p className="text-sm sm:text-lg font-extrabold text-indigo-700 tabular-nums mt-0.5">
                    {certificate.rank ? `#${certificate.rank}` : '—'}
                  </p>
                  <p className="text-[10px] text-slate-500">
                    of {certificate.totalParticipants}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 sm:p-3">
                  <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Attempts
                  </p>
                  <p className="text-sm sm:text-lg font-extrabold text-slate-900 tabular-nums mt-0.5">
                    {certificate.attemptsCount}
                  </p>
                  <p className="text-[10px] text-slate-500">recorded</p>
                </div>
              </div>

              {/* Signatures */}
              <div className="mt-7 sm:mt-9 grid grid-cols-2 gap-4 sm:gap-10 max-w-md mx-auto items-end">
                <div className="border-t border-slate-300 pt-2">
                  <p className="text-xs sm:text-sm font-bold text-slate-900">{formattedDate}</p>
                  <p className="text-[10px] sm:text-[11px] text-slate-500">Date Issued</p>
                </div>
                <div className="border-t border-slate-300 pt-2">
                  <p className="font-serif italic font-bold text-sm sm:text-base text-indigo-900">
                    {orgName}
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-slate-500">Organization</p>
                </div>
              </div>

              <p className="mt-5 inline-flex items-center gap-1 text-[10px] font-mono text-slate-400">
                <ShieldCheck className="w-3 h-3 text-emerald-500" />
                ID: {certificate.certificateId}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleDownloadPNG}
              disabled={downloading}
              className="flex-1 min-h-[48px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition"
            >
              <Download className="w-4 h-4" />
              {downloading ? 'Preparing PNG...' : 'Download Certificate (PNG)'}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 min-h-[48px] px-5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:scale-[0.98] text-slate-700 text-sm font-semibold flex items-center justify-center gap-2 transition"
            >
              <Printer className="w-4 h-4" />
              Print / Save as PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CertificateModal;

