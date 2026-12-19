import type { ComplianceCheckItem } from './image-validator';
import type { GooglePlayComplianceRuleset } from './rules/google-play-rules';
import type { PlayKitProject } from '@/lib/types/playkit';

export function validateListingMetadata(
  project: PlayKitProject,
  rules: GooglePlayComplianceRuleset
): ComplianceCheckItem[] {
  const title = project.marketing?.listing.title ?? project.name;
  const shortDesc = project.marketing?.listing.shortDescription ?? project.description.slice(0, 80);
  const fullDesc = project.marketing?.listing.fullDescription ?? project.description;

  const titleLen = title.trim().length;
  const shortLen = shortDesc.trim().length;
  const fullLen = fullDesc.trim().length;
  const pkgValid = rules.listing.packageNamePattern.test(project.packageName.trim());

  return [
    {
      id: 'meta-package',
      category: 'listing',
      ruleCode: 'PACKAGE_NAME_FORMAT',
      label: 'Android Package Name',
      status: pkgValid ? 'passed' : 'failed',
      actualValue: project.packageName || 'Empty',
      expectedValue: 'Reverse-DNS format (e.g. com.company.app)',
      recommendation: pkgValid
        ? undefined
        : 'Use lowercase reverse-DNS notation like com.studio.myapp.',
    },
    {
      id: 'meta-title',
      category: 'listing',
      ruleCode: 'TITLE_LENGTH',
      label: 'Store Listing App Title',
      status: titleLen > 0 && titleLen <= rules.listing.titleMax ? 'passed' : 'failed',
      actualValue: `${titleLen} / ${rules.listing.titleMax} chars`,
      expectedValue: `1–${rules.listing.titleMax} characters`,
      recommendation:
        titleLen === 0
          ? 'Enter an App Title in the Marketing Studio.'
          : titleLen > rules.listing.titleMax
            ? `Shorten App Title by ${titleLen - rules.listing.titleMax} characters.`
            : undefined,
    },
    {
      id: 'meta-short-desc',
      category: 'listing',
      ruleCode: 'SHORT_DESC_LENGTH',
      label: 'Short Description',
      status:
        shortLen > 0 && shortLen <= rules.listing.shortDescriptionMax ? 'passed' : 'failed',
      actualValue: `${shortLen} / ${rules.listing.shortDescriptionMax} chars`,
      expectedValue: `1–${rules.listing.shortDescriptionMax} characters`,
      recommendation:
        shortLen === 0
          ? 'Generate or enter a Short Description in the Marketing Studio.'
          : shortLen > rules.listing.shortDescriptionMax
            ? `Trim Short Description by ${shortLen - rules.listing.shortDescriptionMax} characters.`
            : undefined,
    },
    {
      id: 'meta-full-desc',
      category: 'listing',
      ruleCode: 'FULL_DESC_LENGTH',
      label: 'Full Description',
      status:
        fullLen > 0 && fullLen <= rules.listing.fullDescriptionMax
          ? fullLen < 120
            ? 'warning'
            : 'passed'
          : 'failed',
      actualValue: `${fullLen} / ${rules.listing.fullDescriptionMax} chars`,
      expectedValue: `120–${rules.listing.fullDescriptionMax} characters`,
      recommendation:
        fullLen > rules.listing.fullDescriptionMax
          ? `Reduce Full Description by ${fullLen - rules.listing.fullDescriptionMax} characters.`
          : fullLen < 120
            ? 'Expand Full Description in Marketing Studio for stronger ASO coverage.'
            : undefined,
    },
  ];
}
