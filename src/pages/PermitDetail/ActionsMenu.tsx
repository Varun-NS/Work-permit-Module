import { ChevronDown, Printer, Settings } from 'lucide-react'
import type { WorkPermit } from '../../types'
import { Dropdown, MenuItem } from '../../components/ui/Dropdown'
import { Tooltip } from '../../components/ui/misc'
import { useStore } from '../../store/useStore'
import { availableActions, waitingText, type ActionKey } from '../../store/lifecycle'
import { useNow } from '../../lib/useNow'
import { ACTION_UI } from './actionMeta'

const pill = 'inline-flex h-9 items-center gap-2 rounded-full px-4 text-[0.875rem] font-semibold text-white'

/** "Work Permit Actions v" — only the actions the current profile may take at this status. */
export function ActionsMenu({ permit, onAction }: { permit: WorkPermit; onAction: (key: ActionKey) => void }) {
  const profileId = useStore((s) => s.profileId)
  const settings = useStore((s) => s.settings)
  const t = useNow()
  const actions = availableActions(permit, profileId, { now: t, settings })

  if (actions.length === 0)
    return (
      <Tooltip text={waitingText(permit)}>
        <button type="button" disabled aria-disabled className={`${pill} cursor-not-allowed bg-[#a9abd3]`}>
          <Settings size={15} /> Work Permit Actions <ChevronDown size={15} />
        </button>
      </Tooltip>
    )

  return (
    <Dropdown
      panelClassName="w-[18.75rem]"
      trigger={(open, toggle) => (
        <button type="button" onClick={toggle} className={`${pill} bg-navy hover:bg-navy-dark`} aria-expanded={open}>
          <Settings size={15} /> Work Permit Actions <ChevronDown size={15} className={open ? 'rotate-180' : ''} />
        </button>
      )}
    >
      {(close) => [
        ...actions.map(({ def, enabled, blockedReason }) => {
          const ui = ACTION_UI[def.key]
          const Icon = ui.icon
          return (
            <MenuItem
              key={def.key}
              icon={<Icon size={17} />}
              disabled={!enabled}
              hint={blockedReason}
              danger={ui.danger}
              onClick={() => {
                close()
                onAction(def.key)
              }}
            >
              {def.key === 'edit' && permit.sentBack ? 'Edit & Resubmit' : def.label}
            </MenuItem>
          )
        }),
        <div key="sep" className="my-1 border-t border-line" />,
        <MenuItem
          key="print"
          icon={<Printer size={17} />}
          onClick={() => {
            close()
            window.open(`/work-permits/${permit.id}/print`, '_blank', 'noopener')
          }}
        >
          Print PDF
        </MenuItem>,
      ]}
    </Dropdown>
  )
}
