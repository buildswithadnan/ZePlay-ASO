import React, { useState } from 'react';
import { Layers, ShieldCheck, Sparkles, Wand2 } from 'lucide-react';

interface AuthGateProps {
  onContinueLocally: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ onContinueLocally }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [mcpUrlCopied, setMcpUrlCopied] = useState(false);
  const [mcpCopyError, setMcpCopyError] = useState(false);
  const hostname = window.location.hostname.toLowerCase();
  const isLocalServer =
    hostname === 'localhost' ||
    hostname === '::1' ||
    hostname === '[::1]' ||
    hostname.startsWith('127.');
  const mcpUrl = isLocalServer
    ? `${window.location.origin}/mcp`
    : 'http://localhost:3000/mcp';

  const handleCopyMcpUrl = async () => {
    try {
      await navigator.clipboard.writeText(mcpUrl);
      setMcpUrlCopied(true);
      setMcpCopyError(false);
      window.setTimeout(() => setMcpUrlCopied(false), 2000);
    } catch {
      setMcpCopyError(true);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col">
      <header className="w-full border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-950/80 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            PlayKit AI
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#workflow" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Studio Workflow
            </a>
            <a href="#compliance" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Play Compliance
            </a>
            <a href="#storage" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              Local Storage
            </a>
            <a href="#mcp" className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0">
              MCP Setup
            </a>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-medium text-blue-600 dark:text-blue-400 tracking-wide mb-4">
            Google Play Creative &amp; Publishing Studio
          </p>
          <h1
            className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.08] mb-5"
            style={{ textWrap: 'balance' }}
          >
            Turn raw Android screenshots into a launch-ready Play Store kit.
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl mb-8">
            Analyze real app screens with AI, craft editable multi-layer Konva compositions,
            write localized store copy across 8 languages, validate technical specs, and export
            a complete publishing ZIP — with your assets stored privately in IndexedDB.
          </p>

          <div className="mb-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Local workspace · No account required
                </h2>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Create projects, compose designs, and export assets in this browser. Your work
                  is saved locally.
                </p>
              </div>
              <button
                type="button"
                onClick={onContinueLocally}
                className="inline-flex items-center justify-center px-4 py-2.5 text-xs font-semibold rounded-lg border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors whitespace-nowrap cursor-pointer"
              >
                Open local studio
              </button>
            </div>
          </div>

          <div id="mcp" className="mb-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {isLocalServer ? 'Local MCP server' : 'Connect to the local MCP server'}
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              {isLocalServer ? (
                <>
                  Start the app with <code>npm run dev</code>, then connect your local MCP client
                  to this URL:
                </>
              ) : (
                <>
                  The Vercel deployment serves the web app, not the local MCP server. Run{' '}
                  <code>npm run dev</code> on this computer and connect a local MCP client to:
                </>
              )}
            </p>
            {isLocalServer ? (
              <div className="mt-3 flex flex-col sm:flex-row gap-2">
                <input
                  aria-label="Local MCP server URL"
                  readOnly
                  value={mcpUrl}
                  onFocus={(event) => event.currentTarget.select()}
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-800 dark:text-slate-200"
                />
                <button
                  type="button"
                  onClick={() => void handleCopyMcpUrl()}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {mcpUrlCopied ? 'Copied' : 'Copy URL'}
                </button>
              </div>
            ) : (
              <code className="mt-3 block rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-xs text-slate-800 dark:text-slate-200">
                {mcpUrl}
              </code>
            )}
            <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
              {isLocalServer
                ? mcpCopyError
                  ? 'Clipboard unavailable. Select and copy the URL above.'
                  : 'Available only while the app is running on this computer.'
                : 'The MCP server is available only from a local app instance on the same computer.'}
            </p>
          </div>

          <div
            id="workflow"
            className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-slate-200 dark:border-slate-800"
          >
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white mb-1">
                <Sparkles className="w-4 h-4 text-blue-600" />
                <span>AI Screenshot Analysis</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Extracts real UI features &amp; palettes transiently without inventing fake screens.
              </p>
            </div>
            <div id="compliance">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white mb-1">
                <Layers className="w-4 h-4 text-blue-600" />
                <span>Editable Konva</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Independent text, mockup, logo &amp; shape layers saved as JSON in IndexedDB.
              </p>
            </div>
            <div id="storage">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white mb-1">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                <span>Play Validator</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Deterministic checks for 512×512 icon, 1024×500 banner, and ZIP export.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 flex items-stretch">
          <div className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
            <div className="relative flex-1 min-h-[340px] bg-slate-100 dark:bg-slate-800">
              {!imgFailed ? (
                <img
                  src="/src/assets/images/playkit_studio_showcase_1797494325602.jpg"
                  alt="PlayKit AI mobile design workspace preview showing smartphone and tablet layouts"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-900">
                  <Wand2 className="w-10 h-10 text-blue-600 mb-3" />
                  <p className="font-display font-semibold text-slate-900 dark:text-white">
                    PlayKit AI Studio Canvas
                  </p>
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Screenshots · Feature Graphic 1024×500 · App Icon 512×512</span>
              <span className="font-mono tabular-nums">8 Locales · ZIP Ready</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
