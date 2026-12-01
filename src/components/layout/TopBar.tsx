import { Link } from 'react-router'
import type { ReactNode } from 'react'
import { Bell, ClipboardList } from 'lucide-react'
import { Logo } from './Logo'
import { ProfileMenu } from './ProfileMenu'
import { Dropdown } from '../ui/Dropdown'

function Hamburger({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} aria-label="Open menu" className="flex h-10 w-10 flex-col items-start justify-center gap-[0.3125rem] rounded-md pl-1 hover:bg-page">
      <span className="h-[0.125rem] w-[1.5rem] rounded bg-[#555]" />
      <span className="h-[0.125rem] w-[1.5rem] rounded bg-[#555]" />
      <span className="h-[0.125rem] w-[1.125rem] rounded bg-[#555]" />
    </button>
  )
}

function AppsIcon() {
  return (
    <span className="grid grid-cols-2 gap-[0.1875rem]">
      <span className="h-[0.5rem] w-[0.5rem] rounded-[0.125rem] bg-[#3BB54A]" />
      <span className="h-[0.5rem] w-[0.5rem] rounded-[0.125rem] bg-[#3BB54A]" />
      <span className="h-[0.5rem] w-[0.5rem] rounded-[0.125rem] bg-[#3BB54A]" />
      <span className="h-[0.5rem] w-[0.5rem] rounded-full bg-[#2E7D32]" />
    </span>
  )
}

export function TopBar({ onMenu, onReset, onAbout, approvals }: { onMenu: () => void; onReset: () => void; onAbout: () => void; approvals: ReactNode }) {
  return (
    <header className="no-print fixed inset-x-0 top-0 z-50 flex h-header items-center justify-between border-b border-[#dcdce3] bg-white px-3 shadow-[0_1px_3px_rgba(0,0,0,0.05)] sm:px-5">
      <div className="flex items-center gap-3 sm:gap-7">
        <Hamburger onClick={onMenu} />
        <Link to="/" className="pb-1">
          <Logo />
        </Link>
      </div>
      <div className="flex items-center gap-1 sm:gap-4">
        {approvals}
        <Dropdown
          panelClassName="w-[18.75rem] p-3"
          trigger={(_o, toggle) => (
            <button onClick={toggle} className="hidden items-center gap-2.5 rounded-full px-3 py-1.5 text-[1.0625rem] text-ink hover:bg-page lg:flex">
              <AppsIcon /> Applications
            </button>
          )}
        >
          {(close) => (
            <div>
              <div className="px-1 pb-2 text-[0.75rem] font-semibold uppercase tracking-wide text-muted">Applications in this demo</div>
              <Link to="/work-permits" onClick={close} className="flex items-center gap-3 rounded-lg bg-menu-active px-3 py-3 text-[0.9375rem] font-semibold text-navy">
                <ClipboardList size={18} /> Work Permit
              </Link>
            </div>
          )}
        </Dropdown>
        <ProfileMenu onReset={onReset} onAbout={onAbout} />
      </div>
    </header>
  )
}

/** Bell + "Approvals" label with a count badge; the dropdown content is supplied by the caller. */
export function ApprovalsTrigger({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-3 rounded-full px-3 py-1.5 text-[1.0625rem] text-ink hover:bg-page">
      <span className="relative">
        <Bell size={19} className="text-[#F2B01E]" fill="#F7C548" />
        {count > 0 && (
          <span className="absolute -right-2.5 -top-2 flex h-[1.1875rem] min-w-[1.1875rem] items-center justify-center rounded-full bg-logo-red px-1 text-[0.6875rem] font-bold text-white">
            {count}
          </span>
        )}
      </span>
      <span className="hidden md:inline">Approvals</span>
    </button>
  )
}
