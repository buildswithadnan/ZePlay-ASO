import {
  GOOGLE_PLAY_COMPLIANCE_RULES_V2026_1,
  type GooglePlayComplianceRuleset,
} from './rules/google-play-rules';
import {
  validateAppIconDocument,
  validateFeatureGraphicDocument,
  validateScreenshots,
  type ComplianceCheckItem,
} from './image-validator';
import { validateListingMetadata } from './metadata-validator';
import type { PlayKitProject } from '@/lib/types/playkit';

export interface ComplianceReport {
  ruleSetVersion: string;
  ruleSetLabel: string;
  evaluatedAt: string;
  passedCount: number;
  warningCount: number;
  failedCount: number;
  technicallyReady: boolean;
  disclaimer: string;
  checks: ComplianceCheckItem[];
}

export function runGooglePlayComplianceAudit(
  project: PlayKitProject,
  rules: GooglePlayComplianceRuleset = GOOGLE_PLAY_COMPLIANCE_RULES_V2026_1
): ComplianceReport {
  const iconDoc = project.canvases.find((c) => c.kind === 'app_icon');
  const fgDoc = project.canvases.find((c) => c.kind === 'feature_graphic');

  const checks: ComplianceCheckItem[] = [
    ...validateAppIconDocument(iconDoc, rules),
    ...validateFeatureGraphicDocument(fgDoc, rules),
    ...validateScreenshots(project.screenshots, project.canvases, rules),
    ...validateListingMetadata(project, rules),
  ];

  const passedCount = checks.filter((c) => c.status === 'passed').length;
  const warningCount = checks.filter((c) => c.status === 'warning').length;
  const failedCount = checks.filter((c) => c.status === 'failed').length;

  return {
    ruleSetVersion: rules.version,
    ruleSetLabel: rules.effectiveLabel,
    evaluatedAt: new Date().toISOString(),
    passedCount,
    warningCount,
    failedCount,
    technicallyReady: failedCount === 0,
    disclaimer:
      'Technical specification validation checks dimensions, formats, color alpha rules, and character limits. Final store approval remains subject to Google Play Console policy & human content review.',
    checks,
  };
}
