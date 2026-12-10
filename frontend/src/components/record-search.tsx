import { useRef, type RefObject } from "react";
import { Search, X } from "lucide-react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

export function RecordSearch({
  label,
  placeholder = label + "…",
  value,
  onChange,
  className,
  id,
  maxLength,
  showClear = true,
  inputRef,
}: {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  id?: string;
  maxLength?: number;
  showClear?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const localRef = useRef<HTMLInputElement>(null);
  const input = inputRef ?? localRef;

  return (
    <InputGroup className={className}>
      <InputGroupInput
        ref={input}
        id={id}
        maxLength={maxLength}
        type="search"
        autoComplete="off"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="[&::-webkit-search-cancel-button]:hidden"
      />
      <InputGroupAddon>
        <Search aria-hidden="true" />
      </InputGroupAddon>
      {value && showClear && (
        <InputGroupAddon align="inline-end" className="py-0">
          <InputGroupButton
            size="icon-sm"
            aria-label="Clear search"
            onClick={() => {
              onChange("");
              input.current?.focus();
            }}
          >
            <X aria-hidden="true" />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
