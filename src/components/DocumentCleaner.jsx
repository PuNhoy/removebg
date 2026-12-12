import { useEffect, useId, useRef, useState } from 'react';
import { jsPDF } from 'jspdf';
import { DropZone } from './DropZone';
import { ImagePair } from './ImagePair';
import {
  buildOutputFilename,
  downscaleImageIfNeeded,
  downloadBlob,
  isSupportedImageFile,
  loadImageFromBlob,
} from '../utils/imageUtils';
import {
  cleanDocumentFromBuffers,
  prepareDocumentBuffers,
} from '../utils/documentCleaner';

export function DocumentCleaner() {
  const sliderId = useId();
  const [fileName, setFileName] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [cleanedUrl, setCleanedUrl] = useState('');
  const [cleanedBlob, setCleanedBlob] = useState(null);
  const [dimensions, setDimensions] = useState(null);
  const [dimensionsText, setDimensionsText] = useState('');
  const [strength, setStrength] = useState(65);
  const [mode, setMode] = useState('color'); // 'color' | 'bw'
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [error, setError] = useState('');

  const buffersRef = useRef(null);
  const originalUrlRef = useRef('');
  const cleanedUrlRef = useRef('');
  const renderIdRef = useRef(0);

  // Clean up object URLs on unmount.
  useEffect(() => {
    return () => {
      if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
      if (cleanedUrlRef.current) URL.revokeObjectURL(cleanedUrlRef.current);
    };
  }, []);

  const replaceCleanedUrl = (blob) => {
    if (cleanedUrlRef.current) {
      URL.revokeObjectURL(cleanedUrlRef.current);
    }
    const nextUrl = URL.createObjectURL(blob);
    cleanedUrlRef.current = nextUrl;
    setCleanedUrl(nextUrl);
    setCleanedBlob(blob);
  };

  // Re-run fast pixel enhancement whenever strength or color mode changes.
  useEffect(() => {
    if (!buffersRef.current) return;

    const currentRenderId = ++renderIdRef.current;
    let cancelled = false;

    const timer = setTimeout(async () => {
      setIsProcessing(true);
      try {
        const blob = await cleanDocumentFromBuffers(buffersRef.current, {
          strength,
          mode,
        });
        if (!cancelled && renderIdRef.current === currentRenderId) {
          replaceCleanedUrl(blob);
        }
      } catch (err) {
        if (!cancelled && renderIdRef.current === currentRenderId) {
          setError(err?.message || 'Failed to clean document image.');
        }
      } finally {
        if (!cancelled && renderIdRef.current === currentRenderId) {
          setIsProcessing(false);
        }
      }
    }, 30);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [strength, mode, dimensions]);

  const handleFileSelect = async (file) => {
    setError('');

    if (!isSupportedImageFile(file)) {
      setError(
        `"${file.name}" is not a supported image. Please select a JPG, PNG, or WebP photo.`
      );
      return;
    }

    setIsLoadingFile(true);
    setIsProcessing(true);

    try {
      // Step 1: Downscale images larger than 2000px before canvas processing.
      const { blob, width, height, wasDownscaled, originalWidth, originalHeight } =
        await downscaleImageIfNeeded(file);

      if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
      if (cleanedUrlRef.current) {
        URL.revokeObjectURL(cleanedUrlRef.current);
        cleanedUrlRef.current = '';
      }

      const nextOriginalUrl = URL.createObjectURL(blob);
      originalUrlRef.current = nextOriginalUrl;
      setOriginalUrl(nextOriginalUrl);
      setCleanedUrl('');
      setCleanedBlob(null);
      setFileName(file.name);
      setDimensionsText(
        wasDownscaled
          ? `${width}×${height}px (scaled from ${originalWidth}×${originalHeight}px)`
          : `${width}×${height}px`
      );

      // Step 2: Decode image and precompute blurred illumination map once.
      const img = await loadImageFromBlob(blob);
      buffersRef.current = prepareDocumentBuffers(img);
      setDimensions({ width, height, tick: Date.now() });
    } catch (err) {
      setError(err?.message || 'Could not load document photo.');
      setIsProcessing(false);
    } finally {
      setIsLoadingFile(false);
    }
  };

  const handleDownloadPng = () => {
    if (!cleanedBlob) return;
    downloadBlob(cleanedBlob, buildOutputFilename(fileName, 'cleaned', 'png'));
  };

  const handleDownloadPdf = async () => {
    if (!cleanedBlob || !dimensions) return;
    setIsExportingPdf(true);
    setError('');

    try {
      // Convert cleaned PNG blob into a data URL for jsPDF.
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('Failed to read cleaned image.'));
        reader.readAsDataURL(cleanedBlob);
      });

      const isLandscape = dimensions.width > dimensions.height;
      const pdf = new jsPDF({
        orientation: isLandscape ? 'landscape' : 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const maxWidth = pageWidth - margin * 2;
      const maxHeight = pageHeight - margin * 2;

      const scale = Math.min(
        maxWidth / dimensions.width,
        maxHeight / dimensions.height
      );
      const drawWidth = dimensions.width * scale;
      const drawHeight = dimensions.height * scale;
      const offsetX = (pageWidth - drawWidth) / 2;
      const offsetY = (pageHeight - drawHeight) / 2;

      pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, drawWidth, drawHeight);
      pdf.save(buildOutputFilename(fileName, 'cleaned', 'pdf'));
    } catch (err) {
      setError(err?.message || 'Failed to export cleaned document as PDF.');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const busy = isLoadingFile || isExportingPdf;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Clean Document
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Flatten shadows and uneven lighting, whiten paper backgrounds, and sharpen text contrast.
        </p>
      </div>

      <DropZone
        label="Upload a photo of a paper document"
        title="Drop a scanned photo or document image here"
        description="Supports JPG, PNG, and WebP. Photos larger than 2000px are downscaled automatically."
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        onFileSelect={handleFileSelect}
        disabled={busy}
        compact={Boolean(originalUrl)}
      />

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {originalUrl && (
        <div className="grid grid-cols-1 gap-5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50 sm:grid-cols-2 sm:items-center">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor={sliderId}
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Strength
              </label>
              <span className="tabular-nums text-sm font-semibold text-teal-700 dark:text-teal-300">
                {strength}
              </span>
            </div>
            <input
              id={sliderId}
              type="range"
              min={0}
              max={100}
              value={strength}
              disabled={isLoadingFile}
              onChange={(e) => setStrength(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-teal-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 dark:bg-slate-800 dark:accent-teal-400"
            />
            <div className="flex justify-between text-xs text-slate-400 dark:text-slate-500">
              <span>0 (Original)</span>
              <span>100 (Crisp)</span>
            </div>
          </div>

          <div className="space-y-2">
            <span
              id="doc-mode-label"
              className="block text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Output Mode
            </span>
            <div
              role="group"
              aria-labelledby="doc-mode-label"
              className="inline-flex w-full rounded-xl bg-slate-200/80 p-1 dark:bg-slate-800"
            >
              <button
                type="button"
                aria-pressed={mode === 'color'}
                disabled={isLoadingFile}
                onClick={() => setMode('color')}
                className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                  mode === 'color'
                    ? 'bg-white text-teal-700 shadow-sm dark:bg-slate-900 dark:text-teal-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Color
              </button>
              <button
                type="button"
                aria-pressed={mode === 'bw'}
                disabled={isLoadingFile}
                onClick={() => setMode('bw')}
                className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
                  mode === 'bw'
                    ? 'bg-white text-teal-700 shadow-sm dark:bg-slate-900 dark:text-teal-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                Black &amp; White
              </button>
            </div>
          </div>
        </div>
      )}

      <ImagePair
        originalUrl={originalUrl}
        resultUrl={cleanedUrl}
        originalLabel="Original Photo"
        resultLabel="Cleaned Document"
        isProcessing={isLoadingFile || isProcessing}
        processingText="Removing shadows and enhancing contrast..."
        dimensionsText={dimensionsText}
      />

      {originalUrl && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
            {isLoadingFile || isProcessing
              ? 'Updating preview...'
              : cleanedBlob
                ? `Cleaned preview ready for ${fileName}`
                : ''}
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={busy || isProcessing || !cleanedBlob}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-900"
            >
              {isExportingPdf ? 'Creating PDF...' : 'Download as PDF'}
            </button>

            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={busy || isProcessing || !cleanedBlob}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 dark:focus-visible:ring-offset-slate-900"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3"
                />
              </svg>
              Download PNG
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
