import type { ComplianceReport } from '@/lib/compliance/compliance-engine';
import type { PlayKitProject } from '@/lib/types/playkit';

export function buildPublishingChecklistMarkdown(
  project: PlayKitProject,
  report: ComplianceReport
): string {
  const lines = [
    `# Google Play Publishing Checklist — ${project.name}`,
    ``,
    `- **Package Name:** \`${project.packageName}\``,
    `- **Developer:** ${project.developerName}`,
    `- **Category:** ${project.category}`,
    `- **Validation Rule Set:** ${report.ruleSetLabel}`,
    `- **Technical Status:** ${report.technicallyReady ? 'All required technical checks passed' : `${report.failedCount} technical issue(s) remaining`}`,
    ``,
    `> ${report.disclaimer}`,
    ``,
    `## Technical Checks`,
    ...report.checks.map(
      (c) =>
        `- [${c.status === 'passed' ? 'x' : ' '}] **${c.label}** (${c.status.toUpperCase()}): ${c.actualValue} — Expected: ${c.expectedValue}${c.recommendation ? ` | Fix: ${c.recommendation}` : ''}`
    ),
    ``,
    `## Pre-Submission Play Console Reminders`,
    `- [ ] Confirm privacy policy URL & Data Safety form in Play Console`,
    `- [ ] Complete Content Rating (IARC) questionnaire`,
    `- [ ] Verify signed Android App Bundle (.aab) matches \`${project.packageName}\``,
    `- [ ] Review localized store listings before rolling out to production`,
  ];

  return lines.join('\n');
}

export function buildProjectManifestJson(
  project: PlayKitProject,
  report: ComplianceReport
): string {
  return JSON.stringify(
    {
      schema: 'playkit.publishing-manifest.v1',
      exportedAt: new Date().toISOString(),
      project: {
        id: project.id,
        name: project.name,
        packageName: project.packageName,
        developerName: project.developerName,
        category: project.category,
        language: project.language,
        targetAudience: project.targetAudience,
        targetCountries: project.targetCountries,
        brandColors: project.brandColors,
      },
      assetsCount: {
        sourceScreenshots: project.screenshots.length,
        canvases: project.canvases.length,
        localizations: Object.keys(project.localizations).length,
      },
      compliance: report,
    },
    null,
    2
  );
}
