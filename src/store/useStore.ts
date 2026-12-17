/**
 * Central store (zustand). Holds masters, settings, permits, notifications and preferences,
 * persisted to localStorage. Binary files live in IndexedDB (see lib/files.ts).
 *
 * The store contains no business rules of its own: every permit change is delegated to the
 * pure functions in lifecycle.ts / permitDraft.ts, and the store only saves the result.
 */
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { AppNotification, ChecklistAnswer, ChecklistItem, ChecklistKind, HelpdeskTicket, PermitFilter, ProfileId, SavedFilter, Settings, WorkPermit } from '../types'
import { DEFAULT_SETTINGS, DEFAULT_WORK_HOURS, EMPLOYEES, generateSeed } from '../data/seed'
import { PROFILE_BY_ID } from '../data/profiles'
import { now } from '../lib/clock'
import { clearFiles, putFiles } from '../lib/files'
import { refFor, uid } from '../lib/ids'
import { fmtDate, fmtDateTime, fmtDuration } from '../lib/time'
import { applyEdit, applySystemExpiry, applyTransition, isEndingSoon, isOverdue, makeLog, nextActor, notificationText, roleLabel, type ActionInput, type ActionKey, type TransitionResult } from './lifecycle'
import { DEFAULT_HELPDESK_QUESTIONS, facilityIssues, mergeLegacyTickets, nextTicketNumber, raiseTicket, ticketSlot } from './helpdesk'
import { afterHoursRecipients, isOpenAfterHours, windowEndFor, workHoursLabel, type AlertRecipient } from './workHours'
import { buildPermit, editChanges, validateDraft, type DraftErrors, type Masters, type PermitDraft } from './permitDraft'

export const STORE_KEY = 'socampus-wp-store'
export const STORE_VERSION = 12

interface DemoData {
  masters: Masters
  settings: Settings
  permits: WorkPermit[]
  notifications: AppNotification[]
  nextRef: number
  /** IST day (yyyy-MM-dd) the sample data was generated for; '' = not seeded yet. */
  seededOn: string
  /** Reminders already raised ("permitId:soon|overdue:plannedEnd"), so each fires once. */
  remindedKeys: string[]
}

interface Prefs {
  profileId: ProfileId
  savedFilters: SavedFilter[]
}

export interface Recipient {
  id: ProfileId
  name: string
  role: string
}

export type ActionOutcome = TransitionResult & { recipients?: Recipient[] }

interface Actions {
  setProfile: (id: ProfileId) => void
  /** Generate fresh sample data (also used on first load). Keeps the profile and saved filters. */
  resetDemo: () => Promise<void>
  runAction: (permitId: string, key: ActionKey, input?: ActionInput) => ActionOutcome
  createPermit: (draft: PermitDraft) => { ok: true; permit: WorkPermit; recipients: Recipient[] } | { ok: false; errors: DraftErrors }
  editPermit: (permitId: string, draft: PermitDraft) => { ok: true; permit: WorkPermit; recipients: Recipient[] } | { ok: false; errors?: DraftErrors; error?: string }
  /** System expiry check. Returns permits that were expired by this run. */
  runExpiryCheck: () => WorkPermit[]
  /** Ending-soon / overdue reminders. Returns the reminders raised by this run. */
  runReminderCheck: () => { permit: WorkPermit; overdue: boolean }[]
  /** Site work hours alert: permits still open when the day's work hours ended. Each permit/day alerts once. */
  runAfterHoursCheck: () => { permit: WorkPermit; recipients: AlertRecipient[] }[]
  /** "Raise Helpdesk Ticket" button: one ticket per checklist listing the facility items answered No (or adds new items to it). */
  raiseHelpdeskTicket: (permitId: string, checklist: ChecklistKind, answers: Record<string, ChecklistAnswer>) => { ticket: HelpdeskTicket; added: number; updated: boolean } | null
  markNotificationsRead: (profileId: ProfileId) => void
  markNotificationRead: (id: string) => void
  saveFilter: (name: string, values: PermitFilter) => void
  deleteFilter: (id: string) => void
  updateSettings: (patch: Partial<Settings>) => void
  updateMasters: (fn: (m: Masters) => Masters) => void
}

export type AppState = DemoData & Prefs & Actions

const EMPTY_MASTERS: Masters = {
  site: { code: '', name: '', group: '' },
  locations: [],
  assets: [],
  vendors: [],
  typesOfWork: [],
  permitTypes: [],
  checklists: [],
  mappings: [],
  employees: [],
}

const recipient = (id: ProfileId): Recipient => ({ id, name: PROFILE_BY_ID[id].name, role: PROFILE_BY_ID[id].shortRole })

/** localStorage wrapper that reports quota errors instead of throwing inside zustand. */
const safeStorage = createJSONStorage(() => ({
  getItem: (k) => localStorage.getItem(k),
  removeItem: (k) => localStorage.removeItem(k),
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v)
    } catch (e) {
      window.dispatchEvent(new CustomEvent('wp-storage-error', { detail: String(e) }))
    }
  },
}))

export const useStore = create<AppState>()(
  persist(
    (set, get) => {
      const notify = (permit: WorkPermit, to: ProfileId[], message: string, at: number) => {
        const list: AppNotification[] = to.map((id) => ({ id: uid('n_'), at, to: id, permitId: permit.id, reference: permit.reference, message, read: false }))
        return [...list, ...get().notifications].slice(0, 300)
      }
      const replace = (p: WorkPermit) => get().permits.map((x) => (x.id === p.id ? p : x))

      return {
        masters: EMPTY_MASTERS,
        settings: structuredClone(DEFAULT_SETTINGS),
        permits: [],
        notifications: [],
        nextRef: 1,
        seededOn: '',
        remindedKeys: [],
        profileId: 'ravi',
        savedFilters: [],

        setProfile: (id) => set({ profileId: id }),

        resetDemo: async () => {
          const seed = generateSeed(now())
          await clearFiles()
          await putFiles(seed.files)
          set({
            masters: seed.masters,
            settings: seed.settings,
            permits: seed.permits,
            notifications: seed.notifications,
            nextRef: seed.nextRef,
            seededOn: seed.seededOn,
            remindedKeys: [],
          })
        },

        runAction: (permitId, key, input = {}) => {
          const s = get()
          const p = s.permits.find((x) => x.id === permitId)
          if (!p) return { ok: false, error: 'Permit not found.' }
          const res = applyTransition(p, key, input, s.profileId, { now: now(), settings: s.settings })
          if (!res.ok) return res
          set({ permits: replace(res.permit), notifications: notify(res.permit, res.notify, notificationText(res.permit, res.log), res.log.at) })
          return { ...res, recipients: res.notify.map(recipient) }
        },

        createPermit: (draft) => {
          const s = get()
          const t = now()
          const me = PROFILE_BY_ID[s.profileId]
          if (!me.canCreate) return { ok: false, errors: { title: `${me.name} (${me.shortRole}) is not allowed to create permits.` } }
          const errors = validateDraft(draft, s.masters, s.settings, t)
          if (Object.keys(errors).length) return { ok: false, errors }
          const permit = buildPermit(draft, s.masters, s.profileId, refFor(s.nextRef), t)
          const to = [permit.actors.approver].filter((x) => x !== s.profileId)
          set({
            permits: [permit, ...s.permits],
            nextRef: s.nextRef + 1,
            notifications: notify(permit, to, notificationText(permit, permit.statusLog[0]), t),
          })
          return { ok: true, permit, recipients: to.map(recipient) }
        },

        editPermit: (permitId, draft) => {
          const s = get()
          const t = now()
          const p = s.permits.find((x) => x.id === permitId)
          if (!p) return { ok: false, error: 'Permit not found.' }
          const errors = validateDraft(draft, s.masters, s.settings, t, true)
          if (Object.keys(errors).length) return { ok: false, errors }
          const res = applyEdit(p, editChanges(p, draft, s.masters), s.profileId, t)
          if (!res.ok) return { ok: false, error: res.error }
          set({ permits: replace(res.permit), notifications: notify(res.permit, res.notify, notificationText(res.permit, res.log), t) })
          return { ok: true, permit: res.permit, recipients: res.notify.map(recipient) }
        },

        runExpiryCheck: () => {
          const s = get()
          const t = now()
          const expired: WorkPermit[] = []
          let notifications = s.notifications
          const permits = s.permits.map((p) => {
            const ex = applySystemExpiry(p, t, s.settings)
            if (!ex) return p
            expired.push(ex)
            const log = ex.statusLog[ex.statusLog.length - 1]
            const to = [...new Set([ex.requesterId, ex.actors.approver])]
            notifications = [
              ...to.map((id) => ({ id: uid('n_'), at: log.at, to: id, permitId: ex.id, reference: ex.reference, message: notificationText(ex, log), read: false, kind: 'expiry' as const })),
              ...notifications,
            ]
            return ex
          })
          if (expired.length) set({ permits, notifications: notifications.slice(0, 300) })
          return expired
        },

        runReminderCheck: () => {
          const s = get()
          const t = now()
          const keys = new Set(s.remindedKeys)
          const raised: { permit: WorkPermit; overdue: boolean }[] = []
          let notifications = s.notifications
          for (const p of s.permits) {
            const overdue = isOverdue(p, t)
            const key = overdue ? `${p.id}:overdue:${p.plannedEnd}` : isEndingSoon(p, t, s.settings) ? `${p.id}:soon:${p.plannedEnd}` : null
            if (!key || keys.has(key)) continue
            keys.add(key)
            raised.push({ permit: p, overdue })
            const message = overdue
              ? `Reminder: ${p.reference} "${p.title}" is overdue. Planned end ${fmtDateTime(p.plannedEnd)} has passed; extend the permit or submit the work checklist.`
              : `Reminder: ${p.reference} "${p.title}" ends at ${fmtDateTime(p.plannedEnd)} (in ${fmtDuration(p.plannedEnd - t)}). Extend it if more time is needed.`
            const to = [...new Set([p.requesterId, nextActor(p)].filter((x): x is ProfileId => !!x))]
            notifications = [...to.map((id) => ({ id: uid('n_'), at: t, to: id, permitId: p.id, reference: p.reference, message, read: false, kind: 'reminder' as const })), ...notifications]
          }
          if (raised.length) set({ remindedKeys: [...keys].slice(-500), notifications: notifications.slice(0, 300) })
          return raised
        },

        raiseHelpdeskTicket: (permitId, checklist, answers) => {
          const s = get()
          const p = s.permits.find((x) => x.id === permitId)
          const slot = p && ticketSlot(p, s.profileId)
          if (!p || !slot || !s.settings.features.helpdeskTickets) return null
          const loc = s.masters.locations.find((l) => l.id === p.locationId)
          const asset = p.assetType === 'Equipment' ? s.masters.assets.find((a) => a.id === p.assetId)?.name : undefined
          const items = (checklist === 'readiness' ? p.readinessChecklist : p.workChecklist).items
          const res = raiseTicket(p, checklist, facilityIssues(items, answers), {
            number: nextTicketNumber(s.permits),
            at: now(),
            byName: PROFILE_BY_ID[s.profileId].name,
            byRole: roleLabel(s.profileId, slot),
            location: [loc ? `${loc.building} / ${loc.floor} / ${loc.location}` : '', asset].filter(Boolean).join(' · '),
          })
          if (!res) return null
          set({ permits: replace(res.permit) })
          return { ticket: res.ticket, added: res.added, updated: res.updated }
        },

        runAfterHoursCheck: () => {
          const s = get()
          const t = now()
          const keys = new Set(s.remindedKeys)
          const raised: { permit: WorkPermit; recipients: AlertRecipient[] }[] = []
          let notifications = s.notifications
          const permits = s.permits.map((p) => {
            if (!isOpenAfterHours(p, t, s.settings)) return p
            const end = windowEndFor(p, s.settings)
            const key = `${p.id}:afterhours:${end}`
            if (keys.has(key)) return p
            keys.add(key)
            const recipients = afterHoursRecipients(p, s.settings, s.masters.employees)
            const who = recipients.map((r) => r.name).join(', ') || 'nobody (no active people in the alert list)'
            const log = makeLog(
              'Work hours alert',
              p.status,
              p.status,
              'System',
              'Site work hours check',
              t,
              `Still ${p.status} after site work hours ended (${workHoursLabel(s.settings.workHours)} on ${fmtDate(end)}). Alert sent to ${who}.`,
            )
            const next = { ...p, statusLog: [...p.statusLog, log] }
            raised.push({ permit: next, recipients })
            const message = `Work hours alert: ${p.reference} "${p.title}" is still ${p.status} after site work hours ended at ${s.settings.workHours.end} on ${fmtDate(end)}. Make sure the area is safe, then close, suspend or extend the permit.`
            const to = [...new Set(recipients.map((r) => r.profileId).filter((x): x is ProfileId => !!x))]
            notifications = [...to.map((id) => ({ id: uid('n_'), at: t, to: id, permitId: p.id, reference: p.reference, message, read: false, kind: 'afterHours' as const })), ...notifications]
            return next
          })
          if (raised.length) set({ permits, remindedKeys: [...keys].slice(-500), notifications: notifications.slice(0, 300) })
          return raised
        },

        markNotificationRead: (id) => set({ notifications: get().notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }),

        markNotificationsRead: (profileId) =>
          set({ notifications: get().notifications.map((n) => (n.to === profileId && !n.read ? { ...n, read: true } : n)) }),

        saveFilter: (name, values) => set({ savedFilters: [...get().savedFilters, { id: uid('sf_'), name, values }] }),
        deleteFilter: (id) => set({ savedFilters: get().savedFilters.filter((f) => f.id !== id) }),

        updateSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),
        updateMasters: (fn) => set({ masters: fn(get().masters) }),
      }
    },
    {
      name: STORE_KEY,
      version: STORE_VERSION,
      storage: safeStorage,
      // A running tab that re-reads the saved data keeps its own profile (e.g. one window per role).
      merge: (saved, current) => ({ ...current, ...(saved as Partial<AppState>), ...(current.seededOn ? { profileId: current.profileId } : {}) }),
      partialize: (s) => ({
        masters: s.masters,
        settings: s.settings,
        permits: s.permits,
        notifications: s.notifications,
        nextRef: s.nextRef,
        seededOn: s.seededOn,
        remindedKeys: s.remindedKeys,
        profileId: s.profileId,
        savedFilters: s.savedFilters,
      }),
      migrate: (persisted, version) => {
        // Upgrade saved demo data in place, keeping all permits and setup.
        if (version < STORE_VERSION && persisted && (persisted as AppState).masters) {
          const s = persisted as AppState
          // v1 -> v2: employee directory
          const masters = { ...s.masters, employees: s.masters.employees ?? EMPLOYEES.map((e) => ({ ...e })) }
          // v10 -> v11: mark the sample facility items (cleaning, safety precautions) that raise Helpdesk tickets
          const markHelpdesk = <T extends { items: ChecklistItem[] }>(c: T): T => ({ ...c, items: c.items.map((i) => (i.helpdesk === undefined ? { ...i, helpdesk: DEFAULT_HELPDESK_QUESTIONS.has(i.question) } : i)) })
          masters.checklists = masters.checklists.map(markHelpdesk)
          // v2 -> v3: permits get a title (the old description becomes the title)
          const permits = (s.permits ?? []).map((p) => ({ ...p, title: p.title ?? p.description, readinessChecklist: markHelpdesk(p.readinessChecklist), workChecklist: markHelpdesk(p.workChecklist), helpdeskTickets: mergeLegacyTickets(p.helpdeskTickets) }))
          // v3 -> v4: site work hours rule
          const settings: Settings = {
            ...s.settings,
            workHours: s.settings.workHours ?? structuredClone(DEFAULT_WORK_HOURS),
            // v4 -> v5: extension requests need approval (by the issuer); v5 -> v6: Scan QR on Create; v6 -> v7: vendor photos at completion; v7 -> v8: photos optional by default; v8 -> v9: Safety & Performance analytics; v9 -> v10: checklist proof photos; v10 -> v11: Helpdesk tickets from facility checklist items; v11 -> v12: one ticket per checklist (older per-question tickets are merged above)
            extensionApprover: s.settings.extensionApprover ?? 'issuer',
            features: { ...s.settings.features, workHours: s.settings.features.workHours ?? true, extensionApproval: s.settings.features.extensionApproval ?? true, qrCreate: s.settings.features.qrCreate ?? true, vendorPhotos: s.settings.features.vendorPhotos ?? true, vendorPhotosRequired: s.settings.features.vendorPhotosRequired ?? false, analytics: s.settings.features.analytics ?? true, checklistPhotos: s.settings.features.checklistPhotos ?? true, checklistPhotosRequired: s.settings.features.checklistPhotosRequired ?? false, helpdeskTickets: s.settings.features.helpdeskTickets ?? true },
          }
          return { ...s, masters, permits, settings }
        }
        // Older/unknown shapes: keep preferences, drop data so it is re-seeded.
        const p = (persisted ?? {}) as Partial<Prefs>
        return { profileId: p.profileId ?? 'ravi', savedFilters: p.savedFilters ?? [], seededOn: '' } as unknown as AppState
      },
    },
  ),
)

/**
 * Several tabs or windows share one saved copy. When another tab saves, read it here at once;
 * otherwise this tab would later write its old copy over the other tab's changes.
 */
if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.storageArea === localStorage && e.key === STORE_KEY && e.newValue) void useStore.persist.rehydrate()
  })

// ---- selectors ----
export const useMe = () => PROFILE_BY_ID[useStore((s) => s.profileId)]
