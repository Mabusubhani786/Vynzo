import { useState, type ComponentProps } from "react"
import { Eye, EyeOff } from "lucide-react"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { cn } from "@/lib/utils"

export function PasswordInput({
  className,
  visibilityLabel = "password",
  ...props
}: ComponentProps<typeof InputGroupInput> & { visibilityLabel?: string }) {
  const [visible, setVisible] = useState(false)
  const label = `${visible ? "Hide" : "Show"} ${visibilityLabel}`
  const Icon = visible ? EyeOff : Eye

  return (
    <InputGroup className={cn("pointer-coarse:min-h-11", className)}>
      <InputGroupInput
        {...props}
        className="[&::-ms-reveal]:hidden"
        type={visible ? "text" : "password"}
      />
      <InputGroupAddon align="inline-end" className="py-0">
        <InputGroupButton
          size="icon-sm"
          className="pointer-coarse:size-10"
          aria-label={label}
          aria-controls={props.id}
          title={label}
          disabled={props.disabled}
          onClick={() => setVisible((current) => !current)}
        >
          <Icon aria-hidden="true" data-icon="inline-end" />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
