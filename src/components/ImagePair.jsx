/**
 * Side-by-side Before / After image comparison cards.
 * Supports checkerboard transparency display on the result pane and loading state.
 */
export function ImagePair({
  originalUrl,
  resultUrl,
  originalLabel = 'Original',
  resultLabel = 'Result',
  checkerboard = false,
  isProcessing = false,
  processingText = 'Processing image...',
  dimensionsText = '',
}) {
  if (!originalUrl) return null;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <figcaption className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:border-slate-800 dark:text-slate-300">
          <span>{originalLabel}</span>
          {dimensionsText && (
            <span className="font-normal normal-case text-slate-400 dark:text-slate-500">
              {dimensionsText}
            </span>
          )}
        </figcaption>
        <div className="flex min-h-[240px] items-center justify-center bg-slate-100 p-4 dark:bg-slate-950/60">
          <img
            src={originalUrl}
            alt={originalLabel}
            className="max-h-96 w-auto rounded-lg object-contain shadow-sm"
          />
        </div>
      </figure>

      <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <figcaption className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:border-slate-800 dark:text-slate-300">
          <span>{resultLabel}</span>
          {isProcessing && (
            <span className="inline-flex items-center gap-1.5 font-medium normal-case text-teal-600 dark:text-teal-400">
              <span className="h-2 w-2 animate-ping rounded-full bg-teal-500" />
              Working
            </span>
          )}
        </figcaption>
        <div
          className={`relative flex min-h-[240px] items-center justify-center p-4 ${
            checkerboard
              ? 'bg-checkerboard'
              : 'bg-slate-100 dark:bg-slate-950/60'
          }`}
        >
          {resultUrl ? (
            <img
              src={resultUrl}
              alt={resultLabel}
              className="max-h-96 w-auto rounded-lg object-contain shadow-sm"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-center text-sm text-slate-500 dark:text-slate-400">
              {isProcessing ? (
                <>
                  <svg
                    className="h-7 w-7 animate-spin text-teal-600 dark:text-teal-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                    />
                  </svg>
                  <span>{processingText}</span>
                </>
              ) : (
                <span>Processed image will appear here</span>
              )}
            </div>
          )}
        </div>
      </figure>
    </div>
  );
}
