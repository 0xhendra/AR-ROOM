import { useState } from 'react';
import { HIG_GUIDELINES, PRD_DATA, USER_FLOW_STEPS } from '../data/blueprintData';

export default function PrdAndHigView() {
  const [section, setSection] = useState<'prd' | 'hig'>('prd');
  const [activeFlowIndex, setActiveFlowIndex] = useState(0);
  const [activeGestureIndex, setActiveGestureIndex] = useState(0);

  const activeFlow = USER_FLOW_STEPS[activeFlowIndex];

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 md:py-14">
      {/* Editorial Chapter Header + Clean Segmented Toggle */}
      <div className="flex flex-col justify-between gap-6 border-b border-black/10 pb-8 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#0071e3]">
            Dokumentasi Produk & Desain · iOS 18.0+
          </p>
          <h1 className="text-balance font-display mt-2 text-3xl font-bold tracking-tight text-[#1d1d1f] md:text-4xl">
            {section === 'prd'
              ? 'Product Requirements Document (PRD)'
              : 'Panduan Desain UI/UX Apple HIG'}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#515154]">
            {section === 'prd'
              ? PRD_DATA.tagline
              : 'Struktur navigasi, estetika Liquid Glass translucent, dan ergonomi kontrol gestur agar pandangan kamera AR tetap bebas hambatan.'}
          </p>
        </div>

        <div className="flex w-fit items-center gap-1 rounded-lg bg-[#e8e8ed] p-1 shrink-0">
          <button
            onClick={() => setSection('prd')}
            className={`whitespace-nowrap rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
              section === 'prd'
                ? 'bg-white text-[#1d1d1f] shadow-sm'
                : 'text-[#515154] hover:text-[#1d1d1f]'
            }`}
          >
            01. PRD & User Flow
          </button>
          <button
            onClick={() => setSection('hig')}
            className={`whitespace-nowrap rounded-md px-4 py-2 text-xs font-semibold transition-colors ${
              section === 'hig'
                ? 'bg-white text-[#1d1d1f] shadow-sm'
                : 'text-[#515154] hover:text-[#1d1d1f]'
            }`}
          >
            02. Apple HIG & Liquid Glass
          </button>
        </div>
      </div>

      {section === 'prd' ? (
        <div className="mt-10 space-y-14">
          {/* Quantitative Metrics Strip */}
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
            {PRD_DATA.metrics.map((m) => (
              <div key={m.label} className="border-t border-black/15 pt-4">
                <p className="tabular-nums font-display text-2xl font-bold text-[#1d1d1f]">
                  {m.value}
                </p>
                <p className="mt-1 text-sm font-medium text-[#1d1d1f]">{m.label}</p>
                <p className="mt-0.5 text-xs text-[#6e6e73]">{m.context}</p>
              </div>
            ))}
          </div>

          {/* Target Pengguna */}
          <section>
            <h2 className="font-display text-xl font-semibold text-[#1d1d1f]">
              Target Pengguna
            </h2>
            <div className="mt-5 grid gap-6 md:grid-cols-3">
              {PRD_DATA.targetUsers.map((u, idx) => (
                <div
                  key={u.role}
                  className="flex flex-col justify-between rounded-2xl border border-black/8 bg-white p-6"
                >
                  <div>
                    <p className="tabular-nums text-xs text-[#6e6e73]">0{idx + 1}</p>
                    <h3 className="font-display mt-2 text-base font-semibold text-[#1d1d1f]">
                      {u.role}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#515154]">
                      {u.detail}
                    </p>
                  </div>
                  <p className="mt-5 border-t border-black/8 pt-3 text-xs text-[#515154]">
                    <span className="font-semibold text-[#1d1d1f]">Tujuan utama: </span>
                    {u.goal}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Masalah vs Unique Value Proposition */}
          <section className="grid gap-10 md:grid-cols-2">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1d1d1f]">
                Masalah yang Diselesaikan
              </h2>
              <div className="mt-5 divide-y divide-black/10 border-t border-black/10">
                {PRD_DATA.problems.map((p) => (
                  <div key={p.title} className="py-5">
                    <h3 className="font-display text-[15px] font-semibold text-[#1d1d1f]">
                      {p.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#515154]">
                      {p.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="font-display text-xl font-semibold text-[#1d1d1f]">
                Unique Value Proposition
              </h2>
              <div className="mt-5 divide-y divide-black/10 border-t border-black/10">
                {PRD_DATA.uvp.map((v) => (
                  <div key={v.title} className="py-5">
                    <h3 className="font-display text-[15px] font-semibold text-[#0071e3]">
                      {v.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#515154]">
                      {v.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Non-Goals (v1.0) */}
          <section className="rounded-2xl border border-black/8 bg-white p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/8 pb-3">
              <h2 className="font-display text-lg font-semibold text-[#1d1d1f]">
                Non-Goals (v1.0)
              </h2>
              <span className="text-xs text-[#6e6e73]">Batasan ruang lingkup eksplisit</span>
            </div>
            <div className="mt-4 grid gap-5 md:grid-cols-3">
              {PRD_DATA.nonGoals.map((ng) => (
                <div key={ng.title}>
                  <h3 className="font-display text-sm font-semibold text-[#1d1d1f]">
                    {ng.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#515154]">
                    {ng.reason}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Interactive User Flow Step-by-Step */}
          <section>
            <h2 className="font-display text-xl font-semibold text-[#1d1d1f]">
              Alur Pengguna (User Flow)
            </h2>
            <p className="mt-1 text-sm text-[#6e6e73]">
              Pilih setiap langkah untuk melihat respons sistem dan kerangka kerja Apple yang bekerja di balik layar.
            </p>

            <div className="mt-6 grid gap-6 lg:grid-cols-[320px_1fr]">
              <div className="flex flex-col gap-1.5">
                {USER_FLOW_STEPS.map((step, i) => {
                  const active = i === activeFlowIndex;
                  return (
                    <button
                      key={step.number}
                      onClick={() => setActiveFlowIndex(i)}
                      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors ${
                        active
                          ? 'border-[#0071e3]/40 bg-white text-[#1d1d1f] shadow-sm'
                          : 'border-transparent bg-transparent text-[#515154] hover:bg-white/70'
                      }`}
                    >
                      <span
                        className={`tabular-nums font-mono-code text-xs font-semibold ${
                          active ? 'text-[#0071e3]' : 'text-[#6e6e73]'
                        }`}
                      >
                        {step.number}
                      </span>
                      <span className="text-sm font-medium">{step.title}</span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-black/8 bg-white p-7">
                <p className="font-mono-code text-xs text-[#0071e3]">
                  Langkah {activeFlow.number} · {activeFlow.framework}
                </p>
                <h3 className="font-display mt-2 text-2xl font-bold text-[#1d1d1f]">
                  {activeFlow.title}
                </h3>

                <div className="mt-6 grid gap-6 md:grid-cols-2">
                  <div className="border-t border-black/10 pt-4">
                    <p className="text-xs font-semibold text-[#6e6e73]">Aksi Pengguna</p>
                    <p className="mt-2 text-sm leading-relaxed text-[#1d1d1f]">
                      {activeFlow.actorAction}
                    </p>
                  </div>
                  <div className="border-t border-black/10 pt-4">
                    <p className="text-xs font-semibold text-[#6e6e73]">Respons Sistem AR</p>
                    <p className="mt-2 text-sm leading-relaxed text-[#1d1d1f]">
                      {activeFlow.systemResponse}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div className="mt-10 space-y-14">
          {/* Core Apple HIG Principles */}
          <div className="grid gap-6 md:grid-cols-2">
            {HIG_GUIDELINES.principles.map((p, idx) => (
              <div key={p.title} className="rounded-2xl border border-black/8 bg-white p-6">
                <p className="tabular-nums text-xs text-[#6e6e73]">0{idx + 1}</p>
                <h3 className="font-display mt-2 text-base font-semibold text-[#1d1d1f]">
                  {p.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#515154]">
                  {p.desc}
                </p>
              </div>
            ))}
          </div>

          {/* Interactive Gesture & Thumb-Zone Wireframe */}
          <section className="grid gap-8 lg:grid-cols-[1fr_360px]">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1d1d1f]">
                Struktur Navigasi & Kontrol Gestur
              </h2>
              <p className="mt-1 text-sm text-[#6e6e73]">
                Tidak ada tab bar tebal yang memotong kamera. RuangAR memakai floating top bar minimal dan bottom sheet yang dapat diciutkan.
              </p>

              <div className="mt-6 space-y-3">
                {HIG_GUIDELINES.gestures.map((g, idx) => {
                  const active = idx === activeGestureIndex;
                  return (
                    <button
                      key={g.gesture}
                      onClick={() => setActiveGestureIndex(idx)}
                      className={`w-full rounded-2xl border p-5 text-left transition-colors ${
                        active
                          ? 'border-[#0071e3]/45 bg-white shadow-sm'
                          : 'border-black/8 bg-white/60 hover:bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-[#1d1d1f]">
                          {g.gesture}
                        </span>
                        <span className="text-xs text-[#6e6e73]">{g.target}</span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-[#515154]">
                        {g.action}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Clean Architectural iPhone Viewport Ergonomics Diagram */}
            <div className="flex flex-col items-center rounded-2xl border border-black/8 bg-white p-6">
              <p className="mb-4 text-xs font-semibold text-[#515154]">
                Peta Ergonomi Layar iPhone 16 Pro
              </p>
              <svg viewBox="0 0 260 510" className="w-full max-w-[240px]">
                {/* Outer iPhone Chassis */}
                <rect x="8" y="8" width="244" height="494" rx="40" fill="#1d1d1f" />
                <rect x="16" y="16" width="228" height="478" rx="34" fill="#e9ecf0" />

                {/* Dynamic Island */}
                <rect x="92" y="28" width="76" height="22" rx="11" fill="#1d1d1f" />

                {/* Top Floating Liquid Glass Bar (10% passive zone) */}
                <rect
                  x="26"
                  y="60"
                  width="208"
                  height="42"
                  rx="21"
                  fill="rgba(255,255,255,0.78)"
                  stroke="rgba(29,29,31,0.12)"
                  strokeWidth="1"
                />
                <text x="42" y="85" fontSize="11" fontWeight="600" fill="#1d1d1f">RuangAR</text>
                <circle cx="174" cy="81" r="11" fill="rgba(29,29,31,0.08)" />
                <circle cx="202" cy="81" r="11" fill="rgba(29,29,31,0.08)" />

                {/* Open Camera Safe Viewport (60% unobstructed center) */}
                <rect
                  x="30"
                  y="114"
                  width="200"
                  height="232"
                  rx="14"
                  fill="rgba(0,113,227,0.04)"
                  stroke="rgba(0,113,227,0.28)"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                {/* Schematic furniture silhouette */}
                <rect x="74" y="210" width="112" height="52" rx="8" fill="#8d969d" fillOpacity="0.45" />
                <line x1="74" y1="196" x2="186" y2="196" stroke="#0071e3" strokeWidth="1.5" strokeDasharray="3 3" />
                <rect x="108" y="182" width="44" height="16" rx="4" fill="#ffffff" stroke="#0071e3" strokeWidth="0.8" />
                <text x="130" y="193" fontSize="8" fontWeight="600" fill="#0071e3" textAnchor="middle">210 cm</text>

                {/* Active Gesture Highlight Indicator */}
                {activeGestureIndex === 0 && (
                  <g>
                    <circle cx="130" cy="236" r="18" fill="rgba(0,113,227,0.16)" stroke="#0071e3" strokeWidth="1.5" />
                    <circle cx="130" cy="236" r="6" fill="#0071e3" />
                  </g>
                )}
                {activeGestureIndex === 1 && (
                  <g>
                    <line x1="92" y1="236" x2="168" y2="236" stroke="#0071e3" strokeWidth="2.5" />
                    <polygon points="168,231 178,236 168,241" fill="#0071e3" />
                    <polygon points="92,231 82,236 92,241" fill="#0071e3" />
                  </g>
                )}
                {activeGestureIndex === 2 && (
                  <g>
                    <path d="M 102 220 A 32 32 0 0 1 158 220" fill="none" stroke="#0071e3" strokeWidth="2" />
                    <circle cx="102" cy="220" r="5" fill="#0071e3" />
                    <circle cx="158" cy="220" r="5" fill="#0071e3" />
                  </g>
                )}
                {activeGestureIndex === 3 && (
                  <g>
                    <line x1="100" y1="262" x2="160" y2="210" stroke="#0071e3" strokeWidth="2" strokeDasharray="3 3" />
                    <circle cx="100" cy="262" r="5" fill="#0071e3" />
                    <circle cx="160" cy="210" r="5" fill="#0071e3" />
                  </g>
                )}

                <text x="130" y="144" fontSize="9.5" fontWeight="600" fill="#005bb5" textAnchor="middle">
                  Area Pandangan Kamera Bebas (60%)
                </text>

                {/* Bottom Thumb Zone Floating Sheet (30% primary action zone) */}
                <rect
                  x="26"
                  y="358"
                  width="208"
                  height="118"
                  rx="24"
                  fill="rgba(255,255,255,0.88)"
                  stroke="rgba(29,29,31,0.12)"
                  strokeWidth="1"
                />
                <rect x="38" y="370" width="96" height="22" rx="8" fill="#ececef" />
                <rect x="40" y="372" width="46" height="18" rx="6" fill="#ffffff" />
                <text x="63" y="384" fontSize="8" fontWeight="600" fill="#1d1d1f" textAnchor="middle">Katalog</text>
                <text x="110" y="384" fontSize="8" fill="#6e6e73" textAnchor="middle">Material</text>

                <rect x="38" y="402" width="56" height="58" rx="12" fill="#f3f4f6" stroke="rgba(0,113,227,0.45)" strokeWidth="1" />
                <rect x="102" y="402" width="56" height="58" rx="12" fill="#f3f4f6" />
                <rect x="166" y="402" width="56" height="58" rx="12" fill="#f3f4f6" />
                <text x="130" y="487" fontSize="8.5" fill="#6e6e73" textAnchor="middle">Zona Ibu Jari (30% Bawah)</text>
              </svg>
            </div>
          </section>

          {/* Liquid Glass Token Table */}
          <section>
            <h2 className="font-display text-xl font-semibold text-[#1d1d1f]">
              Spesifikasi Material Liquid Glass (SwiftUI iOS 18+)
            </h2>
            <div className="mt-4 overflow-x-auto rounded-2xl border border-black/8 bg-white">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-black/8 text-xs text-[#6e6e73]">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Elemen Antarmuka</th>
                    <th className="px-5 py-3.5 font-medium">Material SwiftUI</th>
                    <th className="px-5 py-3.5 font-medium">Radius Sudut</th>
                    <th className="px-5 py-3.5 font-medium">Garis Tepi (Hairline)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/6">
                  {HIG_GUIDELINES.glassSpecs.map((spec) => (
                    <tr key={spec.token}>
                      <td className="px-5 py-3.5 font-medium text-[#1d1d1f]">{spec.token}</td>
                      <td className="font-mono-code px-5 py-3.5 text-xs text-[#0071e3]">{spec.material}</td>
                      <td className="tabular-nums px-5 py-3.5 text-[#515154]">{spec.radius}</td>
                      <td className="font-mono-code px-5 py-3.5 text-xs text-[#515154]">{spec.border}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Aksesibilitas & Haptic Feedback */}
          <section>
            <h2 className="font-display text-xl font-semibold text-[#1d1d1f]">
              Aksesibilitas & Umpan Balik Haptic
            </h2>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              {HIG_GUIDELINES.accessibilitySpecs.map((item) => (
                <div key={item.feature} className="rounded-2xl border border-black/8 bg-white p-5">
                  <h3 className="font-display text-sm font-semibold text-[#1d1d1f]">
                    {item.feature}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#515154]">
                    {item.spec}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
