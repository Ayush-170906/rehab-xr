import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { COLOURS } from "../utils/colours.js";
import { EXERCISES } from "../utils/exercises.js";

// Hollow dot for a sample session, solid for a recorded one.
function Dot({ cx, cy, payload }) {
  return <circle cx={cx} cy={cy} r={5} fill={payload.sample ? COLOURS.surface : COLOURS.brand} stroke={COLOURS.brand} strokeWidth={2} />;
}

const tick = { fill: COLOURS.muted, fontSize: 14 };

// `data` comes from chartRows. ResponsiveContainer fills in the size on the dashboard.
export default function ReachChart({ data, exercise, width, height, limit = true }) {
  const { unit, limited } = EXERCISES[exercise];
  const top = unit === "%" ? 100 : 180;
  return (
    <LineChart data={data} width={width} height={height} margin={{ top: 16, right: 24, bottom: 4, left: -16 }}>
      <CartesianGrid stroke={COLOURS.rule} vertical={false} />
      <XAxis dataKey="key" tickFormatter={(key) => data[key]?.date} axisLine={false} tickLine={false} tick={tick} />
      <YAxis domain={[0, top]} ticks={[0, 1, 2, 3, 4].map((quarter) => (top * quarter) / 4)} axisLine={false} tickLine={false} tick={tick} />
      <Tooltip labelFormatter={(key) => data[key]?.date} formatter={(value, label) => [`${value}${unit}`, label]} contentStyle={{ borderRadius: 6, border: `1px solid ${COLOURS.rule}` }} />
      {limited && limit && <Line name="Safe limit" type="stepAfter" dataKey="limit" stroke={COLOURS.fix} strokeWidth={4} dot={false} isAnimationActive={false} />}
      <Line name="Target" type="stepAfter" dataKey="target" stroke={COLOURS.ink} strokeWidth={2} strokeDasharray="6 4" dot={false} isAnimationActive={false} />
      <Line name="Best reach" type="monotone" dataKey="reach" stroke={COLOURS.brand} strokeWidth={3} dot={<Dot />} isAnimationActive={false} />
    </LineChart>
  );
}

export function ChartKey({ exercise, limit = true }) {
  return (
    <p className="chart-key">
      <span className="key-line reach" /> Best reach
      <span className="key-line target" /> Target
      {EXERCISES[exercise].limited && limit && <><span className="key-line limit" /> Safe limit</>}
      <span className="key-dot sample spaced" /> Sample session <span className="key-dot" /> Recorded session
    </p>
  );
}
