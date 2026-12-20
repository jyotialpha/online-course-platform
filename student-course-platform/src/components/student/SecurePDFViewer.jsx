import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import progressService from '../../services/progressService';

const SecurePDFViewer = ({ pdfUrl, className = '', courseId, chapterId }) => {
  const canvasRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const renderTaskRef = useRef(null);
  const lastReportedMinuteRef = useRef(0);
  const startTimeRef = useRef(null);

  const [pdfDoc, setPdfDoc] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [zoom, setZoom] = useState(1); // 1 = fit width
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Load PDF whenever URL changes
  useEffect(() => {
    lastReportedMinuteRef.current = 0;
    startTimeRef.current = Date.now();
    setPdfDoc(null);
    setCurrentPage(1);
    setTotalPages(0);
    setZoom(1);
    loadPDF();
  }, [pdfUrl]);

  // Track incremental study minutes (prevents double-counting)
  useEffect(() => {
    if (!courseId || !chapterId) return;

    const flushTimeSpent = () => {
      if (!startTimeRef.current) return;
      const elapsedMinutes = Math.floor((Date.now() - startTimeRef.current) / 60000);
      const delta = elapsedMinutes - lastReportedMinuteRef.current;
      if (delta > 0) {
        lastReportedMinuteRef.current = elapsedMinutes;
        progressService
          .updateChapterProgress(courseId, chapterId, delta)
          .catch((err) => console.error('Failed to update study time:', err));
      }
    };

    const interval = setInterval(flushTimeSpent, 60000);
    return () => {
      clearInterval(interval);
      flushTimeSpent();
    };
  }, [courseId, chapterId, pdfUrl]);

  // Re-render current page on page/zoom change or window resize
  useEffect(() => {
    if (!pdfDoc) return;
    renderPage(currentPage);

    const onResize = () => renderPage(currentPage);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore cancelled render
        }
      }
    };
  }, [pdfDoc, currentPage, zoom]);

  // Keyboard navigation (disabled when typing inside inputs)
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        goToPage(currentPage - 1);
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        goToPage(currentPage + 1);
      } else if (e.key === 'Home') {
        e.preventDefault();
        goToPage(1);
      } else if (e.key === 'End') {
        e.preventDefault();
        goToPage(totalPages);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentPage, totalPages]);

  const loadPDF = async () => {
    if (!pdfUrl) {
      setLoading(false);
      setError('No study material URL available.');
      return;
    }

    if (!window.pdfjsLib) {
      setLoading(false);
      setError('PDF reader failed to load. Please refresh the page.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      const pdf = await window.pdfjsLib.getDocument({
        url: pdfUrl,
        httpHeaders: token ? { Authorization: `Bearer ${token}` } : {},
      }).promise;

      setPdfDoc(pdf);
      setTotalPages(pdf.numPages);
      setCurrentPage(1);
    } catch (err) {
      console.error('Error loading PDF:', err);
      setError('Could not load this PDF. Please check your internet connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const renderPage = async (pageNum) => {
    if (!pdfDoc || !canvasRef.current || !scrollContainerRef.current) return;

    // Cancel any in-flight render task to prevent canvas errors
    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore
      }
    }

    try {
      const page = await pdfDoc.getPage(pageNum);
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      const container = scrollContainerRef.current;

      const padding = window.innerWidth < 640 ? 12 : 32;
      const availableWidth = Math.max(container.clientWidth - padding, 280);
      const baseViewport = page.getViewport({ scale: 1 });
      const fitScale = Math.min(availableWidth / baseViewport.width, 2.2);
      const finalScale = fitScale * zoom;

      // Crisp high-DPI rendering so small textbook fonts stay sharp on mobile screens
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewport = page.getViewport({ scale: finalScale });

      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      context.setTransform(dpr, 0, 0, dpr, 0, 0);

      const task = page.render({ canvasContext: context, viewport });
      renderTaskRef.current = task;
      await task.promise;
    } catch (err) {
      if (err?.name !== 'RenderingCancelledException') {
        console.error('PDF render error:', err);
      }
    }
  };

  const goToPage = (pageNum) => {
    if (pageNum >= 1 && pageNum <= totalPages) {
      setCurrentPage(pageNum);
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const zoomIn = () => setZoom((prev) => Math.min(Number((prev + 0.2).toFixed(2)), 2.4));
  const zoomOut = () => setZoom((prev) => Math.max(Number((prev - 0.2).toFixed(2)), 0.7));
  const resetZoom = () => setZoom(1);

  return (
    <div className={`flex flex-col bg-slate-100 overflow-hidden ${className}`}>
      {/* Clean, thumb-friendly reader toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 sm:px-4 py-2 bg-slate-50 border-b border-slate-200 flex-shrink-0">
        {/* Page controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => goToPage(currentPage - 1)}
            disabled={currentPage <= 1 || loading || !!error}
            aria-label="Previous page"
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 px-1">
            <input
              type="number"
              min="1"
              max={totalPages || 1}
              value={totalPages ? currentPage : 0}
              disabled={!totalPages}
              aria-label="Current page number"
              onChange={(e) => {
                const page = parseInt(e.target.value, 10);
                if (page >= 1 && page <= totalPages) {
                  goToPage(page);
                }
              }}
              className="w-11 h-9 px-1 text-center text-xs sm:text-sm font-semibold text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 tabular-nums"
            />
            <span className="text-xs sm:text-sm font-medium text-slate-500 tabular-nums">
              / {totalPages || 0}
            </span>
          </div>

          <button
            type="button"
            onClick={() => goToPage(currentPage + 1)}
            disabled={currentPage >= totalPages || loading || !!error}
            aria-label="Next page"
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Zoom controls */}
        <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
          <button
            type="button"
            onClick={zoomOut}
            disabled={loading || !!error}
            aria-label="Zoom out"
            className="w-8 h-8 flex items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-semibold text-slate-600 px-1.5 min-w-[44px] text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={zoomIn}
            disabled={loading || !!error}
            aria-label="Zoom in"
            className="w-8 h-8 flex items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetZoom}
            disabled={loading || !!error}
            aria-label="Reset zoom to fit screen"
            title="Fit to screen"
            className="w-8 h-8 flex items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* PDF Canvas Viewport */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-auto p-1.5 sm:p-4 bg-slate-200/70"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {loading ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center gap-3">
            <div className="w-9 h-9 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
            <p className="text-xs sm:text-sm font-medium text-slate-600">Loading notes...</p>
          </div>
        ) : error ? (
          <div className="h-full min-h-[260px] flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 max-w-sm w-full text-center">
              <div className="w-11 h-11 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-3">
                <AlertCircle className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-900 mb-1">Unable to open PDF</p>
              <p className="text-xs text-slate-500 mb-4 leading-relaxed">{error}</p>
              <button
                type="button"
                onClick={loadPDF}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Try Again
              </button>
            </div>
          </div>
        ) : (
          <div className="min-w-full flex justify-center">
            <canvas
              ref={canvasRef}
              onContextMenu={(e) => e.preventDefault()}
              onDragStart={(e) => e.preventDefault()}
              className="bg-white shadow-md rounded-sm"
              style={{
                userSelect: 'none',
                WebkitUserSelect: 'none',
                touchAction: 'pan-x pan-y',
                display: 'block',
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default SecurePDFViewer;
