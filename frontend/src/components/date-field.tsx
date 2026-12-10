import { useRef, useState, type ComponentProps } from "react";
import { format, isValid, parseISO } from "date-fns";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

type DateFieldProps = Pick<
  ComponentProps<typeof Input>,
  "id" | "name" | "defaultValue" | "required" | "readOnly" | "disabled"
> & {
  type?: "date" | "datetime-local";
};

export function DateField({
  type = "date",
  id,
  disabled,
  readOnly,
  ...props
}: DateFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState<Date>();
  const [time, setTime] = useState("");
  const withTime = type === "datetime-local";

  function changeOpen(next: boolean) {
    if (next) {
      const [dateValue = "", timeValue = ""] = (
        input.current?.value ?? ""
      ).split("T");
      const date = parseISO(dateValue);
      setDay(isValid(date) ? date : undefined);
      setTime(timeValue);
    }
    setOpen(next);
  }

  function apply(date: Date, clock?: string) {
    if (input.current) {
      input.current.value =
        format(date, "yyyy-MM-dd") + (clock ? "T" + clock : "");
    }
    setOpen(false);
  }

  return (
    <InputGroup>
      <InputGroupInput
        id={id}
        ref={input}
        type={type}
        readOnly={readOnly}
        disabled={disabled}
        className="min-w-0 [&::-webkit-calendar-picker-indicator]:hidden"
        {...props}
      />
      <InputGroupAddon align="inline-end" className="py-0">
        <Popover open={open} onOpenChange={changeOpen}>
          <PopoverTrigger
            render={
              <InputGroupButton
                size="icon-sm"
                disabled={disabled || readOnly}
              />
            }
            aria-label={
              withTime ? "Open date and time picker" : "Open calendar"
            }
            title={withTime ? "Open date and time picker" : "Open calendar"}
          >
            <CalendarDays aria-hidden="true" />
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="w-auto max-w-[calc(100vw-1rem)]"
          >
            <Calendar
              mode="single"
              autoFocus
              required
              selected={day}
              defaultMonth={day}
              onSelect={(date) => {
                if (withTime) setDay(date);
                else apply(date);
              }}
            />
            {withTime && (
              <div className="flex items-end gap-2">
                <Field className="min-w-0 flex-1">
                  <FieldLabel htmlFor={id + "-clock"}>Time</FieldLabel>
                  <Input
                    id={id + "-clock"}
                    type="time"
                    value={time}
                    onChange={(event) => setTime(event.target.value)}
                  />
                </Field>
                <Button
                  type="button"
                  disabled={!day || !time}
                  onClick={() => {
                    if (day && time) apply(day, time);
                  }}
                >
                  Apply
                </Button>
              </div>
            )}
          </PopoverContent>
        </Popover>
      </InputGroupAddon>
    </InputGroup>
  );
}
