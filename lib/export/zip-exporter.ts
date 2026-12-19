import JSZip from 'jszip';
import { runGooglePlayComplianceAudit } from '@/lib/compliance/compliance-engine';
import { exportCanvasDocumentBlob, triggerBlobDownload } from './image-exporter';
import { buildProjectManifestJson, buildPublishingChecklistMarkdown } from './package-builder';
import type { PlayKitProject } from '@/lib/types/playkit';

export async function exportProjectPublishingZip(
  project: PlayKitProject,
  onProgress?: (label: string, percent: number) => void
): Promise<{ blob: Blob; fileName: string }> {
  const zip = new JSZip();
  const slug = project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'playkit-app';

  const totalCanvases = Math.max(1, project.canvases.length);
  let processed = 0;

  for (const doc of project.canvases) {
    processed++;
    const pct = Math.round((processed / (totalCanvases + 2)) * 100);
    onProgress?.(`Rendering ${doc.name}...`, pct);

    if (doc.kind === 'app_icon') {
      const pngBlob = await exportCanvasDocumentBlob({
        doc,
        format: 'png',
        flattenAlpha: false,
      });
      zip.file('icon/app-icon-512x512.png', pngBlob);
    } else if (doc.kind === 'feature_graphic') {
      const pngBlob = await exportCanvasDocumentBlob({
        doc,
        format: 'png',
        flattenAlpha: true,
      });
      const jpgBlob = await exportCanvasDocumentBlob({
        doc,
        format: 'jpeg',
        flattenAlpha: true,
      });
      zip.file('feature-graphic/feature-graphic-1024x500-24bit.png', pngBlob);
      zip.file('feature-graphic/feature-graphic-1024x500.jpg', jpgBlob);
    } else if (doc.kind === 'screenshot_phone') {
      const pngBlob = await exportCanvasDocumentBlob({
        doc,
        format: 'png',
        flattenAlpha: true,
      });
      zip.file(`screenshots/phone/${doc.name.toLowerCase().replace(/\s+/g, '-')}.png`, pngBlob);
    } else if (doc.kind === 'screenshot_tablet') {
      const pngBlob = await exportCanvasDocumentBlob({
        doc,
        format: 'png',
        flattenAlpha: true,
      });
      zip.file(`screenshots/tablet/${doc.name.toLowerCase().replace(/\s+/g, '-')}.png`, pngBlob);
    }
  }

  onProgress?.('Packaging marketing & localized copy...', 88);

  if (project.marketing) {
    const { listing, hooks, channels, aso } = project.marketing;
    zip.file(
      'marketing/play-store-listing.txt',
      [
        `APP TITLE (${listing.title.length}/30):`,
        listing.title,
        '',
        `SHORT DESCRIPTION (${listing.shortDescription.length}/80):`,
        listing.shortDescription,
        '',
        `FULL DESCRIPTION (${listing.fullDescription.length}/4000):`,
        listing.fullDescription,
        '',
        'FEATURE HIGHLIGHTS:',
        ...listing.featureHighlights.map((f) => `- ${f}`),
      ].join('\n')
    );

    zip.file(
      'marketing/hooks-and-social.md',
      [
        `# Marketing Hooks (${hooks.length})`,
        ...hooks.map((h, i) => `${i + 1}. [${h.angle}] ${h.text}`),
        '',
        '## Social & Launch Copy',
        `### LinkedIn\n${channels.linkedinPost}`,
        `### X (Twitter)\n${channels.xPost}`,
        `### Instagram\n${channels.instagramCaption}`,
        `### Facebook\n${channels.facebookPost}`,
        `### Product Hunt\nTagline: ${channels.productHuntTagline}\n\n${channels.productHuntDescription}`,
        `### Website Hero\n${channels.websiteHeroHeadline}\n${channels.websiteHeroSubheadline}`,
        `### Email Announcement\nSubject: ${channels.emailSubject}\n\n${channels.emailBody}`,
      ].join('\n\n')
    );

    zip.file('marketing/aso-keywords.json', JSON.stringify(aso, null, 2));
  }

  for (const [locale, loc] of Object.entries(project.localizations)) {
    zip.file(
      `localized/${locale}/listing.txt`,
      [
        `LANGUAGE: ${loc.languageName} (${loc.locale})${loc.rtl ? ' [RTL]' : ''}`,
        `TITLE: ${loc.listing.title}`,
        `SHORT DESCRIPTION: ${loc.listing.shortDescription}`,
        '',
        'FULL DESCRIPTION:',
        loc.listing.fullDescription,
        '',
        'SCREENSHOT HEADLINES:',
        ...loc.screenCopy.map((s) => `- ${s.headline} — ${s.subtitle}`),
        '',
        'MARKETING SNIPPET:',
        loc.marketingSnippet,
      ].join('\n')
    );
  }

  const report = runGooglePlayComplianceAudit(project);
  zip.file('compliance-report.json', JSON.stringify(report, null, 2));
  zip.file('publishing-checklist.md', buildPublishingChecklistMarkdown(project, report));
  zip.file('playkit-manifest.json', buildProjectManifestJson(project, report));

  onProgress?.('Compressing ZIP archive...', 96);
  const blob = await zip.generateAsync({ type: 'blob' });
  const fileName = `${slug}-google-play-package.zip`;
  triggerBlobDownload(blob, fileName);
  onProgress?.('Export complete', 100);

  return { blob, fileName };
}
