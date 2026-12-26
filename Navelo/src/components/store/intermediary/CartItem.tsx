import * as React from "react"
import { Stack } from "@/components/store/base/Stack"
import { Font } from "@/components/store/base/Font"
import { Avatar } from "@/components/store/base/Avatar"
import { Box } from "@/components/store/base/Box"
import { Button } from "@/components/store/base/Button"
import { Trash2 } from "lucide-react"
import { QuantityControl } from "@/components/store/intermediary/QuantityControl"
import { UI_STRINGS } from "@/constants/strings"

export interface CartItemComplementEntry {
  name: string
  price: number
}

export interface CartItemProps {
  id: string
  name: string
  quantity: number
  unitPrice: number
  unit?: string
  image?: string
  stock?: number
  itemDiscount?: number
  observation?: string
  complements?: CartItemComplementEntry[]
  isLast?: boolean
  onIncrease: (id: string) => void
  onDecrease: (id: string) => void
  onRemove: (id: string) => void
  onItemClick?: (id: string) => void
}

function formatBrl(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value)
}

function CartItemMetadata({
  complements,
  itemDiscount,
  observation,
}: {
  complements?: CartItemComplementEntry[]
  itemDiscount?: number
  observation?: string
}) {
  const opt = UI_STRINGS.pdv.cartItemOptions
  const hasComplements = Boolean(complements && complements.length > 0)
  const hasDiscount = Boolean(itemDiscount && itemDiscount > 0)
  const hasObs = Boolean(observation && observation.trim().length > 0)

  if (!hasComplements && !hasDiscount && !hasObs) return null

  const complementsText = hasComplements
    ? (complements || []).map((c) => (c.price > 0 ? `+ ${c.name} (${formatBrl(c.price)})` : `+ ${c.name}`)).join(", ")
    : ""

  return (
    <Stack gap={0} w="full">
      {hasComplements && (
        <Font variant="auxiliary" color="muted" text={complementsText} truncate />
      )}
      {hasDiscount && (
        <Font
          variant="auxiliary"
          color="danger"
          text={`${opt.discountBadgePrefix} -${formatBrl(itemDiscount || 0)}`}
          truncate
        />
      )}
      {hasObs && (
        <Font
          variant="auxiliary"
          color="muted"
          text={`${opt.obsBadgePrefix} ${observation}`}
          truncate
        />
      )}
    </Stack>
  )
}

export const CartItem: React.FC<CartItemProps> = ({
  id,
  name,
  quantity,
  unitPrice,
  unit,
  image,
  stock,
  itemDiscount,
  observation,
  complements,
  isLast,
  onIncrease,
  onDecrease,
  onRemove,
  onItemClick,
}) => {
  const complementsSum = (complements || []).reduce((acc, c) => acc + (c.price || 0), 0)
  const effectiveUnitPrice = unitPrice + complementsSum
  const grossLineTotal = quantity * effectiveUnitPrice
  const appliedDiscount = Math.min(itemDiscount || 0, grossLineTotal)
  const netLineTotal = Math.max(0, grossLineTotal - appliedDiscount)

  const isDecimalOrKg = (unit || "").trim().toUpperCase() === "KG" || !Number.isInteger(quantity)
  const formattedWeight =
    quantity.toLocaleString("pt-BR", {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    }) + (unit ? ` ${unit}` : "")

  return (
    <>
      <Box
        padding={onItemClick ? 1 : 0}
        radius={onItemClick ? "default" : undefined}
        cursor={onItemClick ? "pointer" : undefined}
        hoverBg={onItemClick ? "primary/10" : undefined}
        onClick={onItemClick ? () => onItemClick(id) : undefined}
      >
        <Stack direction="row" align="center" justify="between" gap={2.5}>
          <Stack direction="row" align="center" gap={2.5} flex="1" minW="0">
            <Avatar image={image} fallback={name.substring(0, 2)} />
            <Stack gap={1} flex="1" minW="0">
              <Font variant="body" text={name} truncate />
              <Font variant="description" text={formatBrl(effectiveUnitPrice)} />
              <CartItemMetadata
                complements={complements}
                itemDiscount={appliedDiscount}
                observation={observation}
              />
            </Stack>
          </Stack>

          <Box shrink="0" onClick={(e) => e.stopPropagation()}>
            <Stack direction="col" align="end" gap={1}>
              {isDecimalOrKg ? (
                <Stack direction="row" align="center" gap={2.5} justify="end">
                  <Font variant="body-bold" text={formattedWeight} align="right" />
                  <Button
                    variant="danger-icon-xs"
                    icon={Trash2}
                    onClick={(e) => {
                      e.stopPropagation()
                      onRemove(id)
                    }}
                  />
                </Stack>
              ) : (
                <QuantityControl
                  quantity={quantity}
                  stock={stock}
                  onIncrease={() => onIncrease(id)}
                  onDecrease={() => onDecrease(id)}
                  onRemove={() => onRemove(id)}
                  stopPropagation={true}
                />
              )}

              <Box padding={0} w="auto">
                <Font variant="body-bold" text={formatBrl(netLineTotal)} align="right" />
              </Box>
            </Stack>
          </Box>
        </Stack>
      </Box>
      {!isLast && <Box h="h-[2px]" w="full" bg="bg-border" opacity="25" />}
    </>
  )
}
