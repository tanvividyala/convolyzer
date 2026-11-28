import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Hand, Minus, Plus, RotateCcw, ZoomIn } from 'lucide-react';

interface Series {
  name: string;
  color: string;
  values: number[];
}

interface LineChartProps {
  labels: string[];
  series: Series[];
  height?: number;
  /** Adds plotly-style zooming: drag to zoom, pan mode, +/- buttons, double-click to reset. */
  zoomable?: boolean;
}

const WIDTH = 800;
const PAD_LEFT = 44;
const PAD_RIGHT = 16;
const PAD_TOP = 16;
const PAD_BOTTOM = 32;
const MIN_SPAN = 2;

type Mode = 'zoom' | 'pan';
type Drag = { kind: 'select'; from: number; to: number } | { kind: 'pan'; fromX: number; start: number; end: number };

export function LineChart({ labels, series, height = 320, zoomable = false }: LineChartProps) {
  const clipId = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const n = labels.length;
  const last = Math.max(0, n - 1);

  const [view, setView] = useState<[number, number]>([0, last]);
  const [mode, setMode] = useState<Mode>('zoom');
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<number | null>(null);

  // A new frequency or new data starts from the full range again.
  const dataKey = `${n}|${labels[0] ?? ''}|${labels[last] ?? ''}`;
  useEffect(() => {
    setView([0, Math.max(0, n - 1)]);
    setHover(null);
  }, [dataKey, n]);

  const [start, end] = view;
  const span = Math.max(end - start, 1e-6);
  const plotWidth = WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotHeight = height - PAD_TOP - PAD_BOTTOM;

  const visFrom = Math.max(0, Math.floor(start));
  const visTo = Math.min(last, Math.ceil(end));
  const visibleValues = series.flatMap((s) => s.values.slice(visFrom, visTo + 1));
  const maxVal = Math.max(1, ...visibleValues);

  const xFor = (i: number) => (n <= 1 ? PAD_LEFT + plotWidth / 2 : PAD_LEFT + ((i - start) / span) * plotWidth);
  const yFor = (v: number) => PAD_TOP + plotHeight - (v / maxVal) * plotHeight;

  const gridLines = 4;
  const gridValues = Array.from({ length: gridLines + 1 }, (_, i) => Math.round((maxVal / gridLines) * i));
  const visibleCount = visTo - visFrom + 1;
  const tickEvery = Math.max(1, Math.ceil(visibleCount / 8));

  function clampView(s: number, e: number): [number, number] {
    let width = Math.max(MIN_SPAN, e - s);
    if (width > last) width = last;
    let ns = s;
    if (ns < 0) ns = 0;
    if (ns + width > last) ns = last - width;
    return [ns, ns + width];
  }

  function indexAt(clientX: number): number {
    const rect = svgRef.current!.getBoundingClientRect();
    const svgX = ((clientX - rect.left) / rect.width) * WIDTH;
    const t = (svgX - PAD_LEFT) / plotWidth;
    return start + Math.min(1, Math.max(0, t)) * span;
  }

  function zoomBy(factor: number, center = (start + end) / 2) {
    const newSpan = span * factor;
    const ratio = (center - start) / span;
    setView(clampView(center - ratio * newSpan, center - ratio * newSpan + newSpan));
  }

  function onPointerDown(e: ReactPointerEvent<SVGSVGElement>) {
    if (!zoomable || n < 3 || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const at = indexAt(e.clientX);
    setDrag(mode === 'zoom' ? { kind: 'select', from: at, to: at } : { kind: 'pan', fromX: e.clientX, start, end });
  }

  function onPointerMove(e: ReactPointerEvent<SVGSVGElement>) {
    const at = indexAt(e.clientX);
    setHover(Math.round(at));
    if (!drag) return;
    if (drag.kind === 'select') {
      setDrag({ ...drag, to: at });
    } else {
      const rect = svgRef.current!.getBoundingClientRect();
      const deltaIdx = ((e.clientX - drag.fromX) / rect.width) * (WIDTH / plotWidth) * (drag.end - drag.start);
      setView(clampView(drag.start - deltaIdx, drag.end - deltaIdx));
    }
  }

  function onPointerUp() {
    if (drag?.kind === 'select') {
      const a = Math.min(drag.from, drag.to);
      const b = Math.max(drag.from, drag.to);
      if (b - a >= 0.5) {
        const mid = (a + b) / 2;
        const width = Math.max(MIN_SPAN, b - a);
        setView(clampView(mid - width / 2, mid + width / 2));
      }
    }
    setDrag(null);
  }

  if (n === 0) {
    return <div style={{ opacity: 0.6, fontSize: '0.88rem' }}>Not enough data to plot yet.</div>;
  }

  const zoomed = start > 0.001 || end < last - 0.001;
  const hoverIdx = hover !== null && hover >= visFrom && hover <= visTo ? hover : null;

  const chart = (
    <svg
      ref={svgRef}
      width="100%"
      viewBox={`0 0 ${WIDTH} ${height}`}
      style={{
        display: 'block',
        overflow: 'visible',
        cursor: zoomable && n >= 3 ? (mode === 'pan' ? (drag ? 'grabbing' : 'grab') : 'crosshair') : 'default',
        touchAction: zoomable ? 'none' : undefined,
        userSelect: 'none',
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={() => !drag && setHover(null)}
      onDoubleClick={() => zoomable && setView([0, last])}
      role="img"
      aria-label={`Line chart of ${series.map((s) => s.name).join(' and ')} from ${labels[visFrom]} to ${labels[visTo]}`}
    >
      <defs>
        <clipPath id={clipId}>
          <rect x={PAD_LEFT - 6} y={0} width={plotWidth + 12} height={height - PAD_BOTTOM + 6} />
        </clipPath>
      </defs>

      {gridValues.map((v, i) => {
        const y = yFor(v);
        return (
          <g key={i}>
            <line x1={PAD_LEFT} y1={y} x2={WIDTH - PAD_RIGHT} y2={y} stroke="var(--sage-light)" strokeWidth={1} opacity={0.6} />
            <text x={PAD_LEFT - 8} y={y + 4} textAnchor="end" fontSize={11} fill="var(--green-dark)" opacity={0.55} fontFamily="var(--font-mono)">
              {v}
            </text>
          </g>
        );
      })}

      {labels.map((label, i) =>
        i >= visFrom && i <= visTo && (i - visFrom) % tickEvery === 0 ? (
          <text key={i} x={xFor(i)} y={height - 10} textAnchor="middle" fontSize={11} fill="var(--green-dark)" opacity={0.55} fontFamily="var(--font-mono)">
            {label}
          </text>
        ) : null
      )}

      <g clipPath={`url(#${clipId})`}>
        {series.map((s, si) => {
          const points = s.values.map((v, i) => `${xFor(i)},${yFor(v)}`).join(' ');
          const areaPoints = si === 0 ? `${xFor(0)},${yFor(0)} ${points} ${xFor(n - 1)},${yFor(0)}` : null;
          const showDots = visibleCount <= 80;
          return (
            <g key={s.name}>
              {areaPoints && <polygon points={areaPoints} fill={s.color} opacity={0.12} />}
              <polyline points={points} fill="none" stroke={s.color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
              {showDots &&
                s.values.map((v, i) =>
                  i >= visFrom && i <= visTo ? <circle key={i} cx={xFor(i)} cy={yFor(v)} r={3.5} fill={s.color} /> : null
                )}
            </g>
          );
        })}

        {hoverIdx !== null && !drag && (
          <g pointerEvents="none">
            <line x1={xFor(hoverIdx)} y1={PAD_TOP} x2={xFor(hoverIdx)} y2={PAD_TOP + plotHeight} stroke="var(--green-dark)" strokeWidth={1} opacity={0.3} />
            {series.map((s) => (
              <circle key={s.name} cx={xFor(hoverIdx)} cy={yFor(s.values[hoverIdx] ?? 0)} r={5} fill={s.color} stroke="var(--paper)" strokeWidth={2} />
            ))}
          </g>
        )}

        {drag?.kind === 'select' && (
          <rect
            x={xFor(Math.min(drag.from, drag.to))}
            y={PAD_TOP}
            width={Math.abs(xFor(drag.to) - xFor(drag.from))}
            height={plotHeight}
            fill="var(--peach)"
            opacity={0.18}
            stroke="var(--peach)"
          />
        )}
      </g>
    </svg>
  );

  const tooltip =
    hoverIdx !== null && !drag ? (
      <div
        className="chart-tooltip"
        style={{ left: `${(xFor(hoverIdx) / WIDTH) * 100}%` }}
        aria-hidden="true"
      >
        <div style={{ fontWeight: 600, marginBottom: '0.2rem' }}>{labels[hoverIdx]}</div>
        {series.map((s) => (
          <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: s.color }} />
            {s.name}: {(s.values[hoverIdx] ?? 0).toLocaleString()}
          </div>
        ))}
      </div>
    ) : null;

  if (!zoomable) {
    return (
      <div style={{ position: 'relative' }}>
        {chart}
        {tooltip}
      </div>
    );
  }

  return (
    <div>
      <div className="chart-toolbar" role="toolbar" aria-label="Chart zoom controls">
        <span className="chart-range">
          {labels[visFrom]} to {labels[visTo]}
        </span>
        <button type="button" className={`chart-tool${mode === 'zoom' ? ' active' : ''}`} onClick={() => setMode('zoom')} aria-pressed={mode === 'zoom'} title="Drag on the chart to zoom into a range">
          <ZoomIn size={15} aria-hidden="true" /> Zoom
        </button>
        <button type="button" className={`chart-tool${mode === 'pan' ? ' active' : ''}`} onClick={() => setMode('pan')} aria-pressed={mode === 'pan'} title="Drag on the chart to move along the timeline">
          <Hand size={15} aria-hidden="true" /> Pan
        </button>
        <button type="button" className="chart-tool" onClick={() => zoomBy(0.5)} disabled={n < 3 || span <= MIN_SPAN} aria-label="Zoom in">
          <Plus size={15} aria-hidden="true" />
        </button>
        <button type="button" className="chart-tool" onClick={() => zoomBy(2)} disabled={!zoomed} aria-label="Zoom out">
          <Minus size={15} aria-hidden="true" />
        </button>
        <button type="button" className="chart-tool" onClick={() => setView([0, last])} disabled={!zoomed} aria-label="Reset zoom">
          <RotateCcw size={15} aria-hidden="true" /> Reset
        </button>
      </div>
      <div style={{ position: 'relative' }}>
        {chart}
        {tooltip}
      </div>
      <div style={{ fontSize: '0.78rem', opacity: 0.65, marginTop: '0.4rem' }}>
        {mode === 'zoom' ? 'Drag across the chart to zoom in.' : 'Drag the chart to move along the timeline.'} Double-click to reset.
      </div>
    </div>
  );
}
