"use client"

import * as React from "react"
import { Box } from "@/components/store/base/Box"
import { Stack } from "@/components/store/base/Stack"
import { Grid } from "@/components/store/base/Grid"
import { Font } from "@/components/store/base/Font"
import { TagFoldSvg } from "@/components/store/base/TagFoldSvg"
import { Button } from "@/components/store/base/Button"
import { Modal } from "@/components/store/base/Modal"
import { Badge } from "@/components/store/base/Badge"
import { CreateComandaModal } from "@/components/store/sections/pdv/modals/CreateComandaModal"
import { ComandasMenuSidebar } from "@/components/store/sections/pdv/modals/ComandasMenuSidebar"
import { PrintStatusModal } from "@/components/store/sections/pdv/modals/PrintStatusModal"
import { FinalizarAtendimentosSection } from "@/components/store/sections/pdv/pages/FinalizarAtendimentosSection"
import { EmptyState } from "@/components/store/intermediary/EmptyState"
import { Receipt, Menu, MoreVertical, Printer, Lock, LockOpen, ScanBarcode } from "lucide-react"
import { MobileHeaderSearch } from "@/components/store/intermediary/PdvCatalogToolbar"
import { UI_STRINGS } from "@/constants/strings"
import { stripLeadingHash, useTablesSettings } from "@/lib/sync/tablesSettings"

interface ComandaItem {
  id: string
  label: string
  time: string
  total: number
  isBillClosed?: boolean
}

interface ComandasSectionProps {
  onSelectComanda: (id: string) => void
  comandas: ComandaItem[]
  onAddComanda: (label: string) => void
  onToggleBillClosed?: (id: string, closed: boolean) => void
  onStartAvulsoService?: () => void
  onBatchCheckoutComandas?: (comandaIds: string[]) => void
  setCustomTitle?: (title: string | null) => void
  setCustomBack?: (cb: (() => void) | null) => void
  setCustomActions?: (actions: React.ReactNode | null) => void
}

type GridCols = 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 | 12

function toGridCols(count: number): GridCols {
  const clamped = Math.max(1, Math.min(count, 10))
  if (clamped <= 6) return clamped as 1 | 2 | 3 | 4 | 5 | 6
  if (clamped <= 8) return 8
  return 10
}

function useGridColumnCount(minCardWidth: number, gap: number) {
  const [columns, setColumns] = React.useState<GridCols>(3)
  const observerRef = React.useRef<ResizeObserver | null>(null)

  const refCallback = React.useCallback((node: HTMLElement | null) => {
    if (observerRef.current) { observerRef.current.disconnect(); observerRef.current = null }
    if (node) {
      const updateColumns = () => {
        const width = node.getBoundingClientRect().width
        const next = Math.floor((width + gap) / (minCardWidth + gap))
        setColumns(toGridCols(next))
      }
      updateColumns()
      const observer = new ResizeObserver(updateColumns)
      observer.observe(node)
      observerRef.current = observer
    }
  }, [minCardWidth, gap])

  return [columns, refCallback] as const
}

function ComandaGridCard({
  comanda,
  onSelect,
  onOpenOptions,
}: {
  comanda: ComandaItem
  onSelect: () => void
  onOpenOptions: () => void
}) {
  const s = UI_STRINGS.tables
  const displayLabel = stripLeadingHash(comanda.label)
  const isClosed = Boolean(comanda.isBillClosed)

  return (
    <Box
      onClick={onSelect}
      onContextMenu={(e: React.MouseEvent) => {
        e.preventDefault()
        onOpenOptions()
      }}
      position="relative"
      padding={0}
      bg={isClosed ? "bg-purple-50" : "bg-surface"}
      radius="lg"
      border
      borderColor={isClosed ? "border-purple-600" : "border-brand-secondary"}
      overflow="hidden"
      w="full"
      h="h-[170px]"
      hoverBg="secondary/10"
      display="flex"
      direction="col"
      cursor="pointer"
    >
      <TagFoldSvg />
      <Box position="absolute" top={2} right={2}>
        <Stack direction="row" align="center" gap={1}>
          <Font variant="body-sm-medium" text={displayLabel} />
          <Box
            onClick={(e: React.MouseEvent) => {
              e.stopPropagation()
              onOpenOptions()
            }}
            cursor="pointer"
          >
            <Button variant="ghost-primary" icon={MoreVertical} title={s.optionsMenuTitle} onClick={() => onOpenOptions()} />
          </Box>
        </Stack>
      </Box>
      <Stack w="full" h="full" justify="center" align="center" gap={1}>
        <Font variant="body-medium" text={comanda.time} />
        {isClosed && <Badge variant="outline" label={s.billClosedBadge} />}
      </Stack>
    </Box>
  )
}

function ComandasGridContent({
  filtered,
  gridContainerRef,
  gridColumns,
  onSelectComanda,
  onOpenOptions,
  onOpenCreateModal,
}: {
  filtered: ComandaItem[]
  gridContainerRef: React.RefCallback<HTMLElement>
  gridColumns: GridCols
  onSelectComanda: (id: string) => void
  onOpenOptions: (comanda: ComandaItem) => void
  onOpenCreateModal: () => void
}) {
  const s = UI_STRINGS.tables
  if (filtered.length === 0) {
    return (
      <Stack align="center" gap={5} w="full">
        <EmptyState icon={Receipt} title={s.emptyComandasTitle} subtitle={s.emptyComandasSubtitle} />
        <Button variant="primary" label={s.newComandaButton} onClick={onOpenCreateModal} />
      </Stack>
    )
  }
  return (
    <Box ref={gridContainerRef} w="full">
      <Grid cols={gridColumns} responsive={false} gap={5} w="full">
        {filtered.map((c) => (
          <ComandaGridCard
            key={c.id}
            comanda={c}
            onSelect={() => onSelectComanda(c.id)}
            onOpenOptions={() => onOpenOptions(c)}
          />
        ))}
      </Grid>
    </Box>
  )
}

import { useAppNavigation } from "@/lib/navigation/NavigationContext"

function ComandaOptionsModals({
  optionsTarget,
  closeConfirmTarget,
  statusMessage,
  onCloseOptions,
  onRequestCloseBill,
  onReopenBill,
  onPrintConference,
  onCancelCloseConfirm,
  onConfirmCloseBill,
  onCloseStatusMessage,
}: {
  optionsTarget: ComandaItem | null
  closeConfirmTarget: ComandaItem | null
  statusMessage: string | null
  onCloseOptions: () => void
  onRequestCloseBill: (c: ComandaItem) => void
  onReopenBill: (c: ComandaItem) => void
  onPrintConference: () => void
  onCancelCloseConfirm: () => void
  onConfirmCloseBill: (c: ComandaItem) => void
  onCloseStatusMessage: () => void
}) {
  const s = UI_STRINGS.tables
  const c = UI_STRINGS.common
  return (
    <>
      <Modal
        isOpen={Boolean(optionsTarget)}
        onClose={onCloseOptions}
        title={optionsTarget ? stripLeadingHash(optionsTarget.label) : s.optionsMenuTitle}
        showCancelButton={false}
      >
        {optionsTarget && (
          <Stack gap={2.5} w="full">
            {optionsTarget.isBillClosed ? (
              <Button
                variant="primary"
                fullWidth
                icon={LockOpen}
                label={s.reopenBillAction}
                onClick={() => onReopenBill(optionsTarget)}
              />
            ) : (
              <Button
                variant="primary"
                fullWidth
                icon={Lock}
                label={s.closeBillAction}
                onClick={() => onRequestCloseBill(optionsTarget)}
              />
            )}
            <Button
              variant="outline"
              fullWidth
              icon={Printer}
              label={s.printConferenceAction}
              onClick={onPrintConference}
            />
          </Stack>
        )}
      </Modal>
      <Modal
        isOpen={Boolean(closeConfirmTarget)}
        onClose={onCancelCloseConfirm}
        title={s.closeBillModalTitle}
        cancelText={c.cancel}
        successText={s.closeBillAction}
        onSuccess={() => {
          if (closeConfirmTarget) onConfirmCloseBill(closeConfirmTarget)
        }}
      >
        <Font variant="body" text={s.closeBillModalDescription} />
      </Modal>
      <PrintStatusModal
        isOpen={Boolean(statusMessage)}
        onClose={onCloseStatusMessage}
        message={statusMessage || ""}
      />
    </>
  )
}

export const ComandasSection: React.FC<ComandasSectionProps> = ({
  onSelectComanda,
  comandas,
  onAddComanda,
  onToggleBillClosed,
  onStartAvulsoService,
  onBatchCheckoutComandas,
  setCustomTitle,
  setCustomBack,
  setCustomActions,
}) => {
  const { currentRoute, navigate, goBack } = useAppNavigation()
  const tablesSettings = useTablesSettings()
  const isFinishAll =
    currentRoute.view === "finalizar-atendimentos" ||
    (currentRoute.view === "comandas" && currentRoute.subView === "finalizar-atendimentos")

  const [searchQuery, setSearchQuery] = React.useState("")
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(false)
  const [isCreateModalOpen, setIsCreateModalOpen] = React.useState(false)
  const [optionsTarget, setOptionsTarget] = React.useState<ComandaItem | null>(null)
  const [closeConfirmTarget, setCloseConfirmTarget] = React.useState<ComandaItem | null>(null)
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null)
  const [gridColumns, gridContainerRef] = useGridColumnCount(130, 20)
  const s = UI_STRINGS.tables

  const filtered = comandas.filter((c) => stripLeadingHash(c.label).toLowerCase().includes(searchQuery.toLowerCase()) || c.id.includes(searchQuery))

  const handleCreate = (name: string) => {
    onAddComanda(stripLeadingHash(name))
    setIsCreateModalOpen(false)
  }

  const handleSelectComandaCard = (id: string) => {
    const target = comandas.find((item) => item.id === id)
    if (target?.isBillClosed) {
      setStatusMessage(s.billClosedBlockedMessage)
      return
    }
    onSelectComanda(id)
  }

  React.useEffect(() => {
    if (isFinishAll) return
    setCustomTitle?.(tablesSettings.mode === "mesas" ? s.tablesModeTitle : s.comandasModeTitle)
    setCustomActions?.(
      <MobileHeaderSearch searchQuery={searchQuery} onSearchQueryChange={setSearchQuery} placeholder={s.searchComandaPlaceholder}>
        <Stack direction="row" align="center" gap={2.5}>
          <Button
            variant="outline-pill-icon"
            icon={ScanBarcode}
            title={s.cardReaderButtonLabel}
            onClick={() => setStatusMessage(s.cardReaderUnavailableMessage)}
          />
          <Button variant="primary-pill-icon" icon={Menu} onClick={() => setIsSidebarOpen(true)} />
        </Stack>
      </MobileHeaderSearch>
    )
    return () => setCustomActions?.(null)
  }, [isFinishAll, setCustomActions, setCustomTitle, searchQuery, s.searchComandaPlaceholder, s.cardReaderButtonLabel, s.cardReaderUnavailableMessage, s.tablesModeTitle, s.comandasModeTitle, tablesSettings.mode])

  if (isFinishAll) {
    return (
      <FinalizarAtendimentosSection
        comandas={comandas}
        onBack={() => goBack("#comandas")}
        onFinalize={(selectedIds) => onBatchCheckoutComandas?.(selectedIds)}
        setCustomTitle={setCustomTitle}
        setCustomBack={setCustomBack}
        setCustomActions={setCustomActions}
      />
    )
  }

  return (
    <Box flex="1" minH="0" h="full" overflowY="auto" w="full">
      <Stack gap={5} w="full">
        <ComandasGridContent
          filtered={filtered}
          gridContainerRef={gridContainerRef}
          gridColumns={gridColumns}
          onSelectComanda={handleSelectComandaCard}
          onOpenOptions={setOptionsTarget}
          onOpenCreateModal={() => setIsCreateModalOpen(true)}
        />
        <ComandasMenuSidebar
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          onNewComanda={() => setIsCreateModalOpen(true)}
          onStartAvulsoService={onStartAvulsoService}
          onFinishAll={() => navigate("#finalizar-atendimentos")}
        />
        <CreateComandaModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onSubmit={handleCreate}
        />
        <ComandaOptionsModals
          optionsTarget={optionsTarget}
          closeConfirmTarget={closeConfirmTarget}
          statusMessage={statusMessage}
          onCloseOptions={() => setOptionsTarget(null)}
          onRequestCloseBill={(c) => {
            setOptionsTarget(null)
            setCloseConfirmTarget(c)
          }}
          onReopenBill={(c) => {
            setOptionsTarget(null)
            onToggleBillClosed?.(c.id, false)
          }}
          onPrintConference={() => {
            setOptionsTarget(null)
            setStatusMessage(s.conferencePrintUnavailableMessage)
          }}
          onCancelCloseConfirm={() => setCloseConfirmTarget(null)}
          onConfirmCloseBill={(c) => {
            setCloseConfirmTarget(null)
            onToggleBillClosed?.(c.id, true)
          }}
          onCloseStatusMessage={() => setStatusMessage(null)}
        />
      </Stack>
    </Box>
  )
}
