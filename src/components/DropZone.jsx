import { useId } from 'react';
import { useFileDrop } from '../hooks/useFileDrop';

/**
 * Reusable drag-and-drop + click-to-choose zone with dashed border,
 * drag-over highlight, keyboard activation (Enter / Space), and aria labels.
 */
export function DropZone({
  id,
  label,
  title,
  description,
  accept,
  onFileSelect,
  disabled = false,
  compact = false,
}) {
  const generatedId = useId();
  const inputId = id || generatedId;

  const { isDragging, openFilePicker, dropProps, inputProps } = useFileDrop({
    onFiles: (files) => {
      if (files[0]) onFileSelect(files[0]);
    },
    disabled,
  });

  const handleKeyDown = (event) => {
    if (disabled) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openFilePicker();
    }
  };

  return (
    <div>
      <label htmlFor={inputId} className="sr-only">
        {label || title}
      </label>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        aria-label={label || title}
        onClick={openFilePicker}
        onKeyDown={handleKeyDown}
        {...dropProps}
        className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed text-center transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 ${
          compact ? 'px-5 py-6' : 'px-6 py-12'
        } ${
          disabled
            ? 'cursor-not-allowed border-slate-200 bg-slate-100/70 opacity-60 dark:border-slate-800 dark:bg-slate-900/50'
            : isDragging
              ? 'border-teal-500 bg-teal-50/90 shadow-inner dark:border-teal-400 dark:bg-teal-950/40'
              : 'border-slate-300 bg-slate-50/70 hover:border-teal-500 hover:bg-teal-50/40 dark:border-slate-700 dark:bg-slate-900/40 dark:hover:border-teal-400 dark:hover:bg-teal-950/20'
        }`}
      >
        <input
          id={inputId}
          type="file"
          accept={accept}
          className="sr-only"
          {...inputProps}
        />

        <div
          className={`mb-3 flex h-12 w-12 items-center justify-center rounded-xl transition-colors ${
            isDragging
              ? 'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950'
              : 'bg-teal-100 text-teal-700 group-hover:bg-teal-600 group-hover:text-white dark:bg-teal-900/60 dark:text-teal-300 dark:group-hover:bg-teal-500 dark:group-hover:text-slate-950'
          }`}
          aria-hidden="true"
        >
          <svg
            className="h-6 w-6"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
            />
          </svg>
        </div>

        <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
          {isDragging ? 'Drop your file here' : title}
        </p>
        {description && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {description}
          </p>
        )}
        <span className="mt-4 inline-flex items-center rounded-lg bg-white px-3.5 py-1.5 text-xs font-medium text-teal-700 shadow-sm ring-1 ring-slate-200 transition-colors group-hover:ring-teal-400 dark:bg-slate-800 dark:text-teal-300 dark:ring-slate-700">
          Choose file or drag &amp; drop
        </span>
      </div>
    </div>
  );
}
