"use client"

import * as React from "react"
import { Box } from "@/components/store/base/Box"
import { Stack } from "@/components/store/base/Stack"
import { Font } from "@/components/store/base/Font"
import { Button } from "@/components/store/base/Button"
import { CartList } from "@/components/store/advanced/CartList"
import { CartItemType } from "@/components/store/sections/pdv/pages/PdvSection"
import { UI_STRINGS } from "@/constants/strings"

interface PdvCheckoutSidebarProps {
  cartItems: CartItemType[]
  discount: number
  total: number
  formatPrice: (value: number) => string
  onIncrease: (id: string) => void
  onDecrease: (id: string) => void
  onRemove: (id: string) => void
  onItemClick?: (id: string) => void
  onGoToPayment?: () => void
  onSaveComanda?: () => void
  onSaveDeliveryOrder?: () => void
  submitLabel?: string
  hideActions?: boolean
  compactList?: boolean
}

function computeNetCartSubtotal(items: CartItemType[]): number {
  return items.reduce((acc, item) => {
    const compSum = (item.complements || []).reduce((s, c) => s + (c.price || 0), 0)
    const gross = item.quantity * (item.unitPrice + compSum)
    const disc = Math.min(item.itemDiscount || 0, gross)
    return acc + Math.max(0, gross - disc)
  }, 0)
}

export const PdvCheckoutSidebar: React.FC<PdvCheckoutSidebarProps> = ({
  cartItems,
  discount,
  total,
  formatPrice,
  onIncrease,
  onDecrease,
  onRemove,
  onItemClick,
  onGoToPayment,
  onSaveComanda,
  onSaveDeliveryOrder,
  submitLabel,
  hideActions = false,
  compactList = false,
}) => {
  const subtotal = computeNetCartSubtotal(cartItems)
  const c = UI_STRINGS.pdv.cart

  return (
    <Stack gap={5} flex="1" minH="0" h="full" overflow="hidden">
      <CartList
        items={cartItems}
        onIncrease={onIncrease}
        onDecrease={onDecrease}
        onRemove={onRemove}
        onItemClick={onItemClick}
        hideHeader={compactList}
        flushContent={compactList}
      />

      <Box padding={5} bg="bg-surface" radius="default" shrink="0">
        <Stack gap={2.5}>
          <Stack direction="row" justify="between" align="center">
            <Font variant="description" color="muted" text={c.subtotal} />
            <Font variant="description" text={formatPrice(subtotal)} />
          </Stack>
          <Stack direction="row" justify="between" align="center">
            <Font variant="description" color="muted" text={c.discount} />
            <Font variant="description" color="danger" text={`- ${formatPrice(discount)}`} />
          </Stack>
          <Stack direction="row" justify="between" align="center">
            <Font variant="body-bold" text={c.total} />
            <Font variant="body-bold" color="success" text={formatPrice(total)} />
          </Stack>

          {!hideActions && (
            <>
              {onSaveDeliveryOrder ? (
                <Button
                  variant="primary-lg"
                  fullWidth
                  label={submitLabel || c.saveChangesButton}
                  disabled={cartItems.length === 0}
                  onClick={onSaveDeliveryOrder}
                />
              ) : (
                <Button
                  variant="primary-lg"
                  fullWidth
                  label={submitLabel || c.payButton}
                  mobileLabel={submitLabel || c.payMobileButton}
                  disabled={cartItems.length === 0}
                  onClick={onGoToPayment}
                />
              )}
              {onSaveComanda && (
                <Button
                  variant="secondary-lg"
                  fullWidth
                  label={c.saveButton}
                  onClick={onSaveComanda}
                />
              )}
            </>
          )}
        </Stack>
      </Box>
    </Stack>
  )
}
