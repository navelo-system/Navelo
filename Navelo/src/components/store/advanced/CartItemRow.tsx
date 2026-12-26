import React from "react"
import { Box } from "@/components/store/base/Box"
import { Stack } from "@/components/store/base/Stack"
import { Font } from "@/components/store/base/Font"
import { QuantityControl } from "@/components/store/intermediary/QuantityControl"
import { CartItemComplementEntry } from "@/components/store/intermediary/CartItem"
import { OrderItem } from "@/src/types/domain"
import { UI_STRINGS } from "@/constants/strings"

export interface CartItemRowProps {
  item: OrderItem
  itemDiscount?: number
  observation?: string
  complements?: CartItemComplementEntry[]
  onIncrease?: (item: OrderItem) => void
  onDecrease?: (item: OrderItem) => void
  onRemove?: (item: OrderItem) => void
  onItemClick?: (item: OrderItem) => void
}

function formatCurrency(val: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val)
}

export function CartItemRow({
  item,
  itemDiscount,
  observation,
  complements,
  onIncrease,
  onDecrease,
  onRemove,
  onItemClick,
}: CartItemRowProps) {
  const opt = UI_STRINGS.pdv.cartItemOptions
  const effectiveNotes = observation || item.notes

  return (
    <Box
      padding={2.5}
      radius={onItemClick ? "default" : undefined}
      cursor={onItemClick ? "pointer" : undefined}
      hoverBg={onItemClick ? "primary/10" : undefined}
      onClick={onItemClick ? () => onItemClick(item) : undefined}
    >
      <Stack direction="row" justify="between" align="center" gap={2.5}>
        <Stack gap={1} flex="1" minW="0">
          <Font variant="body" text={item.productNameSnapshot} truncate />
          <Font variant="description" text={formatCurrency(item.unitPrice)} />
          {complements && complements.length > 0 && (
            <Font
              variant="auxiliary"
              color="muted"
              text={complements.map((c) => `+ ${c.name}`).join(", ")}
              truncate
            />
          )}
          {itemDiscount !== undefined && itemDiscount > 0 && (
            <Font
              variant="auxiliary"
              color="danger"
              text={`${opt.discountBadgePrefix} -${formatCurrency(itemDiscount)}`}
              truncate
            />
          )}
          {effectiveNotes && (
            <Font variant="auxiliary" color="muted" text={`${opt.obsBadgePrefix} ${effectiveNotes}`} truncate />
          )}
        </Stack>

        <Box shrink="0" onClick={(e) => e.stopPropagation()}>
          <Stack direction="col" align="end" gap={1}>
            <QuantityControl
              quantity={item.quantity}
              onIncrease={() => onIncrease?.(item)}
              onDecrease={() => onDecrease?.(item)}
              onRemove={() => onRemove?.(item)}
              stopPropagation={true}
            />

            <Font variant="body-bold" text={formatCurrency(item.totalPrice)} />
          </Stack>
        </Box>
      </Stack>
    </Box>
  )
}
