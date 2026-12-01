import { Check, ChevronDown, Info, RotateCcw } from 'lucide-react'
import { toast } from '../ui/Toast'
import { Dropdown } from '../ui/Dropdown'
import { PROFILES, PROFILE_BY_ID } from '../../data/profiles'
import { useStore } from '../../store/useStore'
import { roleLabelFor } from '../../store/access'

export function ProfileMenu({ onReset, onAbout }: { onReset: () => void; onAbout: () => void }) {
  const profileId = useStore((s) => s.profileId)
  const setProfile = useStore((s) => s.setProfile)
  const me = PROFILE_BY_ID[profileId]
  const masters = useStore((s) => s.masters)

  return (
    <Dropdown
      panelClassName="w-[20.625rem]"
      trigger={(open, toggle) => (
        <button onClick={toggle} className="flex items-center gap-2.5 rounded-full px-2 py-1.5 text-[1.0625rem] text-ink hover:bg-page">
          <span className="h-[0.6875rem] w-[0.6875rem] rounded-full bg-[#9e9e9e]" />
          <span className="hidden whitespace-nowrap sm:inline">{me.name}</span>
          <ChevronDown size={17} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="px-4 pb-2 pt-3 text-[0.75rem] font-semibold uppercase tracking-wide text-muted">Switch demo profile</div>
          {PROFILES.map((p) => (
            <button
              key={p.id}
              onClick={() => {
                close()
                if (p.id !== profileId) {
                  setProfile(p.id)
                  toast.info(`Now acting as ${p.name}, ${roleLabelFor(p.id, masters)}`)
                }
              }}
              className={`flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-lavender ${p.id === profileId ? 'bg-menu-active/60' : ''}`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy text-[0.8125rem] font-semibold text-white">
                {p.name
                  .split(' ')
                  .map((s) => s[0])
                  .join('')}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.9375rem] font-semibold text-ink">{p.name}</span>
                <span className="block text-[0.8125rem] text-muted">{roleLabelFor(p.id, masters)}</span>
              </span>
              {p.id === profileId && <Check size={18} className="text-navy" />}
            </button>
          ))}
          <div className="my-1 border-t border-line" />
          <button
            onClick={() => {
              close()
              onAbout()
            }}
            className="flex w-full items-center gap-3 px-4 py-3 text-left text-[0.9375rem] text-ink hover:bg-lavender"
          >
            <Info size={17} /> About this demo
          </button>
          <button
            onClick={() => {
              close()
              onReset()
            }}
            className="flex w-full items-center gap-3 px-4 py-3 text-left text-[0.9375rem] text-[#C62828] hover:bg-[#fdecec]"
          >
            <RotateCcw size={17} /> Reset demo data
          </button>
        </div>
      )}
    </Dropdown>
  )
}
