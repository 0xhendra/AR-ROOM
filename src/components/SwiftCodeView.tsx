import { useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { SWIFT_CODE_FILES } from '../data/swiftCode';

const KEYWORDS = new Set([
  'import',
  'struct',
  'class',
  'final',
  'enum',
  'func',
  'var',
  'let',
  'guard',
  'else',
  'if',
  'return',
  'switch',
  'case',
  'default',
  'do',
  'catch',
  'try',
  'await',
  'async',
  'throws',
  'private',
  'public',
  'static',
  'weak',
  'lazy',
  'extension',
  'nonisolated',
  'for',
  'in',
  'where',
  'true',
  'false',
  'nil',
  'self',
  'super',
  'init',
  'as',
  'is',
]);

function renderHighlightedLine(line: string) {
  const commentIdx = line.indexOf('//');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens = codePart.split(/("[^"]*"|\b[A-Za-z_][A-Za-z0-9_]*\b|@[A-Za-z_][A-Za-z0-9_]*)/g);

  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (tok.startsWith('"') && tok.endsWith('"')) {
          return (
            <span key={i} className="text-[#98c379]">
              {tok}
            </span>
          );
        }
        if (tok.startsWith('@')) {
          return (
            <span key={i} className="text-[#e5c07b]">
              {tok}
            </span>
          );
        }
        if (KEYWORDS.has(tok)) {
          return (
            <span key={i} className="text-[#ff7ab2] font-medium">
              {tok}
            </span>
          );
        }
        if (/^[A-Z][A-Za-z0-9_]*$/.test(tok)) {
          return (
            <span key={i} className="text-[#78c5f0]">
              {tok}
            </span>
          );
        }
        return <span key={i}>{tok}</span>;
      })}
      {commentPart && <span className="text-[#7f848e] italic">{commentPart}</span>}
    </>
  );
}

export default function SwiftCodeView() {
  const [activeId, setActiveId] = useState(SWIFT_CODE_FILES[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const file = SWIFT_CODE_FILES.find((f) => f.id === activeId) ?? SWIFT_CODE_FILES[0];
  const lines = file.code.split('\n');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(file.code);
      setCopiedId(file.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard API unavailable fallback ignored
    }
  };

  const handleDownload = () => {
    const blob = new Blob([file.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 md:py-14">
      <div className="max-w-2xl border-b border-black/10 pb-8">
        <p className="text-xs font-medium text-[#0071e3]">
          Implementasi Inti · Swift 6 · iOS 18.0+
        </p>
        <h1 className="text-balance font-display mt-2 text-3xl font-bold tracking-tight text-[#1d1d1f] md:text-4xl">
          Kode SwiftUI, RealityKit & RoomPlan
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#515154]">
          Salin atau unduh langsung kerangka kode siap pakai untuk `ARContainerView.swift`, `ContentView.swift`, pemindai `RoomPlan`, `@Observable` ViewModel, dan skema `SwiftData`.
        </p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* File List */}
        <div className="flex flex-col gap-1.5">
          {SWIFT_CODE_FILES.map((f) => {
            const active = f.id === activeId;
            return (
              <button
                key={f.id}
                onClick={() => setActiveId(f.id)}
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-colors ${
                  active
                    ? 'border-[#0071e3]/40 bg-white text-[#1d1d1f] shadow-sm'
                    : 'border-transparent bg-transparent text-[#515154] hover:bg-white/70'
                }`}
              >
                <FileCode2
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    active ? 'text-[#0071e3]' : 'text-[#6e6e73]'
                  }`}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold">{f.fileName}</p>
                  <p className="mt-0.5 truncate text-[11px] text-[#6e6e73]">
                    {f.framework}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* File Detail + Code Viewer */}
        <div className="min-w-0 rounded-2xl border border-black/10 bg-white overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-black/8 p-5">
            <div className="max-w-xl">
              <p className="font-mono-code text-[11px] text-[#6e6e73]">{file.path}</p>
              <h2 className="font-display mt-1 text-lg font-bold text-[#1d1d1f]">
                {file.fileName}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#515154]">
                {file.summary}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-black/10 bg-[#f5f5f7] px-3 py-2 text-xs font-medium text-[#1d1d1f] hover:bg-[#e8e8ed]"
              >
                {copiedId === file.id ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Salin Kode</span>
                  </>
                )}
              </button>
              <button
                onClick={handleDownload}
                className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#0071e3] px-3 py-2 text-xs font-medium text-white hover:bg-[#0062c4]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Unduh .swift</span>
              </button>
            </div>
          </div>

          <div className="grid gap-x-6 gap-y-1.5 border-b border-black/8 bg-[#f9f9fb] px-5 py-3 text-xs text-[#515154] md:grid-cols-2">
            {file.highlights.map((h) => (
              <div key={h} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0071e3]" />
                <span>{h}</span>
              </div>
            ))}
          </div>

          <div className="code-scroll max-h-[600px] overflow-auto bg-[#16171a] py-4 text-[12.5px] leading-6 text-[#e4e6eb]">
            <table className="w-full border-collapse font-mono-code">
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={idx} className="hover:bg-white/[0.03]">
                    <td className="w-12 select-none pr-4 pl-4 text-right align-top text-[11px] text-[#5c6370]">
                      {idx + 1}
                    </td>
                    <td className="whitespace-pre pr-6">
                      {renderHighlightedLine(line)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
