// Hand-built vector scene; projected geometry keeps every roof, window and route editable.
type Point = readonly [number, number, number?];
type Palette = readonly [string, string, string];
const project = ([x, y, z = 0]: Point) => [365 + (x - y) * .91, 253 + (x + y) * .45 - z] as const;
const polygon = (...points: Point[]) => points.map(point => project(point).join(",")).join(" ");
const corners = (x: number, y: number, w: number, d: number, z = 0): [Point, Point, Point, Point] =>
  [[x, y, z], [x+w, y, z], [x+w, y+d, z], [x, y+d, z]];
const quad = (x: number, y: number, w: number, d: number, z = 0) => polygon(...corners(x, y, w, d, z));
const stone: Palette = ["#c5a195", "#655c69", "#8c756e"];
const lightStone: Palette = ["#d8c4b6", "#8b7f88", "#ac9390"];
const darkRoof: Palette = ["#495268", "#2a364a", "#3a455b"];

function Box({ x, y, w, d, h, base = 0, colors }: { x: number; y: number; w: number; d: number; h: number; base?: number; colors: Palette }) {
  const [a,b,c,e] = corners(x,y,w,d,base);
  const [at,bt,ct,et] = corners(x,y,w,d,base+h);
  return <g strokeLinejoin="round" stroke="#101b2f" strokeOpacity=".36" strokeWidth=".75">
    <polygon points={polygon(b,c,ct,bt)} fill={colors[1]}/><polygon points={polygon(c,e,et,ct)} fill={colors[2]}/>
    <polygon points={polygon(a,at,bt,b)} fill={colors[1]}/><polygon points={polygon(a,e,et,at)} fill={colors[2]}/>
    <polygon points={polygon(at,bt,ct,et)} fill={colors[0]}/>
  </g>;
}

function Building({ x, y, w, d, h, accent = false, tower = false, sign }: {
  x: number; y: number; w: number; d: number; h: number; accent?: boolean; tower?: boolean; sign?: string;
}) {
  const rows = Math.max(1, Math.floor((h - 10) / 16));
  const frontCount = Math.max(2, Math.floor((w - 8) / 16));
  const sideCount = Math.max(2, Math.floor((d - 8) / 16));
  const roof: Palette = accent ? ["#73647b", "#3d4359", "#50465d"] : darkRoof;
  const [labelX, labelY] = project([x + w*.52,y+d+.15,h-3]);
  return <g>
    <polygon points={quad(x-3,y-3,w+15,d+12,-.4)} fill="#080e18" opacity=".42"/>
    <Box x={x-2} y={y-2} w={w+4} d={d+4} h={4} colors={darkRoof}/>
    <Box x={x} y={y} w={w} d={d} h={h} colors={accent ? lightStone : stone}/>
    {Array.from({ length: rows }, (_, row) => {
      const z = 7 + row*16;
      return <g key={row}>
        <polygon points={polygon([x,y+d+.15,z-2],[x+w,y+d+.15,z-2],[x+w,y+d+.15,z-1],[x,y+d+.15,z-1])} fill="#dbb79b" opacity=".63"/>
        {Array.from({ length: frontCount }, (_, i) => {
          const p = x + 6 + i*(w-10)/frontCount;
          const shape = polygon([p,y+d+.35,z],[p+8,y+d+.35,z],[p+8,y+d+.35,z+10],[p,y+d+.35,z+10]);
          const lit = (i + row*3 + Math.round(x)) % 6 !== 1;
          return <g key={i}><polygon points={shape} fill={lit ? "url(#campus-window)" : "#253148"} stroke="#2b3041" strokeWidth="1.6"/>
            {lit && <polygon points={shape} fill="#ffc575" filter="url(#campus-soft)" opacity=".27"/>}</g>;
        })}
        {Array.from({ length: sideCount }, (_, i) => {
          const p = y + 6 + i*(d-10)/sideCount;
          return <polygon key={i} points={polygon([x+w+.25,p,z],[x+w+.25,p+8,z],[x+w+.25,p+8,z+10],[x+w+.25,p,z+10])}
            fill={(i + row) % 4 === 0 ? "#293348" : "#d5a26b"} stroke="#3d3b50" strokeWidth="1.35"/>;
        })}
      </g>;
    })}
    <Box x={x-2} y={y-2} w={w+4} d={d+4} h={4.5} base={h} colors={roof}/>
    <polygon points={quad(x+3,y+3,w-6,d-6,h+4.6)} fill="none" stroke="#c2a6a3" strokeOpacity=".45" strokeWidth="1"/>
    <Box x={x+w*.21} y={y+d*.22} w={w*.21} d={d*.29} h={3.2} base={h+4.5} colors={darkRoof}/>
    {tower && <><Box x={x+w*.35} y={y+d*.25} w={w*.3} d={d*.45} h={20} base={h+4} colors={lightStone}/>
      <Box x={x+w*.33} y={y+d*.23} w={w*.34} d={d*.49} h={4} base={h+24} colors={darkRoof}/></>}
    {sign && <text x={labelX} y={labelY} transform={`rotate(26 ${labelX} ${labelY})`} textAnchor="middle" fill="#131e33" fontSize="8" fontWeight="800" letterSpacing="1.2">{sign}</text>}
  </g>;
}

function Tree({ x, y, seed }: { x: number; y: number; seed: number }) {
  const [px, py] = project([x,y]);
  const size = 7 + seed % 6;
  const green = seed % 3 === 0 ? "#627b54" : seed % 3 === 1 ? "#406d59" : "#47664e";
  return <g transform={`translate(${px} ${py})`}>
    <ellipse cx="5" cy="1" rx={size+2} ry={size*.32} fill="#101e21" opacity=".53"/>
    <path d="M0 1v-13" stroke="#7f6148" strokeWidth="2.2"/>
    <circle cy={-size*.85} r={size} fill="#213f38"/>
    <circle cx={-size*.22} cy={-size*1.13} r={size*.8} fill={green}/>
    <circle cx={-size*.31} cy={-size*1.42} r={size*.5} fill="#99a36c" opacity=".34"/>
    <circle cx={size*.28} cy={-size*.8} r={size*.62} fill="#264c40" opacity=".75"/>
  </g>;
}

const buildings = [
  { x:31, y:45, w:93, d:50, h:44 }, { x:163, y:34, w:151, d:62, h:94, accent:true, tower:true, sign:"KNIT" },
  { x:350, y:43, w:101, d:51, h:46 }, { x:24, y:146, w:93, d:68, h:62, accent:true },
  { x:353, y:145, w:108, d:66, h:66, accent:true }, { x:69, y:252, w:95, d:49, h:34 },
  { x:302, y:267, w:123, d:58, h:52 },
];
const trees = [
  ...Array.from({ length: 22 }, (_, i) => [19+i*22,16+(i%2)*3]),
  ...Array.from({ length: 21 }, (_, i) => [17+i*23,345-(i%3)*5]),
  ...Array.from({ length: 13 }, (_, i) => [476+(i%2)*7,32+i*24]),
  ...Array.from({ length: 12 }, (_, i) => [14+(i%2)*5,42+i*24]),
  ...Array.from({ length: 17 }, (_, i) => i < 9 ? [137,91+i*23] : [329,95+(i-9)*22]),
  [171,156],[176,221],[280,148],[276,229],[193,257],[265,255],[209,99],[260,103],
];
const nodes = [ { p:[79,73,81] as Point }, { p:[240,66,148] as Point }, { p:[402,69,79] as Point },
  { p:[76,175,105] as Point }, { p:[402,173,116] as Point }, { p:[112,276,71] as Point }, { p:[359,286,96] as Point } ];
const links = [[0,1],[1,2],[1,3],[1,4],[1,6],[3,5],[4,6],[5,6]];

export default function CampusIllustration() {
  const decorations = [
    ...buildings.map((b,i) => ({ key:`b${i}`, sort:b.x+b.y+b.w+b.d-23, element:<Building {...b}/> })),
    ...trees.map(([x,y],i) => ({ key:`t${i}`, sort:x+y, element:<Tree x={x} y={y} seed={i}/> })),
  ].sort((a,b) => a.sort-b.sort);
  return <svg viewBox="0 0 845 700" role="img" aria-label="Isometric illustration of a university campus at twilight with glowing blue Wi-Fi links" width="100%" height="100%">
    <defs>
      <linearGradient id="campus-land" x2=".8" y2="1"><stop stopColor="#577567"/><stop offset=".56" stopColor="#2d4b43"/><stop offset="1" stopColor="#254037"/></linearGradient>
      <linearGradient id="campus-window" x2=".8" y2="1"><stop stopColor="#ffedb0"/><stop offset="1" stopColor="#d28e53"/></linearGradient>
      <linearGradient id="campus-side" x2=".1" y2="1"><stop stopColor="#304460"/><stop offset="1" stopColor="#0c172a"/></linearGradient>
      <radialGradient id="campus-halo"><stop stopColor="#2586ff" stopOpacity=".48"/><stop offset="1" stopColor="#2586ff" stopOpacity="0"/></radialGradient>
      <radialGradient id="campus-node"><stop stopColor="#73dcff" stopOpacity=".81"/><stop offset=".32" stopColor="#297dff" stopOpacity=".54"/><stop offset="1" stopColor="#2479ff" stopOpacity="0"/></radialGradient>
      <filter id="campus-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter>
      <filter id="campus-glow" x="-50%" y="-50%" width="200%" height="230%"><feGaussianBlur stdDeviation="4.7"/></filter>
      <filter id="campus-shadow" x="-35%" y="-110%" width="170%" height="320%"><feGaussianBlur stdDeviation="22"/></filter>
    </defs>
    <ellipse cx="432" cy="544" rx="389" ry="128" fill="url(#campus-halo)"/>
    <ellipse cx="423" cy="631" rx="327" ry="49" fill="#000718" opacity=".83" filter="url(#campus-shadow)"/>
    <Box x={0} y={0} w={500} d={366} h={26} base={-32} colors={["#365165","url(#campus-side)","url(#campus-side)"]}/>
    <polyline points={polygon([0,366,-24],[500,366,-24],[500,0,-24])} fill="none" stroke="#4d92fd" strokeOpacity=".48" strokeWidth="2"/>
    <polyline points={polygon([0,366,-12],[500,366,-12],[500,0,-12])} fill="none" stroke="#54b2ff" strokeOpacity=".45" strokeWidth="2" filter="url(#campus-glow)"/>
    <Box x={0} y={0} w={500} d={366} h={6} base={-6} colors={["url(#campus-land)","#3f574e","#5d7362"]}/>
    <polygon points={quad(12,12,475,340,.2)} fill="none" stroke="#8fafb5" strokeOpacity=".37" strokeWidth="1.5"/>
    {[[16,116,463,13],[16,233,466,14],[125,15,12,336],[327,15,12,333],[210,105,49,159],[164,181,132,22]].map(([x,y,w,d],i) =>
      <polygon key={i} points={quad(x,y,w,d,.6)} fill={i>3 ? "#a49686" : "#3e4d57"} stroke={i>3 ? "#d4b491" : "#7c8c8c"} strokeWidth=".8"/>)}
    <polygon points={quad(189,148,92,82,.9)} fill="#9f9b8a" stroke="#e1b79c" strokeWidth="1.2"/>
    <polygon points={quad(207,164,56,50,1.1)} fill="#29545b" stroke="#e1b79c" strokeWidth="1.2"/>
    <polygon points={quad(216,172,39,34,1.3)} fill="#3b8290" stroke="#8ebabe" strokeWidth="1"/>
    {Array.from({length:12},(_,i) => {
      const x = 35 + i*37;
      const [cx, cy] = project([x, 246.5, 5]);
      return <g key={i}><circle cx={cx} cy={cy} r="6" fill="#ffbe70" opacity=".4" filter="url(#campus-soft)"/><circle cx={cx} cy={cy} r="1.35" fill="#ffda99"/></g>;
    })}
    {decorations.map(item => <g key={item.key}>{item.element}</g>)}
    {links.map(([start,end],i) => {
      const [x1,y1] = project(nodes[start].p), [x2,y2] = project(nodes[end].p);
      const route = `M${x1} ${y1} Q${(x1+x2)/2} ${Math.min(y1,y2)-35-Math.abs(x1-x2)*.15} ${x2} ${y2}`;
      return <g key={i} fill="none"><path d={route} stroke="#2282ff" strokeWidth="7" opacity=".51" filter="url(#campus-glow)"/>
        <path d={route} stroke="#57acff" strokeWidth="2.1" opacity=".85"/><path d={route} stroke="#c1f1ff" strokeWidth=".7" opacity=".68"/></g>;
    })}
    {nodes.map(({p},i) => {
      const [x,y] = project(p);
      return <g key={i} transform={`translate(${x} ${y})`}>
        <ellipse cy="0" rx="34" ry="18" fill="url(#campus-node)"/>
        <ellipse cy="2" rx="19" ry="7" fill="none" stroke="#66caff" strokeOpacity=".65"/>
        <circle r="7.5" fill="#64b9ff" opacity=".76" filter="url(#campus-soft)"/>
        <path d="M-12 -17a17 17 0 0 1 24 0m-20 4a11 11 0 0 1 16 0m-12 4a6 6 0 0 1 8 0" fill="none" stroke="#98e3ff" strokeWidth="1.9" strokeLinecap="round"/>
        <circle cy="-4" r="2.5" fill="#f5fdff"/>
      </g>;
    })}
  </svg>;
}
