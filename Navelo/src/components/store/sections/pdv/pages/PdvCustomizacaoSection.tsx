"use client"

import * as React from "react"
import { Box } from "@/components/store/base/Box"
import { Stack } from "@/components/store/base/Stack"
import { Font } from "@/components/store/base/Font"
import { Switch } from "@/components/store/base/Switch"
import { Radio } from "@/components/store/base/Radio"
import { Warning } from "@/components/store/base/Warning"
import { Button } from "@/components/store/base/Button"
import { DiscardChangesModal } from "@/components/store/advanced/DiscardChangesModal"
import { Check, Info } from "lucide-react"
import { UI_STRINGS } from "@/constants/strings"
import {
  getStoredPdvConfig,
  saveStoredPdvConfig,
  PdvEnabledPaymentMethods,
  PDV_CUSTOMIZATION_CHANGED_EVENT,
} from "@/lib/sync/pdvCustomizationSettings"

export { PDV_CUSTOMIZATION_CHANGED_EVENT }

interface PdvCustomizacaoSectionProps {
  setCustomBack?: (cb: (() => void) | null) => void
  setCustomTitle?: (title: string | null) => void
  setCustomActions?: (actions: React.ReactNode | null) => void
  onBack: () => void
}

interface EstoqueCardProps {
  showOnlyWithStock: boolean
  setShowOnlyWithStock: React.Dispatch<React.SetStateAction<boolean>>
  showStockQty: boolean
  setShowStockQty: React.Dispatch<React.SetStateAction<boolean>>
}

function PdvEstoqueConfigCard({
  showOnlyWithStock,
  setShowOnlyWithStock,
  showStockQty,
  setShowStockQty,
}: EstoqueCardProps) {
  const s = UI_STRINGS.pdv.pdvCustomization
  return (
    <Box bg="bg-white" padding={5} radius="default" border borderColor="border-border" w="full">
      <Stack gap={5} w="full">
        <Font variant="body-bold" text={s.stockSectionTitle} />

        <Stack direction="row" align="center" gap={2.5}>
          <Switch
            checked={showOnlyWithStock}
            onChange={(e) => setShowOnlyWithStock(e.target.checked)}
          />
          <Box cursor="pointer" onClick={() => setShowOnlyWithStock((prev) => !prev)}>
            <Font variant="body" text={s.showOnlyWithStock} />
          </Box>
        </Stack>

        <Stack direction="row" align="center" gap={2.5}>
          <Switch
            checked={showStockQty}
            onChange={(e) => setShowStockQty(e.target.checked)}
          />
          <Box cursor="pointer" onClick={() => setShowStockQty((prev) => !prev)}>
            <Font variant="body" text={s.showStockQty} />
          </Box>
        </Stack>
      </Stack>
    </Box>
  )
}

function PdvPaymentMethodsConfigCard({
  paymentMethods,
  onToggleMethod,
}: {
  paymentMethods: PdvEnabledPaymentMethods
  onToggleMethod: (key: keyof PdvEnabledPaymentMethods) => void
}) {
  const s = UI_STRINGS.pdv.pdvCustomization
  const enabledCount = Object.values(paymentMethods).filter(Boolean).length

  const methodOptions: Array<{ key: keyof PdvEnabledPaymentMethods; label: string }> = [
    { key: "money", label: s.paymentMethodMoney },
    { key: "pix", label: s.paymentMethodPix },
    { key: "card", label: s.paymentMethodCard },
    { key: "credit", label: s.paymentMethodCredit },
    { key: "cashless", label: s.paymentMethodCashless },
  ]

  return (
    <Box bg="bg-white" padding={5} radius="default" border borderColor="border-border" w="full">
      <Stack gap={5} w="full">
        <Stack gap={1}>
          <Font variant="body-bold" text={s.paymentMethodsSectionTitle} />
          <Font variant="description" color="muted" text={s.paymentMethodsSectionDesc} />
        </Stack>

        <Stack gap={2.5} w="full">
          {methodOptions.map((opt) => {
            const isChecked = paymentMethods[opt.key]
            const isLastActive = isChecked && enabledCount <= 1
            return (
              <Stack key={opt.key} direction="row" align="center" gap={2.5}>
                <Switch
                  checked={isChecked}
                  disabled={isLastActive}
                  onChange={() => {
                    if (!isLastActive) onToggleMethod(opt.key)
                  }}
                />
                <Box
                  cursor={isLastActive ? undefined : "pointer"}
                  opacity={isLastActive ? "75" : "100"}
                  onClick={() => {
                    if (!isLastActive) onToggleMethod(opt.key)
                  }}
                >
                  <Font variant="body" text={opt.label} />
                </Box>
              </Stack>
            )
          })}
        </Stack>

        {enabledCount <= 1 && (
          <Warning variant="info" icon={Info} title={s.paymentMethodsMinWarning} />
        )}
      </Stack>
    </Box>
  )
}

interface MainPageCardProps {
  mainPage: "products" | "resume"
  setMainPage: React.Dispatch<React.SetStateAction<"products" | "resume">>
}

function PdvMainPageConfigCard({ mainPage, setMainPage }: MainPageCardProps) {
  const s = UI_STRINGS.pdv.pdvCustomization
  return (
    <Box bg="bg-white" padding={5} radius="default" border borderColor="border-border" w="full">
      <Stack gap={5} w="full">
        <Stack gap={1}>
          <Font variant="body-bold" text={s.mainPageSectionTitle} />
          <Font variant="description" color="muted" text={s.mainPageSectionDesc} />
        </Stack>

        <Radio
          name="pdv-main-page"
          value="products"
          checked={mainPage === "products"}
          onChange={() => setMainPage("products")}
          label={s.mainPageProducts}
        />

        <Radio
          name="pdv-main-page"
          value="resume"
          checked={mainPage === "resume"}
          onChange={() => setMainPage("resume")}
          label={s.mainPageResume}
        />

        <Warning
          variant="info"
          icon={Info}
          title={`${s.scopeNotice} ${s.scopeNoticeBold} ${s.scopeNoticeAnd} ${s.scopeNoticeBold2} ${s.scopeNoticeEnd}`}
        />
      </Stack>
    </Box>
  )
}

function usePdvCustomizacaoChrome({
  sectionTitle,
  handleBack,
  handleSave,
  setCustomBack,
  setCustomTitle,
  setCustomActions,
}: {
  sectionTitle: string
  handleBack: () => void
  handleSave: () => void
  setCustomBack?: (cb: (() => void) | null) => void
  setCustomTitle?: (title: string | null) => void
  setCustomActions?: (actions: React.ReactNode | null) => void
}) {
  const handleBackRef = React.useRef(handleBack)
  const handleSaveRef = React.useRef(handleSave)
  React.useEffect(() => {
    handleBackRef.current = handleBack
    handleSaveRef.current = handleSave
  })

  React.useEffect(() => {
    setCustomTitle?.(sectionTitle)
    setCustomBack?.(() => () => handleBackRef.current())
    setCustomActions?.(
      <Button
        variant="primary-icon"
        icon={Check}
        title={UI_STRINGS.common.confirm}
        onClick={() => handleSaveRef.current()}
      />
    )
    return () => {
      setCustomTitle?.(null)
      setCustomBack?.(null)
      setCustomActions?.(null)
    }
  }, [setCustomBack, setCustomTitle, setCustomActions, sectionTitle])
}

function arePaymentMethodsEqual(a: PdvEnabledPaymentMethods, b: PdvEnabledPaymentMethods): boolean {
  return (
    a.money === b.money &&
    a.pix === b.pix &&
    a.card === b.card &&
    a.credit === b.credit &&
    a.cashless === b.cashless
  )
}

export const PdvCustomizacaoSection: React.FC<PdvCustomizacaoSectionProps> = ({
  setCustomBack,
  setCustomTitle,
  setCustomActions,
  onBack,
}) => {
  const s = UI_STRINGS.pdv.pdvCustomization
  const [initialValues] = React.useState(getStoredPdvConfig)
  const [savedValues, setSavedValues] = React.useState(initialValues)
  const [showOnlyWithStock, setShowOnlyWithStock] = React.useState(() => initialValues.onlyStock)
  const [showStockQty, setShowStockQty] = React.useState(() => initialValues.stockQty)
  const [mainPage, setMainPage] = React.useState<"products" | "resume">(() => initialValues.mainPage)
  const [paymentMethods, setPaymentMethods] = React.useState<PdvEnabledPaymentMethods>(
    () => initialValues.paymentMethods
  )
  const [isDiscardModalOpen, setIsDiscardModalOpen] = React.useState(false)
  const onBackRef = React.useRef(onBack)
  React.useEffect(() => {
    onBackRef.current = onBack
  }, [onBack])

  const isDirty =
    showOnlyWithStock !== savedValues.onlyStock ||
    showStockQty !== savedValues.stockQty ||
    mainPage !== savedValues.mainPage ||
    !arePaymentMethodsEqual(paymentMethods, savedValues.paymentMethods)

  const handleToggleMethod = React.useCallback((key: keyof PdvEnabledPaymentMethods) => {
    setPaymentMethods((prev) => {
      const activeCount = Object.values(prev).filter(Boolean).length
      if (prev[key] && activeCount <= 1) return prev
      return { ...prev, [key]: !prev[key] }
    })
  }, [])

  const handleSave = React.useCallback(() => {
    const nextConfig = {
      onlyStock: showOnlyWithStock,
      stockQty: showStockQty,
      mainPage,
      paymentMethods,
    }
    saveStoredPdvConfig(nextConfig)
    setSavedValues(nextConfig)
    onBackRef.current()
  }, [showOnlyWithStock, showStockQty, mainPage, paymentMethods])

  const handleBack = React.useCallback(() => {
    if (isDirty) setIsDiscardModalOpen(true)
    else onBackRef.current()
  }, [isDirty])

  usePdvCustomizacaoChrome({
    sectionTitle: s.sectionTitle,
    handleBack,
    handleSave,
    setCustomBack,
    setCustomTitle,
    setCustomActions,
  })

  return (
    <>
      <Box flex="1" minH="0" h="full" overflowY="auto" w="full">
        <Stack gap={5} w="full">
          <PdvEstoqueConfigCard
            showOnlyWithStock={showOnlyWithStock}
            setShowOnlyWithStock={setShowOnlyWithStock}
            showStockQty={showStockQty}
            setShowStockQty={setShowStockQty}
          />
          <PdvPaymentMethodsConfigCard
            paymentMethods={paymentMethods}
            onToggleMethod={handleToggleMethod}
          />
          <PdvMainPageConfigCard
            mainPage={mainPage}
            setMainPage={setMainPage}
          />
        </Stack>
      </Box>
      <DiscardChangesModal
        isOpen={isDiscardModalOpen}
        onClose={() => setIsDiscardModalOpen(false)}
        onConfirmDiscard={() => {
          setIsDiscardModalOpen(false)
          onBackRef.current()
        }}
      />
    </>
  )
}
