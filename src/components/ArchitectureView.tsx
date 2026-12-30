import { useState } from 'react';
import { ChevronDown, ChevronRight, FileCode2, Folder } from 'lucide-react';
import { DATA_FLOW_STAGES, FAILURE_MODES, XCODE_TREE, XcodeFileNode } from '../data/blueprintData';

function flattenNodes(nodes: XcodeFileNode[]): XcodeFileNode[] {
  const out: XcodeFileNode[] = [];
  for (const n of nodes) {
    out.push(n);
    if (n.children) out.push(...flattenNodes(n.children));
  }
  return out;
}

export default function ArchitectureView() {
  const allNodes = flattenNodes(XCODE_TREE);
  const [selectedNodeId, setSelectedNodeId] = useState('ar-container');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(['root', 'app-folder', 'presentation-folder', 'ar-engine-folder', 'domain-folder', 'data-folder'])
  );
  const [activeStageId, setActiveStageId] = useState('arview');

  const selectedNode = allNodes.find((n) => n.id === selectedNodeId) ?? XCODE_TREE[0];
  const activeStage = DATA_FLOW_STAGES.find((s) => s.id === activeStageId) ?? DATA_FLOW_STAGES[0];

  const toggleFolder = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const renderTree = (nodes: XcodeFileNode[], depth = 0) =>
    nodes.map((node) => {
      const isExpanded = expandedIds.has(node.id);
      const isSelected = node.id === selectedNodeId;
      return (
        <div key={node.id}>
          <button
            onClick={() => {
              setSelectedNodeId(node.id);
              if (node.type === 'folder') toggleFolder(node.id);
            }}
            style={{ paddingLeft: `${depth * 14 + 10}px` }}
            className={`flex w-full items-center gap-2 rounded-lg py-1.5 pr-3 text-left text-xs transition-colors ${
              isSelected
                ? 'bg-[#0071e3]/10 font-semibold text-[#005bb5]'
                : 'text-[#1d1d1f] hover:bg-black/5'
            }`}
          >
            {node.type === 'folder' ? (
              <>
                {isExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#6e6e73]" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#6e6e73]" />
                )}
                <Folder className="h-3.5 w-3.5 shrink-0 text-[#0071e3]" />
              </>
            ) : (
              <>
                <span className="w-3.5 shrink-0" />
                <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#515154]" />
              </>
            )}
            <span className="truncate">{node.name}</span>
          </button>

          {node.type === 'folder' && isExpanded && node.children && (
            <div>{renderTree(node.children, depth + 1)}</div>
          )}
        </div>
      );
    });

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 md:py-14">
      <div className="max-w-2xl border-b border-black/10 pb-8">
        <p className="text-xs font-medium text-[#0071e3]">
          MVVM + Clean Architecture · Swift 6 Strict Concurrency
        </p>
        <h1 className="text-balance font-display mt-2 text-3xl font-bold tracking-tight text-[#1d1d1f] md:text-4xl">
          Arsitektur Proyek & Alur Data
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#515154]">
          Pemisahan tegas antara antarmuka SwiftUI, engine spasial (ARKit, RealityKit, RoomPlan), domain bisnis murni, dan penyimpanan SwiftData agar mudah diuji dan dikembangkan.
        </p>
      </div>

      {/* Interactive Xcode Folder Tree + Inspector */}
      <section className="mt-10 grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="rounded-2xl border border-black/8 bg-white p-4">
          <div className="mb-3 flex items-center justify-between border-b border-black/8 px-2 pb-2.5">
            <span className="text-xs font-semibold text-[#1d1d1f]">Struktur Folder Xcode</span>
            <span className="text-[11px] text-[#6e6e73]">Klik untuk inspeksi</span>
          </div>
          <div className="space-y-0.5">{renderTree(XCODE_TREE)}</div>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-black/8 bg-white p-7">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6e6e73]">
              <span className="font-semibold text-[#0071e3]">{selectedNode.layer} Layer</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-code">{selectedNode.path}</span>
            </div>
            <h2 className="font-display mt-2 text-2xl font-bold text-[#1d1d1f]">
              {selectedNode.name}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#515154]">
              {selectedNode.summary}
            </p>

            <div className="mt-6 border-t border-black/8 pt-5">
              <p className="text-xs font-semibold text-[#1d1d1f]">Tanggung Jawab Utama</p>
              <ul className="mt-3 space-y-2 text-sm text-[#515154]">
                {selectedNode.responsibilities.map((r) => (
                  <li key={r} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0071e3]" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-8 border-t border-black/8 pt-4 space-y-1.5">
            {selectedNode.isolation && (
              <p className="text-xs text-[#6e6e73]">
                <span className="font-semibold text-[#1d1d1f]">Batas Concurrency: </span>
                <span className="font-mono-code text-[#0071e3]">{selectedNode.isolation}</span>
              </p>
            )}
            <p className="text-xs text-[#6e6e73]">
              <span className="font-semibold text-[#1d1d1f]">Dependensi: </span>
              {selectedNode.dependencies.join(' · ')}
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Data Flow: RoomPlan <-> ARView <-> ViewModel <-> SwiftUI <-> SwiftData */}
      <section className="mt-14">
        <h2 className="font-display text-xl font-semibold text-[#1d1d1f]">
          Alur Data Antar Layer (Unidirectional Flow)
        </h2>
        <p className="mt-1 text-sm text-[#6e6e73]">
          Klik salah satu node untuk memahami bagaimana data mengalir tanpa menciptakan memory retain cycle antara RealityKit dan SwiftUI.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {DATA_FLOW_STAGES.map((stage, idx) => {
            const active = stage.id === activeStageId;
            return (
              <button
                key={stage.id}
                onClick={() => setActiveStageId(stage.id)}
                className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-[#0071e3] bg-[#0071e3] text-white shadow-sm'
                    : 'border-black/8 bg-white text-[#1d1d1f] hover:border-[#0071e3]/40'
                }`}
              >
                <span className={`tabular-nums text-[11px] ${active ? 'text-white/80' : 'text-[#6e6e73]'}`}>
                  0{idx + 1} · {stage.direction}
                </span>
                <span className="font-display mt-2 text-sm font-semibold leading-snug">
                  {stage.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 rounded-2xl border border-black/8 bg-white p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-[#1d1d1f]">
              {activeStage.title}
            </h3>
            <span className="font-mono-code text-xs text-[#0071e3]">
              Output: {activeStage.output}
            </span>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#515154]">
            {activeStage.detail}
          </p>
        </div>
      </section>

      {/* Failure Modes & Mitigasi Matrix */}
      <section className="mt-14">
        <h2 className="font-display text-xl font-semibold text-[#1d1d1f]">
          Batas Kegagalan (Failure Modes) & Strategi Mitigasi
        </h2>
        <p className="mt-1 text-sm text-[#6e6e73]">
          Matriks kegagalan produksi beserta pemicu, mitigasi langsung, dan jalur fallback agar pengalaman tetap terkendali di kondisi nyata.
        </p>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-black/8 bg-white">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-black/8 text-xs text-[#6e6e73]">
              <tr>
                <th className="px-5 py-3.5 font-medium">Skenario Kegagalan</th>
                <th className="px-5 py-3.5 font-medium">Pemicu</th>
                <th className="px-5 py-3.5 font-medium">Mitigasi Utama</th>
                <th className="px-5 py-3.5 font-medium">Jalur Fallback</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/6 align-top">
              {FAILURE_MODES.map((fm) => (
                <tr key={fm.id}>
                  <td className="px-5 py-4">
                    <p className="font-mono-code text-xs font-semibold text-[#1d1d1f]">{fm.scenario}</p>
                    <p className={`mt-1 text-[11px] font-medium ${fm.severity === 'Tinggi' ? 'text-red-600' : fm.severity === 'Sedang' ? 'text-amber-700' : 'text-[#6e6e73]'}`}>
                      Dampak: {fm.severity}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-xs leading-relaxed text-[#515154]">{fm.trigger}</td>
                  <td className="px-5 py-4 text-xs leading-relaxed text-[#1d1d1f]">{fm.mitigation}</td>
                  <td className="px-5 py-4 text-xs leading-relaxed text-[#515154]">{fm.fallback}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* JSON WorldMap Schema Example */}
      <section className="mt-14">
        <h2 className="font-display text-xl font-semibold text-[#1d1d1f]">
          Skema Penyimpanan Proyek (SwiftData + JSON WorldMap)
        </h2>
        <p className="mt-1 text-sm text-[#6e6e73]">
          File biner `ARWorldMap` disimpan terpisah di Application Support agar kueri daftar proyek di SwiftData tetap ringan dan instan.
        </p>
        <pre className="code-scroll font-mono-code mt-4 overflow-x-auto rounded-2xl bg-[#18191c] p-5 text-xs leading-relaxed text-[#e5e7eb]">
{`{
  "projectId": "8f31c0a2-5b20-4d1f-9a14-6b2d41e901cc",
  "title": "Ruang Tamu Utama",
  "roomDimensionsM": { "width": 4.8, "depth": 4.0, "height": 2.75 },
  "worldMapRef": "Maps/8f31c0a2.arworldmap",
  "items": [
    {
      "id": "item-sofa-1",
      "catalogID": "sofa",
      "position": { "x": 0.0, "y": 0.0, "z": -1.15 },
      "yawRadians": 0.0,
      "materialRaw": "kain",
      "colorHex": "#8D969D"
    }
  ]
}`}
        </pre>
      </section>
    </div>
  );
}
