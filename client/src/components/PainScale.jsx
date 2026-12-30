import { useId } from "react";

// 0 to 10 as ordinary radio buttons, so arrow keys and screen readers work.
export default function PainScale({ legend, value, onChange, disabled = false }) {
  const name = useId();
  return (
    <fieldset className="pain-scale" disabled={disabled}>
      <legend>{legend}</legend>
      <div className="pain-options">
        {Array.from({ length: 11 }, (_, score) => (
          <label key={score}>
            <input type="radio" name={name} checked={value === score} onChange={() => onChange(score)} />
            {score}
          </label>
        ))}
      </div>
      <div className="pain-ends" aria-hidden="true"><span>0: no pain</span><span>10: worst pain</span></div>
    </fieldset>
  );
}
