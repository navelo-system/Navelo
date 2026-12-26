"use client"

import * as React from "react"
import { LucideIcon, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { UI_STRINGS } from "@/constants/strings"
import { Box } from "./Box"
import { Stack } from "./Stack"
import { Font } from "./Font"
import { Button } from "./Button"
import { Icon } from "./Icon"

export interface WarningProps {
  title: string
  text?: string | React.ReactNode
  icon: LucideIcon
  textButton?: string
  onClick?: () => void
  onClose?: () => void
  variant: "warning" | "danger" | "success" | "info"
}

const variantConfig = {
  warning: {
    iconBg: "bg-brand-warning",
    buttonVariant: "primary-sm" as const,
  },
  danger: {
    iconBg: "bg-brand-danger",
    buttonVariant: "danger-sm" as const,
  },
  success: {
    iconBg: "bg-brand-success",
    buttonVariant: "success-sm" as const,
  },
  info: {
    iconBg: "bg-brand-primary",
    buttonVariant: "primary-sm" as const,
  },
}

export const Warning: React.FC<WarningProps> = ({
  title,
  text,
  icon: IconComponent,
  textButton,
  onClick,
  onClose,
  variant,
}) => {
  const config = variantConfig[variant] || variantConfig.warning

  return (
    <Box
      padding={5}
      bg="bg-surface"
      border
      borderColor="border-border"
      radius="default"
      w="full"
      position="relative"
    >
      {onClose && (
        <Box position="absolute" top={12} right={12}>
          <Button
            variant="ghost"
            icon={X}
            title={UI_STRINGS.common.close}
            aria-label={UI_STRINGS.common.close}
            onClick={(e) => {
              e.stopPropagation()
              onClose()
            }}
            className="text-text-muted hover:text-foreground p-1"
          />
        </Box>
      )}

      {/* Container principal flex com alinhamento vertical centralizado no PC/Desktop */}
      <Stack
        direction="col"
        mobileDirection="row"
        align="stretch"
        mobileAlign="center"
        justify="between"
        gap={5}
        w="full"
        className={cn("md:items-center", onClose && "md:pr-7")}
      >
        {/* Lado Esquerdo: Ícone Circular Sólido + Título e Texto */}
        <Stack
          direction="col"
          mobileDirection="row"
          gap={5}
          align="start"
          flex="1"
          w="full"
          className={cn("md:items-center", onClose && "pr-7 md:pr-0")}
        >
          <Box
            padding={2.5}
            bg={config.iconBg}
            radius="full"
            display="flex"
            justify="center"
            shrink="0"
          >
            <Icon icon={IconComponent} size={24} color="white" />
          </Box>

          <Stack gap={1} w="full">
            <Font variant="body-bold" color="foreground" text={title} />
            {React.isValidElement(text) ? (
              text
            ) : (
              typeof text === "string" && (
                <Font variant="description" color="secondary" text={text} />
              )
            )}
          </Stack>
        </Stack>

        {/* Lado Direito: Botões de Ação (largura cheia no mobile, auto no PC) */}
        {textButton && onClick && (
          <Stack direction="row" gap={2.5} align="center" flex="none" className="w-full md:w-auto">
            <Box flex="1" className="md:flex-none min-w-0">
              <Button
                variant={config.buttonVariant}
                label={textButton}
                onClick={onClick}
                fullWidth
              />
            </Box>
          </Stack>
        )}
      </Stack>
    </Box>
  )
}
