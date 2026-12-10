import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@/components/ui/combobox";
import { cn } from "@/lib/utils";

interface Choice {
  value: string;
  label: string;
  disabled?: boolean;
}

interface FormComboboxProps {
  options: Choice[];
  value?: string | null;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  id?: string;
  name?: string;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
}

export function FormCombobox({
  options,
  value,
  defaultValue,
  onValueChange,
  id,
  name,
  className,
  placeholder,
  disabled,
  required,
  ...aria
}: FormComboboxProps) {
  const [selection, setSelection] = useState<string>();
  const trigger = useRef<HTMLButtonElement>(null);
  const items = required
    ? options.filter((option) => option.value !== "")
    : options;
  const selectedValue =
    value === undefined
      ? (selection ??
        defaultValue ??
        items.find((option) => !option.disabled)?.value)
      : value;
  const selected =
    items.find(
      (option) => option.value === selectedValue && !option.disabled
    ) ?? null;
  const prompt =
    placeholder ??
    options.find((option) => !option.value)?.label ??
    "Select an option";

  useEffect(() => {
    const form = trigger.current?.form;
    if (!form || value !== undefined) return;
    const reset = () => setSelection(undefined);
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [value]);

  return (
    <Combobox
      items={items}
      value={selected}
      itemToStringLabel={(item) => item.label}
      itemToStringValue={(item) => item.value}
      isItemEqualToValue={(item, current) => item.value === current.value}
      name={name}
      required={required}
      disabled={disabled}
      onValueChange={(item) => {
        const next = item?.value ?? "";
        if (value === undefined) setSelection(next);
        onValueChange?.(next);
      }}
    >
      <ComboboxTrigger
        id={id}
        ref={trigger}
        disabled={disabled}
        {...aria}
        render={<Button type="button" variant="outline" />}
        className={cn(
          "max-w-full min-w-0 justify-between font-normal",
          className
        )}
      >
        <span className="min-w-0 truncate">{selected?.label ?? prompt}</span>
      </ComboboxTrigger>
      <ComboboxContent className="min-w-[min(12rem,var(--available-width))]">
        <ComboboxInput
          aria-label="Search options"
          placeholder="Search options…"
          showTrigger={false}
        />
        <ComboboxEmpty>No matching options.</ComboboxEmpty>
        <ComboboxList>
          {(item: Choice) => (
            <ComboboxItem
              key={item.value}
              value={item}
              disabled={item.disabled}
              className="pointer-coarse:min-h-11"
            >
              <span className="wrap-anywhere">{item.label}</span>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
