import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Gauge,
  HeartPulse,
  Lock,
  RotateCcw,
  Wifi,
} from 'lucide-react';
import { useTelemetryStream } from './hooks/useTelemetryStream';

type TabKey = 'cluster' | 'performance' | 'health' | 'efficiency';

const DRIVE_MODES = ['ECO', 'NORMAL', 'SPORT', 'HEAVY_DUTY', 'OFF_ROAD'];

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('cluster');

  const {
    frame,
    history,
    alertLog,
    vehicleState,
    connectionState,
    commandError,
    setDriveMode,
    setDiffLock,
    resetPeakHold,
  } = useTelemetryStream();

  const pt = frame?.rawData.powertrain;
  const ch = frame?.rawData.chassis;
  const el = frame?.rawData.electrical;
  const status = frame?.engineStatus ?? 'NOMINAL';
  const redline = frame?.dynamicRedlineRpm ?? 6500;

  const statusBadge =
    status === 'CRITICAL'
      ? 'border-red-500 bg-red-950/70 text-red-200'
      : status === 'WARNING'
        ? 'border-amber-400 bg-amber-950/60 text-amber-200'
        : 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300';

  const kmPerLiter =
    pt && pt.instantFuelRateLitersPerHour > 0.2
      ? pt.speedKmh / pt.instantFuelRateLitersPerHour
      : 0;

  const ecoScore = pt
    ? Math.max(10, Math.min(100, Math.round(100 - pt.throttlePositionPercent * 0.45 - Math.abs(ch?.gForceLongitudinal ?? 0) * 20)))
    : 100;

  return (
    <div className="min-h-screen bg-[#070b10] bg-[radial-gradient(circle_at_70%_0%,rgba(56,189,248,0.08),transparent_40%),radial-gradient(circle_at_20%_0%,rgba(245,158,11,0.08),transparent_35%)] p-4 text-slate-100">
      {/* Header Principal */}
      <header className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800/90 bg-slate-950/85 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-amber-500/40 bg-amber-500/10">
            <Gauge className="h-5 w-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-[0.2em] uppercase">MotorMetrics</h1>
            <p className="text-[10px] tracking-widest text-slate-400 uppercase">
              // Industrial Telemetry Launcher
            </p>
          </div>
          <span className={`ml-2 rounded border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge}`}>
            STATUS: {status}
          </span>
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-400">
          <span>Frames: <strong className="text-slate-200">{history.length}</strong></span>
          <span className="flex items-center gap-1.5 rounded border border-cyan-500/30 bg-cyan-950/30 px-2.5 py-1">
            <Wifi className="h-3.5 w-3.5 text-cyan-400" />
            SignalR: <strong className="text-cyan-300 uppercase">{connectionState}</strong>
          </span>
        </div>
      </header>

      {/* Navegação por Abas */}
      <nav className="mb-4 flex flex-wrap gap-1 rounded-lg border border-slate-800/90 bg-slate-950/80 p-1 text-xs">
        {(
          [
            ['cluster', 'Main Cluster', Gauge],
            ['performance', 'Performance', Activity],
            ['health', 'Health & DTCs', HeartPulse],
            ['efficiency', 'Efficiency & Graphs', BarChart3],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex items-center gap-2 rounded-md px-3.5 py-2 font-semibold tracking-wider uppercase transition ${
              activeTab === key
                ? 'border border-amber-400/50 bg-amber-500/15 text-amber-300'
                : 'border border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-200'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </nav>

      {/* Banner de Alerta Crítico / Warning */}
      {frame && frame.activeAlerts.length > 0 && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-500/70 bg-red-950/50 px-4 py-2.5 text-xs text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <div className="space-y-0.5">
            {frame.activeAlerts.map((a) => (
              <div key={a} className="font-semibold">{a}</div>
            ))}
          </div>
        </div>
      )}

      {/* Erro de Intertravamento */}
      {commandError && (
        <div className="mb-4 rounded-lg border border-amber-500/60 bg-amber-950/40 px-4 py-2 text-xs text-amber-200">
          {commandError}
        </div>
      )}

      {/* Conteúdo Principal + Painel Direito */}
      <main className="grid grid-cols-1 gap-4 xl:grid-cols-4">
        <section className="rounded-lg border border-slate-800/90 bg-slate-950/75 p-4 backdrop-blur xl:col-span-3">
          {activeTab === 'cluster' && (
            <>
              <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-2 text-xs uppercase">
                <span className="font-bold tracking-wider text-slate-300">
                  Powertrain &amp; Redline Dinâmico
                </span>
                <span className="text-amber-400">Dynamic Redline: {redline} RPM</span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <RadialGauge
                  label="Velocidade"
                  value={pt?.speedKmh ?? 0}
                  max={180}
                  unit="km/h"
                  color="#38bdf8"
                />
                <RadialGauge
                  label="RPM"
                  value={pt?.rpm ?? 0}
                  max={8000}
                  unit="rpm"
                  color={(pt?.rpm ?? 0) > redline ? '#ef4444' : '#22c55e'}
                  subLabel={`Redline ${redline}`}
                />
                <div className="flex flex-col justify-between gap-3">
                  <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                    <span className="text-[10px] tracking-widest text-slate-400 uppercase">Marcha</span>
                    <span className="mt-1 text-5xl font-black text-cyan-300">
                      {pt ? (pt.gear === 0 ? 'N' : pt.gear) : '--'}
                    </span>
                    <span className="mt-1 text-[10px] text-slate-500 uppercase">Gear // Sequential</span>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
                    <div className="flex items-center justify-between text-[10px] uppercase">
                      <span className="text-slate-400">Turbo Boost</span>
                      <span className="font-bold text-amber-300">{pt ? `${pt.turboBoostBar.toFixed(2)} bar` : '--'}</span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded bg-slate-950">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 via-amber-400 to-red-500 transition-all duration-200"
                        style={{ width: `${Math.min(100, ((pt?.turboBoostBar ?? 0) / 2.5) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MetricBar label="Óleo Motor" value={pt?.engineOilTempCelsius} unit="°C" max={140} warn={110} />
                <MetricBar label="Pressão Óleo" value={pt?.engineOilPressureBar} unit="bar" max={8} />
                <MetricBar label="Água" value={pt?.coolantTempCelsius} unit="°C" max={120} warn={98} />
                <MetricBar label="DPF Soot" value={el?.dpfSootLevelPercent} unit="%" max={100} warn={80} />
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 text-xs sm:grid-cols-3">
                <div className="rounded-md border border-slate-800 bg-slate-900/50 p-3">
                  <div className="text-[10px] text-slate-400 uppercase">G-Force</div>
                  <div className="mt-1">Lat: <strong>{ch ? `${ch.gForceLateral.toFixed(2)} G` : '--'}</strong></div>
                  <div>Long: <strong>{ch ? `${ch.gForceLongitudinal.toFixed(2)} G` : '--'}</strong></div>
                </div>
                <div className="rounded-md border border-slate-800 bg-slate-900/50 p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Terrain Dynamics</div>
                  <div className="mt-1">Pitch: <strong>{ch?.pitchDegrees ?? 0}°</strong></div>
                  <div>Roll: <strong>{ch?.rollDegrees ?? 0}°</strong></div>
                </div>
                <div className="rounded-md border border-slate-800 bg-slate-900/50 p-3">
                  <div className="text-[10px] text-slate-400 uppercase">Electrical</div>
                  <div className="mt-1">Bateria: <strong>{el ? `${el.batteryVoltage.toFixed(1)} V` : '--'}</strong></div>
                  <div>SoC: <strong>{el ? `${el.batteryStateOfChargePercent.toFixed(0)}%` : '--'}</strong></div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'performance' && (
            <div className="space-y-4">
              <h2 className="border-b border-slate-800 pb-2 text-xs font-bold tracking-wider uppercase">
                Performance &amp; Carga Dinâmica
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <MetricBar label="Acelerador (TPS)" value={pt?.throttlePositionPercent} unit="%" max={100} />
                <MetricBar label="Turbo Boost" value={pt?.turboBoostBar} unit="bar" max={2.5} warn={2.0} />
                <MetricBar label="EGT Escape" value={pt?.exhaustGasTempCelsius} unit="°C" max={900} warn={680} />
                <MetricBar label="Freio Pneumático" value={ch?.airBrakePrimaryBar} unit="bar" max={10} />
              </div>
            </div>
          )}

          {activeTab === 'health' && (
            <div className="space-y-4">
              <h2 className="border-b border-slate-800 pb-2 text-xs font-bold tracking-wider uppercase">
                Saúde do Veículo &amp; Instrumentação
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <MetricBar label="Óleo Motor" value={pt?.engineOilTempCelsius} unit="°C" max={140} warn={110} />
                <MetricBar label="Pressão Óleo" value={pt?.engineOilPressureBar} unit="bar" max={8} />
                <MetricBar label="Arrefecimento" value={pt?.coolantTempCelsius} unit="°C" max={120} warn={98} />
                <MetricBar label="DPF Fuligem" value={el?.dpfSootLevelPercent} unit="%" max={100} warn={80} />
                <MetricBar label="Tensão Bateria" value={el?.batteryVoltage} unit="V" max={32} />
                <MetricBar label="Carga Bateria" value={el?.batteryStateOfChargePercent} unit="%" max={100} />
              </div>
            </div>
          )}

          {activeTab === 'efficiency' && (
            <div className="space-y-4">
              <h2 className="border-b border-slate-800 pb-2 text-xs font-bold tracking-wider uppercase">
                Eficiência, Consumo &amp; Eco-Score
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                  <div className="text-[10px] text-slate-400 uppercase">Consumo Instantâneo</div>
                  <div className="mt-1 text-3xl font-bold text-cyan-300">
                    {pt ? `${pt.instantFuelRateLitersPerHour.toFixed(1)}` : '--'}
                    <span className="ml-1 text-xs text-slate-400">L/h</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                  <div className="text-[10px] text-slate-400 uppercase">Rendimento Estimado</div>
                  <div className="mt-1 text-3xl font-bold text-emerald-300">
                    {kmPerLiter.toFixed(1)}
                    <span className="ml-1 text-xs text-slate-400">km/L</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                  <div className="text-[10px] text-slate-400 uppercase">Eco-Score</div>
                  <div className="mt-1 text-3xl font-bold text-amber-300">
                    {ecoScore}
                    <span className="ml-1 text-xs text-slate-400">/100</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Painel Lateral Fixo */}
        <aside className="space-y-4">
          <div className="rounded-lg border border-slate-800/90 bg-slate-950/75 p-4">
            <h2 className="mb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Modo de Condução
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {DRIVE_MODES.map((mode) => {
                const active = vehicleState?.driveMode === mode;
                return (
                  <button
                    key={mode}
                    onClick={() => setDriveMode(mode)}
                    className={`rounded border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      active
                        ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-slate-950/75 p-4">
            <h2 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              <Lock className="h-3.5 w-3.5" /> Bloqueios (&lt;30 km/h)
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['FRONT', 'Diant.', vehicleState?.differentialLocks.front],
                  ['CENTER', 'Centro', vehicleState?.differentialLocks.center],
                  ['REAR', 'Tras.', vehicleState?.differentialLocks.rear],
                ] as const
              ).map(([axle, label, locked]) => (
                <button
                  key={axle}
                  onClick={() => setDiffLock(axle, !locked)}
                  className={`rounded border py-2 text-xs font-bold ${
                    locked
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                      : 'border-slate-700 bg-slate-900 text-slate-400'
                  }`}
                >
                  {label}
                  <div className="text-[10px]">{locked ? 'LOCKED' : 'OPEN'}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-slate-950/75 p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                Peak Hold
              </h2>
              <button
                onClick={resetPeakHold}
                className="flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[10px] text-slate-300 hover:border-slate-500"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded border border-slate-800 bg-slate-900 p-2">
                <div className="text-[9px] text-slate-500">G LAT</div>
                <strong>{vehicleState?.peaks.peakLateralG.toFixed(2) ?? '0.00'}</strong>
              </div>
              <div className="rounded border border-slate-800 bg-slate-900 p-2">
                <div className="text-[9px] text-slate-500">G LONG</div>
                <strong>{vehicleState?.peaks.peakLongitudinalG.toFixed(2) ?? '0.00'}</strong>
              </div>
              <div className="rounded border border-slate-800 bg-slate-900 p-2">
                <div className="text-[9px] text-slate-500">TURBO</div>
                <strong>{vehicleState?.peaks.peakTurboBar.toFixed(2) ?? '0.00'}</strong>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-slate-950/75 p-4">
            <h2 className="mb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
              Alert History
            </h2>
            <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
              {alertLog.length === 0 ? (
                <p className="text-slate-500">Sem eventos registrados.</p>
              ) : (
                alertLog.map((entry) => (
                  <div key={entry.id} className="rounded border border-slate-800/80 bg-slate-900/70 px-2 py-1.5">
                    <span className="text-slate-500">[{entry.time}] </span>
                    <span
                      className={
                        entry.severity === 'CRITICAL'
                          ? 'text-red-400'
                          : entry.severity === 'WARNING'
                            ? 'text-amber-300'
                            : 'text-cyan-300'
                      }
                    >
                      {entry.message}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </main>
    </div>
  );
}

function RadialGauge({
  label,
  value,
  max,
  unit,
  color,
  subLabel,
}: {
  label: string;
  value: number;
  max: number;
  unit: string;
  color: string;
  subLabel?: string;
}) {
  const pct = Math.max(0, Math.min(1, value / max));
  const r = 56;
  const c = 2 * Math.PI * r;
  const dash = c * 0.75 * pct;

  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-slate-900/60 p-4">
      <span className="mb-2 text-[10px] tracking-widest text-slate-400 uppercase">{label}</span>
      <div className="relative flex h-36 w-36 items-center justify-center">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-[225deg]">
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke="#1e293b"
            strokeWidth="10"
            strokeDasharray={`${c * 0.75} ${c}`}
            strokeLinecap="round"
          />
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeDasharray={`${dash} ${c}`}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className="text-2xl font-black tabular-nums">{value.toFixed(unit === 'km/h' ? 1 : 0)}</span>
          <span className="text-[10px] text-slate-400 uppercase">{unit}</span>
          {subLabel && <span className="mt-0.5 text-[9px] text-amber-400">{subLabel}</span>}
        </div>
      </div>
    </div>
  );
}

function MetricBar({
  label,
  value,
  unit,
  max,
  warn,
}: {
  label: string;
  value?: number;
  unit: string;
  max: number;
  warn?: number;
}) {
  const numeric = value ?? 0;
  const isWarn = warn !== undefined && numeric >= warn;
  const pct = Math.max(0, Math.min(100, (numeric / max) * 100));

  return (
    <div
      className={`rounded-lg border p-3 ${
        isWarn ? 'border-amber-500/70 bg-amber-950/25' : 'border-slate-800 bg-slate-900/60'
      }`}
    >
      <div className="flex items-center justify-between text-[10px] uppercase">
        <span className="text-slate-400">{label}</span>
        {isWarn && <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />}
      </div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className={`text-xl font-bold tabular-nums ${isWarn ? 'text-amber-300' : 'text-slate-100'}`}>
          {value !== undefined ? value.toFixed(unit === 'bar' ? 2 : 1) : '--'}
        </span>
        <span className="text-[10px] text-slate-500">{unit}</span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded bg-slate-950">
        <div
          className={`h-full transition-all duration-200 ${isWarn ? 'bg-amber-400' : 'bg-cyan-400'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default App;