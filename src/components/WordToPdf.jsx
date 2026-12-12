import { useRef, useState } from 'react';
import mammoth from 'mammoth';
import html2pdf from 'html2pdf.js';
import { DropZone } from './DropZone';
import { buildOutputFilename } from '../utils/imageUtils';

export function WordToPdf() {
  const [fileName, setFileName] = useState('');
  const [htmlContent, setHtmlContent] = useState('');
  const [warnings, setWarnings] = useState([]);
  const [isReading, setIsReading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const pageRef = useRef(null);

  const handleFileSelect = async (file) => {
    setError('');
    setNotice('');
    setWarnings([]);

    const lowerName = (file.name || '').toLowerCase();

    // Show a friendly explanation for legacy binary .doc files.
    if (lowerName.endsWith('.doc') && !lowerName.endsWith('.docx')) {
      setNotice(
        `Legacy ".doc" files cannot be converted directly in the browser. Please open "${file.name}" in Microsoft Word, LibreOffice, or Google Docs and save it as a ".docx" file first.`
      );
      return;
    }

    if (!lowerName.endsWith('.docx')) {
      setError(
        `"${file.name}" is not a .docx file. Please select a Microsoft Word (.docx) document.`
      );
      return;
    }

    setIsReading(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      // Convert .docx to HTML with embedded base64 images via mammoth.
      const result = await mammoth.convertToHtml(
        { arrayBuffer },
        {
          includeDefaultStyleMap: true,
        }
      );

      setFileName(file.name);
      setHtmlContent(result.value || '<p>(Empty document)</p>');
      setWarnings(
        (result.messages || [])
          .filter((msg) => msg.type === 'warning')
          .map((msg) => msg.message)
      );
    } catch (err) {
      setError(
        err?.message ||
          'Could not read this .docx file. Make sure it is a valid, unencrypted Word document.'
      );
      setHtmlContent('');
      setFileName('');
    } finally {
      setIsReading(false);
    }
  };

  const handleConvertToPdf = async () => {
    if (!pageRef.current || !htmlContent) return;
    setIsExporting(true);
    setError('');

    try {
      const pdfFilename = buildOutputFilename(fileName, '', 'pdf');
      await html2pdf()
        .set({
          margin: [15, 15, 15, 15],
          filename: pdfFilename,
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            backgroundColor: '#ffffff',
          },
          jsPDF: {
            unit: 'mm',
            format: 'a4',
            orientation: 'portrait',
          },
          pagebreak: { mode: ['avoid-all', 'css', 'legacy'] },
        })
        .from(pageRef.current)
        .save();
    } catch (err) {
      setError(err?.message || 'Failed to generate PDF from document.');
    } finally {
      setIsExporting(false);
    }
  };

  const busy = isReading || isExporting;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Word to PDF
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Preview your <code className="font-mono text-xs">.docx</code> document on an A4 sheet and export it to PDF locally.
        </p>
      </div>

      <DropZone
        label="Upload a .docx Word document"
        title="Drop a .docx file here"
        description="Supports headings, paragraphs, lists, tables, and embedded images."
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        onFileSelect={handleFileSelect}
        disabled={busy}
        compact={Boolean(htmlContent)}
      />

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {isReading && (
        <div
          aria-live="polite"
          className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-200"
        >
          <svg
            className="h-5 w-5 animate-spin text-teal-600 dark:text-teal-400"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
          <span>Converting document preview...</span>
        </div>
      )}

      {htmlContent && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-slate-600 dark:text-slate-400" aria-live="polite">
              Previewing <span className="font-semibold text-slate-900 dark:text-slate-100">{fileName}</span>
            </div>

            <button
              type="button"
              onClick={handleConvertToPdf}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 dark:focus-visible:ring-offset-slate-900"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3"
                />
              </svg>
              {isExporting ? 'Generating PDF...' : 'Convert to PDF'}
            </button>
          </div>

          {warnings.length > 0 && (
            <details className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
              <summary className="cursor-pointer font-medium">
                {warnings.length} conversion {warnings.length === 1 ? 'note' : 'notes'}
              </summary>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </details>
          )}

          {/* White A4-proportioned preview surface */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-slate-200/70 p-4 dark:border-slate-800 dark:bg-slate-950/70 sm:p-6">
            <div className="mx-auto w-full max-w-[210mm] rounded-sm bg-white p-8 shadow-md ring-1 ring-slate-900/5 sm:p-[15mm] min-h-[297mm]">
              <div
                ref={pageRef}
                className="docx-content"
                dangerouslySetInnerHTML={{ __html: htmlContent }}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
