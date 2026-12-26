import * as React from "react"
import { cn } from "@/lib/utils"
import { Font } from "./Font"
import { Stack } from "./Stack"
import { LucideIcon, Eye, EyeOff, Calendar, Minus, Plus } from "lucide-react"
import { maskCPF, maskCNPJ, maskPhone, maskDate, maskCEP, maskCpfCnpj, maskCurrency, maskPercent } from "@/lib/masks"
import { DatePickerModal } from "./DatePickerModal"

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  variant?: "default" | "cpf" | "cnpj" | "cpf-cnpj" | "phone" | "date" | "datetime" | "cep" | "email" | "image-upload" | "outlined-label" | "outlined-label-centered" | "outlined-counter" | "bordered" | "textarea" | "currency" | "percent"
  shape?: "rectangle" | "circle"
  mask?: "cpf" | "cnpj" | "cpf-cnpj" | "phone" | "date" | "cep" | "currency" | "percent"
  hasError?: boolean
  label?: string
  mobileLabel?: string
  description?: string
  error?: string
  icon?: LucideIcon
  iconRight?: LucideIcon
  onIconRightClick?: (e: React.MouseEvent<HTMLButtonElement>) => void
  onIncrement?: () => void
  onDecrement?: () => void
  rows?: number
  includeTime?: boolean
  defaultTime?: string
}

function maskDateTime(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 12)
  if (digits.length <= 2) return digits
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  if (digits.length <= 8) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`
  if (digits.length <= 10) return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)} ${digits.slice(8)}`
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)} ${digits.slice(8, 10)}:${digits.slice(10, 12)}`
}

function renderResponsiveFontLabel(label?: string, mobileLabel?: string) {
  if (!label && !mobileLabel) return null
  if (mobileLabel && label) {
    return (
      <>
        <span className="md:hidden">
          <Font variant="sub-tiny-bold" text={mobileLabel} />
        </span>
        <span className="hidden md:inline">
          <Font variant="sub-tiny-bold" text={label} />
        </span>
      </>
    )
  }
  return <Font variant="sub-tiny-bold" text={(label ?? mobileLabel) || ""} />
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, variant = "default", shape = "rectangle", mask, hasError, label, mobileLabel, description, error, icon: IconComponent, iconRight: IconRightComponent, onIconRightClick, onIncrement, onDecrement, rows, includeTime, defaultTime, onChange, onClick, ...props }, ref) => {
    
    const [showPassword, setShowPassword] = React.useState(false)
    const [isDatePickerOpen, setIsDatePickerOpen] = React.useState(false)
    const internalRef = React.useRef<HTMLInputElement | null>(null)
    const isPassword = type === "password"
    const isDateVariant = variant === "date" || variant === "datetime"
    const currentVal = String(props.value ?? props.defaultValue ?? "")
    const effectiveIncludeTime = Boolean(
      variant === "datetime" ||
      includeTime ||
      (isDateVariant && /\d{1,2}:\d{2}/.test(currentVal))
    )

    const activeMask = mask || (variant === "currency" || variant === "percent" || variant === "cpf" || variant === "cnpj" || variant === "cpf-cnpj" || variant === "phone" || isDateVariant || variant === "cep" ? (isDateVariant ? "date" : variant) : undefined)
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (activeMask === "cpf") e.target.value = maskCPF(e.target.value)
      else if (activeMask === "cnpj") e.target.value = maskCNPJ(e.target.value)
      else if (activeMask === "cpf-cnpj") e.target.value = maskCpfCnpj(e.target.value)
      else if (activeMask === "phone") e.target.value = maskPhone(e.target.value)
      else if (activeMask === "date") e.target.value = effectiveIncludeTime ? maskDateTime(e.target.value) : maskDate(e.target.value)
      else if (activeMask === "cep") e.target.value = maskCEP(e.target.value)
      else if (activeMask === "currency") e.target.value = maskCurrency(e.target.value)
      else if (activeMask === "percent") e.target.value = maskPercent(e.target.value)
      
      onChange?.(e)
    }

    const inputType = isPassword 
      ? (showPassword ? "text" : "password") 
      : (isDateVariant ? "text" : variant === "email" ? "email" : type)
    const placeholder = 
      isDateVariant && !props.placeholder ? (effectiveIncludeTime ? "DD/MM/AAAA HH:mm" : "DD/MM/AAAA")
      : (activeMask === "currency") && !props.placeholder ? "R$ 0,00"
      : (activeMask === "percent") && !props.placeholder ? "% 0,00"
      : props.placeholder

    if (variant === "textarea") {
      const textareaElement = (
        <textarea
          rows={rows || 3}
          className={cn(
            "w-full rounded-[5px] border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-text-muted focus:border-brand-primary focus:outline-none disabled:opacity-50",
            (hasError || error) && "border-brand-danger focus:border-brand-danger",
            className
          )}
          onChange={onChange as unknown as React.ChangeEventHandler<HTMLTextAreaElement>}
          onClick={onClick as unknown as React.MouseEventHandler<HTMLTextAreaElement>}
          {...(props as unknown as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
        />
      )

      if (!label && !mobileLabel && !description && !error) {
        return textareaElement
      }

      return (
        <Stack gap={1} className="w-full">
          {(label || mobileLabel || description) && (
            <Stack gap={1}>
              {renderResponsiveFontLabel(label, mobileLabel)}
              {description && <Font variant="description" text={description} />}
            </Stack>
          )}
          {textareaElement}
          {error && <Font variant="auxiliary" color="danger" text={error} />}
        </Stack>
      )
    }

    if (variant === "image-upload") {
      const isCircle = shape === "circle"
      const previewUrl = typeof props.value === "string" && props.value ? props.value : undefined
      const { value: _unusedValue, defaultValue: _unusedDefaultValue, ...fileInputProps } = props

      const dropzoneElement = (
        <label className={cn(
          "relative flex flex-col items-center justify-center w-full transition-colors cursor-pointer focus-within:outline-none overflow-hidden",
          isCircle
            ? "w-16 h-16 max-w-16 max-h-16 aspect-square shrink-0 rounded-full border-2 border-dashed border-brand-primary/30 bg-brand-primary/10 text-brand-primary hover:bg-brand-primary/20"
            : "w-full h-[140px] max-h-[140px] shrink-0 rounded-t-[9px] rounded-b-none border-2 border-dashed border-brand-primary/30 bg-brand-primary/10 text-brand-primary hover:bg-brand-primary/20",
          (hasError || error) && "border-brand-danger text-brand-danger focus-within:border-brand-danger",
          className
        )}>
          <input type="file" accept="image/*" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer outline-none z-10" onChange={onChange} ref={ref} {...fileInputProps} />
          {previewUrl ? (
            <img src={previewUrl} alt="Preview" className={cn("w-full h-full object-cover object-center", isCircle && "rounded-full aspect-square")} />
          ) : (
            <Stack gap={2.5} align="center">
              {IconComponent && <IconComponent size={24} className="text-brand-primary" />}
              {placeholder && <Font variant="description" color="inherit" text={placeholder} />}
            </Stack>
          )}
        </label>
      )

      if (!label && !mobileLabel && !description && !error) {
        return dropzoneElement
      }

      return (
        <Stack gap={2.5} className="w-full">
          {(label || mobileLabel || description) && (
            <Stack gap={1}>
              {renderResponsiveFontLabel(label, mobileLabel)}
              {description && <Font variant="description" text={description} />}
            </Stack>
          )}
          {dropzoneElement}
          {error && <Font variant="auxiliary" color="danger" text={error} />}
        </Stack>
      )
    }

    const EffectiveIconRight = isDateVariant ? (IconRightComponent || Calendar) : IconRightComponent

    const handleSelectDateFromModal = (formattedDate: string) => {
      const targetInput = internalRef.current
      if (targetInput) {
        targetInput.value = formattedDate
      }
      const syntheticEvent = {
        target: { value: formattedDate },
        currentTarget: { value: formattedDate },
      } as React.ChangeEvent<HTMLInputElement>
      onChange?.(syntheticEvent)
    }

    if (variant === "outlined-counter") {
      return (
        <div
          className={cn(
            "relative flex items-center justify-between w-full rounded-[5px] border-2 border-border bg-white px-3 py-2 mt-2 min-h-[40px] transition-colors focus-within:border-brand-primary",
            (hasError || error) && "border-brand-danger",
            className
          )}
        >
          {(label || mobileLabel) && (
            <span className="absolute -top-2.5 left-2.5 px-1 bg-white text-xs font-normal text-text-muted z-10 leading-none pointer-events-none select-none">
              {mobileLabel && label ? (
                <>
                  <span className="md:hidden">{mobileLabel}</span>
                  <span className="hidden md:inline">{label}</span>
                </>
              ) : (
                label ?? mobileLabel
              )}
            </span>
          )}
          <button
            type="button"
            onClick={onDecrement}
            className="text-foreground hover:text-brand-primary transition-colors p-1 flex items-center justify-center focus:outline-none"
            aria-label="Diminuir"
          >
            <Minus size={16} />
          </button>
          <span className="text-sm font-normal text-foreground text-center select-none flex-1">
            {props.value ?? props.defaultValue ?? 0}
          </span>
          <button
            type="button"
            onClick={onIncrement}
            className="text-foreground hover:text-brand-primary transition-colors p-1 flex items-center justify-center focus:outline-none"
            aria-label="Aumentar"
          >
            <Plus size={16} />
          </button>
        </div>
      )
    }

    const isOutlined = variant === "outlined-label" || variant === "outlined-label-centered"
    const isCentered = variant === "outlined-label-centered"
    const isBordered = variant === "bordered"

    const inputElement = (
      <div className={cn(
        "relative flex items-center w-full",
        isOutlined && "rounded-[5px] border-2 border-border bg-white px-3 py-2.5 mt-2 transition-colors focus-within:border-brand-primary",
        isBordered && "rounded-[5px] border-2 border-border bg-surface px-5 py-2 min-h-[40px] transition-colors focus-within:border-brand-primary"
      )}>
        {isOutlined && (label || mobileLabel) && (
          <span className={cn(
            "absolute -top-2.5 px-1 bg-white text-xs font-normal text-text-muted z-10 leading-none pointer-events-none whitespace-nowrap select-none",
            isCentered ? "left-1/2 -translate-x-1/2" : "left-2.5"
          )}>
            {mobileLabel && label ? (
              <>
                <span className="md:hidden">{mobileLabel}</span>
                <span className="hidden md:inline">{label}</span>
              </>
            ) : (
              label ?? mobileLabel
            )}
          </span>
        )}
        {IconComponent && (
          <div className={cn("absolute flex items-center justify-center pointer-events-none text-text-muted", (isOutlined || isBordered) ? "left-3" : "left-1")}>
            <IconComponent size={16} />
          </div>
        )}
        <input
          type={inputType}
          placeholder={placeholder}
          onChange={handleChange}
          onClick={(e) => {
            if (isDateVariant) {
              setIsDatePickerOpen(true)
            }
            onClick?.(e)
          }}
          className={cn(
            isOutlined
              ? cn(
                  "flex h-6 w-full rounded-none border-0 bg-transparent px-1 text-sm text-foreground placeholder:text-text-muted focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-50",
                  isCentered && "text-center"
                )
              : isBordered
              ? "flex h-6 w-full rounded-none border-0 bg-transparent px-0 text-sm text-foreground placeholder:text-text-muted focus:outline-none focus:ring-0 disabled:cursor-not-allowed disabled:opacity-50"
              : "flex h-10 w-full rounded-none border-0 border-b-2 border-b-border bg-transparent px-1 py-2 text-sm file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-text-muted focus:outline-none focus:border-b-brand-primary focus:ring-0 disabled:cursor-not-allowed disabled:opacity-50 transition-colors",
            IconComponent && (isBordered ? "pl-7" : isOutlined ? "pl-7" : "pl-7"),
            (EffectiveIconRight || isPassword) && "pr-7",
            (hasError || error) && (isOutlined || isBordered ? "border-brand-danger" : "border-b-brand-danger focus:border-b-brand-danger"),
            className
          )}
          ref={(node) => {
            internalRef.current = node
            if (typeof ref === "function") ref(node)
            else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = node
          }}
          {...props}
        />
        {(EffectiveIconRight || isPassword) && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              if (isPassword) {
                setShowPassword(prev => !prev)
              } else if (onIconRightClick) {
                onIconRightClick(e)
              } else if (isDateVariant) {
                setIsDatePickerOpen(true)
              }
            }}
            className={cn(
              "absolute flex items-center justify-center text-text-muted hover:text-foreground focus:outline-none",
              (isOutlined || isBordered) ? "right-3" : "right-1",
              (isPassword || isDateVariant || Boolean(onIconRightClick)) ? "cursor-pointer" : "pointer-events-none"
            )}
          >
            {isPassword ? (
              showPassword ? <EyeOff size={16} /> : <Eye size={16} />
            ) : (
              EffectiveIconRight && <EffectiveIconRight size={16} />
            )}
          </button>
        )}

        {isDateVariant && (
          <DatePickerModal
            isOpen={isDatePickerOpen}
            onClose={() => setIsDatePickerOpen(false)}
            initialDateString={currentVal}
            onSelectDate={handleSelectDateFromModal}
            includeTime={effectiveIncludeTime}
            defaultTime={defaultTime}
          />
        )}
      </div>
    )

    if (isBordered || isOutlined || (!label && !mobileLabel && !description && !error)) {
      return inputElement
    }

    return (
      <Stack gap={2.5} className="w-full">
        {(label || mobileLabel || description) && (
          <Stack gap={1}>
            {renderResponsiveFontLabel(label, mobileLabel)}
            {description && <Font variant="description" text={description} />}
          </Stack>
        )}
        {inputElement}
        {error && <Font variant="auxiliary" color="danger" text={error} />}
      </Stack>
    )
  }
)
Input.displayName = "Input"
