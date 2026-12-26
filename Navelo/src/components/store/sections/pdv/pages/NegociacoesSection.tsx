"use client"

import * as React from "react"
import { Box } from "@/components/store/base/Box"
import { Stack } from "@/components/store/base/Stack"
import { Font } from "@/components/store/base/Font"
import { Input } from "@/components/store/base/Input"
import { Button } from "@/components/store/base/Button"
import { Badge } from "@/components/store/base/Badge"
import { Modal } from "@/components/store/base/Modal"
import { Icon } from "@/components/store/base/Icon"
import { EmptyState } from "@/components/store/intermediary/EmptyState"
import { FilterPanel } from "@/components/store/intermediary/FilterPanel"
import {
  FileText,
  Filter,
  Calendar,
  User as UserIcon,
  DollarSign,
  FileSpreadsheet,
  Copy,
  Eye,
  Search,
  X,
  ChevronRight,
  Check,
} from "lucide-react"
import {
  useSales,
  useDeliveryOrders,
  useProducts,
  useCustomers,
  useOperators,
  useTabs,
  useTables,
  Sale,
  Product,
  DeliveryOrder,
  Customer as DalCustomer,
  User as DalUser,
  Tab as DalTab,
  Table as DalTable,
  dal,
} from "@/lib/dal"
import { db, ContingencyNote } from "@/lib/dal/db"
import { useLiveQuery } from "dexie-react-hooks"
import { useTenant } from "@/lib/context/TenantContext"
import { CartItemType } from "@/components/store/sections/pdv/pages/PdvSection"
import { generateSaleReceiptPdf, sanitizeSaleFileName } from "@/lib/pdf/generateSaleReceipt"
import { generateSalesReportPdf } from "@/lib/pdf/generateSalesReportPdf"
import { UI_STRINGS } from "@/constants/strings"
import { useTenantRestrictions } from "@/lib/sync/restrictionsSettings"
import { SupervisorAuthModal } from "@/components/store/sections/pdv/modals/SupervisorAuthModal"
import { useAppNavigation } from "@/lib/navigation/NavigationContext"
import {
  RawSaleItem,
  parseSaleItems,
  getSaleCode,
  resolveSaleItemDisplay,
  SaleDetailModal,
  NegotiationsModalsContainer,
} from "@/components/store/sections/pdv/sales/SaleDetailModal"

export const PENDING_COPIED_CART_STORAGE_KEY = "navelo:pending_copied_cart_items"

export type NegotiationSituation = "ativa" | "cancelada" | "nota_nao_vinculada" | "qualquer"
export type FilterPickerTarget = "none" | "cliente" | "usuario" | "dispositivo" | "comanda"

export interface NegociacoesSectionProps {
  title?: string
  setCustomBack?: (cb: (() => void) | null) => void
  setCustomTitle?: (title: string | null) => void
  setCustomActions?: (actions: React.ReactNode | null) => void
  onBack: () => void
  initialClientFilter?: string
  onDuplicateToCart?: (items: CartItemType[]) => void
}

interface PickerOptionItem {
  value: string
  subtitle?: string
}

function normalizeText(str?: string | null): string {
  if (!str) return ""
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
}

function formatPrice(val: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val)
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return "Agora"
  try {
    const d = new Date(dateStr)
    return d.toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
  } catch {
    return dateStr
  }
}

function formatDateTimeBr(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function parseBrDateTimeParts(match: RegExpMatchArray, isEnd: boolean): Date {
  const day = parseInt(match[1], 10)
  const month = parseInt(match[2], 10) - 1
  const year = parseInt(match[3], 10)
  const hour = match[4] !== undefined ? parseInt(match[4], 10) : (isEnd ? 23 : 0)
  const min = match[5] !== undefined ? parseInt(match[5], 10) : (isEnd ? 59 : 0)
  return new Date(year, month, day, hour, min, isEnd ? 59 : 0)
}

function parseBrDateTime(str: string, isEnd = false): Date | null {
  if (!str?.trim()) return null
  const clean = str.trim()
  const brMatch = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{1,2}))?$/)
  if (brMatch) return parseBrDateTimeParts(brMatch, isEnd)
  const iso = new Date(clean)
  return isNaN(iso.getTime()) ? null : iso
}

function getPeriodDates(period: string): { start: string; end: string } {
  const now = new Date()
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59)
  const monthsMap: Record<string, number> = { "1M": 1, "3M": 3, "6M": 6, "1A": 12 }
  let start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0)

  if (period === "7D") {
    start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
    start.setHours(0, 0, 0, 0)
  } else if (monthsMap[period]) {
    start = new Date(now.getFullYear(), now.getMonth() - monthsMap[period], now.getDate(), 0, 0, 0)
  }
  return { start: formatDateTimeBr(start), end: formatDateTimeBr(end) }
}

interface SaleFilters {
  cliente: string
  usuario: string
  dispositivo: string
  mesa: string
  situacao: NegotiationSituation
  startDate: string
  endDate: string
}

function isSaleCanceled(sale: Sale): boolean {
  const st = (sale.status || "").toUpperCase()
  return st === "CANCELLED" || st === "CANCELED" || st === "CANCELADA"
}

function hasLinkedFiscalNote(sale: Sale, linkedSaleIds: Set<string>): boolean {
  if (linkedSaleIds.has(sale.id)) return true
  return Boolean(sale.nfce_number || sale.nfe_number || sale.fiscal_note_id)
}

function matchSituationFilter(
  sale: Sale,
  situacao: NegotiationSituation,
  linkedSaleIds: Set<string>
): boolean {
  if (situacao === "qualquer") return true
  const canceled = isSaleCanceled(sale)
  if (situacao === "ativa") return !canceled
  if (situacao === "cancelada") return canceled
  return !canceled && !hasLinkedFiscalNote(sale, linkedSaleIds)
}

function matchDateFilter(createdAt?: string, startObj?: Date | null, endObj?: Date | null): boolean {
  if (!createdAt) return true
  const saleTime = new Date(createdAt).getTime()
  if (startObj && saleTime < startObj.getTime()) return false
  if (endObj && saleTime > endObj.getTime()) return false
  return true
}

function matchCustomerFilter(customerName?: string, clientTerm?: string): boolean {
  if (!clientTerm) return true
  const lowerCust = normalizeText(customerName)
  if (!lowerCust || lowerCust === "nao selecionado" || lowerCust === "venda avulsa") return false
  return lowerCust.includes(clientTerm)
}

function matchFieldIncludes(rawVal?: string | number, term?: string): boolean {
  if (!term) return true
  return normalizeText(String(rawVal || "")).includes(term)
}

function matchSaleFilter(
  sale: Sale,
  filters: SaleFilters,
  bounds: { startObj: Date | null; endObj: Date | null; linkedSaleIds: Set<string> }
): boolean {
  if (!matchDateFilter(sale.created_at, bounds.startObj, bounds.endObj)) return false
  if (!matchSituationFilter(sale, filters.situacao, bounds.linkedSaleIds)) return false
  if (!matchCustomerFilter(sale.customer_name, filters.cliente)) return false
  if (!matchFieldIncludes(sale.user_name, filters.usuario)) return false
  if (!matchFieldIncludes(sale.device, filters.dispositivo)) return false
  return matchFieldIncludes(sale.table_number, filters.mesa)
}

function resolveDeliveryPaymentMethod(o: DeliveryOrder): string {
  if (o.payment_method) return o.payment_method
  return o.payment_moment === "advance" ? "Pagamento Antecipado" : "Cobrança na Entrega"
}

function mapDeliveryToSale(o: DeliveryOrder): Sale {
  const status = o.status === "canceled" ? "CANCELLED" : "COMPLETED"
  return {
    id: `delivery-${o.id}`,
    company_id: o.company_id,
    tenant_id: o.tenant_id,
    customer_name: o.client_name || "Cliente Delivery",
    total: o.total || 0,
    subtotal: o.subtotal ?? o.total ?? 0,
    discount: o.discount ?? 0,
    payment_method: resolveDeliveryPaymentMethod(o),
    status,
    created_at: o.created_at || new Date().toISOString(),
    items: (o.items || []) as unknown as Sale["items"],
  }
}

function useCombinedSales(dbSales?: Sale[], dbDeliveryOrders?: DeliveryOrder[]): Sale[] {
  return React.useMemo(() => {
    const list: Sale[] = [...(dbSales || [])]
    ;(dbDeliveryOrders || []).forEach((o) => {
      const shouldInclude =
        o.status === "canceled" || o.payment_moment === "advance" || o.status === "delivered"
      if (shouldInclude) {
        list.push(mapDeliveryToSale(o))
      }
    })
    return list
  }, [dbSales, dbDeliveryOrders])
}

function useFilteredSales(salesList: Sale[], filters: SaleFilters, linkedSaleIds: Set<string>) {
  return React.useMemo(() => {
    if (!salesList || salesList.length === 0) return []
    const startObj = parseBrDateTime(filters.startDate, false)
    const endObj = parseBrDateTime(filters.endDate, true)
    const normalizedFilters: SaleFilters = {
      cliente: normalizeText(filters.cliente),
      usuario: normalizeText(filters.usuario),
      dispositivo: normalizeText(filters.dispositivo),
      mesa: normalizeText(filters.mesa),
      situacao: filters.situacao,
      startDate: filters.startDate,
      endDate: filters.endDate,
    }

    return salesList
      .filter((s: Sale) => matchSaleFilter(s, normalizedFilters, { startObj, endObj, linkedSaleIds }))
      .sort((a: Sale, b: Sale) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
  }, [salesList, filters, linkedSaleIds])
}

function SituationFilterSelector({
  value,
  onChange,
}: {
  value: NegotiationSituation
  onChange: (val: NegotiationSituation) => void
}) {
  const s = UI_STRINGS.negotiations
  const options: Array<{ id: NegotiationSituation; label: string }> = [
    { id: "ativa", label: s.situationActive },
    { id: "cancelada", label: s.situationCanceled },
    { id: "nota_nao_vinculada", label: s.situationUnlinkedNote },
    { id: "qualquer", label: s.situationAny },
  ]

  return (
    <Stack gap={2.5} w="full">
      <Font variant="auxiliary" color="muted" text={s.situationFilterLabel} />
      <Stack direction="row" wrap gap={2.5} w="full">
        {options.map((opt) => {
          const isSelected = value === opt.id
          return (
            <Button
              key={opt.id}
              variant={isSelected ? "primary-pill-xs" : "outline-pill-xs"}
              icon={isSelected ? Check : undefined}
              label={opt.label}
              onClick={() => onChange(opt.id)}
              type="button"
            />
          )
        })}
      </Stack>
    </Stack>
  )
}

interface FilterSelectorFieldProps {
  label: string
  value: string
  onOpen: () => void
  onClear: () => void
}

function FilterSelectorField({ label, value, onOpen, onClear }: FilterSelectorFieldProps) {
  const s = UI_STRINGS.negotiations
  return (
    <Input
      readOnly
      label={label}
      placeholder={s.selectFilterPlaceholder}
      value={value}
      onClick={onOpen}
      iconRight={value ? X : ChevronRight}
      onIconRightClick={() => {
        if (value) onClear()
        else onOpen()
      }}
    />
  )
}

function NegotiationFilterInputs({
  f,
  onOpenPicker,
}: {
  f: ReturnType<typeof useNegotiationFilterState>
  onOpenPicker: (target: FilterPickerTarget) => void
}) {
  const s = UI_STRINGS.negotiations
  return (
    <>
      <SituationFilterSelector value={f.situacao} onChange={f.handleSituacaoChange} />
      <FilterSelectorField
        label={UI_STRINGS.reports.clientLabel}
        value={f.cliente}
        onOpen={() => onOpenPicker("cliente")}
        onClear={() => f.handleSelectField("cliente", "")}
      />
      <FilterSelectorField
        label={UI_STRINGS.reports.userLabel}
        value={f.usuario}
        onOpen={() => onOpenPicker("usuario")}
        onClear={() => f.handleSelectField("usuario", "")}
      />
      <FilterSelectorField
        label={UI_STRINGS.reports.deviceLabel}
        value={f.dispositivo}
        onOpen={() => onOpenPicker("dispositivo")}
        onClear={() => f.handleSelectField("dispositivo", "")}
      />
      <FilterSelectorField
        label={s.tabFilterLabel}
        value={f.mesa}
        onOpen={() => onOpenPicker("comanda")}
        onClear={() => f.handleSelectField("comanda", "")}
      />
    </>
  )
}

function NegotiationPickerFullScreen({
  options,
  selectedValue,
  onSelect,
}: {
  options: PickerOptionItem[]
  selectedValue: string
  onSelect: (value: string) => void
}) {
  const s = UI_STRINGS.negotiations
  const [query, setQuery] = React.useState("")

  const filtered = React.useMemo(() => {
    const q = normalizeText(query)
    if (!q) return options
    return options.filter(
      (opt) => normalizeText(opt.value).includes(q) || normalizeText(opt.subtitle).includes(q)
    )
  }, [options, query])

  return (
    <Stack direction="col" gap={5} w="full" flex="1" minH="0" h="full" overflow="hidden">
      <Box bg="bg-surface" padding={2.5} radius="default" w="full" shrink="0">
        <Input
          icon={Search}
          placeholder={s.pickerSearchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          iconRight={query ? X : undefined}
          onIconRightClick={() => setQuery("")}
        />
      </Box>

      <Box
        flex="1"
        w="full"
        bg="bg-surface"
        padding={5}
        radius="default"
        overflowY="auto"
        minH="0"
      >
        {filtered.length === 0 ? (
          <EmptyState icon={Search} title={s.pickerEmptyTitle} subtitle={s.pickerEmptySubtitle} />
        ) : (
          <Stack gap={2.5} w="full">
            {filtered.map((opt) => {
              const isSelected = normalizeText(opt.value) === normalizeText(selectedValue)
              return (
                <Box
                  key={opt.value}
                  padding={2.5}
                  radius="default"
                  border
                  borderColor={isSelected ? "border-brand-primary" : "border-border"}
                  bg={isSelected ? "bg-brand-primary/10" : "bg-surface"}
                  hoverBg="primary/10"
                  cursor="pointer"
                  onClick={() => onSelect(opt.value)}
                  w="full"
                >
                  <Stack direction="row" align="center" justify="between" gap={2.5} w="full">
                    <Stack gap={0} flex="1" minW="0">
                      <Font variant="body-sm-semibold" text={opt.value} truncate />
                      {opt.subtitle && (
                        <Font variant="auxiliary" color="muted" text={opt.subtitle} truncate />
                      )}
                    </Stack>
                    {isSelected ? (
                      <Icon icon={Check} size={16} color="primary" />
                    ) : (
                      <Icon icon={ChevronRight} size={16} color="muted" />
                    )}
                  </Stack>
                </Box>
              )
            })}
          </Stack>
        )}
      </Box>
    </Stack>
  )
}

function SaleListItemRow({
  sale,
  onSelect,
  onCopyItems,
}: {
  sale: Sale
  onSelect: () => void
  onCopyItems: () => void
}) {
  const s = UI_STRINGS.negotiations
  const saleTitle = `${s.negotiationNumberPrefix} ${getSaleCode(sale)}`
  const canceled = isSaleCanceled(sale)

  return (
    <Box
      w="full"
      padding={2.5}
      hoverBg="primary/10"
      radius="default"
      cursor="pointer"
      border
      borderColor="border-border"
      onClick={onSelect}
    >
      <Stack gap={2.5} w="full">
        <Stack direction="row" justify="between" align="start" w="full" gap={2.5}>
          <Stack gap={1} flex="1" minW="0">
            <Stack direction="row" align="center" gap={2.5}>
              <Font variant="body-sm-semibold" text={saleTitle} />
              {canceled && <Badge variant="danger" label={s.statusCanceledBadge} />}
            </Stack>
            <Stack direction="row" align="center" gap={1}>
              <Icon icon={Calendar} size={12} color="muted" />
              <Font variant="auxiliary" color="muted" text={formatDate(sale.created_at)} />
            </Stack>
            {sale.customer_name && sale.customer_name !== "Nao selecionado" && (
              <Stack direction="row" align="center" gap={1}>
                <Icon icon={UserIcon} size={12} color="muted" />
                <Font variant="auxiliary" color="muted" text={sale.customer_name} />
              </Stack>
            )}
            <Stack direction="row" align="center" gap={1}>
              <Icon icon={DollarSign} size={12} color="muted" />
              <Font
                variant="auxiliary"
                color="muted"
                text={`${sale.payment_method || UI_STRINGS.pdv.checkout.moneyMobileOption} ${formatPrice(sale.total)}`}
              />
            </Stack>
          </Stack>
          <Stack align="end" gap={0}>
            <Font variant="body-bold" color="primary" text={formatPrice(sale.total)} />
            <Font variant="auxiliary" color="muted" text={`${s.saleLabel} ${formatPrice(sale.total)}`} />
          </Stack>
        </Stack>

        <Box h="h-[1px]" w="full" bg="bg-border" />

        <Stack direction="row" justify="end" align="center" gap={2.5} w="full">
          <Button
            variant="primary-soft-pill-xs"
            icon={Copy}
            label={s.copyItemsAction}
            onClick={(e) => {
              e.stopPropagation()
              onCopyItems()
            }}
          />
          <Button
            variant="outline-pill-xs"
            icon={Eye}
            label={s.viewDetailsAction}
            onClick={(e) => {
              e.stopPropagation()
              onSelect()
            }}
          />
        </Stack>
      </Stack>
    </Box>
  )
}

function NegotiationsListView({
  filteredSales,
  totalAmount,
  onSelectSale,
  onCopySaleItems,
  onOpenExport,
}: {
  filteredSales: Sale[]
  totalAmount: number
  onSelectSale: (s: Sale) => void
  onCopySaleItems: (s: Sale) => void
  onOpenExport: () => void
}) {
  const s = UI_STRINGS.negotiations
  return (
    <Stack direction="col" gap={2.5} flex="1" w="full" h="full" minH="0">
      <Box flex="1" w="full" h="full" bg="bg-surface" padding={5} radius="default" direction="col" justify="start" minH="0" overflow="hidden">
        {filteredSales.length === 0 ? (
          <Box w="full" h="full" direction="col" align="center" justify="center">
            <EmptyState icon={FileText} title={s.emptyTitle} subtitle={s.emptySubtitle} />
          </Box>
        ) : (
          <Stack gap={2.5} w="full" overflow="auto" flex="1" minH="0">
            {filteredSales.map((sale: Sale) => (
              <SaleListItemRow
                key={sale.id}
                sale={sale}
                onSelect={() => onSelectSale(sale)}
                onCopyItems={() => onCopySaleItems(sale)}
              />
            ))}
          </Stack>
        )}
      </Box>

      <Box w="full" bg="bg-surface" padding={5} radius="default">
        <Stack direction="row" justify="between" align="center" w="full">
          <Stack gap={1}>
            <Font variant="auxiliary" color="muted" text={s.salesQuantityLabel} />
            <Font variant="h3" text={String(filteredSales.length)} />
          </Stack>
          <Stack direction="row" align="center" gap={5}>
            <Stack align="end" gap={1}>
              <Font variant="auxiliary" color="muted" text={s.totalAmountLabel} />
              <Font variant="h3" color="primary" text={formatPrice(totalAmount)} />
            </Stack>
            <Button variant="primary-pill-icon" icon={FileSpreadsheet} title={s.exportSalesModalTitle} onClick={onOpenExport} />
          </Stack>
        </Stack>
      </Box>
    </Stack>
  )
}

function buildDuplicatedCartItems(sale: Sale, productMap: Map<string, Product>): CartItemType[] {
  const saleItems = parseSaleItems(sale.items)
  return saleItems
    .map((item: RawSaleItem) => {
      const disp = resolveSaleItemDisplay(item, productMap)
      const itemProductId = item.product_id || item.productId || item.id || disp.name
      return {
        id: itemProductId,
        name: disp.name,
        unitPrice: disp.unitPrice,
        quantity: disp.qty,
        unit: disp.unit,
        image: disp.image,
        category: item.category || productMap.get(itemProductId)?.category,
        itemDiscount: item.itemDiscount ?? item.item_discount,
        observation: item.observation,
        complements: item.complements,
      } as CartItemType
    })
    .filter((i: CartItemType) => Boolean(i.name))
}

function exportSalesCsv(filteredSales: Sale[]) {
  const headers = ["Venda", "Data", "Cliente", "Forma de Pagamento", "Total (R$)"]
  const rows = filteredSales.map((sale: Sale) => {
    const code = getSaleCode(sale)
    const date = formatDate(sale.created_at)
    const client = sale.customer_name && sale.customer_name !== "Nao selecionado" ? sale.customer_name : "-"
    const payment = sale.payment_method || "Dinheiro"
    const total = (sale.total || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    return [code, date, `"${client.replace(/"/g, '""')}"`, payment, total].join(";")
  })
  const csvContent = `\uFEFF${[headers.join(";"), ...rows].join("\n")}`
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
  const link = document.createElement("a")
  link.href = URL.createObjectURL(blob)
  link.download = `Vendas_${Date.now()}.csv`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

interface ExportSalesPdfOptions {
  filteredSales: Sale[]
  totalAmount: number
  startDate: string
  endDate: string
  reportTitle: string
  companyData?: unknown
}

function exportSalesPdf(opts: ExportSalesPdfOptions) {
  const { filteredSales, totalAmount, startDate, endDate, reportTitle, companyData } = opts
  const salesData = {
    title: reportTitle,
    periodText: `${startDate} até ${endDate}`,
    statusText: "Ativa",
    typeText: "Qualquer",
    items: filteredSales.map((sale: Sale) => ({
      code: getSaleCode(sale),
      date: formatDate(sale.created_at),
      client: sale.customer_name && sale.customer_name !== "Nao selecionado" ? sale.customer_name : "",
      total: sale.total || 0,
    })),
    totalAmount,
  }
  generateSalesReportPdf(salesData, companyData as Parameters<typeof generateSalesReportPdf>[1]).then(({ blob }) => {
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `Relatorio_${reportTitle.replace(/\s+/g, "_")}_${Date.now()}.pdf`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  })
}

function buildSaleReceiptPayload(sale: Sale, productMap: Map<string, Product>) {
  const saleCode = getSaleCode(sale)
  const parsedItems = parseSaleItems(sale.items)
  return {
    id: sale.id,
    saleCode,
    total: sale.total,
    subtotal: sale.subtotal || sale.total,
    discount: sale.discount || 0,
    payment_method: sale.payment_method,
    customer_name: sale.customer_name,
    created_at: sale.created_at,
    items: parsedItems.map((item: RawSaleItem) => {
      const disp = resolveSaleItemDisplay(item, productMap)
      return {
        product_name: disp.name,
        quantity: disp.qty,
        unit_price: disp.unitPrice,
        total_price: disp.totalPrice,
      }
    }),
  }
}

async function uploadPdfReceipt(base64: string, fileName: string, tenantId: string): Promise<string | null> {
  try {
    const response = await fetch("/api/upload-receipt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pdfBase64: base64, fileName, tenantId }),
    })
    if (!response.ok) return null
    const res = (await response.json()) as { publicUrl?: string }
    return res.publicUrl || null
  } catch {
    return null
  }
}

function useSaleReceiptPdfManager(
  tenantId: string,
  dbCompany: unknown,
  productMap: Map<string, Product>,
  setSelectedSale: React.Dispatch<React.SetStateAction<Sale | null>>
) {
  const generatePdf = async (sale: Sale): Promise<string | null> => {
    try {
      const saleReceiptData = buildSaleReceiptPayload(sale, productMap)
      const { base64, blob } = await generateSaleReceiptPdf(saleReceiptData, dbCompany || undefined)
      const fileName = `Negociacao_${sanitizeSaleFileName(saleReceiptData.saleCode)}_${sanitizeSaleFileName(sale.id)}.pdf`
      const uploadedUrl = await uploadPdfReceipt(base64, fileName, tenantId)
      if (uploadedUrl) {
        await dal.sales.update({ ...sale, pdf_url: uploadedUrl })
        setSelectedSale((prev) => (prev && prev.id === sale.id ? { ...prev, pdf_url: uploadedUrl } : prev))
        return uploadedUrl
      }
      return URL.createObjectURL(blob)
    } catch {
      return null
    }
  }

  const printSale = async (sale: Sale | null) => {
    if (!sale) return
    if (sale.pdf_url) {
      window.open(sale.pdf_url, "_blank", "noopener,noreferrer")
      return
    }
    const url = await generatePdf(sale)
    if (url) window.open(url, "_blank", "noopener,noreferrer")
  }

  return { generatePdf, printSale }
}

function useNegotiationFilterState(initialClientFilter?: string) {
  const initialPeriodDates = React.useMemo(() => getPeriodDates("Hoje"), [])
  const [period, setPeriod] = React.useState("Hoje")
  const [startDate, setStartDate] = React.useState(initialPeriodDates.start)
  const [endDate, setEndDate] = React.useState(initialPeriodDates.end)
  const [cliente, setCliente] = React.useState(initialClientFilter || "")
  const [usuario, setUsuario] = React.useState("")
  const [dispositivo, setDispositivo] = React.useState("")
  const [mesa, setMesa] = React.useState("")
  const [situacao, setSituacao] = React.useState<NegotiationSituation>("qualquer")
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = React.useState(false)

  const [appliedFilters, setAppliedFilters] = React.useState<SaleFilters>({
    cliente: initialClientFilter || "",
    usuario: "",
    dispositivo: "",
    mesa: "",
    situacao: "qualquer",
    startDate: initialPeriodDates.start,
    endDate: initialPeriodDates.end,
  })

  const handlePeriodChange = (newPeriod: string) => {
    setPeriod(newPeriod)
    const { start, end } = getPeriodDates(newPeriod)
    setStartDate(start)
    setEndDate(end)
  }

  const handleSituacaoChange = (val: NegotiationSituation) => {
    setSituacao(val)
    setAppliedFilters((prev) => ({ ...prev, situacao: val }))
  }

  const handleSelectField = (field: "cliente" | "usuario" | "dispositivo" | "comanda", value: string) => {
    if (field === "cliente") {
      setCliente(value)
      setAppliedFilters((prev) => ({ ...prev, cliente: value }))
    } else if (field === "usuario") {
      setUsuario(value)
      setAppliedFilters((prev) => ({ ...prev, usuario: value }))
    } else if (field === "dispositivo") {
      setDispositivo(value)
      setAppliedFilters((prev) => ({ ...prev, dispositivo: value }))
    } else {
      setMesa(value)
      setAppliedFilters((prev) => ({ ...prev, mesa: value }))
    }
  }

  const handleApplyFilters = () => {
    setAppliedFilters({
      cliente,
      usuario,
      dispositivo,
      mesa,
      situacao,
      startDate,
      endDate,
    })
  }

  return {
    period,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    cliente,
    setCliente,
    usuario,
    setUsuario,
    dispositivo,
    setDispositivo,
    mesa,
    setMesa,
    situacao,
    handleSituacaoChange,
    handleSelectField,
    isFilterDrawerOpen,
    setIsFilterDrawerOpen,
    appliedFilters,
    handlePeriodChange,
    handleApplyFilters,
  }
}

interface NegSupervisorOptions {
  restrictions: ReturnType<typeof useTenantRestrictions>
  isSupervisorOrAdmin: boolean
  printSale: (s: Sale | null) => void
  selectedSale: Sale | null
  setIsDeleteConfirmOpen: (v: boolean) => void
}

function useNegotiationsSupervisorActions(opts: NegSupervisorOptions) {
  const { restrictions, isSupervisorOrAdmin, printSale, selectedSale, setIsDeleteConfirmOpen } = opts
  const [isSupervisorAuthOpen, setIsSupervisorAuthOpen] = React.useState(false)
  const [pendingSupervisorAction, setPendingSupervisorAction] = React.useState<{ action: () => void; title: string } | null>(null)

  const handlePrintRequest = () => {
    if (!restrictions.reimpressao && !isSupervisorOrAdmin) {
      setPendingSupervisorAction({ action: () => printSale(selectedSale), title: "Reimpressão de ticket" })
      setIsSupervisorAuthOpen(true)
      return
    }
    printSale(selectedSale)
  }

  const handleDeleteRequest = () => {
    if (restrictions.cancelamento && !isSupervisorOrAdmin) {
      setPendingSupervisorAction({ action: () => setIsDeleteConfirmOpen(true), title: "Exclusão de negociação" })
      setIsSupervisorAuthOpen(true)
      return
    }
    setIsDeleteConfirmOpen(true)
  }

  const handleAuthorized = () => {
    if (pendingSupervisorAction) pendingSupervisorAction.action()
    setIsSupervisorAuthOpen(false)
    setPendingSupervisorAction(null)
  }

  const handleCloseSupervisor = () => {
    setIsSupervisorAuthOpen(false)
    setPendingSupervisorAction(null)
  }

  return {
    isSupervisorAuthOpen,
    pendingSupervisorAction,
    handlePrintRequest,
    handleDeleteRequest,
    handleAuthorized,
    handleCloseSupervisor,
  }
}

function useNegotiationQueries(tenantId: string) {
  const dbSales = useSales(tenantId)
  const dbDeliveryOrders = useDeliveryOrders(tenantId)
  const dbProducts = useProducts(tenantId)
  const dbCustomers = useCustomers(tenantId)
  const dbUsers = useOperators(tenantId)
  const dbTabs = useTabs(tenantId)
  const dbTables = useTables(tenantId)
  const dbCompany = useLiveQuery(async () => (tenantId ? await db.companies.get(tenantId) : null), [tenantId])
  const dbContingencyNotes = useLiveQuery(async () => db.contingency_notes.toArray(), [])

  const productMap = React.useMemo(() => {
    const map = new Map<string, Product>()
    if (dbProducts?.length) {
      dbProducts.forEach((p: Product) => {
        if (p.id) map.set(p.id, p)
        if (p.name) map.set(p.name.toLowerCase().trim(), p)
      })
    }
    return map
  }, [dbProducts])

  const linkedSaleIds = React.useMemo(() => {
    const set = new Set<string>()
    ;(dbContingencyNotes || []).forEach((note: ContingencyNote) => {
      if (note.sale_id) set.add(note.sale_id)
    })
    return set
  }, [dbContingencyNotes])

  return {
    dbSales,
    dbDeliveryOrders,
    dbCustomers,
    dbUsers,
    dbTabs,
    dbTables,
    dbCompany,
    productMap,
    linkedSaleIds,
  }
}

function usePickerOptionsData(opts: {
  allSales: Sale[]
  dbCustomers?: DalCustomer[]
  dbUsers?: DalUser[]
  dbTabs?: DalTab[]
  dbTables?: DalTable[]
  currentUserName?: string
}) {
  const { allSales, dbCustomers, dbUsers, dbTabs, dbTables, currentUserName } = opts
  const s = UI_STRINGS.negotiations

  const clientOptions = React.useMemo<PickerOptionItem[]>(() => {
    const map = new Map<string, PickerOptionItem>()
    ;(dbCustomers || []).forEach((c) => {
      if (c.name) map.set(normalizeText(c.name), { value: c.name, subtitle: c.document || c.phone || undefined })
    })
    allSales.forEach((sale) => {
      const cname = sale.customer_name?.trim()
      if (cname && cname !== "Nao selecionado" && cname !== "Venda Avulsa" && !map.has(normalizeText(cname))) {
        map.set(normalizeText(cname), { value: cname })
      }
    })
    return Array.from(map.values())
  }, [dbCustomers, allSales])

  const userOptions = React.useMemo<PickerOptionItem[]>(() => {
    const map = new Map<string, PickerOptionItem>()
    ;(dbUsers || []).forEach((u) => {
      if (u.name) map.set(normalizeText(u.name), { value: u.name, subtitle: u.email || u.role })
    })
    if (currentUserName && !map.has(normalizeText(currentUserName))) {
      map.set(normalizeText(currentUserName), { value: currentUserName })
    }
    allSales.forEach((sale) => {
      const uname = sale.user_name?.trim()
      if (uname && !map.has(normalizeText(uname))) map.set(normalizeText(uname), { value: uname })
    })
    return Array.from(map.values())
  }, [dbUsers, currentUserName, allSales])

  const deviceOptions = React.useMemo<PickerOptionItem[]>(() => {
    const map = new Map<string, PickerOptionItem>()
    if (typeof window !== "undefined") {
      const storedDevice = localStorage.getItem("navelo_device_name") || localStorage.getItem("pdv_device_name")
      if (storedDevice?.trim()) {
        map.set(normalizeText(storedDevice), { value: storedDevice.trim() })
      }
    }
    allSales.forEach((sale) => {
      const dname = sale.device?.trim()
      if (dname && !map.has(normalizeText(dname))) map.set(normalizeText(dname), { value: dname })
    })
    if (map.size === 0) {
      map.set(normalizeText(s.defaultDeviceMain), { value: s.defaultDeviceMain })
    }
    return Array.from(map.values())
  }, [allSales, s.defaultDeviceMain])

  const comandaOptions = React.useMemo<PickerOptionItem[]>(() => {
    const map = new Map<string, PickerOptionItem>()
    ;(dbTabs || []).forEach((t) => {
      const label = t.label || t.customer_name || (t.code ? `#${t.code}` : "")
      if (label) map.set(normalizeText(label), { value: label, subtitle: t.code ? `#${t.code}` : undefined })
    })
    ;(dbTables || []).forEach((tb) => {
      const label = tb.name || String(tb.number)
      if (label && !map.has(normalizeText(label))) map.set(normalizeText(label), { value: label })
    })
    allSales.forEach((sale) => {
      const tnum = sale.table_number ? String(sale.table_number).trim() : ""
      if (tnum && !map.has(normalizeText(tnum))) map.set(normalizeText(tnum), { value: tnum })
    })
    return Array.from(map.values())
  }, [dbTabs, dbTables, allSales])

  return { clientOptions, userOptions, deviceOptions, comandaOptions }
}

function resolvePickerTitle(activePicker: FilterPickerTarget): string {
  const s = UI_STRINGS.negotiations
  if (activePicker === "cliente") return s.selectClientScreenTitle
  if (activePicker === "usuario") return s.selectUserScreenTitle
  if (activePicker === "dispositivo") return s.selectDeviceScreenTitle
  if (activePicker === "comanda") return s.selectTabScreenTitle
  return s.title
}

function useNegotiationsHeaderSync({
  title,
  sTitle,
  activePicker,
  onClosePicker,
  onBack,
  onOpenFilterDrawer,
  setCustomBack,
  setCustomTitle,
  setCustomActions,
}: {
  title?: string
  sTitle: string
  activePicker: FilterPickerTarget
  onClosePicker: () => void
  onBack?: () => void
  onOpenFilterDrawer: () => void
  setCustomBack?: (cb: (() => void) | null) => void
  setCustomTitle?: (title: string | null) => void
  setCustomActions?: (actions: React.ReactNode | null) => void
}) {
  const onBackRef = React.useRef(onBack)
  const onClosePickerRef = React.useRef(onClosePicker)
  const onFilterDrawerRef = React.useRef(onOpenFilterDrawer)

  React.useEffect(() => {
    onBackRef.current = onBack
    onClosePickerRef.current = onClosePicker
    onFilterDrawerRef.current = onOpenFilterDrawer
  })

  React.useEffect(() => {
    if (activePicker !== "none") {
      setCustomTitle?.(resolvePickerTitle(activePicker))
      setCustomBack?.(() => () => onClosePickerRef.current())
      setCustomActions?.(null)
      return () => {
        setCustomTitle?.(null)
        setCustomBack?.(null)
        setCustomActions?.(null)
      }
    }

    setCustomTitle?.(title || sTitle)
    setCustomBack?.(() => () => onBackRef.current?.())
    setCustomActions?.(
      <Box display="block md:hidden">
        <Button variant="primary-pill-icon" icon={Filter} onClick={() => onFilterDrawerRef.current()} />
      </Box>
    )
    return () => {
      setCustomTitle?.(null)
      setCustomBack?.(null)
      setCustomActions?.(null)
    }
  }, [setCustomBack, setCustomTitle, setCustomActions, title, sTitle, activePicker])
}

function useNegotiationsStateBundle(initialClientFilter?: string) {
  const f = useNegotiationFilterState(initialClientFilter)
  const [selectedSale, setSelectedSale] = React.useState<Sale | null>(null)
  const [activePicker, setActivePicker] = React.useState<FilterPickerTarget>("none")
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = React.useState(false)
  const [isShareModalOpen, setIsShareModalOpen] = React.useState(false)
  const [isLinkModalOpen, setIsLinkModalOpen] = React.useState(false)
  const [linkModalUrl, setLinkModalUrl] = React.useState("")
  const [isExportModalOpen, setIsExportModalOpen] = React.useState(false)

  return {
    f,
    selectedSale,
    setSelectedSale,
    activePicker,
    setActivePicker,
    isDeleteConfirmOpen,
    setIsDeleteConfirmOpen,
    isShareModalOpen,
    setIsShareModalOpen,
    isLinkModalOpen,
    setIsLinkModalOpen,
    linkModalUrl,
    setLinkModalUrl,
    isExportModalOpen,
    setIsExportModalOpen,
  }
}

function isUserSupervisorOrAdmin(role?: string) {
  if (!role) return false
  const r = role.toUpperCase()
  return r.includes("ADMIN") || r.includes("SUPERVISOR") || r.includes("GERENTE")
}

function NegotiationsMainLayout({
  filteredSales,
  totalFilteredSales,
  f,
  selectedSale,
  setSelectedSale,
  onOpenPicker,
  setIsShareModalOpen,
  setIsExportModalOpen,
  productMap,
  onCopySaleItems,
  handleDuplicateSelected,
  sup,
}: {
  filteredSales: Sale[]
  totalFilteredSales: number
  f: ReturnType<typeof useNegotiationFilterState>
  selectedSale: Sale | null
  setSelectedSale: (s: Sale | null) => void
  onOpenPicker: (target: FilterPickerTarget) => void
  setIsShareModalOpen: (v: boolean) => void
  setIsExportModalOpen: (v: boolean) => void
  productMap: Map<string, Product>
  onCopySaleItems: (s: Sale) => void
  handleDuplicateSelected: () => void
  sup: ReturnType<typeof useNegotiationsSupervisorActions>
}) {
  return (
    <Stack direction="col" gap={5} w="full" flex="1" minH="0" h="full" overflow="hidden">
      <Stack direction="col" mobileDirection="row" gap={5} w="full" align="stretch" flex="1" minH="0" h="full" overflow="hidden">
        <NegotiationsListView
          filteredSales={filteredSales}
          totalAmount={totalFilteredSales}
          onSelectSale={(sale: Sale) => setSelectedSale(sale)}
          onCopySaleItems={onCopySaleItems}
          onOpenExport={() => setIsExportModalOpen(true)}
        />
        <Box display="hidden md:flex" direction="col" h="full" minH="0" shrink="0">
          <FilterPanel
            title={UI_STRINGS.common.filter}
            selectedPeriod={f.period}
            onPeriodChange={f.handlePeriodChange}
            startDate={f.startDate}
            onStartDateChange={f.setStartDate}
            endDate={f.endDate}
            onEndDateChange={f.setEndDate}
            onFilter={f.handleApplyFilters}
          >
            <NegotiationFilterInputs f={f} onOpenPicker={onOpenPicker} />
          </FilterPanel>
        </Box>
        <Modal
          isOpen={f.isFilterDrawerOpen}
          onClose={() => f.setIsFilterDrawerOpen(false)}
          title={UI_STRINGS.common.filter}
          variant="sidebar"
        >
          <FilterPanel
            hideTitle
            borderless
            selectedPeriod={f.period}
            onPeriodChange={f.handlePeriodChange}
            startDate={f.startDate}
            onStartDateChange={f.setStartDate}
            endDate={f.endDate}
            onEndDateChange={f.setEndDate}
            onFilter={() => {
              f.handleApplyFilters()
              f.setIsFilterDrawerOpen(false)
            }}
          >
            <NegotiationFilterInputs f={f} onOpenPicker={onOpenPicker} />
          </FilterPanel>
        </Modal>
        <SaleDetailModal
          selectedSale={selectedSale}
          onClose={() => setSelectedSale(null)}
          productMap={productMap}
          onDuplicate={handleDuplicateSelected}
          onDeleteRequest={sup.handleDeleteRequest}
          onShareRequest={() => setIsShareModalOpen(true)}
          onPrintRequest={sup.handlePrintRequest}
        />
      </Stack>
    </Stack>
  )
}

function useNegotiationsModalsActions({
  selectedSale,
  generatePdf,
  filteredSales,
  totalFilteredSales,
  appliedFilters,
  reportTitle,
  dbCompany,
}: {
  selectedSale: Sale | null
  generatePdf: (s: Sale) => Promise<string | null>
  filteredSales: Sale[]
  totalFilteredSales: number
  appliedFilters: { startDate: string; endDate: string }
  reportTitle: string
  dbCompany: unknown
}) {
  const handleGeneratePdf = React.useCallback(
    () => (selectedSale ? generatePdf(selectedSale) : Promise.resolve(null)),
    [selectedSale, generatePdf]
  )
  const handleExportPdf = React.useCallback(() => {
    exportSalesPdf({
      filteredSales,
      totalAmount: totalFilteredSales,
      startDate: appliedFilters.startDate,
      endDate: appliedFilters.endDate,
      reportTitle,
      companyData: dbCompany,
    })
  }, [filteredSales, totalFilteredSales, appliedFilters, reportTitle, dbCompany])
  const handleExportCsv = React.useCallback(() => {
    exportSalesCsv(filteredSales)
  }, [filteredSales])

  return { handleGeneratePdf, handleExportPdf, handleExportCsv }
}

function NegotiationsModalsBundle({
  state,
  tenantId,
  tenantCtx,
  actions,
  sup,
}: {
  state: ReturnType<typeof useNegotiationsStateBundle>
  tenantId: string
  tenantCtx?: ReturnType<typeof useTenant>
  actions: ReturnType<typeof useNegotiationsModalsActions>
  sup: ReturnType<typeof useNegotiationsSupervisorActions>
}) {
  const {
    selectedSale,
    setSelectedSale,
    isDeleteConfirmOpen,
    setIsDeleteConfirmOpen,
    isShareModalOpen,
    setIsShareModalOpen,
    isLinkModalOpen,
    setIsLinkModalOpen,
    linkModalUrl,
    setLinkModalUrl,
    isExportModalOpen,
    setIsExportModalOpen,
  } = state
  const opName = tenantCtx?.currentUser?.name || "Operador"
  const actTitle = sup.pendingSupervisorAction?.title || "Reimpressão / Exclusão"

  return (
    <>
      <NegotiationsModalsContainer
        selectedSale={selectedSale}
        setSelectedSale={setSelectedSale}
        isDeleteConfirmOpen={isDeleteConfirmOpen}
        setIsDeleteConfirmOpen={setIsDeleteConfirmOpen}
        isShareModalOpen={isShareModalOpen}
        setIsShareModalOpen={setIsShareModalOpen}
        isLinkModalOpen={isLinkModalOpen}
        setIsLinkModalOpen={setIsLinkModalOpen}
        linkModalUrl={linkModalUrl}
        setLinkModalUrl={setLinkModalUrl}
        isExportModalOpen={isExportModalOpen}
        setIsExportModalOpen={setIsExportModalOpen}
        onGeneratePdf={actions.handleGeneratePdf}
        onExportPdf={actions.handleExportPdf}
        onExportCsv={actions.handleExportCsv}
      />
      <SupervisorAuthModal
        isOpen={sup.isSupervisorAuthOpen}
        onClose={sup.handleCloseSupervisor}
        onAuthorized={sup.handleAuthorized}
        tenantId={tenantId}
        operatorName={opName}
        actionTitle={actTitle}
        resource="Negociações"
      />
    </>
  )
}

export const NegociacoesSection: React.FC<NegociacoesSectionProps> = ({
  title,
  setCustomBack,
  setCustomTitle,
  setCustomActions,
  onBack,
  initialClientFilter,
  onDuplicateToCart,
}) => {
  const tenantCtx = useTenant()
  const tenantId = tenantCtx?.currentTenant?.id || "default"
  const queries = useNegotiationQueries(tenantId)
  const s = UI_STRINGS.negotiations

  const { currentRoute, navigate, goBack } = useAppNavigation()
  const routeSaleId = currentRoute.view === "vendas" && currentRoute.entityId ? currentRoute.entityId : null

  const state = useNegotiationsStateBundle(initialClientFilter)
  const { f, setSelectedSale, activePicker, setActivePicker, setIsShareModalOpen, setIsExportModalOpen } = state

  const allSales = useCombinedSales(queries.dbSales, queries.dbDeliveryOrders)
  const pickerData = usePickerOptionsData({
    allSales,
    dbCustomers: queries.dbCustomers,
    dbUsers: queries.dbUsers,
    dbTabs: queries.dbTabs,
    dbTables: queries.dbTables,
    currentUserName: tenantCtx?.currentUser?.name,
  })

  const selectedSale = React.useMemo(() => {
    if (routeSaleId && allSales.length > 0) {
      return allSales.find((item) => item.id === routeSaleId) || state.selectedSale
    }
    return state.selectedSale
  }, [routeSaleId, allSales, state.selectedSale])

  const handleSetSelectedSale: React.Dispatch<React.SetStateAction<Sale | null>> = React.useCallback(
    (action: React.SetStateAction<Sale | null>) => {
      setSelectedSale((prev) => {
        const next = typeof action === "function" ? action(prev) : action
        if (next && currentRoute.view === "vendas") {
          navigate(`#vendas/${next.id}`)
        } else if (!next && routeSaleId) {
          goBack("#vendas")
        }
        return next
      })
    },
    [navigate, goBack, routeSaleId, currentRoute.view, setSelectedSale]
  )

  const { generatePdf, printSale } = useSaleReceiptPdfManager(
    tenantId,
    queries.dbCompany,
    queries.productMap,
    setSelectedSale
  )

  useNegotiationsHeaderSync({
    title,
    sTitle: s.title,
    activePicker,
    onClosePicker: () => setActivePicker("none"),
    onBack,
    onOpenFilterDrawer: () => f.setIsFilterDrawerOpen(true),
    setCustomBack,
    setCustomTitle,
    setCustomActions,
  })

  const filteredSales = useFilteredSales(allSales, f.appliedFilters, queries.linkedSaleIds)
  const totalFilteredSales = React.useMemo(
    () => filteredSales.reduce((acc: number, sale: Sale) => acc + (sale.total || 0), 0),
    [filteredSales]
  )

  const restrictions = useTenantRestrictions(tenantId)
  const isSupervisorOrAdmin = React.useMemo(
    () => isUserSupervisorOrAdmin(tenantCtx?.currentUser?.role),
    [tenantCtx?.currentUser?.role]
  )

  const sup = useNegotiationsSupervisorActions({
    restrictions,
    isSupervisorOrAdmin,
    printSale,
    selectedSale,
    setIsDeleteConfirmOpen: state.setIsDeleteConfirmOpen,
  })

  const handleCopySaleItems = React.useCallback(
    (sale: Sale) => {
      const items = buildDuplicatedCartItems(sale, queries.productMap)
      if (items.length === 0) return
      if (onDuplicateToCart) {
        onDuplicateToCart(items)
        handleSetSelectedSale(null)
        return
      }
      if (typeof window !== "undefined") {
        sessionStorage.setItem(PENDING_COPIED_CART_STORAGE_KEY, JSON.stringify(items))
      }
      handleSetSelectedSale(null)
      navigate("#caixa")
    },
    [queries.productMap, onDuplicateToCart, handleSetSelectedSale, navigate]
  )

  const handleDuplicateSelected = React.useCallback(() => {
    if (selectedSale) handleCopySaleItems(selectedSale)
  }, [selectedSale, handleCopySaleItems])

  const actions = useNegotiationsModalsActions({
    selectedSale,
    generatePdf,
    filteredSales,
    totalFilteredSales,
    appliedFilters: f.appliedFilters,
    reportTitle: title || s.title,
    dbCompany: queries.dbCompany,
  })

  const handleOpenPicker = (target: FilterPickerTarget) => {
    f.setIsFilterDrawerOpen(false)
    setActivePicker(target)
  }

  if (activePicker !== "none") {
    const pickerOptions =
      activePicker === "cliente"
        ? pickerData.clientOptions
        : activePicker === "usuario"
          ? pickerData.userOptions
          : activePicker === "dispositivo"
            ? pickerData.deviceOptions
            : pickerData.comandaOptions
    const currentSelected =
      activePicker === "cliente"
        ? f.cliente
        : activePicker === "usuario"
          ? f.usuario
          : activePicker === "dispositivo"
            ? f.dispositivo
            : f.mesa

    return (
      <NegotiationPickerFullScreen
        options={pickerOptions}
        selectedValue={currentSelected}
        onSelect={(val) => {
          f.handleSelectField(activePicker, val)
          setActivePicker("none")
        }}
      />
    )
  }

  return (
    <>
      <NegotiationsMainLayout
        filteredSales={filteredSales}
        totalFilteredSales={totalFilteredSales}
        f={f}
        selectedSale={selectedSale}
        setSelectedSale={handleSetSelectedSale}
        onOpenPicker={handleOpenPicker}
        setIsShareModalOpen={setIsShareModalOpen}
        setIsExportModalOpen={setIsExportModalOpen}
        productMap={queries.productMap}
        onCopySaleItems={handleCopySaleItems}
        handleDuplicateSelected={handleDuplicateSelected}
        sup={sup}
      />
      <NegotiationsModalsBundle
        state={{ ...state, selectedSale, setSelectedSale: handleSetSelectedSale }}
        tenantId={tenantId}
        tenantCtx={tenantCtx}
        actions={actions}
        sup={sup}
      />
    </>
  )
}
