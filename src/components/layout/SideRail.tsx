import { Link } from 'react-router'
import { HomeIcon } from './HomeIcon'

/** Narrow left rail with the home icon (always visible on desktop). */
export function SideRail() {
  return (
    <aside className="no-print fixed bottom-0 left-0 top-header z-20 hidden w-rail border-r border-line bg-white md:block">
      <Link to="/" className="flex h-[4rem] items-center justify-center border-b border-line text-[#3b3b4a] hover:bg-page" title="Home">
        <HomeIcon size={24} />
      </Link>
      <div className="h-[3.25rem] border-b border-line" />
    </aside>
  )
}
