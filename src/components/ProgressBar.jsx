/**
 * Accessible progress bar for model download / image processing states.
 */
export function ProgressBar({ value = 0, label = 'Processing...', indeterminate = false }) {
  const clamped = Math.min(100, Math.max(0, Math.round(value)));

  return (
    <div className="space-y-2" aria-live="polite">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-slate-700 dark:text-slate-200">
          {label}
        </span>
        {!indeterminate && (
          <span className="tabular-nums font-semibold text-teal-700 dark:text-teal-300">
            {clamped}%
          </span>
        )}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={indeterminate ? undefined : clamped}
        className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
      >
        <div
          className={`h-full rounded-full bg-teal-600 transition-all duration-200 dark:bg-teal-400 ${
            indeterminate ? 'w-1/2 animate-pulse' : ''
          }`}
          style={indeterminate ? undefined : { width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
