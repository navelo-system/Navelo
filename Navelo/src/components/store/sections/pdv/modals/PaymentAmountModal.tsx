"use client"

import * as React from "react"
import { Modal } from "@/components/store/base/Modal"
import { Box } from "@/components/store/base/Box"
import { Stack } from "@/components/store/base/Stack"
import { Grid } from "@/components/store/base/Grid"
import { Font } from "@/components/store/base/Font"
import { Button } from "@/components/store/base/Button"
import { Numpad } from "@/components/store/intermediary/Numpad"
import { UI_STRINGS } from "@/constants/strings"

export interface PaymentAmountModalProps {
  isOpen: boolean
  initialAmount: number
  amountDue: number
  formatPrice: (value: number) => string
  onClose: () => void
  onConfirm: (amount: number) => void
}

const MAX_DIGITS_LENGTH = 8

export function PaymentAmountModal({
  isOpen,
  initialAmount,
  amountDue,
  formatPrice,
  onClose,
  onConfirm,
}: PaymentAmountModalProps) {
  const m = UI_STRINGS.pdv.paymentAmountModal
  const [digits, setDigits] = React.useState("")
  const [prevIsOpen, setPrevIsOpen] = React.useState(isOpen)
  const [prevInitialAmount, setPrevInitialAmount] = React.useState(initialAmount)

  if (isOpen !== prevIsOpen || initialAmount !== prevInitialAmount) {
    setPrevIsOpen(isOpen)
    setPrevInitialAmount(initialAmount)
    if (isOpen) {
      const cents = Math.round(initialAmount * 100)
      setDigits(cents > 0 ? String(cents) : "")
    }
  }

  const handleKeyPress = (val: string) => {
    if (val === "back") {
      setDigits((prev) => prev.slice(0, -1))
      return
    }
    if (val === "00") {
      if (!digits) return
      setDigits((prev) => (prev.length <= MAX_DIGITS_LENGTH - 2 ? prev + "00" : prev))
      return
    }
    if (digits.length >= MAX_DIGITS_LENGTH) return
    setDigits((prev) => prev + val)
  }

  const handleQuickAdd = (addCents: number) => {
    const currentCents = digits ? parseInt(digits, 10) || 0 : 0
    const nextCents = currentCents + addCents
    setDigits(String(nextCents))
  }

  const numericValue = digits ? parseFloat(digits) / 100 : 0
  const formattedValue = numericValue.toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

  const quickButtons = [
    { label: m.quickAdd2, cents: 200 },
    { label: m.quickAdd5, cents: 500 },
    { label: m.quickAdd10, cents: 1000 },
    { label: m.quickAdd20, cents: 2000 },
    { label: m.quickAdd50, cents: 5000 },
    { label: m.quickAdd100, cents: 10000 },
  ]

  return (
    <Modal isOpen={isOpen} onClose={onClose} variant="numpad">
      <Box padding={5} w="full">
        <Stack gap={5} w="full">
          <Stack gap={1} align="center" w="full">
            <Font
              variant="description"
              color="muted"
              text={`${m.remainingPrefix} ${formatPrice(amountDue)}`}
              align="center"
            />
            <Font
              variant="h1"
              color="primary"
              text={`${UI_STRINGS.common.currencySymbol} ${formattedValue}`}
              align="center"
            />
            {numericValue > 0 && (
              <Button
                variant="ghost-secondary"
                label={m.clearValue}
                onClick={() => setDigits("")}
              />
            )}
          </Stack>

          <Grid cols={3} gap={2.5} responsive={false}>
            {quickButtons.map((qb) => (
              <Button
                key={qb.cents}
                variant="outline-sm"
                label={qb.label}
                fullWidth
                onClick={() => handleQuickAdd(qb.cents)}
              />
            ))}
          </Grid>

          <Numpad onKeyPress={handleKeyPress} variant="ghost" />

          <Stack direction="row" justify="end" align="center" gap={2.5} w="full">
            <Button variant="ghost" label={UI_STRINGS.common.cancel} onClick={onClose} />
            <Button
              variant="ghost-primary"
              label={UI_STRINGS.common.confirm}
              disabled={numericValue <= 0}
              onClick={() => {
                if (numericValue > 0) {
                  onConfirm(numericValue)
                }
                onClose()
              }}
            />
          </Stack>
        </Stack>
      </Box>
    </Modal>
  )
}
