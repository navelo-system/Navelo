"use client"

import * as React from "react"

export type ServiceMode = "mesas" | "comandas"

export interface TablesSettings {
  enabled: boolean
  mode: ServiceMode
  limitConsumption: boolean
  consumptionLimit: string
}

export const TABLES_SETTINGS_STORAGE_KEY = "navelo:tables_settings"
export const TABLES_SETTINGS_EVENT = "navelo:tables_settings_changed"

const DEFAULT_TABLES_SETTINGS: TablesSettings = {
  enabled: true,
  mode: "comandas",
  limitConsumption: false,
  consumptionLimit: "0,00",
}

export function loadTablesSettings(): TablesSettings {
  if (typeof window === "undefined") return DEFAULT_TABLES_SETTINGS
  try {
    const raw = localStorage.getItem(TABLES_SETTINGS_STORAGE_KEY)
    if (!raw) return DEFAULT_TABLES_SETTINGS
    const parsed = JSON.parse(raw) as Partial<TablesSettings>
    return {
      enabled: parsed.enabled ?? DEFAULT_TABLES_SETTINGS.enabled,
      mode: parsed.mode === "mesas" ? "mesas" : "comandas",
      limitConsumption: parsed.limitConsumption ?? DEFAULT_TABLES_SETTINGS.limitConsumption,
      consumptionLimit: parsed.consumptionLimit ?? DEFAULT_TABLES_SETTINGS.consumptionLimit,
    }
  } catch {
    return DEFAULT_TABLES_SETTINGS
  }
}

export function saveTablesSettings(settings: TablesSettings): void {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(TABLES_SETTINGS_STORAGE_KEY, JSON.stringify(settings))
    window.dispatchEvent(new CustomEvent(TABLES_SETTINGS_EVENT, { detail: settings }))
  } catch {
    // Ignore storage errors
  }
}

export function useTablesSettings(): TablesSettings {
  const [settings, setSettings] = React.useState<TablesSettings>(() => DEFAULT_TABLES_SETTINGS)

  React.useEffect(() => {
    const sync = () => setSettings(loadTablesSettings())
    sync()
    window.addEventListener(TABLES_SETTINGS_EVENT, sync)
    return () => window.removeEventListener(TABLES_SETTINGS_EVENT, sync)
  }, [])

  return settings
}

export function stripLeadingHash(value: string): string {
  return (value || "").replace(/^#+/, "").trim()
}

export function formatElapsedNoLeadingZeros(createdAt?: string, fallbackTime?: string): string {
  if (createdAt) {
    const diffMs = Math.max(0, Date.now() - new Date(createdAt).getTime())
    const totalMinutes = Math.floor(diffMs / 60000)
    const hours = Math.floor(totalMinutes / 60)
    const minutes = totalMinutes % 60
    return `${hours}:${String(minutes).padStart(2, "0")}`
  }
  if (fallbackTime) {
    const parts = fallbackTime.split(":")
    if (parts.length === 2) {
      const h = parseInt(parts[0], 10)
      if (!Number.isNaN(h)) return `${h}:${parts[1]}`
    }
    return fallbackTime
  }
  return "0:00"
}
