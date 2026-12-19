import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  FileCheck2,
  Wand2,
  XCircle,
} from 'lucide-react';
import { runGooglePlayComplianceAudit } from '@/lib/compliance/compliance-engine';
import {
  autoFixComplianceIssues,
  isAutoFixableRule,
} from '@/lib/compliance/auto-fix';
import type { ComplianceCheckItem } from '@/lib/compliance/image-validator';
import { exportCanvasDocumentBlob, triggerBlobDownload } from '@/lib/export/image-exporter';
import { exportProjectPublishingZip } from '@/lib/export/zip-exporter';
import type { CanvasDocument, ExportRecord, PlayKitProject } from '@/lib/types/playkit';

interface ComplianceExportPanelProps {
  project: PlayKitProject;
  onUpdateProject: (updated: PlayKitProject) => Promise<void>;
  onRecordExport: (record: ExportRecord) => Promise<void>;
}

export const ComplianceExportPanel: React.FC<ComplianceExportPanelProps> = ({
  project,
  onUpdateProject,
  onRecordExport,
}) => {
  const [zipStatus, setZipStatus] = useState<{ label: string; percent: number } | null>(null);
  const [exportingDocId, setExportingDocId] = useState<string | null>(null);
  const [fixingId, setFixingId] = useState<string | null>(null);
  const [fixSummary, setFixSummary] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const report = useMemo(() => runGooglePlayComplianceAudit(project), [project]);
  const fixableFailedCount = useMemo(
    () =>
      report.checks.filter(
        (c) => c.status === 'failed' && isAutoFixableRule(c.ruleCode)
      ).length,
    [report.checks]
  );

  const handleAutoFix = async (targetCheck?: ComplianceCheckItem) => {
    setError(null);
    setFixSummary(null);
    setFixingId(targetCheck ? targetCheck.id : '__all__');
    try {
      const result = await autoFixComplianceIssues(project, targetCheck);
      if (result.fixedCount > 0) {
        await onUpdateProject(result.project);
        setFixSummary(result.summary);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-fix failed.');
    } finally {
      setFixingId(null);
    }
  };

  const handleDownloadAsset = async (doc: CanvasDocument, format: 'png' | 'jpeg') => {
    setError(null);
    setExportingDocId(`${doc.id}-${format}`);
    try {
      const blob = await exportCanvasDocumentBlob({ doc, format });
      const ext = format === 'jpeg' ? 'jpg' : 'png';
      const fileName = `${doc.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
      triggerBlobDownload(blob, fileName);
      await onRecordExport({
        id: crypto.randomUUID(),
        projectId: project.id,
        projectName: project.name,
        ownerUid: project.ownerUid,
        kind:
          doc.kind === 'app_icon'
            ? 'app_icon'
            : doc.kind === 'feature_graphic'
              ? 'feature_graphic'
              : 'screenshot',
        fileName,
        format,
        sizeBytes: blob.size,
        createdAt: new Date().toISOString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Asset export failed.');
    } finally {
      setExportingDocId(null);
    }
  };

  const handleDownloadZip = async () => {
    setError(null);
    setZipStatus({ label: 'Preparing publishing package...', percent: 5 });
    try {
      const { blob, fileName } = await exportProjectPublishingZip(project, (label, percent) => {
        setZipStatus({ label, percent });
      });
      await onRecordExport({
        id: crypto.randomUUID(),
        projectId: project.id,
        projectName: project.name,
        ownerUid: project.ownerUid,
        kind: 'zip_package',
        fileName,
        format: 'zip',
        sizeBytes: blob.size,
        createdAt: new Date().toISOString(),
      });
      setTimeout(() => setZipStatus(null), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ZIP export failed.');
      setZipStatus(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header + ZIP CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Google Play Compliance &amp; Export Center
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {report.ruleSetLabel} · Deterministic spec verification before downloading your complete store bundle.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {fixableFailedCount > 0 && (
            <button
              type="button"
              onClick={() => void handleAutoFix()}
              disabled={Boolean(fixingId) || Boolean(zipStatus)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Wand2 className="w-4 h-4" />
              <span>
                {fixingId === '__all__'
                  ? 'Fixing Issues...'
                  : `Auto-Fix All (${fixableFailedCount})`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={Boolean(zipStatus) || Boolean(fixingId)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Archive className="w-4 h-4" />
            <span>{zipStatus ? `${zipStatus.percent}% — ${zipStatus.label}` : 'Download Publishing ZIP'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {fixSummary && fixSummary.length > 0 && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-950/40 px-4 py-3 text-xs text-emerald-800 dark:text-emerald-200 space-y-1">
          <div className="font-semibold flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Automatically fixed {fixSummary.length} item{fixSummary.length > 1 ? 's' : ''}:</span>
          </div>
          <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
            {fixSummary.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Technical Status</div>
          <div className="text-lg font-display font-bold mt-1 text-slate-900 dark:text-white">
            {report.technicallyReady ? 'Ready to Package' : 'Action Required'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Passed Checks</div>
          <div className="text-2xl font-mono font-bold tabular-nums mt-1 text-emerald-600">
            {report.passedCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Warnings</div>
          <div className="text-2xl font-mono font-bold tabular-nums mt-1 text-amber-600">
            {report.warningCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Failed Checks</div>
          <div className="text-2xl font-mono font-bold tabular-nums mt-1 text-red-600">
            {report.failedCount}
          </div>
        </div>
      </div>

      {/* Compliance Disclaimer */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/70 px-4 py-3 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
        <FileCheck2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
        <span>{report.disclaimer}</span>
      </div>

      {/* Validator Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Asset &amp; Metadata Validation Matrix
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4">Check</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Current Value</th>
                <th className="py-2.5 px-4">Play Store Requirement</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {report.checks.map((item) => {
                const canAutoFix =
                  item.status === 'failed' && isAutoFixableRule(item.ruleCode);
                return (
                  <tr key={item.id} className="align-top">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {item.label}
                      </div>
                      {item.recommendation && (
                        <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                          Fix: {item.recommendation}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {item.status === 'passed' && (
                        <span className="inline-flex items-center gap-1.5 text-emerald-600 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Passed
                        </span>
                      )}
                      {item.status === 'warning' && (
                        <span className="inline-flex items-center gap-1.5 text-amber-600 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5" /> Warning
                        </span>
                      )}
                      {item.status === 'failed' && (
                        <span className="inline-flex items-center gap-1.5 text-red-600 font-medium">
                          <XCircle className="w-3.5 h-3.5" /> Failed
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {item.actualValue}
                    </td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400">
                      {item.expectedValue}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canAutoFix ? (
                        <button
                          type="button"
                          disabled={Boolean(fixingId)}
                          onClick={() => void handleAutoFix(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 disabled:opacity-50 cursor-pointer"
                        >
                          <Wand2 className="w-3 h-3" />
                          <span>{fixingId === item.id ? 'Fixing...' : 'Auto-Fix'}</span>
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Asset Downloads */}
      <div className="space-y-3">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
          Individual Asset Downloads (Sharp Processed)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {project.canvases.map((doc) => (
            <div
              key={doc.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {doc.name}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {doc.width}×{doc.height} px · {doc.kind.replace('_', ' ')}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={exportingDocId === `${doc.id}-png`}
                  onClick={() => void handleDownloadAsset(doc, 'png')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>PNG</span>
                </button>
                {doc.kind !== 'app_icon' && (
                  <button
                    type="button"
                    disabled={exportingDocId === `${doc.id}-jpeg`}
                    onClick={() => void handleDownloadAsset(doc, 'jpeg')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span>JPEG</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
