"use client"

import * as React from "react"
import { Bell, ChevronDown, ChevronRight, ChevronUp } from "lucide-react"
import { Box } from "@/components/store/base/Box"
import { Stack } from "@/components/store/base/Stack"
import { Font } from "@/components/store/base/Font"
import { Icon } from "@/components/store/base/Icon"
import { UI_STRINGS } from "@/constants/strings"

export interface SystemAlertItem {
  id: string
  variant: "danger" | "warning" | "info" | "success"
  title: string
  subtitle: string
  onClick?: () => void
}

export interface CollapsibleAlertsCardProps {
  alerts: SystemAlertItem[]
}

const DOT_BG_MAP: Record<SystemAlertItem["variant"], string> = {
  danger: "bg-brand-danger",
  warning: "bg-brand-warning",
  success: "bg-brand-success",
  info: "bg-brand-primary",
}

const CollapsibleAlertRow: React.FC<{ alert: SystemAlertItem }> = ({ alert }) => (
  <Box
    w="full"
    padding={2.5}
    radius="lg"
    cursor={alert.onClick ? "pointer" : undefined}
    hoverBg={alert.onClick ? "surface-sunken" : undefined}
    onClick={alert.onClick}
  >
    <Stack direction="row" align="center" justify="between" gap={2.5} w="full">
      <Stack direction="row" align="center" gap={2.5} flex="1" minW="0">
        <Box
          w="w-2.5"
          h="h-2.5"
          radius="full"
          bg={DOT_BG_MAP[alert.variant]}
          shrink="0"
        />
        <Stack gap={1} flex="1" minW="0">
          <Font variant="description" color="secondary" text={alert.title} />
          <Font variant="body-sm-semibold" color="foreground" text={alert.subtitle} />
        </Stack>
      </Stack>
      {alert.onClick && <Icon icon={ChevronRight} size={18} color="muted" />}
    </Stack>
  </Box>
)

export const CollapsibleAlertsCard: React.FC<CollapsibleAlertsCardProps> = ({ alerts }) => {
  const [isExpanded, setIsExpanded] = React.useState(false)

  if (!alerts || alerts.length === 0) return null

  return (
    <Box
      bg="bg-surface"
      border
      borderColor="border-border"
      radius="default"
      padding={5}
      w="full"
    >
      <Stack gap={5} w="full">
        <Box
          w="full"
          cursor="pointer"
          onClick={() => setIsExpanded((prev) => !prev)}
        >
          <Stack direction="row" align="center" justify="between" w="full" gap={2.5}>
            <Stack direction="row" align="center" gap={2.5}>
              <Box
                position="relative"
                display="inline-flex"
                align="center"
                justify="center"
                padding={1}
              >
                <Icon icon={Bell} size={22} color="primary" />
                <Box
                  position="absolute"
                  top={-4}
                  right={-6}
                  bg="bg-brand-danger"
                  radius="full"
                  minW="min-w-[18px]"
                  h="h-[18px]"
                  padding={1}
                  display="inline-flex"
                  align="center"
                  justify="center"
                >
                  <Font
                    variant="sub-tiny-bold"
                    color="white"
                    text={String(alerts.length)}
                  />
                </Box>
              </Box>

              <Font
                variant="body-bold"
                color="foreground"
                text={UI_STRINGS.dashboard.alertsTitle}
              />
            </Stack>

            <Icon
              icon={isExpanded ? ChevronUp : ChevronDown}
              size={20}
              color="secondary"
            />
          </Stack>
        </Box>

        {isExpanded && (
          <Stack gap={2.5} w="full">
            <Box h="h-[1px]" bg="bg-border" w="full" />
            <Stack gap={2.5} w="full">
              {alerts.map((alert) => (
                <CollapsibleAlertRow key={alert.id} alert={alert} />
              ))}
            </Stack>
          </Stack>
        )}
      </Stack>
    </Box>
  )
}
