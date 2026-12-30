import { useState } from 'react';
import { AppTab } from './types/ruang';
import {
  DATA_FLOW_STAGES,
  FAILURE_MODES,
  HIG_GUIDELINES,
  PRD_DATA,
  TECHNICAL_CHALLENGES,
  USER_FLOW_STEPS,
} from './data/blueprintData';
import { SWIFT_CODE_FILES } from './data/swiftCode';
import ARSimulatorView from './components/ARSimulatorView';
import PrdAndHigView from './components/PrdAndHigView';
import ArchitectureView from './components/ArchitectureView';
import SwiftCodeView from './components/SwiftCodeView';
import OptimizationView from './components/OptimizationView';

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'simulasi', label: 'Simulasi' },
  { id: 'prd', label: 'PRD & UX' },
  { id: 'arsitektur', label: 'Arsitektur' },
  { id: 'kode', label: 'Kode Swift' },
  { id: 'optimasi', label: 'Optimasi' },
];

function buildBlueprintMarkdown(): string {
  const parts: string[] = [
    '# RuangAR — Cetak Biru Arsitektur & Implementasi iOS',
    '',
    `> ${PRD_DATA.tagline}`,
    '',
    '## 1. Product Requirements Document (PRD)',
    '',
    '### Target Pengguna & JTBD',
    ...PRD_DATA.targetUsers.map((u) => `- **${u.role}**: ${u.detail} (Tujuan: ${u.goal})`),
    '',
    '### Masalah Inti',
    ...PRD_DATA.problems.map((p) => `- **${p.title}**: ${p.desc}`),
    '',
    '### Unique Value Proposition',
    ...PRD_DATA.uvp.map((v) => `- **${v.title}**: ${v.desc}`),
    '',
    '### Non-Goals (v1.0)',
    ...PRD_DATA.nonGoals.map((ng) => `- **${ng.title}**: ${ng.reason}`),
    '',
    '### Success Metrics (KPIs)',
    ...PRD_DATA.metrics.map((m) => `- **${m.label}**: ${m.value} (${m.context})`),
    '',
    '### Alur Pengguna (User Flow)',
    ...USER_FLOW_STEPS.map(
      (s) => `${s.number}. **${s.title}** (${s.framework})\n   - Aksi: ${s.actorAction}\n   - Sistem: ${s.systemResponse}`
    ),
    '',
    '## 2. Panduan Desain UI/UX (Apple HIG & Liquid Glass)',
    ...HIG_GUIDELINES.principles.map((p) => `- **${p.title}**: ${p.desc}`),
    '',
    '### Kontrol Gestur',
    ...HIG_GUIDELINES.gestures.map((g) => `- **${g.gesture}** (${g.target}): ${g.action}`),
    '',
    '### Aksesibilitas & Haptic Feedback',
    ...HIG_GUIDELINES.accessibilitySpecs.map((a) => `- **${a.feature}**: ${a.spec}`),
    '',
    '## 3. Arsitektur Proyek (MVVM + Clean Architecture + Swift 6)',
    ...DATA_FLOW_STAGES.map((s) => `- **${s.title}** [${s.direction}]: ${s.detail} → Output: ${s.output}`),
    '',
    '### Failure Modes & Mitigasi',
    ...FAILURE_MODES.map(
      (fm) => `- **${fm.scenario}** [${fm.severity}]: Pemicu: ${fm.trigger}. Mitigasi: ${fm.mitigation}. Fallback: ${fm.fallback}`
    ),
    '',
    '## 4. Implementasi Kode Inti (Swift 6 + SwiftUI + RealityKit)',
    '',
    ...SWIFT_CODE_FILES.flatMap((f) => [
      `### ${f.fileName} (\`${f.path}\`)`,
      f.summary,
      '```swift',
      f.code.trim(),
      '```',
      '',
    ]),
    '## 5. Tantangan Teknis & Solusi',
    ...TECHNICAL_CHALLENGES.flatMap((c) => [
      `### ${c.title} (${c.category})`,
      `- **Tantangan**: ${c.problem}`,
      `- **Solusi**: ${c.solution}`,
      `- **Dampak**: ${c.metrics}`,
      '',
    ]),
  ];

  return parts.join('\n');
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('simulasi');

  const handleExportBlueprint = () => {
    const markdown = buildBlueprintMarkdown();
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'RuangAR-Blueprint-iOS.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 flex h-[61px] items-center justify-between gap-8 border-b border-black/8 bg-white/95 px-6">
        {/* Zone 1: Single text wordmark */}
        <button
          onClick={() => setActiveTab('simulasi')}
          className="font-display text-lg font-bold tracking-tight text-[#1d1d1f] whitespace-nowrap shrink-0 cursor-pointer"
        >
          RuangAR
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="clean-scroll flex items-center gap-5 overflow-x-auto md:gap-7">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative whitespace-nowrap shrink-0 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'text-[#1d1d1f]'
                    : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute right-0 -bottom-[1px] left-0 h-[2px] rounded-full bg-[#0071e3]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="shrink-0">
          <button
            onClick={handleExportBlueprint}
            className="whitespace-nowrap shrink-0 rounded-full bg-[#0071e3] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0062c4] cursor-pointer"
          >
            Ekspor Blueprint
          </button>
        </div>
      </header>

      <main>
        {activeTab === 'simulasi' && <ARSimulatorView />}
        {activeTab === 'prd' && <PrdAndHigView />}
        {activeTab === 'arsitektur' && <ArchitectureView />}
        {activeTab === 'kode' && <SwiftCodeView />}
        {activeTab === 'optimasi' && <OptimizationView />}
      </main>
    </div>
  );
}
