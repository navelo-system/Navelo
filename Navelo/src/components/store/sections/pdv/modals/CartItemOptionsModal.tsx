"use client"

import * as React from "react"
import { Modal } from "@/components/store/base/Modal"
import { Box } from "@/components/store/base/Box"
import { Stack } from "@/components/store/base/Stack"
import { Font } from "@/components/store/base/Font"
import { Button } from "@/components/store/base/Button"
import { Input } from "@/components/store/base/Input"
import { Icon } from "@/components/store/base/Icon"
import { EmptyState } from "@/components/store/intermediary/EmptyState"
import { CartItemComplementEntry } from "@/components/store/intermediary/CartItem"
import { Tag, Hash, PlusCircle, MessageSquare, Trash2, ChevronRight, Check, Minus, Plus } from "lucide-react"
import { UI_STRINGS } from "@/constants/strings"
import { maskCurrency, maskPercent } from "@/lib/masks"

export interface CartItemOptionsTarget {
  id: string
  name: string
  quantity: number
  unitPrice: number
  unit?: string
  stock?: number
  itemDiscount?: number
  observation?: string
  complements?: CartItemComplementEntry[]
  complementosEnabled?: boolean
  availableComplements?: CartItemComplementEntry[]
}

export interface CartItemUpdates {
  quantity?: number
  itemDiscount?: number
  observation?: string
  complements?: CartItemComplementEntry[]
}

export interface CartItemOptionsModalProps {
  isOpen: boolean
  item: CartItemOptionsTarget | null
  formatPrice: (value: number) => string
  onClose: () => void
  onUpdateItem: (id: string, updates: CartItemUpdates) => void
  onRemoveItem: (id: string) => void
}

type OptionViewMode = "menu" | "discount" | "quantity" | "complements" | "observation"

function hasComplementsAvailable(item: CartItemOptionsTarget): boolean {
  return Boolean(item.complementosEnabled) || Boolean(item.availableComplements && item.availableComplements.length > 0)
}

function ActionFooter({
  onBack,
  onConfirm,
  confirmDisabled,
}: {
  onBack: () => void
  onConfirm: () => void
  confirmDisabled?: boolean
}) {
  return (
    <Stack direction="row" gap={2.5} w="full">
      <Box flex="1">
        <Button variant="secondary" label={UI_STRINGS.common.back} fullWidth onClick={onBack} />
      </Box>
      <Box flex="1">
        <Button
          variant="primary"
          label={UI_STRINGS.common.confirm}
          fullWidth
          disabled={confirmDisabled}
          onClick={onConfirm}
        />
      </Box>
    </Stack>
  )
}

function MenuOptionRow({
  icon,
  label,
  detail,
  danger,
  onClick,
}: {
  icon: typeof Tag
  label: string
  detail?: string
  danger?: boolean
  onClick: () => void
}) {
  return (
    <Box
      padding={2.5}
      w="full"
      cursor="pointer"
      radius="default"
      border
      borderColor="border-border"
      bg="bg-surface"
      hoverBg="primary/10"
      onClick={onClick}
    >
      <Stack direction="row" align="center" justify="between" gap={2.5} w="full">
        <Stack direction="row" align="center" gap={2.5} flex="1" minW="0">
          <Icon icon={icon} size={18} color={danger ? "danger" : "primary"} />
          <Font variant="body-sm-semibold" color={danger ? "danger" : "foreground"} text={label} />
        </Stack>
        <Stack direction="row" align="center" gap={1}>
          {detail && <Font variant="auxiliary" color="muted" text={detail} truncate />}
          {!danger && <Icon icon={ChevronRight} size={16} color="muted" />}
        </Stack>
      </Stack>
    </Box>
  )
}

function ItemMenuView({
  item,
  formatPrice,
  onSelectView,
  onDelete,
}: {
  item: CartItemOptionsTarget
  formatPrice: (v: number) => string
  onSelectView: (v: OptionViewMode) => void
  onDelete: () => void
}) {
  const opt = UI_STRINGS.pdv.cartItemOptions
  const showComplements = hasComplementsAvailable(item)
  const selectedCount = (item.complements || []).length

  return (
    <Stack gap={2.5} w="full">
      <MenuOptionRow
        icon={Tag}
        label={opt.discountOption}
        detail={item.itemDiscount && item.itemDiscount > 0 ? `-${formatPrice(item.itemDiscount)}` : undefined}
        onClick={() => onSelectView("discount")}
      />
      <MenuOptionRow
        icon={Hash}
        label={opt.quantityOption}
        detail={`${item.quantity} ${item.unit || UI_STRINGS.common.unitDefault}`}
        onClick={() => onSelectView("quantity")}
      />
      {showComplements && (
        <MenuOptionRow
          icon={PlusCircle}
          label={opt.complementsOption}
          detail={selectedCount > 0 ? `${selectedCount} ${opt.complementsCountSuffix}` : undefined}
          onClick={() => onSelectView("complements")}
        />
      )}
      <MenuOptionRow
        icon={MessageSquare}
        label={opt.observationOption}
        detail={item.observation || undefined}
        onClick={() => onSelectView("observation")}
      />
      <MenuOptionRow
        icon={Trash2}
        label={opt.deleteItemOption}
        danger
        onClick={onDelete}
      />
    </Stack>
  )
}

function ItemDiscountView({
  item,
  formatPrice,
  onBack,
  onSave,
}: {
  item: CartItemOptionsTarget
  formatPrice: (v: number) => string
  onBack: () => void
  onSave: (discountReais: number) => void
}) {
  const opt = UI_STRINGS.pdv.cartItemOptions
  const complementsSum = (item.complements || []).reduce((acc, c) => acc + (c.price || 0), 0)
  const grossTotal = item.quantity * (item.unitPrice + complementsSum)
  const initialDisc = Math.min(item.itemDiscount || 0, grossTotal)
  const initialPct = grossTotal > 0 ? (initialDisc / grossTotal) * 100 : 0

  const [discountReais, setDiscountReais] = React.useState(initialDisc)
  const [percentInput, setPercentInput] = React.useState(() =>
    initialDisc > 0 ? maskPercent(Math.round(initialPct * 100)) : "% 0,00"
  )
  const [reaisInput, setReaisInput] = React.useState(() =>
    initialDisc > 0 ? maskCurrency(Math.round(initialDisc * 100)) : "R$ 0,00"
  )

  const handlePercentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    setPercentInput(raw)
    const digits = raw.replace(/\D/g, "")
    if (!digits) {
      setDiscountReais(0)
      setReaisInput("R$ 0,00")
      return
    }
    const clampedPct = Math.min(Number(digits) / 100, 100)
    const calcReais = (grossTotal * clampedPct) / 100
    setDiscountReais(calcReais)
    setReaisInput(maskCurrency(Math.round(calcReais * 100)))
  }

  const handleReaisChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    setReaisInput(raw)
    const digits = raw.replace(/\D/g, "")
    if (!digits) {
      setDiscountReais(0)
      setPercentInput("% 0,00")
      return
    }
    const clampedReais = Math.min(Number(digits) / 100, grossTotal)
    const calcPct = grossTotal > 0 ? (clampedReais / grossTotal) * 100 : 0
    setDiscountReais(clampedReais)
    setPercentInput(maskPercent(Math.round(calcPct * 100)))
  }

  const finalValue = Math.max(0, grossTotal - discountReais)

  return (
    <Stack gap={5} w="full">
      <Box padding={2.5} bg="bg-brand-primary/10" radius="default" w="full">
        <Stack gap={1} w="full">
          <Stack direction="row" justify="between" align="center">
            <Font variant="description" color="muted" text={opt.itemGrossLabel} />
            <Font variant="description" text={formatPrice(grossTotal)} />
          </Stack>
          <Stack direction="row" justify="between" align="center">
            <Font variant="description" color="muted" text={opt.itemDiscountLabel} />
            <Font variant="description" color="danger" text={`-${formatPrice(discountReais)}`} />
          </Stack>
          <Stack direction="row" justify="between" align="center">
            <Font variant="body-bold" text={opt.itemFinalLabel} />
            <Font variant="body-bold" color="primary" text={formatPrice(finalValue)} />
          </Stack>
        </Stack>
      </Box>

      <Stack gap={2.5} w="full">
        <Input
          variant="outlined-label"
          mask="percent"
          label={opt.percentInputLabel}
          placeholder={UI_STRINGS.common.percentPlaceholder}
          value={percentInput}
          onChange={handlePercentChange}
        />
        <Input
          variant="outlined-label"
          mask="currency"
          label={opt.reaisInputLabel}
          placeholder={UI_STRINGS.common.currencyPlaceholder}
          value={reaisInput}
          onChange={handleReaisChange}
        />
      </Stack>

      <ActionFooter onBack={onBack} onConfirm={() => onSave(discountReais)} />
    </Stack>
  )
}

function ItemQuantityView({
  item,
  onBack,
  onSave,
}: {
  item: CartItemOptionsTarget
  onBack: () => void
  onSave: (quantity: number) => void
}) {
  const opt = UI_STRINGS.pdv.cartItemOptions
  const maxStock = item.stock !== undefined && item.stock !== Infinity ? item.stock : undefined
  const [qtyText, setQtyText] = React.useState(() => String(item.quantity))

  const parsedQty = parseFloat(qtyText.replace(",", "."))
  const validQty = !isNaN(parsedQty) && parsedQty > 0
    ? (maxStock !== undefined ? Math.min(parsedQty, Math.max(item.quantity, maxStock)) : parsedQty)
    : 0

  const stepAmount = ( delta: number ) => {
    const current = validQty || item.quantity
    const next = Math.max(1, Math.round((current + delta) * 1000) / 1000)
    const clamped = maxStock !== undefined ? Math.min(next, Math.max(item.quantity, maxStock)) : next
    setQtyText(String(clamped))
  }

  return (
    <Stack gap={5} w="full">
      <Stack direction="row" align="center" justify="center" gap={5} w="full">
        <Button
          variant="outline-pill-icon"
          icon={Minus}
          disabled={validQty <= 1}
          onClick={() => stepAmount(-1)}
        />
        <Box flex="1">
          <Input
            variant="outlined-label-centered"
            label={opt.quantityInputLabel}
            value={qtyText}
            onChange={(e) => setQtyText(e.target.value)}
          />
        </Box>
        <Button
          variant="primary-pill-icon"
          icon={Plus}
          disabled={maxStock !== undefined && validQty >= maxStock}
          onClick={() => stepAmount(1)}
        />
      </Stack>

      <ActionFooter
        onBack={onBack}
        onConfirm={() => onSave(validQty)}
        confirmDisabled={validQty <= 0}
      />
    </Stack>
  )
}

function ComplementOptionItem({
  comp,
  isSelected,
  formatPrice,
  onToggle,
}: {
  comp: CartItemComplementEntry
  isSelected: boolean
  formatPrice: (v: number) => string
  onToggle: () => void
}) {
  return (
    <Box
      padding={2.5}
      w="full"
      cursor="pointer"
      radius="default"
      border
      borderColor={isSelected ? "border-brand-primary" : "border-border"}
      bg={isSelected ? "bg-brand-primary/10" : "bg-surface"}
      onClick={onToggle}
    >
      <Stack direction="row" align="center" justify="between" gap={2.5} w="full">
        <Stack direction="row" align="center" gap={2.5}>
          {isSelected && <Icon icon={Check} size={16} color="primary" />}
          <Font variant="body-sm-medium" text={comp.name} />
        </Stack>
        <Font variant="body-sm-semibold" color="primary" text={`+ ${formatPrice(comp.price)}`} />
      </Stack>
    </Box>
  )
}

function ItemComplementsView({
  item,
  formatPrice,
  onBack,
  onSave,
}: {
  item: CartItemOptionsTarget
  formatPrice: (v: number) => string
  onBack: () => void
  onSave: (complements: CartItemComplementEntry[]) => void
}) {
  const opt = UI_STRINGS.pdv.cartItemOptions
  const [selected, setSelected] = React.useState<CartItemComplementEntry[]>(() => item.complements || [])
  const [customName, setCustomName] = React.useState("")
  const [customPriceInput, setCustomPriceInput] = React.useState("")

  const catalogOptions = React.useMemo(() => {
    const map = new Map<string, CartItemComplementEntry>()
    ;(item.availableComplements || []).forEach((c) => map.set(c.name.toLowerCase(), c))
    selected.forEach((c) => {
      if (!map.has(c.name.toLowerCase())) map.set(c.name.toLowerCase(), c)
    })
    return Array.from(map.values())
  }, [item.availableComplements, selected])

  const handleToggle = (comp: CartItemComplementEntry) => {
    setSelected((prev) => {
      const exists = prev.some((c) => c.name.toLowerCase() === comp.name.toLowerCase())
      if (exists) return prev.filter((c) => c.name.toLowerCase() !== comp.name.toLowerCase())
      return [...prev, comp]
    })
  }

  const handleAddCustom = () => {
    const trimmed = customName.trim()
    if (!trimmed) return
    const digits = customPriceInput.replace(/\D/g, "")
    const price = digits ? Number(digits) / 100 : 0
    const entry: CartItemComplementEntry = { name: trimmed, price }
    setSelected((prev) => {
      const filtered = prev.filter((c) => c.name.toLowerCase() !== trimmed.toLowerCase())
      return [...filtered, entry]
    })
    setCustomName("")
    setCustomPriceInput("")
  }

  return (
    <Stack gap={5} w="full">
      {catalogOptions.length === 0 ? (
        <EmptyState
          icon={PlusCircle}
          title={opt.emptyComplementsTitle}
          subtitle={opt.emptyComplementsSubtitle}
        />
      ) : (
        <Stack gap={2.5} w="full">
          {catalogOptions.map((comp) => (
            <ComplementOptionItem
              key={comp.name}
              comp={comp}
              isSelected={selected.some((s) => s.name.toLowerCase() === comp.name.toLowerCase())}
              formatPrice={formatPrice}
              onToggle={() => handleToggle(comp)}
            />
          ))}
        </Stack>
      )}

      {item.complementosEnabled && (
        <Box padding={2.5} border borderColor="border-border" radius="default" w="full">
          <Stack gap={2.5} w="full">
            <Input
              variant="outlined-label"
              label={opt.newComplementNameLabel}
              placeholder={opt.newComplementNamePlaceholder}
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
            <Input
              variant="outlined-label"
              mask="currency"
              label={opt.newComplementPriceLabel}
              placeholder={UI_STRINGS.common.currencyPlaceholder}
              value={customPriceInput}
              onChange={(e) => setCustomPriceInput(e.target.value)}
            />
            <Button
              variant="outline-sm"
              icon={Plus}
              label={opt.addComplementAction}
              fullWidth
              disabled={!customName.trim()}
              onClick={handleAddCustom}
            />
          </Stack>
        </Box>
      )}

      <ActionFooter onBack={onBack} onConfirm={() => onSave(selected)} />
    </Stack>
  )
}

function ItemObservationView({
  item,
  onBack,
  onSave,
}: {
  item: CartItemOptionsTarget
  onBack: () => void
  onSave: (observation?: string) => void
}) {
  const opt = UI_STRINGS.pdv.cartItemOptions
  const [obs, setObs] = React.useState(() => item.observation || "")

  return (
    <Stack gap={5} w="full">
      <Input
        variant="textarea"
        rows={3}
        label={opt.observationInputLabel}
        placeholder={opt.observationPlaceholder}
        value={obs}
        onChange={(e) => setObs(e.target.value)}
      />
      <ActionFooter onBack={onBack} onConfirm={() => onSave(obs.trim() || undefined)} />
    </Stack>
  )
}

function resolveModalTitle(view: OptionViewMode, itemName: string): string {
  const opt = UI_STRINGS.pdv.cartItemOptions
  if (view === "discount") return opt.discountTitle
  if (view === "quantity") return opt.quantityTitle
  if (view === "complements") return opt.complementsTitle
  if (view === "observation") return opt.observationTitle
  return itemName || opt.menuTitle
}

export function CartItemOptionsModal({
  isOpen,
  item,
  formatPrice,
  onClose,
  onUpdateItem,
  onRemoveItem,
}: CartItemOptionsModalProps) {
  const [view, setView] = React.useState<OptionViewMode>("menu")
  const [prevIsOpen, setPrevIsOpen] = React.useState(isOpen)
  const [prevItemId, setPrevItemId] = React.useState<string | null>(item?.id ?? null)

  if (isOpen !== prevIsOpen || (item?.id ?? null) !== prevItemId) {
    setPrevIsOpen(isOpen)
    setPrevItemId(item?.id ?? null)
    if (isOpen) {
      setView("menu")
    }
  }

  if (!item) return null

  const handleSaveAndClose = (updates: CartItemUpdates) => {
    onUpdateItem(item.id, updates)
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={resolveModalTitle(view, item.name)}
      showCancelButton={view === "menu"}
      cancelText={UI_STRINGS.common.close}
    >
      {view === "menu" && (
        <ItemMenuView
          item={item}
          formatPrice={formatPrice}
          onSelectView={setView}
          onDelete={() => {
            onRemoveItem(item.id)
            onClose()
          }}
        />
      )}
      {view === "discount" && (
        <ItemDiscountView
          item={item}
          formatPrice={formatPrice}
          onBack={() => setView("menu")}
          onSave={(itemDiscount) => handleSaveAndClose({ itemDiscount })}
        />
      )}
      {view === "quantity" && (
        <ItemQuantityView
          item={item}
          onBack={() => setView("menu")}
          onSave={(quantity) => handleSaveAndClose({ quantity })}
        />
      )}
      {view === "complements" && (
        <ItemComplementsView
          item={item}
          formatPrice={formatPrice}
          onBack={() => setView("menu")}
          onSave={(complements) => handleSaveAndClose({ complements })}
        />
      )}
      {view === "observation" && (
        <ItemObservationView
          item={item}
          onBack={() => setView("menu")}
          onSave={(observation) => handleSaveAndClose({ observation })}
        />
      )}
    </Modal>
  )
}
