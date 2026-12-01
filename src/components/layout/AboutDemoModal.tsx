import { Info } from 'lucide-react'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { FEATURE_CATALOG } from '../../data/featureCatalog'
import { useStore } from '../../store/useStore'

/** Documented (Helix Sense guide) vs proposed functionality, with the current on/off state. */
export function AboutDemoModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const features = useStore((s) => s.settings.features)
  const groups: { key: 'documented' | 'proposed'; title: string; sub: string }[] = [
    { key: 'documented', title: 'Documented in the Helix Sense Work Permit guide', sub: 'Workflow and screens shown in the reference documentation.' },
    { key: 'proposed', title: 'Proposed additions for SoCampus', sub: 'Not in the reference guide. Workflow-changing items can be switched off in Setup › Field Configuration.' },
  ]
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="About this demo"
      icon={<Info size={22} />}
      size="xl"
      footer={<Button size="sm" onClick={onClose}>OK</Button>}
    >
      <div className="mb-5 rounded-lg border border-[#f3d18a] bg-[#FFF8E6] px-4 py-3 text-[0.875rem] text-[#6b4d00]">
        This is a clickable prototype running on sample data in your browser. Approvals, issues and validations made here are{' '}
        <strong>not real safety authorisations</strong>, and no emails are sent.
      </div>
      {groups.map((g) => (
        <section key={g.key} className="mb-6 last:mb-0">
          <h3 className="text-[1.0625rem] font-semibold text-navy">{g.title}</h3>
          <p className="mb-3 text-[0.8125rem] text-muted">{g.sub}</p>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-left text-[0.875rem]">
              <thead className="bg-lavender">
                <tr>
                  <th className="px-4 py-2.5 font-bold">Area</th>
                  <th className="px-4 py-2.5 font-bold">Feature</th>
                  {g.key === 'proposed' && <th className="px-4 py-2.5 font-bold">Switch</th>}
                </tr>
              </thead>
              <tbody>
                {FEATURE_CATALOG.filter((f) => f.source === g.key).map((f, i) => (
                  <tr key={i} className="border-t border-line align-top">
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted">{f.area}</td>
                    <td className="px-4 py-2.5">
                      {f.feature}
                      {f.note && <span className="mt-0.5 block text-[0.75rem] text-muted">{f.note}</span>}
                    </td>
                    {g.key === 'proposed' && (
                      <td className="whitespace-nowrap px-4 py-2.5">
                        {f.flag ? (
                          features[f.flag] ? <span className="text-[#2E7D32]">On</span> : <span className="text-muted">Off</span>
                        ) : (
                          <span className="text-muted">-</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </Modal>
  )
}
