import { useMemo, useState } from 'react';
import { TECHNICAL_CHALLENGES } from '../data/blueprintData';

export default function OptimizationView() {
  const [objectCount, setObjectCount] = useState(8);
  const [textureSize, setTextureSize] = useState<1 | 2 | 4>(2);
  const [useCloning, setUseCloning] = useState(true);
  const [useLod, setUseLod] = useState(true);

  const estimates = useMemo(() => {
    const texMbPerUnique = textureSize === 4 ? 64 : textureSize === 2 ? 18 : 6;
    const uniqueFactor = useCloning ? Math.min(objectCount, 5) : objectCount;
    const geomMb = uniqueFactor * 4.5 + objectCount * (useCloning ? 0.6 : 4.5);
    const vramMb = Math.round(uniqueFactor * texMbPerUnique + geomMb + 48); // +48 MB ARKit camera & LiDAR buffers

    const baseFps = 60;
    const texPenalty = textureSize === 4 ? 14 : textureSize === 2 ? 3 : 0;
    const countPenalty = Math.max(0, objectCount - 6) * (useLod ? 1.4 : 3.2);
    const estimatedFps = Math.max(22, Math.round(baseFps - texPenalty - countPenalty));

    const batteryLevel =
      vramMb > 280 || estimatedFps < 38
        ? 'Tinggi (Risiko Throttling)'
        : vramMb > 180 || estimatedFps < 52
        ? 'Sedang (Stabil 20+ mnt)'
        : 'Efisien (Optimal 35+ mnt)';

    return { vramMb, estimatedFps, batteryLevel };
  }, [objectCount, textureSize, useCloning, useLod]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-10 md:py-14">
      <div className="max-w-2xl border-b border-black/10 pb-8">
        <p className="text-xs font-medium text-[#0071e3]">
          Tantangan Teknis & Solusi · Performa AR iOS
        </p>
        <h1 className="text-balance font-display mt-2 text-3xl font-bold tracking-tight text-[#1d1d1f] md:text-4xl">
          Optimasi Memori, Baterai & Pencahayaan
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#515154]">
          Strategi produksi untuk menjaga frame rate 60 fps, mencegah *thermal throttling*, menangani ruangan redup, serta memastikan kompatibilitas perangkat non-LiDAR.
        </p>
      </div>

      {/* Interactive AR Memory & Battery Estimator */}
      <section className="mt-10 rounded-2xl border border-black/8 bg-white p-6 md:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-black/8 pb-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1d1d1f]">
              Simulator Anggaran Memori & Frame Rate AR
            </h2>
            <p className="text-xs text-[#6e6e73]">
              Uji dampak penggunaan cloning `.usdz`, ukuran tekstur ASTC, dan LOD terhadap perangkat iOS.
            </p>
          </div>
          <span className="text-xs text-[#515154]">
            Batas aman target: ≤ 180 MB · ≥ 55 fps
          </span>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-5">
            <div>
              <div className="mb-2 flex justify-between text-xs font-medium">
                <span className="text-[#1d1d1f]">Jumlah Furnitur di Ruangan</span>
                <span className="tabular-nums font-mono-code text-[#0071e3]">{objectCount} objek</span>
              </div>
              <input
                type="range"
                min={1}
                max={20}
                value={objectCount}
                onChange={(e) => setObjectCount(Number(e.target.value))}
                className="spatial-slider w-full"
              />
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-[#1d1d1f]">Resolusi Tekstur PBR (ASTC)</p>
              <div className="flex gap-2">
                {([1, 2, 4] as const).map((sz) => (
                  <button
                    key={sz}
                    onClick={() => setTextureSize(sz)}
                    className={`rounded-lg border px-4 py-2 text-xs font-medium transition-colors ${
                      textureSize === sz
                        ? 'border-[#0071e3] bg-[#0071e3] text-white'
                        : 'border-black/10 bg-[#f8f8fa] text-[#1d1d1f] hover:bg-white'
                    }`}
                  >
                    {sz}K ({sz === 1 ? 'Ringan' : sz === 2 ? 'Ideal' : 'Berat'})
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <button
                onClick={() => setUseCloning((v) => !v)}
                className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  useCloning
                    ? 'border-[#0071e3] bg-[#0071e3]/10 text-[#005bb5]'
                    : 'border-black/10 bg-[#f8f8fa] text-[#515154]'
                }`}
              >
                Entity Cloning: {useCloning ? 'Aktif' : 'Nonaktif'}
              </button>
              <button
                onClick={() => setUseLod((v) => !v)}
                className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  useLod
                    ? 'border-[#0071e3] bg-[#0071e3]/10 text-[#005bb5]'
                    : 'border-black/10 bg-[#f8f8fa] text-[#515154]'
                }`}
              >
                Adaptive LOD: {useLod ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 rounded-xl bg-[#f5f5f7] p-5">
            <div>
              <p className="text-xs text-[#6e6e73]">Estimasi VRAM</p>
              <p
                className={`tabular-nums font-display mt-1 text-3xl font-bold ${
                  estimates.vramMb > 280
                    ? 'text-red-600'
                    : estimates.vramMb > 180
                    ? 'text-amber-600'
                    : 'text-[#1d1d1f]'
                }`}
              >
                {estimates.vramMb} MB
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6e6e73]">Target Frame Rate</p>
              <p
                className={`tabular-nums font-display mt-1 text-3xl font-bold ${
                  estimates.estimatedFps < 40
                    ? 'text-red-600'
                    : estimates.estimatedFps < 54
                    ? 'text-amber-600'
                    : 'text-[#0071e3]'
                }`}
              >
                {estimates.estimatedFps} fps
              </p>
            </div>
            <div className="col-span-2 border-t border-black/10 pt-3">
              <p className="text-xs text-[#6e6e73]">Profil Baterai & Termal</p>
              <p className="mt-1 text-sm font-semibold text-[#1d1d1f]">
                {estimates.batteryLevel}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Deep-Dive Challenges Grid */}
      <section className="mt-10 grid gap-6 md:grid-cols-2">
        {TECHNICAL_CHALLENGES.map((item) => (
          <article
            key={item.id}
            className="flex flex-col rounded-2xl border border-black/8 bg-white overflow-hidden"
          >
            <div className="flex-1 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6e6e73]">
                <span className="font-semibold text-[#0071e3]">{item.category}</span>
                <span>{item.metrics}</span>
              </div>
              <h3 className="font-display mt-2 text-lg font-bold text-[#1d1d1f]">
                {item.title}
              </h3>

              <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#515154]">
                <p>
                  <span className="font-semibold text-[#1d1d1f]">Tantangan: </span>
                  {item.problem}
                </p>
                <p>
                  <span className="font-semibold text-[#1d1d1f]">Solusi: </span>
                  {item.solution}
                </p>
              </div>
            </div>

            <pre className="code-scroll font-mono-code overflow-x-auto bg-[#16171a] p-4 text-[11.5px] leading-5 text-[#e4e6eb]">
              {item.snippet}
            </pre>
          </article>
        ))}
      </section>
    </div>
  );
}
