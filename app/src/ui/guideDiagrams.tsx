// Six schematic diagrams for the rule guide (spec §6.3). No numbers: the numbers live on the cards.
import type { DiagramId } from '../regulation/types';

const INK = '#2b3138', ROAD = '#9aa3ad', PLOT = '#fbe7a1', BLD = '#dde5ee', RULE = '#e63946', OPEN = '#bfe3c6', FIRE = '#f2c4a0', ACC = '#4361ee';
const T = ({ x, y, children, a = 'middle' }: { x: number; y: number; children: string; a?: 'start' | 'middle' | 'end' }) => (
  <text x={x} y={y} fontSize={9} textAnchor={a} fill={INK}>{children}</text>
);

function SkyPlane() {
  // section: road (W), then the plot; the line rises 2:1 from the far edge of the road
  return (
    <svg viewBox="0 0 240 120" role="img" aria-label="Sky plane: height limited by a sloping line that starts at the far edge of the road">
      <line x1={4} y1={104} x2={236} y2={104} stroke={INK} />
      <rect x={10} y={100} width={70} height={4} fill={ROAD} />
      <T x={45} y={116}>road W</T>
      <polygon points="110,104 110,46 150,46 150,30 176,30 176,104" fill={BLD} stroke={INK} />
      <line x1={10} y1={104} x2={66} y2={0} stroke={RULE} strokeDasharray="4 3" strokeWidth={1.5} />
      <T x={58} y={30} a="end">2 : 1</T>
      <line x1={10} y1={108} x2={110} y2={108} stroke={INK} strokeWidth={0.6} />
      <T x={150} y={116}>building under the line</T>
    </svg>
  );
}

function Setbacks() {
  return (
    <svg viewBox="0 0 240 120" role="img" aria-label="Setbacks: the building keeps a distance from the road and from the neighbours">
      <rect x={4} y={100} width={232} height={16} fill={ROAD} />
      <T x={120} y={112}>road</T>
      <rect x={40} y={8} width={160} height={88} fill={PLOT} stroke={INK} />
      <rect x={60} y={24} width={120} height={52} fill={BLD} stroke={INK} />
      <line x1={40} y1={80} x2={200} y2={80} stroke={RULE} strokeDasharray="4 3" />
      <T x={120} y={92}>road setback</T>
      <line x1={40} y1={50} x2={60} y2={50} stroke={INK} />
      <T x={50} y={44}>side</T>
      <line x1={180} y1={50} x2={200} y2={50} stroke={INK} />
      <T x={190} y={44}>side</T>
      <line x1={120} y1={8} x2={120} y2={24} stroke={INK} />
      <T x={140} y={19} a="start">rear</T>
    </svg>
  );
}

function Far() {
  return (
    <svg viewBox="0 0 240 120" role="img" aria-label="Floor area ratio: total floor area divided by plot area">
      <polygon points="20,96 90,96 110,80 40,80" fill={PLOT} stroke={INK} />
      <T x={65} y={112}>plot area</T>
      {[0, 1, 2, 3, 4].map((k) => (
        <polygon key={k} points={`${150},${96 - k * 14} ${200},${96 - k * 14} ${214},${86 - k * 14} ${164},${86 - k * 14}`} fill={BLD} stroke={INK} />
      ))}
      <T x={182} y={112}>all floors added up</T>
      <T x={125} y={50}>÷</T>
    </svg>
  );
}

function OpenSpace() {
  return (
    <svg viewBox="0 0 240 120" role="img" aria-label="Open space: the part of the plot not covered by the building; part of it must be planted">
      <rect x={30} y={10} width={180} height={96} fill={OPEN} stroke={INK} />
      <rect x={80} y={30} width={90} height={56} fill={BLD} stroke={INK} />
      <T x={125} y={62}>footprint</T>
      <T x={55} y={24}>open</T>
      <circle cx={48} cy={70} r={7} fill="#6fbf73" /><circle cx={60} cy={88} r={6} fill="#6fbf73" /><circle cx={192} cy={30} r={7} fill="#6fbf73" />
      <T x={120} y={118}>open = plot − footprint · planted part in green</T>
    </svg>
  );
}

function FireRing() {
  return (
    <svg viewBox="0 0 240 120" role="img" aria-label="Fire access ring: a clear paved band all round a high-rise">
      <rect x={4} y={104} width={232} height={14} fill={ROAD} />
      <rect x={30} y={6} width={180} height={94} fill={PLOT} stroke={INK} />
      <rect x={66} y={24} width={108} height={58} fill={FIRE} stroke={INK} strokeDasharray="3 2" />
      <rect x={84} y={38} width={72} height={30} fill={BLD} stroke={INK} />
      <T x={120} y={56}>tower</T>
      <T x={120} y={33}>clear ring</T>
    </svg>
  );
}

function AccessCorridor() {
  return (
    <svg viewBox="0 0 240 120" role="img" aria-label="Access corridor: a clear strip from the road frontage to the building">
      <rect x={4} y={104} width={232} height={14} fill={ROAD} />
      <T x={120} y={115}>road</T>
      <rect x={30} y={6} width={180} height={98} fill={PLOT} stroke={INK} />
      <rect x={104} y={60} width={32} height={44} fill={ACC} opacity={0.25} stroke={ACC} />
      <rect x={70} y={16} width={100} height={44} fill={BLD} stroke={INK} />
      <T x={120} y={42}>building</T>
      <T x={142} y={86} a="start">clear strip</T>
    </svg>
  );
}

export function GuideDiagram({ id }: { id: DiagramId }) {
  const C = { sky_plane: SkyPlane, setbacks: Setbacks, far: Far, open_space: OpenSpace, fire_ring: FireRing, access_corridor: AccessCorridor }[id];
  return <div className="g-diagram"><C /></div>;
}
