import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Award, Download, Printer, Trophy, X } from 'lucide-react';
import { printHtml } from '../../utils/printHtml';

const LOGO_URL = '/linnetclasses-logo.jpg';
const ORG_ADDRESS = 'BHUBANESWAR, ODISHA';
const DIRECTOR_NAME = 'MANAS KUMAR SANKHUA';
const DIRECTOR_SIGNATURE = 'Manas Kumar Sankhua';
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

/* ---------- Shared SVG Artwork for Preview & Print ---------- */
const ScallopedSeal = ({ className = 'w-16 h-20' }) => {
  const points = [];
  const spikes = 24;
  const cx = 60;
  const cy = 54;
  const outerR = 46;
  const innerR = 40;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    points.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return (
    <svg viewBox="0 0 120 132" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="certGoldSeal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f5d47a" />
          <stop offset="40%" stopColor="#c8942e" />
          <stop offset="70%" stopColor="#f1cc6b" />
          <stop offset="100%" stopColor="#9c6c19" />
        </linearGradient>
        <linearGradient id="certNavySeal" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#0b2d5b" />
          <stop offset="100%" stopColor="#041936" />
        </linearGradient>
      </defs>
      {/* Forked navy ribbon tails */}
      <polygon points="44,82 26,128 45,116 58,128 58,82" fill="url(#certNavySeal)" />
      <polygon points="76,82 94,128 75,116 62,128 62,82" fill="url(#certNavySeal)" />
      {/* Scalloped gold rosette */}
      <polygon points={points.join(' ')} fill="url(#certGoldSeal)" />
      {/* Inner gold bevel */}
      <circle cx={cx} cy={cy} r="36" fill="none" stroke="#8a5e14" strokeWidth="1" opacity="0.55" />
      {/* Navy center */}
      <circle cx={cx} cy={cy} r="33" fill="url(#certNavySeal)" stroke="#e6bc5a" strokeWidth="1.5" />
      {/* Top 3 stars */}
      <g fill="#f0cb6e">
        <circle cx="51" cy="30" r="1.4" />
        <circle cx="60" cy="27.5" r="2.1" />
        <circle cx="69" cy="30" r="1.4" />
      </g>
      {/* Subtle laurel wreath arcs */}
      <path
        d="M36 58 C34 45, 42 35, 50 32"
        fill="none"
        stroke="#dfb353"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="3 3"
      />
      <path
        d="M84 58 C86 45, 78 35, 70 32"
        fill="none"
        stroke="#dfb353"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="3 3"
      />
      <path
        d="M38 61 C42 74, 52 79, 60 79 C68 79, 78 74, 82 61"
        fill="none"
        stroke="#dfb353"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="3.2 2.8"
      />
      {/* Text */}
      <text
        x={cx}
        y={cy - 1}
        textAnchor="middle"
        fill="#f6da8a"
        fontSize="10.2"
        fontWeight="700"
        fontFamily="Inter, Arial, sans-serif"
        letterSpacing="0.8"
      >
        VERIFIED
      </text>
      <text
        x={cx}
        y={cy + 11.5}
        textAnchor="middle"
        fill="#f6da8a"
        fontSize="8.1"
        fontWeight="700"
        fontFamily="Inter, Arial, sans-serif"
        letterSpacing="0.6"
      >
        EXCELLENCE
      </text>
      {/* Bottom tiny star */}
      <circle cx="60" cy="76" r="1.6" fill="#f0cb6e" />
    </svg>
  );
};

/* ---------- Full SVG Background matching the uploaded template ---------- */
const drawCanvasBackground = (ctx, W, H) => {
  // Base pure crisp white
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Very subtle diagonal silver bands across background
  ctx.save();
  ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
  ctx.beginPath();
  ctx.moveTo(W * 0.42, 0);
  ctx.lineTo(W * 0.62, 0);
  ctx.lineTo(W, H * 0.45);
  ctx.lineTo(W, H * 0.72);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.18);
  ctx.lineTo(W * 0.22, 0);
  ctx.lineTo(W * 0.34, 0);
  ctx.lineTo(0, H * 0.44);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(226, 232, 240, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.65);
  ctx.lineTo(W * 0.18, H);
  ctx.lineTo(W * 0.04, H);
  ctx.lineTo(0, H * 0.88);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Delicate curved gold contour lines (top-left & right & bottom-left)
  ctx.save();
  ctx.strokeStyle = 'rgba(186, 145, 62, 0.22)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(W * 0.9 + i * 16, H * 0.12);
    ctx.bezierCurveTo(
      W * 0.78 + i * 14,
      H * 0.35,
      W * 0.95 + i * 10,
      H * 0.62,
      W * 0.82 + i * 18,
      H * 0.95
    );
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(186, 145, 62, 0.16)';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(0, H * 0.18 + i * 24);
    ctx.bezierCurveTo(W * 0.15, H * 0.05 + i * 22, W * 0.32, H * 0.22 + i * 18, W * 0.42, -20);
    ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(W * 0.08 + i * 22, H);
    ctx.bezierCurveTo(W * 0.18 + i * 20, H * 0.82, W * 0.38 + i * 18, H * 0.92, W * 0.56, H + 20);
    ctx.stroke();
  }
  ctx.restore();

  // Top-left gold swoosh gradient
  const goldGradTL = ctx.createLinearGradient(0, H * 0.26, W * 0.44, 0);
  goldGradTL.addColorStop(0, '#d8aa4c');
  goldGradTL.addColorStop(0.28, '#f6da8a');
  goldGradTL.addColorStop(0.55, '#b68322');
  goldGradTL.addColorStop(0.82, '#f0cb6e');
  goldGradTL.addColorStop(1, '#9c6c19');

  // Top-left shadow navy fold
  ctx.fillStyle = '#082752';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.41, 0);
  ctx.bezierCurveTo(W * 0.26, H * 0.08, W * 0.14, H * 0.16, 0, H * 0.24);
  ctx.closePath();
  ctx.fill();

  // Top-left gold ribbon stripe
  ctx.fillStyle = goldGradTL;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.205);
  ctx.bezierCurveTo(W * 0.14, H * 0.13, W * 0.26, H * 0.06, W * 0.39, 0);
  ctx.lineTo(W * 0.445, 0);
  ctx.bezierCurveTo(W * 0.28, H * 0.075, W * 0.15, H * 0.165, 0, H * 0.245);
  ctx.closePath();
  ctx.fill();

  // Top-left deepest navy inner curve
  const navyGradTL = ctx.createLinearGradient(0, 0, W * 0.32, H * 0.2);
  navyGradTL.addColorStop(0, '#041a38');
  navyGradTL.addColorStop(0.65, '#072a57');
  navyGradTL.addColorStop(1, '#0d3f7c');
  ctx.fillStyle = navyGradTL;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(W * 0.36, 0);
  ctx.bezierCurveTo(W * 0.22, H * 0.055, W * 0.12, H * 0.115, 0, H * 0.2);
  ctx.closePath();
  ctx.fill();

  // Secondary subtle translucent navy fold at top-left
  ctx.fillStyle = 'rgba(13, 63, 124, 0.38)';
  ctx.beginPath();
  ctx.moveTo(W * 0.12, 0);
  ctx.lineTo(W * 0.29, 0);
  ctx.bezierCurveTo(W * 0.21, H * 0.07, W * 0.14, H * 0.11, 0, H * 0.16);
  ctx.closePath();
  ctx.fill();

  // Bottom-right gold swoosh gradient
  const goldGradBR = ctx.createLinearGradient(W * 0.62, H, W, H * 0.85);
  goldGradBR.addColorStop(0, '#9c6c19');
  goldGradBR.addColorStop(0.3, '#f6da8a');
  goldGradBR.addColorStop(0.58, '#b68322');
  goldGradBR.addColorStop(0.84, '#f0cb6e');
  goldGradBR.addColorStop(1, '#d8aa4c');

  // Bottom-right outer navy fold (kept low so Director name & title stay 100% readable)
  ctx.fillStyle = '#082752';
  ctx.beginPath();
  ctx.moveTo(W, H);
  ctx.lineTo(W * 0.64, H);
  ctx.bezierCurveTo(W * 0.79, H * 0.96, W * 0.905, H * 0.92, W, H * 0.88);
  ctx.closePath();
  ctx.fill();

  // Bottom-right gold ribbon stripe
  ctx.fillStyle = goldGradBR;
  ctx.beginPath();
  ctx.moveTo(W, H * 0.9);
  ctx.bezierCurveTo(W * 0.902, H * 0.937, W * 0.785, H * 0.972, W * 0.665, H);
  ctx.lineTo(W * 0.618, H);
  ctx.bezierCurveTo(W * 0.762, H * 0.955, W * 0.89, H * 0.91, W, H * 0.862);
  ctx.closePath();
  ctx.fill();

  // Bottom-right deepest navy corner
  const navyGradBR = ctx.createLinearGradient(W, H, W * 0.74, H * 0.89);
  navyGradBR.addColorStop(0, '#041a38');
  navyGradBR.addColorStop(0.65, '#072a57');
  navyGradBR.addColorStop(1, '#0d3f7c');
  ctx.fillStyle = navyGradBR;
  ctx.beginPath();
  ctx.moveTo(W, H);
  ctx.lineTo(W * 0.692, H);
  ctx.bezierCurveTo(W * 0.818, H * 0.97, W * 0.92, H * 0.935, W, H * 0.902);
  ctx.closePath();
  ctx.fill();

  // Thin inset metallic gold frame border
  ctx.strokeStyle = '#c99b3b';
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, W - 84, H - 84);
};

const drawScallopedSealCanvas = (ctx, cx, cy) => {
  ctx.save();
  // Forked navy ribbon tails
  ctx.fillStyle = '#062247';
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy + 52);
  ctx.lineTo(cx - 60, cy + 144);
  ctx.lineTo(cx - 26, cy + 120);
  ctx.lineTo(cx - 2, cy + 144);
  ctx.lineTo(cx - 2, cy + 52);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + 28, cy + 52);
  ctx.lineTo(cx + 60, cy + 144);
  ctx.lineTo(cx + 26, cy + 120);
  ctx.lineTo(cx + 2, cy + 144);
  ctx.lineTo(cx + 2, cy + 52);
  ctx.closePath();
  ctx.fill();

  // Scalloped gold rosette
  const goldGrad = ctx.createLinearGradient(cx - 88, cy - 88, cx + 88, cy + 88);
  goldGrad.addColorStop(0, '#f6da8a');
  goldGrad.addColorStop(0.4, '#c48f29');
  goldGrad.addColorStop(0.7, '#f1cc6b');
  goldGrad.addColorStop(1, '#9c6c19');

  const spikes = 24;
  const outerR = 92;
  const innerR = 80;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const px = cx + r * Math.cos(angle);
    const py = cy + r * Math.sin(angle);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = goldGrad;
  ctx.fill();

  // Inner navy circle
  ctx.beginPath();
  ctx.arc(cx, cy, 66, 0, Math.PI * 2);
  ctx.fillStyle = '#062247';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#e8be5e';
  ctx.stroke();

  // Dashed laurel arc
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = '#e0b34f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, 50, Math.PI * 0.14, Math.PI * 0.86);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 50, Math.PI * 1.12, Math.PI * 1.38);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 50, Math.PI * 1.62, Math.PI * 1.88);
  ctx.stroke();
  ctx.setLineDash([]);

  // Top stars
  ctx.fillStyle = '#f6da8a';
  [
    [cx - 18, cy - 48, 3],
    [cx, cy - 53, 4.4],
    [cx + 18, cy - 48, 3],
    [cx, cy + 44, 3.2],
  ].forEach(([sx, sy, sr]) => {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  });

  // Text inside seal
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6da8a';
  ctx.font = 'bold 20px Inter, Arial, sans-serif';
  ctx.fillText('VERIFIED', cx, cy - 4);
  ctx.font = 'bold 16px Inter, Arial, sans-serif';
  ctx.fillText('EXCELLENCE', cx, cy + 20);
  ctx.restore();
};

const CertificateModal = ({ isOpen, onClose, certificate }) => {
  const [downloading, setDownloading] = useState(false);
  const onCloseRef = useRef(onClose);
  const historyPushedRef = useRef(false);

  // Keep latest onClose without re-triggering history effect on every render
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const shouldShow = Boolean(isOpen && certificate);

  // Intercept mobile/browser Back button so pressing Back closes ONLY the modal
  // and keeps the student on the score page (preserving React Router history state!)
  useEffect(() => {
    if (!shouldShow) return;

    // Push a single guarded history entry while preserving React Router's usr/key/idx
    if (!window.history.state?.__certificateModal) {
      const nextState = { ...(window.history.state || {}), __certificateModal: true };
      const baseUrl = window.location.href.split('#')[0];
      window.history.pushState(nextState, '', `${baseUrl}#certificate`);
      historyPushedRef.current = true;
    }

    const handlePopState = () => {
      if (!window.history.state?.__certificateModal) {
        historyPushedRef.current = false;
        onCloseRef.current();
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [shouldShow]);

  const handleClose = () => {
    if (window.history.state?.__certificateModal && historyPushedRef.current) {
      historyPushedRef.current = false;
      window.history.back();
    } else {
      historyPushedRef.current = false;
      onCloseRef.current();
    }
  };

  if (!shouldShow) return null;

  const isAchievement =
    certificate.certificateType === 'achievement' || certificate.bestScore >= 60;
  const certSubtitle = isAchievement ? 'OF ACHIEVEMENT' : 'OF PARTICIPATION';
  const formattedDate = formatCertDate(certificate.issuedAt);
  const scoreDisplay = `${certificate.bestScore}%`;
  const rankDisplay = certificate.rank ? `#${certificate.rank}` : '—';

  const handleDownloadPNG = async () => {
    setDownloading(true);
    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      // Exact A4 landscape ratio (297 x 210 mm) at high resolution
      const W = 2100;
      const H = 1485;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      drawCanvasBackground(ctx, W, H);

      // Logo at top center
      const logoImg = await loadImage(LOGO_URL);
      if (logoImg) {
        const logoH = 225;
        const logoW = (logoImg.width / logoImg.height) * logoH;
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(logoImg, (W - logoW) / 2, 74, logoW, logoH);
        ctx.restore();
      } else {
        ctx.fillStyle = '#062a56';
        ctx.font = 'bold 62px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('Linnet Classes', W / 2, 210);
      }

      // Address line with flanking horizontal rules
      ctx.textAlign = 'center';
      ctx.fillStyle = '#062247';
      ctx.font = '700 26px Inter, Arial, sans-serif';
      const addrText = ORG_ADDRESS;
      const addrY = 338;
      ctx.fillText(addrText, W / 2, addrY);
      const addrHalf = ctx.measureText(addrText).width / 2 + 28;
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W / 2 - addrHalf - 110, addrY - 9);
      ctx.lineTo(W / 2 - addrHalf, addrY - 9);
      ctx.moveTo(W / 2 + addrHalf, addrY - 9);
      ctx.lineTo(W / 2 + addrHalf + 110, addrY - 9);
      ctx.stroke();

      // CERTIFICATE heading
      ctx.fillStyle = '#062a56';
      ctx.font = '700 128px "Cinzel", Georgia, serif';
      ctx.fillText('CERTIFICATE', W / 2, 488);

      // OF PARTICIPATION / OF ACHIEVEMENT with gold flanking lines
      const subY = 550;
      ctx.fillStyle = '#9e7322';
      ctx.font = '700 34px Inter, Arial, sans-serif';
      ctx.fillText(certSubtitle.split('').join(' '), W / 2, subY);
      const subHalf = ctx.measureText(certSubtitle.split('').join(' ')).width / 2 + 32;
      ctx.strokeStyle = '#c89b3c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(W / 2 - subHalf - 140, subY - 11);
      ctx.lineTo(W / 2 - subHalf, subY - 11);
      ctx.moveTo(W / 2 + subHalf, subY - 11);
      ctx.lineTo(W / 2 + subHalf + 140, subY - 11);
      ctx.stroke();

      // Lead-in italic text
      ctx.fillStyle = '#1e293b';
      ctx.font = 'italic 500 36px "Playfair Display", Georgia, serif';
      ctx.fillText('This certificate is proudly presented to', W / 2, 622);

      // Student Name
      ctx.fillStyle = '#062a56';
      ctx.font = '700 94px "Playfair Display", Georgia, serif';
      drawWrappedText(ctx, certificate.studentName, W / 2, 742, 1540, 102);

      // Gold horizontal divider with centered diamond
      const divY = 782;
      const divGrad = ctx.createLinearGradient(W / 2 - 700, divY, W / 2 + 700, divY);
      divGrad.addColorStop(0, 'rgba(200,155,60,0.05)');
      divGrad.addColorStop(0.2, '#d4a442');
      divGrad.addColorStop(0.5, '#b68322');
      divGrad.addColorStop(0.8, '#d4a442');
      divGrad.addColorStop(1, 'rgba(200,155,60,0.05)');
      ctx.strokeStyle = divGrad;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 720, divY);
      ctx.lineTo(W / 2 + 720, divY);
      ctx.stroke();

      // Gold diamond
      ctx.fillStyle = '#c89b3c';
      ctx.beginPath();
      ctx.moveTo(W / 2, divY - 14);
      ctx.lineTo(W / 2 + 12, divY);
      ctx.lineTo(W / 2, divY + 14);
      ctx.lineTo(W / 2 - 12, divY);
      ctx.closePath();
      ctx.fill();

      // Student Class (optional)
      let descY = 856;
      if (certificate.studentClass) {
        ctx.fillStyle = '#062a56';
        ctx.font = '700 32px Inter, Arial, sans-serif';
        ctx.fillText(certificate.studentClass, W / 2, 834);
        descY = 890;
      }

      // Description line
      ctx.fillStyle = '#0f2544';
      ctx.font = 'italic 500 34px "Playfair Display", Georgia, serif';
      const bodyText = isAchievement
        ? `for successfully completing the mock test “${certificate.chapterTitle}” under the course “${certificate.courseTitle}”.`
        : `for actively participating in the mock test “${certificate.chapterTitle}” under the course “${certificate.courseTitle}”.`;
      drawWrappedText(ctx, bodyText, W / 2, descY, 1620, 48);

      // Two gold-bordered rounded metric pills: SCORE and RANK
      const boxW = 365;
      const boxH = 128;
      const gap = 76;
      const startX = (W - (boxW * 2 + gap)) / 2;
      const boxY = 960;

      const drawMetricPill = (x, label, value, valueColor, isTrophy) => {
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#c89b3c';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(x, boxY, boxW, boxH, 24);
        ctx.fill();
        ctx.stroke();

        // Icon on left
        const icX = x + 78;
        const icY = boxY + boxH / 2;
        ctx.fillStyle = '#062a56';
        ctx.strokeStyle = '#062a56';
        if (isTrophy) {
          // Simple clean trophy silhouette
          ctx.beginPath();
          ctx.roundRect(icX - 20, icY - 26, 40, 26, [2, 2, 16, 16]);
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(icX - 20, icY - 14, 10, Math.PI * 0.5, Math.PI * 1.5);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(icX + 20, icY - 14, 10, -Math.PI * 0.5, Math.PI * 0.5);
          ctx.stroke();
          ctx.fillRect(icX - 5, icY, 10, 14);
          ctx.beginPath();
          ctx.roundRect(icX - 18, icY + 13, 36, 9, 4);
          ctx.fill();
        } else {
          // Clean medal ribbon silhouette
          ctx.beginPath();
          ctx.moveTo(icX - 12, icY + 6);
          ctx.lineTo(icX - 24, icY + 34);
          ctx.lineTo(icX - 8, icY + 26);
          ctx.lineTo(icX, icY + 34);
          ctx.lineTo(icX + 8, icY + 26);
          ctx.lineTo(icX + 24, icY + 34);
          ctx.lineTo(icX + 12, icY + 6);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.arc(icX, icY - 8, 25, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(icX, icY - 8, 17, 0, Math.PI * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.fillStyle = '#062a56';
          ctx.font = 'bold 20px Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('★', icX, icY - 1);
        }

        // Vertical divider
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x + 148, boxY + 24);
        ctx.lineTo(x + 148, boxY + boxH - 24);
        ctx.stroke();

        // Label & Value
        ctx.textAlign = 'left';
        ctx.fillStyle = '#0f2544';
        ctx.font = '700 24px Inter, Arial, sans-serif';
        ctx.fillText(label, x + 176, boxY + 46);

        ctx.fillStyle = valueColor;
        ctx.font = '800 54px Inter, Arial, sans-serif';
        ctx.fillText(value, x + 176, boxY + 102);
        ctx.restore();
      };

      drawMetricPill(startX, 'SCORE', scoreDisplay, '#062a56', true);
      drawMetricPill(startX + boxW + gap, 'RANK', rankDisplay, '#e08214', false);

      // Footer row (raised slightly so Director signature, name & title sit on pure white)
      const lineY = 1218;

      // Left: Date Issued
      ctx.strokeStyle = '#062a56';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(220, lineY);
      ctx.lineTo(700, lineY);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#062a56';
      ctx.font = '700 32px Inter, Arial, sans-serif';
      ctx.fillText(formattedDate, 460, lineY - 22);

      ctx.fillStyle = '#0f2544';
      ctx.font = '700 25px Inter, Arial, sans-serif';
      ctx.fillText('DATE ISSUED', 460, lineY + 42);

      // Center: Scalloped Gold & Navy Seal
      drawScallopedSealCanvas(ctx, W / 2, lineY - 18);

      // Right: Director Signature
      ctx.strokeStyle = '#062a56';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(W - 700, lineY);
      ctx.lineTo(W - 220, lineY);
      ctx.stroke();

      ctx.fillStyle = '#062a56';
      ctx.font = '68px "Great Vibes", "Playfair Display", Georgia, serif';
      ctx.fillText(DIRECTOR_SIGNATURE, W - 460, lineY - 22);

      ctx.fillStyle = '#062a56';
      ctx.font = '800 27px Inter, Arial, sans-serif';
      ctx.fillText(DIRECTOR_NAME, W - 460, lineY + 40);

      ctx.fillStyle = '#e08214';
      ctx.font = '700 26px Inter, Arial, sans-serif';
      ctx.fillText(DIRECTOR_TITLE, W - 460, lineY + 74);

      // Subtle Certificate ID
      if (certificate.certificateId) {
        ctx.textAlign = 'left';
        ctx.fillStyle = '#64748b';
        ctx.font = '600 18px monospace';
        ctx.fillText(`Certificate ID: ${certificate.certificateId}`, 72, H - 62);
      }

      const link = document.createElement('a');
      link.download = `LinnetClasses-Certificate-${certificate.certificateId || 'mocktest'}.png`;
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
    const absLogoUrl = `${window.location.origin}${LOGO_URL}`;
    printHtml(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Linnet Classes - Certificate</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@700;800&family=Great+Vibes&family=Inter:wght@500;600;700;800&family=Playfair+Display:ital,wght@0,600;0,700;1,500;1,600&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 landscape; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    html, body { margin: 0; padding: 0; width: 297mm; height: 210mm; background: #fff; font-family: 'Inter', Arial, sans-serif; color: #062a56; }
    .page { position: relative; width: 297mm; height: 210mm; overflow: hidden; background: #fff; }
    .bg-svg { position: absolute; inset: 0; width: 100%; height: 100%; z-index: 0; }
    .border-frame { position: absolute; inset: 6mm; border: 1.4px solid #c99b3b; z-index: 1; pointer-events: none; }
    .content { position: relative; z-index: 2; width: 100%; height: 100%; padding: 9mm 22mm 16mm; display: flex; flex-direction: column; justify-content: space-between; text-align: center; }
    .logo { height: 29mm; width: auto; object-fit: contain; display: block; margin: 0 auto; mix-blend-mode: multiply; }
    .addr-row { display: flex; align-items: center; justify-content: center; gap: 4mm; margin-top: 1.5mm; }
    .addr-row .line { width: 16mm; height: 1px; background: #94a3b8; }
    .addr-row span { font-size: 8.8pt; font-weight: 700; letter-spacing: 1.8px; color: #062247; }
    h1 { font-family: 'Cinzel', Georgia, serif; font-size: 38pt; font-weight: 700; letter-spacing: 3px; color: #062a56; margin: 2mm 0 0; line-height: 1.05; }
    .sub-row { display: flex; align-items: center; justify-content: center; gap: 5mm; margin-top: 1mm; }
    .sub-row .gline { width: 20mm; height: 1.4px; background: #c89b3c; }
    .sub-row span { font-size: 11.5pt; font-weight: 700; letter-spacing: 4.5px; color: #9e7322; }
    .presented { font-family: 'Playfair Display', Georgia, serif; font-style: italic; font-size: 13pt; color: #1e293b; margin: 3mm 0 0; }
    .name { font-family: 'Playfair Display', Georgia, serif; font-size: 33pt; font-weight: 700; color: #062a56; margin: 1mm 0 0; line-height: 1.15; }
    .divider { position: relative; width: 195mm; height: 1.5px; margin: 2mm auto 2.5mm; background: linear-gradient(90deg, rgba(200,155,60,0.05), #d4a442 20%, #b68322 50%, #d4a442 80%, rgba(200,155,60,0.05)); }
    .diamond { position: absolute; left: 50%; top: 50%; width: 3.5mm; height: 3.5mm; background: #c89b3c; transform: translate(-50%, -50%) rotate(45deg); }
    .cls { font-size: 11.5pt; font-weight: 700; color: #062a56; margin: 0 0 1mm; }
    .body { font-family: 'Playfair Display', Georgia, serif; font-style: italic; font-size: 12.5pt; color: #0f2544; margin: 0 auto; max-width: 225mm; line-height: 1.4; }
    .metrics { display: flex; justify-content: center; gap: 11mm; margin: 4mm 0 1mm; }
    .pill { display: flex; align-items: center; gap: 4.5mm; border: 1.5px solid #c89b3c; border-radius: 4mm; background: #fff; padding: 3.2mm 7mm; min-width: 54mm; }
    .pill .sep { width: 1.2px; height: 10mm; background: #64748b; }
    .pill .meta { text-align: left; }
    .pill .lbl { font-size: 8.5pt; font-weight: 700; letter-spacing: 0.8px; color: #0f2544; }
    .pill .val { font-size: 19pt; font-weight: 800; color: #062a56; line-height: 1.1; }
    .pill.rank .val { color: #e08214; }
    .footer { display: grid; grid-template-columns: 1fr auto 1fr; align-items: end; gap: 8mm; padding: 0 4mm; }
    .sig-col { text-align: center; }
    .sig-line { width: 72mm; margin: 0 auto; border-top: 1.2px solid #062a56; padding-top: 2mm; }
    .date-val { font-size: 12pt; font-weight: 700; color: #062a56; margin-bottom: 2.5mm; }
    .date-lbl { font-size: 9pt; font-weight: 700; letter-spacing: 0.8px; color: #0f2544; margin: 0; }
    .script { font-family: 'Great Vibes', cursive; font-size: 26pt; color: #062a56; line-height: 0.9; margin-bottom: 1.5mm; }
    .dir-name { font-size: 9.5pt; font-weight: 800; letter-spacing: 0.4px; color: #062a56; margin: 0; }
    .dir-title { font-size: 9.5pt; font-weight: 700; color: #e08214; margin: 0.5mm 0 0; }
    .cert-id { position: absolute; left: 10mm; bottom: 8mm; font-family: monospace; font-size: 7pt; color: #64748b; z-index: 3; }
  </style>
</head>
<body>
  <div class="page">
    <svg class="bg-svg" viewBox="0 0 1122 794" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="pgGoldTL" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#d8aa4c"/>
          <stop offset="30%" stop-color="#f6da8a"/>
          <stop offset="56%" stop-color="#b68322"/>
          <stop offset="84%" stop-color="#f0cb6e"/>
          <stop offset="100%" stop-color="#9c6c19"/>
        </linearGradient>
        <linearGradient id="pgGoldBR" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#9c6c19"/>
          <stop offset="30%" stop-color="#f6da8a"/>
          <stop offset="58%" stop-color="#b68322"/>
          <stop offset="84%" stop-color="#f0cb6e"/>
          <stop offset="100%" stop-color="#d8aa4c"/>
        </linearGradient>
        <linearGradient id="pgNavy" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#041a38"/>
          <stop offset="65%" stop-color="#072a57"/>
          <stop offset="100%" stop-color="#0d3f7c"/>
        </linearGradient>
      </defs>
      <polygon points="470,0 700,0 1122,360 1122,570" fill="#e2e8f0" opacity="0.26"/>
      <polygon points="0,145 245,0 385,0 0,350" fill="#f1f5f9" opacity="0.6"/>
      <path d="M0,0 L460,0 C295,62 155,126 0,192 Z" fill="#082752"/>
      <path d="M0,162 C155,102 292,48 438,0 L500,0 C315,60 165,130 0,195 Z" fill="url(#pgGoldTL)"/>
      <path d="M0,0 L405,0 C248,44 134,92 0,158 Z" fill="url(#pgNavy)"/>
      <path d="M1122,794 L720,794 C885,762 1015,730 1122,698 Z" fill="#082752"/>
      <path d="M1122,714 C1012,744 880,772 745,794 L692,794 C855,758 998,722 1122,684 Z" fill="url(#pgGoldBR)"/>
      <path d="M1122,794 L775,794 C918,770 1032,742 1122,716 Z" fill="url(#pgNavy)"/>
    </svg>
    <div class="border-frame"></div>
    <div class="content">
      <div>
        <img src="${escapeHtml(absLogoUrl)}" alt="Linnet Classes" class="logo" />
        <div class="addr-row"><span class="line"></span><span>${escapeHtml(ORG_ADDRESS)}</span><span class="line"></span></div>
        <h1>CERTIFICATE</h1>
        <div class="sub-row"><span class="gline"></span><span>${escapeHtml(certSubtitle)}</span><span class="gline"></span></div>
      </div>

      <div>
        <p class="presented">This certificate is proudly presented to</p>
        <div class="name">${escapeHtml(certificate.studentName)}</div>
        <div class="divider"><span class="diamond"></span></div>
        ${certificate.studentClass ? `<p class="cls">${escapeHtml(certificate.studentClass)}</p>` : ''}
        <p class="body">
          ${isAchievement ? 'for successfully completing' : 'for actively participating in'} the mock test
          &ldquo;${escapeHtml(certificate.chapterTitle)}&rdquo; under the course
          &ldquo;${escapeHtml(certificate.courseTitle)}&rdquo;.
        </p>

        <div class="metrics">
          <div class="pill">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#062a56" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>
            <div class="sep"></div>
            <div class="meta">
              <div class="lbl">SCORE</div>
              <div class="val">${escapeHtml(scoreDisplay)}</div>
            </div>
          </div>
          <div class="pill rank">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#062a56" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>
            <div class="sep"></div>
            <div class="meta">
              <div class="lbl">RANK</div>
              <div class="val">${escapeHtml(rankDisplay)}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="footer">
        <div class="sig-col">
          <div class="date-val">${escapeHtml(formattedDate)}</div>
          <div class="sig-line">
            <p class="date-lbl">DATE ISSUED</p>
          </div>
        </div>

        <div style="display:flex;justify-content:center;">
          <svg width="92" height="102" viewBox="0 0 120 132">
            <defs>
              <linearGradient id="psGold" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#f5d47a"/><stop offset="45%" stop-color="#c8942e"/><stop offset="75%" stop-color="#f1cc6b"/><stop offset="100%" stop-color="#9c6c19"/></linearGradient>
              <linearGradient id="psNavy" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#0b2d5b"/><stop offset="100%" stop-color="#041936"/></linearGradient>
            </defs>
            <polygon points="44,82 26,128 45,116 58,128 58,82" fill="url(#psNavy)"/>
            <polygon points="76,82 94,128 75,116 62,128 62,82" fill="url(#psNavy)"/>
            <circle cx="60" cy="54" r="43" fill="url(#psGold)"/>
            <circle cx="60" cy="54" r="33" fill="url(#psNavy)" stroke="#e6bc5a" stroke-width="1.5"/>
            <text x="60" y="52" text-anchor="middle" fill="#f6da8a" font-size="10" font-weight="700" font-family="Inter,Arial,sans-serif">VERIFIED</text>
            <text x="60" y="64" text-anchor="middle" fill="#f6da8a" font-size="8" font-weight="700" font-family="Inter,Arial,sans-serif">EXCELLENCE</text>
          </svg>
        </div>

        <div class="sig-col">
          <div class="script">${escapeHtml(DIRECTOR_SIGNATURE)}</div>
          <div class="sig-line">
            <p class="dir-name">${escapeHtml(DIRECTOR_NAME)}</p>
            <p class="dir-title">${escapeHtml(DIRECTOR_TITLE)}</p>
          </div>
        </div>
      </div>
    </div>
    ${certificate.certificateId ? `<div class="cert-id">Certificate ID: ${escapeHtml(certificate.certificateId)}</div>` : ''}
  </div>
</body>
</html>`);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-label="Linnet Classes Certificate"
    >
      <div
        className="bg-white rounded-2xl max-w-5xl w-full max-h-[95vh] overflow-y-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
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
            onClick={handleClose}
            aria-label="Close certificate"
            className="w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* A4 Landscape Certificate Preview */}
        <div className="p-3 sm:p-6 bg-slate-100">
          <div className="relative w-full aspect-[297/210] max-w-[920px] mx-auto overflow-hidden shadow-2xl bg-white select-none">
            {/* Layered Curved Navy & Gold Background SVG */}
            <svg
              viewBox="0 0 1122 794"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="uiGoldTL" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#d8aa4c" />
                  <stop offset="28%" stopColor="#f6da8a" />
                  <stop offset="55%" stopColor="#b68322" />
                  <stop offset="82%" stopColor="#f0cb6e" />
                  <stop offset="100%" stopColor="#9c6c19" />
                </linearGradient>
                <linearGradient id="uiGoldBR" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#9c6c19" />
                  <stop offset="30%" stopColor="#f6da8a" />
                  <stop offset="58%" stopColor="#b68322" />
                  <stop offset="84%" stopColor="#f0cb6e" />
                  <stop offset="100%" stopColor="#d8aa4c" />
                </linearGradient>
                <linearGradient id="uiNavy" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#041a38" />
                  <stop offset="65%" stopColor="#072a57" />
                  <stop offset="100%" stopColor="#0d3f7c" />
                </linearGradient>
              </defs>

              {/* Soft diagonal silver geometric ribbons */}
              <polygon points="470,0 700,0 1122,360 1122,570" fill="#e2e8f0" opacity="0.28" />
              <polygon points="0,145 245,0 385,0 0,350" fill="#f1f5f9" opacity="0.62" />
              <polygon points="0,520 205,794 42,794 0,700" fill="#e2e8f0" opacity="0.22" />

              {/* Delicate golden contour waves */}
              <g fill="none" stroke="#b9903e" strokeWidth="1" opacity="0.2">
                <path d="M1010,90 C875,270 1070,490 920,760" />
                <path d="M1032,90 C898,270 1090,490 942,760" />
                <path d="M1054,90 C920,270 1110,490 964,760" />
                <path d="M1076,90 C942,270 1125,490 986,760" />
                <path d="M0,190 C170,80 340,210 470,0" />
                <path d="M0,222 C170,112 340,242 490,0" />
                <path d="M110,794 C220,650 420,720 620,794" />
                <path d="M145,794 C255,665 445,735 655,794" />
              </g>

              {/* Top-left layered navy & metallic gold ribbons */}
              <path d="M0,0 L460,0 C295,62 155,126 0,192 Z" fill="#082752" />
              <path
                d="M0,162 C155,102 292,48 438,0 L500,0 C315,60 165,130 0,195 Z"
                fill="url(#uiGoldTL)"
              />
              <path d="M0,0 L405,0 C248,44 134,92 0,158 Z" fill="url(#uiNavy)" />
              <path d="M135,0 L325,0 C235,55 155,90 0,128 Z" fill="#0d3f7c" opacity="0.38" />

              {/* Bottom-right layered navy & metallic gold ribbons (kept clear of Director name) */}
              <path d="M1122,794 L720,794 C885,762 1015,730 1122,698 Z" fill="#082752" />
              <path
                d="M1122,714 C1012,744 880,772 745,794 L692,794 C855,758 998,722 1122,684 Z"
                fill="url(#uiGoldBR)"
              />
              <path d="M1122,794 L775,794 C918,770 1032,742 1122,716 Z" fill="url(#uiNavy)" />
            </svg>

            {/* Thin inset metallic gold border */}
            <div
              className="absolute inset-[2%] border border-[#c99b3b] pointer-events-none z-10"
              aria-hidden="true"
            />

            {/* Foreground Content */}
            <div className="relative z-20 h-full px-[7%] pt-[3.6%] pb-[6%] flex flex-col justify-between text-center">
              {/* Header: Logo & Address */}
              <div>
                <img
                  src={LOGO_URL}
                  alt="Linnet Classes"
                  className="h-9 sm:h-16 md:h-20 w-auto mx-auto object-contain mix-blend-multiply"
                />
                <div className="flex items-center justify-center gap-2 sm:gap-3 mt-0.5 sm:mt-1">
                  <span className="w-6 sm:w-14 h-[1px] bg-slate-400" />
                  <p className="text-[6px] sm:text-[9.5px] md:text-[11px] font-bold uppercase tracking-[0.2em] text-[#062247]">
                    {ORG_ADDRESS}
                  </p>
                  <span className="w-6 sm:w-14 h-[1px] bg-slate-400" />
                </div>

                <h3
                  className="text-lg sm:text-4xl md:text-[3.1rem] font-bold tracking-[0.12em] text-[#062a56] leading-none mt-1.5 sm:mt-2.5"
                  style={{ fontFamily: '"Cinzel", Georgia, serif' }}
                >
                  CERTIFICATE
                </h3>

                <div className="flex items-center justify-center gap-2 sm:gap-4 mt-0.5 sm:mt-1.5">
                  <span className="w-6 sm:w-16 h-[1.5px] bg-[#c89b3c]" />
                  <p className="text-[6.5px] sm:text-[11px] md:text-xs font-bold tracking-[0.3em] text-[#9e7322]">
                    {certSubtitle}
                  </p>
                  <span className="w-6 sm:w-16 h-[1.5px] bg-[#c89b3c]" />
                </div>
              </div>

              {/* Middle: Recipient, Divider with Diamond, Class, Description & Score/Rank Pills */}
              <div className="my-0.5 sm:my-1">
                <p
                  className="italic text-[7.5px] sm:text-sm md:text-base text-slate-800"
                  style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                >
                  This certificate is proudly presented to
                </p>

                <p
                  className="text-base sm:text-3xl md:text-[2.65rem] font-bold text-[#062a56] leading-tight mt-0.5 max-w-[92%] mx-auto truncate"
                  style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                >
                  {certificate.studentName}
                </p>

                {/* Gold line with centered diamond */}
                <div className="relative w-[78%] h-[1.5px] mx-auto my-1 sm:my-2 bg-gradient-to-r from-transparent via-[#c89b3c] to-transparent">
                  <span className="absolute left-1/2 top-1/2 w-1.5 h-1.5 sm:w-2.5 sm:h-2.5 bg-[#c89b3c] -translate-x-1/2 -translate-y-1/2 rotate-45" />
                </div>

                {certificate.studentClass && (
                  <p className="text-[7px] sm:text-xs md:text-sm font-bold text-[#062a56]">
                    {certificate.studentClass}
                  </p>
                )}

                <p
                  className="italic text-[6.5px] sm:text-xs md:text-[0.95rem] text-[#0f2544] leading-snug max-w-2xl mx-auto mt-0.5 sm:mt-1 line-clamp-2"
                  style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                >
                  {isAchievement
                    ? 'for successfully completing'
                    : 'for actively participating in'}{' '}
                  the mock test &ldquo;{certificate.chapterTitle}&rdquo; under the course &ldquo;
                  {certificate.courseTitle}&rdquo;.
                </p>

                {/* Score & Rank Rounded Gold-Bordered Pills */}
                <div className="flex items-center justify-center gap-3 sm:gap-7 mt-2 sm:mt-4">
                  <div className="flex items-center gap-2 sm:gap-4 rounded-xl sm:rounded-2xl border sm:border-[1.5px] border-[#c89b3c] bg-white px-2.5 py-1 sm:px-5 sm:py-2 min-w-[78px] sm:min-w-[155px] shadow-sm">
                    <Trophy className="w-3.5 h-3.5 sm:w-6 sm:h-6 text-[#062a56] flex-shrink-0" />
                    <span className="w-[1px] h-5 sm:h-9 bg-slate-400" />
                    <div className="text-left leading-tight">
                      <p className="text-[5px] sm:text-[9px] font-bold uppercase tracking-wider text-[#0f2544]">
                        Score
                      </p>
                      <p className="text-[11px] sm:text-xl md:text-2xl font-extrabold text-[#062a56] tabular-nums">
                        {scoreDisplay}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-4 rounded-xl sm:rounded-2xl border sm:border-[1.5px] border-[#c89b3c] bg-white px-2.5 py-1 sm:px-5 sm:py-2 min-w-[78px] sm:min-w-[155px] shadow-sm">
                    <Award className="w-3.5 h-3.5 sm:w-6 sm:h-6 text-[#062a56] flex-shrink-0" />
                    <span className="w-[1px] h-5 sm:h-9 bg-slate-400" />
                    <div className="text-left leading-tight">
                      <p className="text-[5px] sm:text-[9px] font-bold uppercase tracking-wider text-[#0f2544]">
                        Rank
                      </p>
                      <p className="text-[11px] sm:text-xl md:text-2xl font-extrabold text-[#e08214] tabular-nums">
                        {rankDisplay}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer: Date Issued | Scalloped Gold Seal | Director Signature */}
              <div className="grid grid-cols-3 items-end gap-2 sm:gap-6 px-1 sm:px-4">
                <div className="text-center pb-0.5 sm:pb-2">
                  <p className="text-[6.5px] sm:text-xs md:text-sm font-bold text-[#062a56] mb-1 sm:mb-2 truncate">
                    {formattedDate}
                  </p>
                  <div className="border-t border-[#062a56] pt-0.5 sm:pt-1.5 max-w-[190px] mx-auto">
                    <p className="text-[5.5px] sm:text-[10px] font-bold tracking-wider text-[#0f2544]">
                      DATE ISSUED
                    </p>
                  </div>
                </div>

                <div className="flex justify-center -mb-1 sm:-mb-2">
                  <ScallopedSeal className="w-11 h-12 sm:w-20 sm:h-24 md:w-24 md:h-28" />
                </div>

                <div className="text-center pb-0.5 sm:pb-1">
                  <p
                    className="text-xs sm:text-2xl md:text-[1.85rem] text-[#062a56] leading-none mb-0.5 sm:mb-1 truncate"
                    style={{ fontFamily: '"Great Vibes", cursive' }}
                  >
                    {DIRECTOR_SIGNATURE}
                  </p>
                  <div className="border-t border-[#062a56] pt-0.5 sm:pt-1.5 max-w-[205px] mx-auto">
                    <p className="text-[5px] sm:text-[9.5px] font-extrabold tracking-wide text-[#062a56] leading-tight">
                      {DIRECTOR_NAME}
                    </p>
                    <p className="text-[5px] sm:text-[10px] font-bold text-[#e08214] leading-tight mt-0.5">
                      {DIRECTOR_TITLE}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {certificate.certificateId && (
              <p className="absolute left-[3.5%] bottom-[2.7%] z-20 text-[4.5px] sm:text-[8px] font-mono text-slate-500">
                ID: {certificate.certificateId}
              </p>
            )}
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
              className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#c8942e] hover:bg-[#b07f21] active:scale-[0.98] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition"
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
              className="font-semibold text-blue-700 hover:text-blue-800 underline underline-offset-2"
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
