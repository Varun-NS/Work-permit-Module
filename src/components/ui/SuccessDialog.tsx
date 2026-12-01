import type { ReactNode } from 'react'
import { create } from 'zustand'
import { SuccessModal } from './ConfirmModal'

interface SuccessState {
  open: boolean
  title: string
  message: string
  detail?: ReactNode
  onOk?: () => void
  show: (o: { title: string; message: string; detail?: ReactNode; onOk?: () => void }) => void
  close: () => void
}

/** App-wide green-tick success pop-up (same look as "Work Permit created successfully"). */
export const useSuccessDialog = create<SuccessState>((set, get) => ({
  open: false,
  title: '',
  message: '',
  show: (o) => set({ open: true, detail: undefined, onOk: undefined, ...o }),
  close: () => {
    const cb = get().onOk
    set({ open: false, onOk: undefined })
    cb?.()
  },
}))

export const showSuccess = (o: { title: string; message: string; detail?: ReactNode; onOk?: () => void }) => useSuccessDialog.getState().show(o)

export function SuccessHost() {
  const { open, title, message, detail, close } = useSuccessDialog()
  return <SuccessModal open={open} title={title} message={message} detail={detail} onOk={close} />
}
