import { useEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'

export interface TabDef {
  key: string
  label: string
}

/** Horizontal tabs with a navy underline; extra tabs go in a "More" dropdown. */
export function Tabs({ tabs, more = [], active, onChange, wrap }: { tabs: TabDef[]; more?: TabDef[]; active: string; onChange: (k: string) => void; wrap?: boolean }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  const moreActive = more.find((t) => t.key === active)
  const tabCls = (on: boolean) =>
    `relative whitespace-nowrap px-6 pb-2.5 pt-2 text-[0.9375rem] transition-colors ${
      on ? 'text-ink after:absolute after:inset-x-0 after:-bottom-px after:h-[0.25rem] after:rounded-t after:bg-navy' : 'text-[#333] hover:text-navy'
    }`

  if (wrap)
    return (
      <div role="tablist" className="mb-6 flex flex-wrap items-end gap-y-1 border-b border-line">
        {tabs.map((t) => (
          <button key={t.key} role="tab" aria-selected={t.key === active} className={tabCls(t.key === active).replace('px-6', 'px-4')} onClick={() => onChange(t.key)}>
            {t.label}
          </button>
        ))}
      </div>
    )

  return (
    <div className="mb-6 flex items-end border-b border-line">
      <div className="wp-scroll flex min-w-0 items-end overflow-x-auto">
        {tabs.map((t) => (
          <button key={t.key} className={tabCls(t.key === active)} onClick={() => onChange(t.key)}>
            {t.label}
          </button>
        ))}
      </div>
      {more.length > 0 && (
        <div className="relative" ref={ref}>
          <button className={`${tabCls(!!moreActive)} inline-flex items-center gap-2`} onClick={() => setOpen((o) => !o)}>
            {moreActive ? moreActive.label : 'More'} <ChevronDown size={16} fill="currentColor" />
          </button>
          {open && (
            <div className="wp-anim-in absolute right-0 top-full z-30 mt-1 min-w-[12.5rem] rounded-lg border border-line bg-white py-1 shadow-lg">
              {more.map((t) => (
                <button
                  key={t.key}
                  onClick={() => {
                    onChange(t.key)
                    setOpen(false)
                  }}
                  className={`block w-full px-4 py-2.5 text-left text-[0.9375rem] hover:bg-lavender ${t.key === active ? 'font-semibold text-navy' : ''}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** Smaller underline tabs used on the permit detail page. */
export function SubTabs({ tabs, active, onChange }: { tabs: TabDef[]; active: string; onChange: (k: string) => void }) {
  return (
    <div className="wp-scroll mb-5 flex gap-1 overflow-x-auto border-b border-line">
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={`relative whitespace-nowrap px-4 pb-2.5 pt-1 text-[0.9375rem] ${
            t.key === active
              ? 'font-semibold text-navy after:absolute after:inset-x-0 after:-bottom-px after:h-[0.1875rem] after:rounded-t after:bg-navy'
              : 'text-[#444] hover:text-navy'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
