import Modal from "./Modal"
import AccountSection from "./settings/AccountSection"
import WorkspaceSection from "./settings/WorkspaceSection"
import NotificationsSection from "./settings/NotificationsSection"
import { WrenchScrewdriverIcon } from "@heroicons/react/24/outline"
import { useAuth } from "~/hooks/useAuth"

type SettingsModalProps = {
  open: boolean
  onClose: () => void
}

export default function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { hardLogOut } = useAuth()

  return (
    <Modal open={open} onClose={onClose} ariaLabel="Settings">
      <div className="flex flex-col max-h-[80vh]">
        {/* Header */}
        <div className="flex items-start justify-between p-4 border-b border-slate-200 flex-shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-indigo-50 grid place-items-center flex-shrink-0">
              <WrenchScrewdriverIcon className="w-5 h-5 text-indigo-600" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 leading-none truncate">Settings</h2>
              <p className="text-xs text-slate-500 mt-1">Manage your account, workspace, and notifications</p>
            </div>
          </div>
          <button
            onClick={hardLogOut}
            className="rounded-xl border border-rose-200 text-rose-700 bg-rose-50 px-3 py-1.5 text-sm hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-300 transition-colors whitespace-nowrap"
            style={{
              transitionDuration: "var(--motion-d1)",
              transitionTimingFunction: "var(--ease-standard)"
            }}
          >
            Log Out
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Account Section - Always Visible */}
          <div className="px-4 pt-2 pb-4 border-b border-slate-200">
            <AccountSection />
          </div>

          {/* Accordion Sections */}
          <div>
            <WorkspaceSection />
            <NotificationsSection />
          </div>
        </div>

        {/* Close Button - Fixed at bottom */}
        <div className="p-4 border-t border-slate-200 bg-white flex justify-end flex-shrink-0">
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-colors duration-[120ms]"
          >
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  )
}
