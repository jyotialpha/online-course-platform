import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Download, Printer, X } from 'lucide-react';

const LOGO_URL = '/linnetclasses-logo.jpg';
const ORG_ADDRESS = 'Bhubaneswar, Odisha';
const DIRECTOR_NAME = 'MANAS KUMAR SANKHUA';
const DIRECTOR_TITLE = 'Director';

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

const loadImage = (src) =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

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

  const isAchievement =
    certificate.certificateType === 'achievement' || certificate.bestScore >= 60;
  const certSubtitle = isAchievement ? 'OF ACHIEVEMENT' : 'OF PARTICIPATION';
  const formattedDate = formatCertDate(certificate.issuedAt);
  const scoreDisplay = `${certificate.bestScore}%`;
  const rankDisplay = certificate.rank ? `#${certificate.rank}` : '—';

  const handleDownloadPNG = async () => {
    setDownloading(true);
    try {
      // Exact A4 landscape ratio (297 x 210 mm) at high resolution
      const W = 2100;
      const H = 1485;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      // Base warm white background
      ctx.fillStyle = '#fffdf8';
      ctx.fillRect(0, 0, W, H);

      // Subtle ivory radial wash
      const bgGrad = ctx.createRadialGradient(W / 2, H / 2, 120, W / 2, H / 2, 1150);
      bgGrad.addColorStop(0, '#ffffff');
      bgGrad.addColorStop(1, '#f4f6fb');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Top-left geometric navy & orange ribbon
      ctx.fillStyle = '#062a56';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(460, 0);
      ctx.lineTo(0, 340);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f58216';
      ctx.beginPath();
      ctx.moveTo(0, 340);
      ctx.lineTo(460, 0);
      ctx.lineTo(525, 0);
      ctx.lineTo(0, 390);
      ctx.closePath();
      ctx.fill();

      // Bottom-right geometric navy & orange ribbon
      ctx.fillStyle = '#062a56';
      ctx.beginPath();
      ctx.moveTo(W, H);
      ctx.lineTo(W - 460, H);
      ctx.lineTo(W, H - 340);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f58216';
      ctx.beginPath();
      ctx.moveTo(W, H - 340);
      ctx.lineTo(W - 460, H);
      ctx.lineTo(W - 525, H);
      ctx.lineTo(W, H - 390);
      ctx.closePath();
      ctx.fill();

      // Top-right subtle gold accent corner
      ctx.fillStyle = 'rgba(245, 130, 22, 0.12)';
      ctx.beginPath();
      ctx.moveTo(W, 0);
      ctx.lineTo(W - 260, 0);
      ctx.lineTo(W, 190);
      ctx.closePath();
      ctx.fill();

      // Bottom-left subtle navy accent corner
      ctx.fillStyle = 'rgba(6, 42, 86, 0.08)';
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(260, H);
      ctx.lineTo(0, H - 190);
      ctx.closePath();
      ctx.fill();

      // Outer navy double border
      ctx.strokeStyle = '#062a56';
      ctx.lineWidth = 6;
      ctx.strokeRect(56, 56, W - 112, H - 112);

      // Inner gold/orange border
      ctx.strokeStyle = '#f58216';
      ctx.lineWidth = 3;
      ctx.strokeRect(72, 72, W - 144, H - 144);

      // Inner crisp white content plate
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.fillRect(88, 88, W - 176, H - 176);

      // Load and draw Linnet Classes logo centered at top
      const logoImg = await loadImage(LOGO_URL);
      if (logoImg) {
        const logoH = 195;
        const logoW = (logoImg.width / logoImg.height) * logoH;
        ctx.drawImage(logoImg, (W - logoW) / 2, 118, logoW, logoH);
      } else {
        ctx.fillStyle = '#062a56';
        ctx.font = 'bold 58px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('Linnet Classes', W / 2, 230);
      }

      // Address pill beneath logo
      ctx.textAlign = 'center';
      ctx.fillStyle = '#475569';
      ctx.font = '600 24px Arial, sans-serif';
      ctx.fillText(ORG_ADDRESS.toUpperCase(), W / 2, 355);

      // Divider line
      ctx.fillStyle = '#f58216';
      ctx.fillRect(W / 2 - 220, 380, 440, 4);

      // CERTIFICATE heading
      ctx.fillStyle = '#062a56';
      ctx.font = 'bold 88px Georgia, serif';
      ctx.fillText('CERTIFICATE', W / 2, 485);

      // OF ACHIEVEMENT / PARTICIPATION
      ctx.fillStyle = '#d97706';
      ctx.font = 'bold 30px Arial, sans-serif';
      ctx.fillText(certSubtitle, W / 2, 535);

      // Presented to
      ctx.fillStyle = '#475569';
      ctx.font = 'italic 30px Georgia, serif';
      ctx.fillText('This certificate is proudly presented to', W / 2, 608);

      // Student Name
      ctx.fillStyle = '#062a56';
      ctx.font = 'bold 78px Georgia, serif';
      drawWrappedText(ctx, certificate.studentName, W / 2, 712, 1500, 84);

      // Gold underline beneath student name
      ctx.strokeStyle = '#f58216';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 420, 742);
      ctx.lineTo(W / 2 + 420, 742);
      ctx.stroke();

      // Optional Class
      let descY = 815;
      if (certificate.studentClass) {
        ctx.fillStyle = '#062a56';
        ctx.font = 'bold 30px Arial, sans-serif';
        ctx.fillText(certificate.studentClass, W / 2, 792);
        descY = 852;
      }

      // Description
      ctx.fillStyle = '#334155';
      ctx.font = '30px Arial, sans-serif';
      const bodyText = isAchievement
        ? `for successfully completing the mock test "${certificate.chapterTitle}" under the course "${certificate.courseTitle}".`
        : `for actively participating in the mock test "${certificate.chapterTitle}" under the course "${certificate.courseTitle}".`;
      drawWrappedText(ctx, bodyText, W / 2, descY, 1460, 44);

      // Only 2 clean metric boxes: SCORE and RANK
      const metrics = [
        { label: 'SCORE', value: scoreDisplay, accent: '#062a56' },
        { label: 'RANK', value: rankDisplay, accent: '#d97706' },
      ];
      const boxW = 300;
      const boxH = 122;
      const gap = 56;
      const startX = (W - (boxW * 2 + gap)) / 2;
      const boxY = 948;

      metrics.forEach((m, i) => {
        const x = startX + i * (boxW + gap);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = i === 0 ? '#062a56' : '#f58216';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(x, boxY, boxW, boxH, 14);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 20px Arial, sans-serif';
        ctx.fillText(m.label, x + boxW / 2, boxY + 42);

        ctx.fillStyle = m.accent;
        ctx.font = 'bold 46px Georgia, serif';
        ctx.fillText(m.value, x + boxW / 2, boxY + 98);
      });

      // Signature & Seal Row
      const sigY = 1255;

      // Left: Date Issued
      ctx.strokeStyle = '#062a56';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(230, sigY);
      ctx.lineTo(630, sigY);
      ctx.stroke();

      ctx.fillStyle = '#062a56';
      ctx.font = 'bold 28px Arial, sans-serif';
      ctx.fillText(formattedDate, 430, sigY - 18);

      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillText('Date Issued', 430, sigY + 34);

      // Center: Authentic Gold & Navy Seal
      const sealX = W / 2;
      const sealY = sigY - 18;
      // Ribbon tails
      ctx.fillStyle = '#062a56';
      ctx.beginPath();
      ctx.moveTo(sealX - 36, sealY + 40);
      ctx.lineTo(sealX - 66, sealY + 130);
      ctx.lineTo(sealX - 28, sealY + 108);
      ctx.lineTo(sealX - 2, sealY + 130);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#f58216';
      ctx.beginPath();
      ctx.moveTo(sealX + 36, sealY + 40);
      ctx.lineTo(sealX + 66, sealY + 130);
      ctx.lineTo(sealX + 28, sealY + 108);
      ctx.lineTo(sealX + 2, sealY + 130);
      ctx.closePath();
      ctx.fill();

      // Seal outer ring
      ctx.beginPath();
      ctx.arc(sealX, sealY, 72, 0, Math.PI * 2);
      ctx.fillStyle = '#062a56';
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#f58216';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(sealX, sealY, 56, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fbbf24';
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText('VERIFIED', sealX, sealY - 6);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px Arial, sans-serif';
      ctx.fillText('EXCELLENCE', sealX, sealY + 18);

      // Right: Director Signature
      ctx.strokeStyle = '#062a56';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W - 630, sigY);
      ctx.lineTo(W - 230, sigY);
      ctx.stroke();

      ctx.fillStyle = '#062a56';
      ctx.font = 'italic bold 28px Georgia, serif';
      ctx.fillText('Manas Kumar Sankhua', W - 430, sigY - 18);

      ctx.fillStyle = '#062a56';
      ctx.font = 'bold 22px Arial, sans-serif';
      ctx.fillText(DIRECTOR_NAME, W - 430, sigY + 34);

      ctx.fillStyle = '#d97706';
      ctx.font = 'bold 20px Arial, sans-serif';
      ctx.fillText(DIRECTOR_TITLE, W - 430, sigY + 62);

      // Certificate ID at bottom
      ctx.fillStyle = '#64748b';
      ctx.font = '600 18px monospace';
      ctx.fillText(`Certificate ID: ${certificate.certificateId}`, W / 2, H - 102);

      const link = document.createElement('a');
      link.download = `LinnetClasses-Certificate-${certificate.certificateId}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('Certificate download failed:', err);
      alert('Could not download certificate. Please try Print / Save as PDF instead.');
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

    const absLogoUrl = `${window.location.origin}${LOGO_URL}`;
    const doc = printWin.document;
    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Linnet Classes - Certificate</title>
  <style>
    @page { size: A4 landscape; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { margin: 0; padding: 0; width: 297mm; height: 210mm; background: #fffdf8; font-family: Arial, sans-serif; color: #0f172a; }
    .page { position: relative; width: 297mm; height: 210mm; overflow: hidden; background: radial-gradient(circle at 50% 50%, #ffffff 0%, #f4f6fb 100%); }
    .ribbon-tl-navy { position: absolute; top: 0; left: 0; width: 0; height: 0; border-top: 48mm solid #062a56; border-right: 65mm solid transparent; z-index: 1; }
    .ribbon-tl-orange { position: absolute; top: 0; left: 0; width: 0; height: 0; border-top: 56mm solid #f58216; border-right: 76mm solid transparent; z-index: 0; }
    .ribbon-br-navy { position: absolute; bottom: 0; right: 0; width: 0; height: 0; border-bottom: 48mm solid #062a56; border-left: 65mm solid transparent; z-index: 1; }
    .ribbon-br-orange { position: absolute; bottom: 0; right: 0; width: 0; height: 0; border-bottom: 56mm solid #f58216; border-left: 76mm solid transparent; z-index: 0; }
    .frame-outer { position: relative; z-index: 2; margin: 8mm; height: calc(210mm - 16mm); border: 2px solid #062a56; padding: 2.5mm; }
    .frame-inner { height: 100%; border: 1.5px solid #f58216; background: rgba(255,255,255,0.88); padding: 8mm 18mm 7mm; text-align: center; display: flex; flex-direction: column; justify-content: space-between; }
    .logo { height: 25mm; width: auto; object-fit: contain; display: block; margin: 0 auto; }
    .address { font-size: 9pt; font-weight: 700; letter-spacing: 2.2px; text-transform: uppercase; color: #475569; margin: 2mm 0 2mm; }
    .bar { width: 58mm; height: 1.2mm; background: #f58216; margin: 0 auto 3mm; }
    h1 { font-family: Georgia, serif; font-size: 30pt; letter-spacing: 4px; margin: 0; color: #062a56; }
    .subtitle { font-size: 11pt; font-weight: 700; letter-spacing: 4px; color: #d97706; margin: 1.5mm 0 3.5mm; }
    .presented { font-family: Georgia, serif; font-style: italic; font-size: 12pt; color: #475569; margin: 0; }
    .name { font-family: Georgia, serif; font-size: 28pt; font-weight: 700; color: #062a56; border-bottom: 1.8px solid #f58216; display: inline-block; padding: 1mm 16mm 2mm; margin: 1.5mm 0; }
    .cls { font-size: 11pt; font-weight: 700; color: #062a56; margin: 1mm 0 2mm; }
    .body { max-width: 210mm; margin: 2mm auto 0; font-size: 11.5pt; line-height: 1.5; color: #334155; }
    .metrics { display: flex; justify-content: center; gap: 10mm; margin: 4mm 0 2mm; }
    .box { min-width: 44mm; border: 1.5px solid #062a56; border-radius: 3mm; background: #fff; padding: 3mm 6mm; }
    .box.rank { border-color: #f58216; }
    .box .lbl { font-size: 8pt; font-weight: 700; letter-spacing: 1.5px; color: #64748b; }
    .box .val { font-family: Georgia, serif; font-size: 18pt; font-weight: 700; color: #062a56; margin-top: 1mm; }
    .box.rank .val { color: #d97706; }
    .footer { display: flex; align-items: flex-end; justify-content: space-between; padding: 0 12mm; margin-top: 2mm; }
    .sig { width: 62mm; border-top: 1.2px solid #062a56; padding-top: 2mm; text-align: center; }
    .sig .script { font-family: Georgia, serif; font-style: italic; font-weight: 700; font-size: 11pt; color: #062a56; margin-bottom: 2.5mm; }
    .sig .title-main { font-size: 9pt; font-weight: 700; color: #062a56; margin: 0; }
    .sig .title-sub { font-size: 8.5pt; font-weight: 700; color: #d97706; margin: 0.5mm 0 0; }
    .sig .date-val { font-size: 11pt; font-weight: 700; color: #062a56; margin-bottom: 2.5mm; }
    .sig .date-lbl { font-size: 8.5pt; font-weight: 700; color: #64748b; margin: 0; }
    .seal { width: 22mm; height: 22mm; border-radius: 50%; background: #062a56; border: 2px solid #f58216; color: #fbbf24; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 6.5pt; font-weight: 700; letter-spacing: 0.6px; margin: 0 auto; }
    .seal span { color: #fff; font-size: 5.5pt; margin-top: 0.5mm; }
    .cert-id { font-family: monospace; font-size: 7.5pt; color: #64748b; margin: 2mm 0 0; }
  </style>
</head>
<body>
  <div class="page">
    <div class="ribbon-tl-orange"></div>
    <div class="ribbon-tl-navy"></div>
    <div class="ribbon-br-orange"></div>
    <div class="ribbon-br-navy"></div>
    <div class="frame-outer">
      <div class="frame-inner">
        <div>
          <img src="${escapeHtml(absLogoUrl)}" alt="Linnet Classes" class="logo" />
          <p class="address">${escapeHtml(ORG_ADDRESS)}</p>
          <div class="bar"></div>
          <h1>CERTIFICATE</h1>
          <p class="subtitle">${escapeHtml(certSubtitle)}</p>
          <p class="presented">This certificate is proudly presented to</p>
          <div class="name">${escapeHtml(certificate.studentName)}</div>
          ${certificate.studentClass ? `<p class="cls">${escapeHtml(certificate.studentClass)}</p>` : ''}
          <p class="body">
            ${isAchievement ? 'For successfully completing' : 'For actively participating in'} the mock test
            <strong>&ldquo;${escapeHtml(certificate.chapterTitle)}&rdquo;</strong> under the course
            <strong>&ldquo;${escapeHtml(certificate.courseTitle)}&rdquo;</strong>.
          </p>
        </div>

        <div class="metrics">
          <div class="box">
            <div class="lbl">SCORE</div>
            <div class="val">${escapeHtml(scoreDisplay)}</div>
          </div>
          <div class="box rank">
            <div class="lbl">RANK</div>
            <div class="val">${escapeHtml(rankDisplay)}</div>
          </div>
        </div>

        <div>
          <div class="footer">
            <div class="sig">
              <div class="date-val">${escapeHtml(formattedDate)}</div>
              <p class="date-lbl">Date Issued</p>
            </div>
            <div class="seal">VERIFIED<span>EXCELLENCE</span></div>
            <div class="sig">
              <div class="script">Manas Kumar Sankhua</div>
              <p class="title-main">${escapeHtml(DIRECTOR_NAME)}</p>
              <p class="title-sub">${escapeHtml(DIRECTOR_TITLE)}</p>
            </div>
          </div>
          <p class="cert-id">Certificate ID: ${escapeHtml(certificate.certificateId)}</p>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`);
    doc.close();
    printWin.focus();
    setTimeout(() => printWin.print(), 350);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[95vh] overflow-y-auto shadow-2xl">
        {/* Modal Header */}
        <div className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Award className="w-5 h-5 text-amber-500 flex-shrink-0" />
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
              Linnet Classes Certificate (A4 Landscape)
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

        {/* A4 Landscape Rectangle Preview */}
        <div className="p-3 sm:p-6 bg-slate-100">
          <div className="relative w-full aspect-[297/210] max-w-[920px] mx-auto overflow-hidden shadow-2xl bg-[#fffdf8]">
            {/* Top-left diagonal Navy & Orange ribbons */}
            <div
              className="absolute top-0 left-0 w-[26%] h-[27%] bg-[#f58216]"
              style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }}
              aria-hidden="true"
            />
            <div
              className="absolute top-0 left-0 w-[22.5%] h-[23.5%] bg-[#062a56]"
              style={{ clipPath: 'polygon(0 0, 100% 0, 0 100%)' }}
              aria-hidden="true"
            />

            {/* Bottom-right diagonal Navy & Orange ribbons */}
            <div
              className="absolute bottom-0 right-0 w-[26%] h-[27%] bg-[#f58216]"
              style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }}
              aria-hidden="true"
            />
            <div
              className="absolute bottom-0 right-0 w-[22.5%] h-[23.5%] bg-[#062a56]"
              style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 100%)' }}
              aria-hidden="true"
            />

            {/* Outer & inner double frame */}
            <div className="relative z-10 h-full p-[2.6%]">
              <div className="h-full border-2 border-[#062a56] p-[0.9%]">
                <div className="h-full border border-[#f58216] bg-white/88 px-[5%] py-[3.2%] flex flex-col justify-between text-center">
                  {/* Top: Logo & Address */}
                  <div>
                    <img
                      src={LOGO_URL}
                      alt="Linnet Classes"
                      className="h-9 sm:h-16 md:h-20 w-auto mx-auto object-contain"
                    />
                    <p className="text-[7px] sm:text-[10px] md:text-xs font-bold uppercase tracking-[0.2em] text-slate-600 mt-1">
                      {ORG_ADDRESS}
                    </p>
                    <div className="w-16 sm:w-32 h-[2px] sm:h-[3px] bg-[#f58216] mx-auto mt-1 sm:mt-1.5" />

                    <h3 className="font-serif text-lg sm:text-3xl md:text-[2.6rem] font-bold tracking-[0.12em] text-[#062a56] leading-tight mt-1.5 sm:mt-3">
                      CERTIFICATE
                    </h3>
                    <p className="text-[7px] sm:text-xs font-bold tracking-[0.25em] text-[#d97706] mt-0.5">
                      {certSubtitle}
                    </p>
                  </div>

                  {/* Middle: Student Name, Description & 2 Boxes (Score + Rank) */}
                  <div className="my-1 sm:my-2">
                    <p className="font-serif italic text-[8px] sm:text-xs md:text-sm text-slate-500">
                      This certificate is proudly presented to
                    </p>
                    <p className="font-serif text-base sm:text-3xl md:text-4xl font-bold text-[#062a56] border-b sm:border-b-2 border-[#f58216] inline-block px-3 sm:px-10 pb-0.5 sm:pb-1 mt-0.5 max-w-[92%] truncate">
                      {certificate.studentName}
                    </p>
                    {certificate.studentClass && (
                      <p className="text-[8px] sm:text-xs font-bold text-[#062a56] mt-0.5 sm:mt-1">
                        {certificate.studentClass}
                      </p>
                    )}

                    <p className="text-[7px] sm:text-xs md:text-sm text-slate-600 leading-snug sm:leading-relaxed max-w-xl mx-auto mt-1 sm:mt-2 line-clamp-2">
                      {isAchievement
                        ? 'For successfully completing'
                        : 'For actively participating in'}{' '}
                      the mock test{' '}
                      <strong className="text-slate-900">&ldquo;{certificate.chapterTitle}&rdquo;</strong>{' '}
                      under the course{' '}
                      <strong className="text-slate-900">&ldquo;{certificate.courseTitle}&rdquo;</strong>.
                    </p>

                    {/* SCORE and RANK ONLY (no Attempts, no "of N") */}
                    <div className="flex items-center justify-center gap-3 sm:gap-6 mt-2 sm:mt-4">
                      <div className="min-w-[64px] sm:min-w-[125px] rounded-lg border sm:border-2 border-[#062a56] bg-white px-2.5 py-1 sm:px-5 sm:py-2">
                        <p className="text-[6px] sm:text-[9px] font-bold uppercase tracking-widest text-slate-500">
                          Score
                        </p>
                        <p className="font-serif text-xs sm:text-xl md:text-2xl font-bold text-[#062a56] tabular-nums leading-tight">
                          {scoreDisplay}
                        </p>
                      </div>

                      <div className="min-w-[64px] sm:min-w-[125px] rounded-lg border sm:border-2 border-[#f58216] bg-white px-2.5 py-1 sm:px-5 sm:py-2">
                        <p className="text-[6px] sm:text-[9px] font-bold uppercase tracking-widest text-slate-500">
                          Rank
                        </p>
                        <p className="font-serif text-xs sm:text-xl md:text-2xl font-bold text-[#d97706] tabular-nums leading-tight">
                          {rankDisplay}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Bottom: Date | Seal | Director (MANAS KUMAR SANKHUA) */}
                  <div>
                    <div className="grid grid-cols-3 items-end gap-2 sm:gap-6 px-2 sm:px-8">
                      <div className="border-t border-[#062a56] pt-1 text-center">
                        <p className="text-[7px] sm:text-xs font-bold text-[#062a56] truncate">
                          {formattedDate}
                        </p>
                        <p className="text-[6px] sm:text-[10px] font-semibold text-slate-500">
                          Date Issued
                        </p>
                      </div>

                      <div className="flex justify-center">
                        <div className="w-9 h-9 sm:w-14 sm:h-14 md:w-16 md:h-16 rounded-full bg-[#062a56] border-2 sm:border-[3px] border-[#f58216] flex flex-col items-center justify-center shadow">
                          <span className="text-[5px] sm:text-[7px] font-bold tracking-wider text-amber-300 leading-none">
                            VERIFIED
                          </span>
                          <span className="text-[4.5px] sm:text-[6px] font-bold tracking-wider text-white mt-0.5 leading-none">
                            EXCELLENCE
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-[#062a56] pt-1 text-center">
                        <p className="font-serif italic text-[7px] sm:text-xs font-bold text-[#062a56] truncate">
                          Manas Kumar Sankhua
                        </p>
                        <p className="text-[6px] sm:text-[9px] font-extrabold text-[#062a56] leading-tight">
                          {DIRECTOR_NAME}
                        </p>
                        <p className="text-[6px] sm:text-[9px] font-bold text-[#d97706] leading-tight">
                          {DIRECTOR_TITLE}
                        </p>
                      </div>
                    </div>

                    <p className="text-[5.5px] sm:text-[9px] font-mono text-slate-400 mt-1 sm:mt-2">
                      Certificate ID: {certificate.certificateId}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-4 sm:mt-5 flex flex-col sm:flex-row gap-2.5 max-w-[920px] mx-auto">
            <button
              type="button"
              onClick={handleDownloadPNG}
              disabled={downloading}
              className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#062a56] hover:bg-[#0a3c78] active:scale-[0.98] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition"
            >
              <Download className="w-4 h-4" />
              {downloading ? 'Preparing A4 Certificate...' : 'Download Certificate (PNG)'}
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#f58216] hover:bg-[#e0730e] active:scale-[0.98] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition"
            >
              <Printer className="w-4 h-4" />
              Print / Save A4 PDF
            </button>
          </div>

          <p className="mt-3 text-center text-xs text-slate-500">
            Wrong name or class?{' '}
            <Link
              to="/student/profile"
              onClick={onClose}
              className="font-semibold text-indigo-600 hover:text-indigo-700 underline underline-offset-2"
            >
              Update it in My Profile
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default CertificateModal;
