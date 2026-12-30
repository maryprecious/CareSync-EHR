interface LabRangeBarProps {
  value: number;
  refLow: number;
  refHigh: number;
  flag: 'H' | 'L' | 'N';
}

export function LabRangeBar({ value, refLow, refHigh, flag }: LabRangeBarProps) {
  const span = Math.max(refHigh - refLow, 1);
  const min = refLow - span * 0.45;
  const max = refHigh + span * 0.45;
  const total = max - min;

  const bandLeft = ((refLow - min) / total) * 100;
  const bandWidth = ((refHigh - refLow) / total) * 100;
  const clampedValue = Math.min(Math.max(value, min), max);
  const dotLeft = ((clampedValue - min) / total) * 100;

  const dotColor =
    flag === 'H'
      ? 'bg-critical'
      : flag === 'L'
        ? 'bg-warning'
        : 'bg-accent';

  return (
    <div className="relative w-14 h-2 flex items-center" aria-hidden="true">
      <div className="w-full h-1 rounded-full bg-line" />
      <div
        className="absolute h-1 rounded-full bg-line-strong"
        style={{ left: `${bandLeft}%`, width: `${bandWidth}%` }}
      />
      <div
        className={`absolute w-2 h-2 rounded-full -translate-x-1/2 ${dotColor}`}
        style={{ left: `${dotLeft}%` }}
      />
    </div>
  );
}

