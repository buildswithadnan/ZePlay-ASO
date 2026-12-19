import React, { useState } from 'react';
import { Upload, Wand2, X } from 'lucide-react';
import {
  PLAY_STORE_CATEGORIES,
  SUPPORTED_LANGUAGES,
  type PlayKitProject,
  type ScreenshotAssetRecord,
  type SupportedLocale,
} from '@/lib/types/playkit';
import { assetStorageProvider, localAssetAdapter } from '@/lib/storage/storage-provider';
import { buildDefaultConcepts, generateProjectCanvasSuite } from '@/lib/editor/document-schema';
import { generateSampleAndroidScreenFiles } from '@/src/lib/sample-app';

interface CreateProjectModalProps {
  ownerUid: string;
  onClose: () => void;
  onCreate: (project: PlayKitProject) => Promise<void>;
}

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({
  ownerUid,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('Productivity');
  const [description, setDescription] = useState('');
  const [packageName, setPackageName] = useState('');
  const [developerName, setDeveloperName] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [targetCountries, setTargetCountries] = useState('United States, United Kingdom, Canada');
  const [language, setLanguage] = useState<SupportedLocale>('en');
  const [primaryColor, setPrimaryColor] = useState('#2563EB');
  const [secondaryColor, setSecondaryColor] = useState('#0F172A');
  const [accentColor, setAccentColor] = useState('#0EA5E9');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [initialScreenshots, setInitialScreenshots] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogoChange = (file: File | null) => {
    if (logoPreview) URL.revokeObjectURL(logoPreview);
    setLogoFile(file);
    setLogoPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleLoadSampleApp = async () => {
    setError(null);
    const sample = await generateSampleAndroidScreenFiles();
    setName('FocusLedger');
    setCategory('Finance');
    setDescription(
      'Track daily spending, automate savings vaults, set category budgets, and scan paper receipts in seconds with zero spreadsheet clutter.'
    );
    setPackageName('com.focusledger.android');
    setDeveloperName('FocusLedger Studio');
    setTargetAudience('Young professionals and freelancers managing monthly budgets');
    setTargetCountries('United States, United Kingdom, Germany, Pakistan');
    setLanguage('en');
    setPrimaryColor('#2563EB');
    setSecondaryColor('#0F172A');
    setAccentColor('#0EA5E9');
    handleLogoChange(sample.logo);
    setInitialScreenshots(sample.screenshots);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Enter an application name.');
      return;
    }
    const cleanPkg =
      packageName.trim() ||
      `com.playkit.${name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 18) || 'app'}`;

    setSaving(true);
    try {
      let logoAssetId: string | undefined;
      if (logoFile) {
        const storedLogo = await assetStorageProvider.upload(logoFile, { role: 'logo' });
        logoAssetId = storedLogo.id;
      }

      const screenshots: ScreenshotAssetRecord[] = [];
      for (let i = 0; i < initialScreenshots.length; i++) {
        const file = initialScreenshots[i];
        const stored = await localAssetAdapter.upload(file, { role: 'screenshot', order: i });
        screenshots.push({
          id: crypto.randomUUID(),
          assetId: stored.id,
          fileName: stored.fileName,
          mimeType: stored.mimeType,
          width: stored.width || 1080,
          height: stored.height || 1920,
          sizeBytes: stored.sizeBytes,
          order: i,
          createdAt: stored.createdAt,
        });
      }

      const now = new Date().toISOString();
      const baseProject: PlayKitProject = {
        id: crypto.randomUUID(),
        ownerUid,
        name: name.trim(),
        category,
        description: description.trim(),
        packageName: cleanPkg,
        developerName: developerName.trim() || 'Independent Developer',
        targetAudience: targetAudience.trim() || 'Android users',
        targetCountries: targetCountries.trim() || 'Global',
        language,
        brandColors: {
          primary: primaryColor,
          secondary: secondaryColor,
          accent: accentColor,
        },
        logoAssetId,
        screenshots,
        concepts: [],
        canvases: [],
        localizations: {},
        createdAt: now,
        updatedAt: now,
      };

      const concepts = buildDefaultConcepts(baseProject);
      baseProject.concepts = concepts;
      baseProject.selectedConceptId = concepts[0].id;
      baseProject.canvases = generateProjectCanvasSuite(baseProject, concepts[0]);

      await onCreate(baseProject);
      if (logoPreview) URL.revokeObjectURL(logoPreview);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl overflow-hidden my-8">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Create Google Play Project
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All files and editable canvas documents persist locally in IndexedDB.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSampleApp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Load Sample App</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-900/50 dark:bg-red-950/40 px-4 py-2.5 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Application Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. FocusLedger"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Play Store Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {PLAY_STORE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Application Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize what your Android app does and its primary user benefit..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Android Package Name
              </label>
              <input
                type="text"
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                placeholder="com.company.appname"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Developer / Studio Name
              </label>
              <input
                type="text"
                value={developerName}
                onChange={(e) => setDeveloperName(e.target.value)}
                placeholder="e.g. Horizon Mobile Labs"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Target Audience
              </label>
              <input
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="Students, runners, teams..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Target Countries
              </label>
              <input
                type="text"
                value={targetCountries}
                onChange={(e) => setTargetCountries(e.target.value)}
                placeholder="US, UK, DE..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Primary Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLocale)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.name} ({lang.nativeName})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Brand Color Palette
              </label>
              <div className="flex items-center gap-4">
                {[
                  { label: 'Primary', value: primaryColor, set: setPrimaryColor },
                  { label: 'Secondary', value: secondaryColor, set: setSecondaryColor },
                  { label: 'Accent', value: accentColor, set: setAccentColor },
                ].map((c) => (
                  <label key={c.label} className="flex flex-col items-center gap-1 text-[11px] text-slate-500">
                    <input
                      type="color"
                      value={c.value}
                      onChange={(e) => c.set(e.target.value)}
                      className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent p-0.5"
                    />
                    <span>{c.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                App Logo (Optional)
              </label>
              <div className="flex items-center gap-3">
                {logoPreview ? (
                  <img
                    src={logoPreview}
                    alt="App logo preview"
                    className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-400">
                    <Upload className="w-4 h-4" />
                  </div>
                )}
                <label className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  <span>{logoFile ? 'Replace Logo' : 'Upload PNG/JPG'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleLogoChange(e.target.files?.[0] ?? null)}
                  />
                </label>
                {initialScreenshots.length > 0 && (
                  <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                    {initialScreenshots.length} sample screens ready
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Creating Project...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
