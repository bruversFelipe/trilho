const OPTIONS = [
  { value: 'list', label: 'Lista' },
  { value: 'grid', label: 'Grade' },
];

/** Mobile-only "Lista / Grade" switch for the "Semana" tab (App.jsx only renders it
 * below 900px). Same look as DensityPicker. */
export default function LayoutPicker({ value, onChange }) {
  return (
    <div className="density-picker">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`density-option${value === opt.value ? ' is-active' : ''}`}
          aria-pressed={value === opt.value}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}
