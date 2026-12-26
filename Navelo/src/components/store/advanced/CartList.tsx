import * as React from "react"
import { Box } from "@/components/store/base/Box"
import { Stack } from "@/components/store/base/Stack"
import { Font } from "@/components/store/base/Font"
import { CartItem, CartItemComplementEntry } from "@/components/store/intermediary/CartItem"
import { EmptyState } from "@/components/store/intermediary/EmptyState"
import { ShoppingCart } from "lucide-react"
import { UI_STRINGS } from "@/constants/strings"

export interface CartListItemType {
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
  complementosEnabled?: boolean
  availableComplements?: CartItemComplementEntry[]
}

export interface CartListProps {
  items: CartListItemType[]
  onIncrease: (id: string) => void
  onDecrease: (id: string) => void
  onRemove: (id: string) => void
  onItemClick?: (id: string) => void
  hideHeader?: boolean
  flushContent?: boolean
}

export const CartList: React.FC<CartListProps> = ({
  items,
  onIncrease,
  onDecrease,
  onRemove,
  onItemClick,
  hideHeader = false,
  flushContent = false,
}) => {
  const cartStrings = UI_STRINGS.pdv.cart

  return (
    <Box padding={0} bg="bg-surface" radius="default" flex="1" display="flex" direction="col" overflow="hidden" minH="0" h="full">
      {!hideHeader && (
        <>
          <Box padding={5} bg="bg-surface" shrink="0">
            <Font variant="h3" text={cartStrings.title} />
          </Box>
          <Box h="h-[2px]" w="full" bg="bg-border" opacity="25" shrink="0" />
        </>
      )}

      <Box flex="1" overflowY="auto" minH="0" padding={flushContent ? 0 : 5}>
        <Stack gap={5}>
          {items.length === 0 ? (
            <EmptyState
              icon={ShoppingCart}
              title={cartStrings.emptyTitle}
              subtitle={cartStrings.emptyCartSubtitle}
            />
          ) : (
            items.map((item, idx) => (
              <CartItem
                key={item.id}
                {...item}
                isLast={idx === items.length - 1}
                onIncrease={onIncrease}
                onDecrease={onDecrease}
                onRemove={onRemove}
                onItemClick={onItemClick}
              />
            ))
          )}
        </Stack>
      </Box>
    </Box>
  )
}
