type RangeSliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
};

export default function RangeSlider({ label, value, min, max, step, onChange }: RangeSliderProps) {
  return (
    <input
      aria-label={label}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className="h-5 w-full cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-ring"
    />
  );
}
