interface PillRadioProps {
  name: string
  value: string
  label: string
  checked: boolean
  onSelect: () => void
  // Extra classes on the pill, such as the tag it shows.
  className: string
  keyShortcut?: string
}

// One radio drawn as a pill: the label is the pill, the radio is transparent over it, so it
// keeps its Tab stop, arrow keys and "2 of 3" (as Duration, TAN-20). Used by the tag
// choice and the filter [TAN-24].
export function PillRadio({
  name,
  value,
  label,
  checked,
  onSelect,
  className,
  keyShortcut,
}: PillRadioProps) {
  return (
    <label className={`finding-pill ${className}`}>
      <input
        type="radio"
        className="finding-pill-input"
        name={name}
        value={value}
        checked={checked}
        aria-keyshortcuts={keyShortcut}
        onChange={onSelect}
      />
      {label}
    </label>
  )
}
