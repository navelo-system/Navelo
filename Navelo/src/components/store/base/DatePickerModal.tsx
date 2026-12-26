"use client"

import * as React from "react"
import { Modal } from "./Modal"
import { Box } from "./Box"
import { Stack } from "./Stack"
import { Font } from "./Font"
import { Button } from "./Button"
import { ChevronLeft, ChevronRight, Calendar, Pencil, Keyboard, Clock } from "lucide-react"
import { maskDate } from "@/lib/masks"
import { UI_STRINGS } from "@/constants/strings"

export interface DatePickerModalProps {
  isOpen: boolean
  onClose: () => void
  initialDateString?: string
  value?: string
  onSelectDate?: (formattedDate: string) => void
  onChange?: (formattedDate: string) => void
  includeTime?: boolean
  defaultTime?: string
}

const MONTH_NAMES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
]

const WEEKDAY_SHORT_NAMES = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."]

const HOURS_LIST = Array.from({ length: 24 }, (_, i) => i)
const MINUTES_LIST = Array.from({ length: 60 }, (_, i) => i)

function pad2(num: number): string {
  return String(num).padStart(2, "0")
}

function clamp(val: number, min: number, max: number): number {
  if (isNaN(val)) return min
  return Math.min(max, Math.max(min, val))
}

function tryParseStrictDate(datePart: string): Date | null {
  const parts = datePart.trim().split("/")
  if (parts.length !== 3 || parts[2].length !== 4) return null
  const day = parseInt(parts[0], 10)
  const month = parseInt(parts[1], 10) - 1
  const year = parseInt(parts[2], 10)
  if (isNaN(day) || isNaN(month) || isNaN(year) || year < 1900 || year > 2100) return null
  const candidate = new Date(year, month, day)
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month ||
    candidate.getDate() !== day
  ) {
    return null
  }
  return candidate
}

function parseDateString(str?: string): Date {
  if (!str) return new Date()
  const datePart = str.trim().split(/\s+/)[0]
  const strict = tryParseStrictDate(datePart)
  return strict || new Date()
}

function parseTimeParts(str?: string, fallbackTime = "00:00"): { hour: number; minute: number } {
  const extract = (raw?: string): { hour: number; minute: number } | null => {
    if (!raw) return null
    const match = raw.match(/(\d{1,2}):(\d{2})/)
    if (!match) return null
    const h = parseInt(match[1], 10)
    const m = parseInt(match[2], 10)
    if (isNaN(h) || isNaN(m)) return null
    return { hour: clamp(h, 0, 23), minute: clamp(m, 0, 59) }
  }

  const fromValue = str ? extract(str.trim().split(/\s+/)[1]) : null
  if (fromValue) return fromValue

  const fromDefault = extract(fallbackTime)
  if (fromDefault) return fromDefault

  return { hour: 0, minute: 0 }
}

function formatDateToInput(date: Date): string {
  const day = pad2(date.getDate())
  const month = pad2(date.getMonth() + 1)
  const year = date.getFullYear()
  return `${day}/${month}/${year}`
}

function formatHeaderDate(date: Date): string {
  const weekday = WEEKDAY_SHORT_NAMES[date.getDay()]
  const day = date.getDate()
  const monthShort = MONTH_NAMES[date.getMonth()].slice(0, 3).toLowerCase()
  return `${weekday}, ${day} de ${monthShort}.`
}

export const DatePickerModal: React.FC<DatePickerModalProps> = ({
  isOpen,
  onClose,
  initialDateString,
  value,
  onSelectDate,
  onChange,
  includeTime = false,
  defaultTime = "00:00",
}) => {
  const dp = UI_STRINGS.datePicker
  const effectiveSource = initialDateString ?? value
  const effectiveIncludeTime = Boolean(
    includeTime || (effectiveSource && /\d{1,2}:\d{2}/.test(effectiveSource))
  )

  const initialParsedDate = parseDateString(effectiveSource)
  const initialParsedTime = parseTimeParts(effectiveSource, defaultTime)

  const [step, setStep] = React.useState<"date" | "time">("date")
  const [dateMode, setDateMode] = React.useState<"calendar" | "manual">("calendar")
  const [timeMode, setTimeMode] = React.useState<"visual" | "manual">("visual")

  const [selectedDate, setSelectedDate] = React.useState<Date>(initialParsedDate)
  const [viewDate, setViewDate] = React.useState<Date>(initialParsedDate)
  const [manualDateInput, setManualDateInput] = React.useState<string>(() =>
    formatDateToInput(initialParsedDate)
  )
  const [manualDateError, setManualDateError] = React.useState<boolean>(false)

  const [selectedHour, setSelectedHour] = React.useState<number>(initialParsedTime.hour)
  const [selectedMinute, setSelectedMinute] = React.useState<number>(initialParsedTime.minute)
  const [manualHourInput, setManualHourInput] = React.useState<string>(() =>
    pad2(initialParsedTime.hour)
  )
  const [manualMinuteInput, setManualMinuteInput] = React.useState<string>(() =>
    pad2(initialParsedTime.minute)
  )

  const [prevIsOpen, setPrevIsOpen] = React.useState(isOpen)
  const [prevSource, setPrevSource] = React.useState(effectiveSource)

  if (isOpen !== prevIsOpen || effectiveSource !== prevSource) {
    setPrevIsOpen(isOpen)
    setPrevSource(effectiveSource)
    if (isOpen) {
      const parsedDate = parseDateString(effectiveSource)
      const parsedTime = parseTimeParts(effectiveSource, defaultTime)
      setStep("date")
      setDateMode("calendar")
      setTimeMode("visual")
      setSelectedDate(parsedDate)
      setViewDate(parsedDate)
      setManualDateInput(formatDateToInput(parsedDate))
      setManualDateError(false)
      setSelectedHour(parsedTime.hour)
      setSelectedMinute(parsedTime.minute)
      setManualHourInput(pad2(parsedTime.hour))
      setManualMinuteInput(pad2(parsedTime.minute))
    }
  }

  const emitSelection = (formatted: string) => {
    onSelectDate?.(formatted)
    onChange?.(formatted)
  }

  const year = viewDate.getFullYear()
  const month = viewDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDayOfWeek = new Date(year, month, 1).getDay()

  const handlePrevMonth = () => {
    setViewDate(new Date(year, month - 1, 1))
  }

  const handleNextMonth = () => {
    setViewDate(new Date(year, month + 1, 1))
  }

  const handleSelectDay = (dayNum: number) => {
    const nextDate = new Date(year, month, dayNum)
    setSelectedDate(nextDate)
    setManualDateInput(formatDateToInput(nextDate))
    setManualDateError(false)
  }

  const handleManualDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const masked = maskDate(e.target.value)
    setManualDateInput(masked)
    if (masked.length === 10) {
      const parsed = tryParseStrictDate(masked)
      if (parsed) {
        setSelectedDate(parsed)
        setViewDate(parsed)
        setManualDateError(false)
      } else {
        setManualDateError(true)
      }
    } else {
      setManualDateError(false)
    }
  }

  const handleManualHourChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 2)
    if (!digits) {
      setManualHourInput("")
      return
    }
    const rawNum = parseInt(digits, 10)
    const clamped = clamp(rawNum, 0, 23)
    setSelectedHour(clamped)
    setManualHourInput(rawNum > 23 ? "23" : digits)
  }

  const handleManualMinuteChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 2)
    if (!digits) {
      setManualMinuteInput("")
      return
    }
    const rawNum = parseInt(digits, 10)
    const clamped = clamp(rawNum, 0, 59)
    setSelectedMinute(clamped)
    setManualMinuteInput(rawNum > 59 ? "59" : digits)
  }

  const handleConfirm = () => {
    if (step === "date") {
      let finalDate = selectedDate
      if (dateMode === "manual") {
        const strict = tryParseStrictDate(manualDateInput)
        if (!strict) {
          setManualDateError(true)
          return
        }
        finalDate = strict
        setSelectedDate(strict)
        setViewDate(strict)
      }

      if (!effectiveIncludeTime) {
        emitSelection(formatDateToInput(finalDate))
        onClose()
        return
      }

      setStep("time")
      return
    }

    const finalHour =
      timeMode === "manual" && manualHourInput !== ""
        ? clamp(parseInt(manualHourInput, 10), 0, 23)
        : selectedHour
    const finalMinute =
      timeMode === "manual" && manualMinuteInput !== ""
        ? clamp(parseInt(manualMinuteInput, 10), 0, 59)
        : selectedMinute

    emitSelection(`${formatDateToInput(selectedDate)} ${pad2(finalHour)}:${pad2(finalMinute)}`)
    onClose()
  }

  const isSameDay = (d1: Date, dayNum: number) => {
    return (
      d1.getDate() === dayNum &&
      d1.getMonth() === month &&
      d1.getFullYear() === year
    )
  }

  const modalTitle =
    step === "date"
      ? dp.selectDateTitle
      : timeMode === "visual"
      ? dp.selectTimeTitle
      : dp.insertTimeTitle

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      successText={UI_STRINGS.common.confirm}
      onSuccess={handleConfirm}
      showCancelButton={true}
    >
      {step === "date" ? (
        <Stack gap={5} w="full">
          {/* Resumo da data selecionada + alternância Auto (Calendário) / Manual (Lápis) */}
          <div className="flex items-center justify-between w-full pb-3 border-b border-border">
            <Font variant="h3" text={formatHeaderDate(selectedDate)} />
            <Button
              variant="outline-pill-icon"
              icon={dateMode === "calendar" ? Pencil : Calendar}
              aria-label={dateMode === "calendar" ? dp.manualDateAria : dp.calendarDateAria}
              onClick={() => {
                if (dateMode === "calendar") {
                  setManualDateInput(formatDateToInput(selectedDate))
                  setManualDateError(false)
                  setDateMode("manual")
                } else {
                  setDateMode("calendar")
                }
              }}
              type="button"
            />
          </div>

          {dateMode === "calendar" ? (
            <>
              {/* Header de Navegação Mês / Ano */}
              <Stack direction="row" align="center" justify="between" w="full">
                <Font variant="body-bold" text={`${MONTH_NAMES[month]} de ${year}`} />
                <Stack direction="row" gap={1} align="center">
                  <Button
                    variant="primary-pill-icon"
                    icon={ChevronLeft}
                    onClick={handlePrevMonth}
                    type="button"
                  />
                  <Button
                    variant="primary-pill-icon"
                    icon={ChevronRight}
                    onClick={handleNextMonth}
                    type="button"
                  />
                </Stack>
              </Stack>

              {/* Grade dos Dias da Semana (D S T Q Q S S) */}
              <div className="grid grid-cols-7 gap-1.5 w-full text-center">
                {["D", "S", "T", "Q", "Q", "S", "S"].map((d, idx) => (
                  <Box key={idx} padding={1} align="center" justify="center" w="full">
                    <Font variant="auxiliary" color="muted" text={d} align="center" />
                  </Box>
                ))}
              </div>

              {/* Grade dos Dias do Mês */}
              <div className="grid grid-cols-7 gap-1.5 w-full justify-items-center">
                {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                  <Box key={`empty-${i}`} w="full" h="h-8" />
                ))}

                {Array.from({ length: daysInMonth }).map((_, i) => {
                  const dayNum = i + 1
                  const selected = isSameDay(selectedDate, dayNum)

                  return (
                    <Button
                      key={dayNum}
                      variant={selected ? "primary-pill-xs" : "outline-pill-xs"}
                      label={String(dayNum)}
                      onClick={() => handleSelectDay(dayNum)}
                      type="button"
                      fullWidth
                    />
                  )
                })}
              </div>
            </>
          ) : (
            <Stack gap={2.5} w="full">
              <div
                className={`relative flex items-center w-full rounded-[5px] border-2 bg-white px-3 py-2.5 mt-2 transition-colors focus-within:border-brand-primary ${
                  manualDateError ? "border-brand-danger" : "border-border"
                }`}
              >
                <span className="absolute -top-2.5 left-2.5 px-1 bg-white text-xs font-normal text-text-muted z-10 leading-none pointer-events-none select-none">
                  {dp.insertDateLabel}
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  autoFocus
                  placeholder={UI_STRINGS.common.datePlaceholder}
                  value={manualDateInput}
                  onChange={handleManualDateChange}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      handleConfirm()
                    }
                  }}
                  className="flex h-6 w-full border-0 bg-transparent px-1 text-sm text-foreground placeholder:text-text-muted focus:outline-none focus:ring-0"
                />
              </div>
              {manualDateError ? (
                <Font variant="auxiliary" color="danger" text={dp.invalidDateError} />
              ) : (
                <Font variant="auxiliary" color="muted" text={UI_STRINGS.common.datePlaceholder} />
              )}
            </Stack>
          )}
        </Stack>
      ) : (
        <Stack gap={5} w="full">
          {/* Resumo da data + horário atual + alternância Visual (Relógio) / Manual (Teclado) */}
          <div className="flex items-center justify-between w-full pb-3 border-b border-border">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStep("date")}
                className="text-left hover:opacity-80 transition-opacity cursor-pointer focus:outline-none"
              >
                <Font variant="body-sm-medium" color="muted" text={formatHeaderDate(selectedDate)} />
              </button>
              <span className="px-2.5 py-1 rounded-full bg-brand-primary/10 text-brand-primary font-bold text-base">
                {`${pad2(selectedHour)}:${pad2(selectedMinute)}`}
              </span>
            </div>
            <Button
              variant="outline-pill-icon"
              icon={timeMode === "visual" ? Keyboard : Clock}
              aria-label={timeMode === "visual" ? dp.manualTimeAria : dp.visualTimeAria}
              onClick={() => {
                if (timeMode === "visual") {
                  setManualHourInput(pad2(selectedHour))
                  setManualMinuteInput(pad2(selectedMinute))
                  setTimeMode("manual")
                } else {
                  setTimeMode("visual")
                }
              }}
              type="button"
            />
          </div>

          {timeMode === "visual" ? (
            <div className="grid grid-cols-2 gap-3 w-full">
              {/* Coluna de Horas (00..23) */}
              <Stack gap={2.5} w="full">
                <Font variant="sub-tiny-bold" color="muted" text={dp.hourLabel} align="center" />
                <div className="grid grid-cols-3 gap-1.5 max-h-48 overflow-y-auto rounded-[12px] border border-border p-2 bg-surface">
                  {HOURS_LIST.map((h) => (
                    <Button
                      key={h}
                      variant={selectedHour === h ? "primary-pill-xs" : "outline-pill-xs"}
                      label={pad2(h)}
                      onClick={() => {
                        setSelectedHour(h)
                        setManualHourInput(pad2(h))
                      }}
                      type="button"
                      fullWidth
                    />
                  ))}
                </div>
              </Stack>

              {/* Coluna de Minutos (00..59) */}
              <Stack gap={2.5} w="full">
                <Font variant="sub-tiny-bold" color="muted" text={dp.minuteLabel} align="center" />
                <div className="grid grid-cols-3 gap-1.5 max-h-48 overflow-y-auto rounded-[12px] border border-border p-2 bg-surface">
                  {MINUTES_LIST.map((m) => (
                    <Button
                      key={m}
                      variant={selectedMinute === m ? "primary-pill-xs" : "outline-pill-xs"}
                      label={pad2(m)}
                      onClick={() => {
                        setSelectedMinute(m)
                        setManualMinuteInput(pad2(m))
                      }}
                      type="button"
                      fullWidth
                    />
                  ))}
                </div>
              </Stack>
            </div>
          ) : (
            <div className="flex items-start justify-center gap-3 w-full py-2">
              <div className="flex flex-col items-center gap-1.5 flex-1 max-w-[120px]">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={2}
                  autoFocus
                  placeholder="00"
                  value={manualHourInput}
                  onChange={handleManualHourChange}
                  onBlur={() => setManualHourInput(pad2(selectedHour))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      handleConfirm()
                    }
                  }}
                  className="w-full h-16 rounded-[12px] border-2 border-border bg-white text-center text-2xl font-bold text-foreground focus:border-brand-primary focus:outline-none transition-colors"
                />
                <Font variant="auxiliary" color="muted" text={dp.hourLabel} />
              </div>

              <div className="flex items-center justify-center h-16">
                <Font variant="h2" text=":" />
              </div>

              <div className="flex flex-col items-center gap-1.5 flex-1 max-w-[120px]">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={2}
                  placeholder="00"
                  value={manualMinuteInput}
                  onChange={handleManualMinuteChange}
                  onBlur={() => setManualMinuteInput(pad2(selectedMinute))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      handleConfirm()
                    }
                  }}
                  className="w-full h-16 rounded-[12px] border-2 border-border bg-white text-center text-2xl font-bold text-foreground focus:border-brand-primary focus:outline-none transition-colors"
                />
                <Font variant="auxiliary" color="muted" text={dp.minuteLabel} />
              </div>
            </div>
          )}
        </Stack>
      )}
    </Modal>
  )
}
