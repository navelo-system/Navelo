"use client"

import * as React from "react"

export const STORAGE_KEY_ONLY_STOCK = "pdv_show_only_with_stock"
export const STORAGE_KEY_STOCK_QTY = "pdv_show_stock_qty"
export const STORAGE_KEY_MAIN_PAGE = "pdv_main_page"
export const STORAGE_KEY_PAYMENT_METHODS = "pdv_enabled_payment_methods"
export const PDV_CUSTOMIZATION_CHANGED_EVENT = "navelo:pdv_customization_changed"

export interface PdvEnabledPaymentMethods {
  money: boolean
  pix: boolean
  card: boolean
  credit: boolean
  cashless: boolean
}

export const DEFAULT_PDV_PAYMENT_METHODS: PdvEnabledPaymentMethods = {
  money: true,
  pix: true,
  card: true,
  credit: true,
  cashless: true,
}

export interface PdvCustomizationConfig {
  onlyStock: boolean
  stockQty: boolean
  mainPage: "products" | "resume"
  paymentMethods: PdvEnabledPaymentMethods
}

export const DEFAULT_PDV_CUSTOMIZATION: PdvCustomizationConfig = {
  onlyStock: false,
  stockQty: false,
  mainPage: "products",
  paymentMethods: DEFAULT_PDV_PAYMENT_METHODS,
}

function normalizePaymentMethods(raw: unknown): PdvEnabledPaymentMethods {
  if (!raw || typeof raw !== "object") return DEFAULT_PDV_PAYMENT_METHODS
  const candidate = raw as Partial<PdvEnabledPaymentMethods>
  const parsed: PdvEnabledPaymentMethods = {
    money: candidate.money !== undefined ? Boolean(candidate.money) : true,
    pix: candidate.pix !== undefined ? Boolean(candidate.pix) : true,
    card: candidate.card !== undefined ? Boolean(candidate.card) : true,
    credit: candidate.credit !== undefined ? Boolean(candidate.credit) : true,
    cashless: candidate.cashless !== undefined ? Boolean(candidate.cashless) : true,
  }
  const hasAnyEnabled = Object.values(parsed).some(Boolean)
  return hasAnyEnabled ? parsed : DEFAULT_PDV_PAYMENT_METHODS
}

function readStoredPaymentMethods(): PdvEnabledPaymentMethods {
  if (typeof window === "undefined") return DEFAULT_PDV_PAYMENT_METHODS
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PAYMENT_METHODS)
    if (!raw) return DEFAULT_PDV_PAYMENT_METHODS
    return normalizePaymentMethods(JSON.parse(raw))
  } catch {
    return DEFAULT_PDV_PAYMENT_METHODS
  }
}

export function getStoredPdvConfig(): PdvCustomizationConfig {
  if (typeof window === "undefined") return DEFAULT_PDV_CUSTOMIZATION
  try {
    return {
      onlyStock: localStorage.getItem(STORAGE_KEY_ONLY_STOCK) === "true",
      stockQty: localStorage.getItem(STORAGE_KEY_STOCK_QTY) === "true",
      mainPage: ((localStorage.getItem(STORAGE_KEY_MAIN_PAGE) as "products" | "resume") || "products"),
      paymentMethods: readStoredPaymentMethods(),
    }
  } catch {
    return DEFAULT_PDV_CUSTOMIZATION
  }
}

export function saveStoredPdvConfig(config: PdvCustomizationConfig): void {
  if (typeof window === "undefined") return
  try {
    const safeMethods = normalizePaymentMethods(config.paymentMethods)
    localStorage.setItem(STORAGE_KEY_ONLY_STOCK, String(config.onlyStock))
    localStorage.setItem(STORAGE_KEY_STOCK_QTY, String(config.stockQty))
    localStorage.setItem(STORAGE_KEY_MAIN_PAGE, config.mainPage)
    localStorage.setItem(STORAGE_KEY_PAYMENT_METHODS, JSON.stringify(safeMethods))
    const normalizedConfig: PdvCustomizationConfig = { ...config, paymentMethods: safeMethods }
    window.dispatchEvent(new CustomEvent(PDV_CUSTOMIZATION_CHANGED_EVENT, { detail: normalizedConfig }))
  } catch (err) {
    console.error("Erro ao salvar customização do PDV:", err)
  }
}

const DEFAULT_SNAPSHOT = "false:false:products:true:true:true:true:true"

export function usePdvCustomization(): PdvCustomizationConfig {
  const subscribe = React.useCallback((callback: () => void) => {
    if (typeof window === "undefined") return () => {}
    window.addEventListener(PDV_CUSTOMIZATION_CHANGED_EVENT, callback)
    window.addEventListener("storage", callback)
    return () => {
      window.removeEventListener(PDV_CUSTOMIZATION_CHANGED_EVENT, callback)
      window.removeEventListener("storage", callback)
    }
  }, [])

  const getSnapshot = React.useCallback(() => {
    if (typeof window === "undefined") return DEFAULT_SNAPSHOT
    const cfg = getStoredPdvConfig()
    const pm = cfg.paymentMethods
    return `${cfg.onlyStock}:${cfg.stockQty}:${cfg.mainPage}:${pm.money}:${pm.pix}:${pm.card}:${pm.credit}:${pm.cashless}`
  }, [])

  const raw = React.useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => DEFAULT_SNAPSHOT
  )

  return React.useMemo(() => {
    const [onlyStock, stockQty, mainPage, money, pix, card, credit, cashless] = raw.split(":")
    return {
      onlyStock: onlyStock === "true",
      stockQty: stockQty === "true",
      mainPage: (mainPage as "products" | "resume") || "products",
      paymentMethods: normalizePaymentMethods({
        money: money !== "false",
        pix: pix !== "false",
        card: card !== "false",
        credit: credit !== "false",
        cashless: cashless !== "false",
      }),
    }
  }, [raw])
}
