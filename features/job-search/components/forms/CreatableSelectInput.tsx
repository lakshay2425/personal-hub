import { useMemo, useRef, useState } from "react";

import { useRecentSelections } from "../../hooks/useRecentSelections";
import { sortByRecentSelection } from "../../lib/recentSelections";
import { MicButton } from "./MicButton";
import { VoiceInputNote } from "./VoiceInputNote";

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-50 dark:placeholder:text-zinc-500";

interface CreatableSelectInputProps {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  createLabel?: string;
  newValuePlaceholder?: string;
  voice?: boolean;
  required?: boolean;
  recentSelectionKey?: string;
}

export function CreatableSelectInput({
  value,
  onChange,
  options,
  placeholder = "Select or add new...",
  createLabel = "Add new...",
  newValuePlaceholder = "Enter a new value",
  voice = true,
  required = false,
  recentSelectionKey,
}: CreatableSelectInputProps) {
  const [isCreating, setIsCreating] = useState(false);
  const { recent, remember } = useRecentSelections(recentSelectionKey);
  const pendingRecentSelection = useRef<string | null>(null);

  const selectOptions = useMemo(() => {
    const merged = new Set(
      [...options, ...(value.trim() ? [value.trim()] : [])].filter(Boolean),
    );
    return sortByRecentSelection(Array.from(merged), recent);
  }, [options, value, recent]);

  if (isCreating) {
    return (
      <div className="space-y-2">
        <div>
          <div className="relative">
            <input
              type="text"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              placeholder={newValuePlaceholder}
              required={required}
              autoFocus
              className={voice ? `${inputClass} pr-10` : inputClass}
            />
            {voice ? <MicButton value={value} onChange={onChange} /> : null}
          </div>
          {voice ? <VoiceInputNote /> : null}
        </div>
        {selectOptions.length > 0 ? (
          <button
            type="button"
            onClick={() => setIsCreating(false)}
            className="text-xs text-zinc-500 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
          >
            Choose from existing values
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <select
      value={value}
      required={required}
      onChange={(event) => {
        if (event.target.value === "__create_new__") {
          pendingRecentSelection.current = null;
          onChange("");
          setIsCreating(true);
          return;
        }
        pendingRecentSelection.current = event.target.value;
        onChange(event.target.value);
      }}
      onBlur={() => {
        if (pendingRecentSelection.current !== null) {
          remember(pendingRecentSelection.current);
          pendingRecentSelection.current = null;
        }
      }}
      className={inputClass}
    >
      <option value="">{placeholder}</option>
      {selectOptions.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
      <option value="__create_new__">{createLabel}</option>
    </select>
  );
}
