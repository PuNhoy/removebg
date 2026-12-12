import { useEffect, useRef, useState } from 'react';
import { removeBackground } from '@imgly/background-removal';
import { DropZone } from './DropZone';
import { ImagePair } from './ImagePair';
import { ProgressBar } from './ProgressBar';
import {
  buildOutputFilename,
  downscaleImageIfNeeded,
  downloadBlob,
  isSupportedImageFile,
} from '../utils/imageUtils';

/**
 * Formats @imgly/background-removal progress keys into user-friendly labels.
 */
function formatStageLabel(key) {
  if (!key) return 'Preparing AI background removal...';
  if (key.startsWith('fetch:')) {
    return 'Downloading AI model assets (cached locally after first run)...';
  }
  if (key.startsWith('compute:')) {
    return 'Analyzing subject and removing background...';
  }
  return 'Processing image...';
}

export function BackgroundRemover() {
  const [fileName, setFileName] = useState('');
  const [originalUrl, setOriginalUrl] = useState('');
  const [resultUrl, setResultUrl] = useState('');
  const [resultBlob, setResultBlob] = useState(null);
  const [dimensionsText, setDimensionsText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState('');

  const originalUrlRef = useRef('');
  const resultUrlRef = useRef('');
  const jobIdRef = useRef(0);

  // Revoke object URLs on unmount to avoid leaking memory.
  useEffect(() => {
    return () => {
      if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
      if (resultUrlRef.current) URL.revokeObjectURL(resultUrlRef.current);
    };
  }, []);

  const clearPreviousUrls = () => {
    if (originalUrlRef.current) {
      URL.revokeObjectURL(originalUrlRef.current);
      originalUrlRef.current = '';
    }
    if (resultUrlRef.current) {
      URL.revokeObjectURL(resultUrlRef.current);
      resultUrlRef.current = '';
    }
  };

  const handleFileSelect = async (file) => {
    setError('');

    if (!isSupportedImageFile(file)) {
      setError(
        `"${file.name}" is not a supported image. Please choose a JPG, PNG, or WebP file.`
      );
      return;
    }

    const currentJobId = ++jobIdRef.current;
    clearPreviousUrls();

    setFileName(file.name);
    setResultUrl('');
    setResultBlob(null);
    setIsProcessing(true);
    setProgress(0);
    setProgressLabel('Preparing image...');

    try {
      // Step 1: Downscale oversized images (> 2000px) so inference stays fast and memory-safe.
      const { blob, width, height, wasDownscaled, originalWidth, originalHeight } =
        await downscaleImageIfNeeded(file);

      if (jobIdRef.current !== currentJobId) return;

      const nextOriginalUrl = URL.createObjectURL(blob);
      originalUrlRef.current = nextOriginalUrl;
      setOriginalUrl(nextOriginalUrl);
      setDimensionsText(
        wasDownscaled
          ? `${width}×${height}px (scaled from ${originalWidth}×${originalHeight}px)`
          : `${width}×${height}px`
      );

      // Step 2: Run client-side AI segmentation via @imgly/background-removal.
      const outputBlob = await removeBackground(blob, {
        output: {
          format: 'image/png',
          quality: 1,
        },
        progress: (key, current, total) => {
          if (jobIdRef.current !== currentJobId) return;
          setProgressLabel(formatStageLabel(key));
          if (total > 0) {
            setProgress(Math.min(100, Math.round((current / total) * 100)));
          }
        },
      });

      if (jobIdRef.current !== currentJobId) return;

      const nextResultUrl = URL.createObjectURL(outputBlob);
      resultUrlRef.current = nextResultUrl;
      setResultBlob(outputBlob);
      setResultUrl(nextResultUrl);
      setProgress(100);
      setProgressLabel('Background removed');
    } catch (err) {
      if (jobIdRef.current !== currentJobId) return;
      setError(
        err?.message ||
          'Background removal failed. Please try another JPG, PNG, or WebP image.'
      );
    } finally {
      if (jobIdRef.current === currentJobId) {
        setIsProcessing(false);
      }
    }
  };

  const handleDownloadPng = () => {
    if (!resultBlob) return;
    downloadBlob(resultBlob, buildOutputFilename(fileName, 'no-bg', 'png'));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Remove Background
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          AI-powered cutout that runs directly in your browser and outputs a transparent PNG.
        </p>
      </div>

      <DropZone
        label="Upload an image to remove its background"
        title="Drop a JPG, PNG, or WebP image here"
        description="Images wider or taller than 2000px are automatically downscaled before processing."
        accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
        onFileSelect={handleFileSelect}
        disabled={isProcessing}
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

      {isProcessing && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/50">
          <ProgressBar
            value={progress}
            label={progressLabel || 'Loading AI model...'}
            indeterminate={progress === 0}
          />
        </div>
      )}

      <ImagePair
        originalUrl={originalUrl}
        resultUrl={resultUrl}
        originalLabel="Original"
        resultLabel="Transparent Cutout"
        checkerboard
        isProcessing={isProcessing}
        processingText={progressLabel || 'Removing background...'}
        dimensionsText={dimensionsText}
      />

      {originalUrl && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
            {isProcessing
              ? 'Processing locally — please wait...'
              : resultBlob
                ? `Ready to download transparent PNG for ${fileName}`
                : ''}
          </p>

          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={isProcessing || !resultBlob}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 dark:focus-visible:ring-offset-slate-900"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3"
              />
            </svg>
            {isProcessing ? 'Processing...' : 'Download PNG'}
          </button>
        </div>
      )}
    </div>
  );
}
