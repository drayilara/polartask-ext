import Modal from "./Modal"
import AccountSection from "./settings/AccountSection"
import WorkspaceSection from "./settings/WorkspaceSection"
import NotificationsSection from "./settings/NotificationsSection"

type SettingsModalProps = {
  open: boolean
  onClose: () => void
}

export default function SettingsModal({ open, onClose }: SettingsModalProps) {
  return (
    <Modal open={open} onClose={onClose} ariaLabel="Settings">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Settings</h2>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100"
            aria-label="Close settings"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Account Section - Always Visible */}
        <AccountSection />

        {/* Accordion Sections */}
        <div className="space-y-2">
          <WorkspaceSection />
          <NotificationsSection />
        </div>
      </div>
    </Modal>
  )
}
