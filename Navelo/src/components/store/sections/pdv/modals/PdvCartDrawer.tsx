"use client"

import * as React from "react"
import { Modal } from "@/components/store/base/Modal"
import { Stack } from "@/components/store/base/Stack"
import { Font } from "@/components/store/base/Font"
import { Button } from "@/components/store/base/Button"
import { CartList } from "@/components/store/advanced/CartList"
import { SaveAll } from "lucide-react"
import { CartItemType } from "@/components/store/sections/pdv/pages/PdvSection"
import { UI_STRINGS } from "@/constants/strings"

interface PdvCartDrawerProps {
  isOpen: boolean
  onClose: () => void
  cartItems: CartItemType[]
  discount: number
  total: number
  formatPrice: (value: number) => string
  onIncrease: (id: string) => void
  onDecrease: (id: string) => void
  onRemove: (id: string) => void
  onItemClick?: (id: string) => void
  onGoToPayment: () => void
  onSaveComanda?: () => void
}

function computeDrawerCartSubtotal(items: CartItemType[]): number {
  return items.reduce((acc, item) => {
    const compSum = (item.complements || []).reduce((s, c) => s + (c.price || 0), 0)
    const gross = item.quantity * (item.unitPrice + compSum)
    const disc = Math.min(item.itemDiscount || 0, gross)
    return acc + Math.max(0, gross - disc)
  }, 0)
}

export const PdvCartDrawer: React.FC<PdvCartDrawerProps> = ({
  isOpen,
  onClose,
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
}) => {
  const handlePayment = () => {
    onClose()
    onGoToPayment()
  }

  const handleSave = () => {
    onClose()
    onSaveComanda?.()
  }

  const subtotal = computeDrawerCartSubtotal(cartItems)
  const cartStrings = UI_STRINGS.pdv.cart
  const tabStrings = UI_STRINGS.tables

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={cartStrings.title}
      variant="sidebar"
      footer={
        <Stack gap={2.5} w="full">
          <Stack direction="row" justify="between" align="center">
            <Font variant="description" color="muted" text={cartStrings.subtotal} />
            <Font variant="description" text={formatPrice(subtotal)} />
          </Stack>
          <Stack direction="row" justify="between" align="center">
            <Font variant="description" color="muted" text={cartStrings.discount} />
            <Font variant="description" color="danger" text={`- ${formatPrice(discount)}`} />
          </Stack>
          <Stack direction="row" justify="between" align="center">
            <Font variant="body-bold" text={cartStrings.total} />
            <Font variant="body-bold" color="success" text={formatPrice(total)} />
          </Stack>
          <Button
            variant="primary-lg"
            fullWidth
            label={cartStrings.payButton}
            mobileLabel={cartStrings.payMobileButton}
            disabled={cartItems.length === 0}
            onClick={handlePayment}
          />
          {onSaveComanda && (
            <Button
              variant="secondary-lg"
              fullWidth
              icon={SaveAll}
              label={tabStrings.saveTabButton}
              onClick={handleSave}
            />
          )}
        </Stack>
      }
    >
      <CartList
        items={cartItems}
        onIncrease={onIncrease}
        onDecrease={onDecrease}
        onRemove={onRemove}
        onItemClick={onItemClick}
        hideHeader
        flushContent
      />
    </Modal>
  )
}
