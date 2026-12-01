import type { ReactNode } from 'react'
import { CircleCheck } from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './Button'

interface ConfirmProps {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel?: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmModal({ open, title, message, confirmLabel = 'Confirm', danger, busy, onConfirm, onClose }: ConfirmProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} size="sm" onClick={onConfirm} disabled={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-[0.9375rem] text-ink">{message}</div>
    </Modal>
  )
}

interface SuccessProps {
  open: boolean
  title?: string
  message: ReactNode
  detail?: ReactNode
  onOk: () => void
}

/** Green-tick success modal, as in the Helix "Work Permit created successfully" pop-up. */
export function SuccessModal({ open, title = 'Work Permit', message, detail, onOk }: SuccessProps) {
  return (
    <Modal
      open={open}
      onClose={onOk}
      title={title}
      size="sm"
      hideCancel
      footer={
        <div className="flex w-full justify-center">
          <Button onClick={onOk} className="min-w-[6.875rem]">
            OK
          </Button>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 py-4 text-center">
        <CircleCheck size={44} className="text-[#2E9E44]" />
        <div className="text-[1.25rem] font-semibold text-[#2E9E44]">{message}</div>
        {detail && <div className="text-[0.9375rem] text-muted">{detail}</div>}
      </div>
    </Modal>
  )
}
