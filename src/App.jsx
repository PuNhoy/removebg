import { useState } from 'react';
import { Tabs } from './components/Tabs';
import { BackgroundRemover } from './components/BackgroundRemover';
import { DocumentCleaner } from './components/DocumentCleaner';
import { WordToPdf } from './components/WordToPdf';

const TABS = [
  {
    id: 'bg-remove',
    label: 'Remove Background',
    icon: (
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
        />
      </svg>
    ),
  },
  {
    id: 'clean-doc',
    label: 'Clean Document',
    icon: (
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
        />
      </svg>
    ),
  },
  {
    id: 'word-pdf',
    label: 'Word to PDF',
    icon: (
      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
        />
      </svg>
    ),
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('bg-remove');

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-600 text-white shadow-sm dark:bg-teal-500 dark:text-slate-950"
                aria-hidden="true"
              >
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M7 4V2m10 2V2M5 8h14M5 12h14m-7 4h7M5 16h2m-2 4h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Scan Toolkit
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Remove backgrounds, clean document scans, and convert Word files to PDF.
                </p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800 dark:border-teal-800/70 dark:bg-teal-950/60 dark:text-teal-300">
              <span className="h-2 w-2 rounded-full bg-teal-500" aria-hidden="true" />
              100% Client-Side • Files stay on device
            </span>
          </div>

          <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />
        </header>

        <main className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <section
            id="panel-bg-remove"
            role="tabpanel"
            aria-labelledby="tab-bg-remove"
            hidden={activeTab !== 'bg-remove'}
          >
            <BackgroundRemover />
          </section>

          <section
            id="panel-clean-doc"
            role="tabpanel"
            aria-labelledby="tab-clean-doc"
            hidden={activeTab !== 'clean-doc'}
          >
            <DocumentCleaner />
          </section>

          <section
            id="panel-word-pdf"
            role="tabpanel"
            aria-labelledby="tab-word-pdf"
            hidden={activeTab !== 'word-pdf'}
          >
            <WordToPdf />
          </section>
        </main>
      </div>
    </div>
  );
}
