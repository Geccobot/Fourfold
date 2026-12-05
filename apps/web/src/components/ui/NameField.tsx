interface NameFieldProps {
  label: string;
  value: string;
  placeholder: string;
  maxLength: number;
  onChange: (value: string) => void;
}

/** A labelled text box for a player or deck name. */
export function NameField({ label, value, placeholder, maxLength, onChange }: NameFieldProps) {
  return (
    <label className="name-field">
      <span>{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}
