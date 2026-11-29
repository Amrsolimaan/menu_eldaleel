/** SearchField (design L582–591, L2744): the sticky search box of a search sheet. */
import type { Ref } from 'react';
import { Icon } from './icon';

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  inputRef,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  label: string;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <div className="search">
      <label className="search__field">
        <Icon id="i-search" />
        <input
          ref={inputRef}
          type="search"
          value={value}
          placeholder={placeholder}
          aria-label={label}
          enterKeyHint="search"
          autoComplete="off"
          onChange={(e) => onChange(e.target.value)}
        />
      </label>
    </div>
  );
}
