"use client"

import * as React from "react"
import { Stack } from "@/components/store/base/Stack"
import { Box } from "@/components/store/base/Box"
import { Font } from "@/components/store/base/Font"
import { Icon } from "@/components/store/base/Icon"
import { Modal } from "@/components/store/base/Modal"
import { Button } from "@/components/store/base/Button"
import { Cloud, Maximize2, Minimize2 } from "lucide-react"
import { UI_STRINGS } from "@/constants/strings"

interface ComandasMenuSidebarProps {
  isOpen: boolean
  onClose: () => void
  onNewComanda: () => void
  onStartAvulsoService?: () => void
  onFinishAll: () => void
}

export const ComandasMenuSidebar: React.FC<ComandasMenuSidebarProps> = ({
  isOpen,
  onClose,
  onNewComanda,
  onStartAvulsoService,
  onFinishAll,
}) => {
  const c = UI_STRINGS.common
  const t = UI_STRINGS.tables
  const [isFullscreen, setIsFullscreen] = React.useState(false)

  React.useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener("fullscreenchange", onFsChange)
    return () => document.removeEventListener("fullscreenchange", onFsChange)
  }, [])

  const handleToggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {})
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {})
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={c.menu}
      variant="sidebar"
      customActions={
        <Button
          variant="ghost-primary"
          icon={isFullscreen ? Minimize2 : Maximize2}
          title={t.fullscreenToggleTitle}
          onClick={handleToggleFullscreen}
        />
      }
    >
      <Stack gap={5}>
        {/* Sincronizacao */}
        <Box w="full" bg="bg-brand-secondary/10" padding={2.5} radius="default">
          <Stack direction="row" align="center" justify="between" w="full">
            <Stack direction="row" align="center" gap={2.5}>
              <Icon icon={Cloud} size={16} color="primary" />
              <Font variant="body-sm-medium" text={c.syncTitle} />
            </Stack>
            <Font variant="body-sm-medium" color="muted" text={c.synced} />
          </Stack>
        </Box>

        {/* Atendimento */}
        <Stack gap={2.5}>
          <Font variant="body-xs" color="muted" text={t.serviceHeader} />
          <Box display="flex" direction="col" bg="bg-surface" border={true} borderColor="border-border" radius="default" overflow="hidden">
            <Box
              padding={2.5}
              w="full"
              cursor="pointer"
              hoverBg="secondary/10"
              onClick={() => {
                onClose()
                if (onStartAvulsoService) {
                  onStartAvulsoService()
                } else {
                  onNewComanda()
                }
              }}
            >
              <Font variant="body-sm-medium" text={t.newAvulsoService} align="left" />
            </Box>
            <Box h="h-[1px]" w="full" bg="bg-border" />
            <Box
              padding={2.5}
              w="full"
              cursor="pointer"
              hoverBg="secondary/10"
              onClick={() => { onClose(); onFinishAll() }}
            >
              <Font variant="body-sm-medium" text={t.finishServices} align="left" />
            </Box>
          </Box>
        </Stack>
      </Stack>
    </Modal>
  )
}
