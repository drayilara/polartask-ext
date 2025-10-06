import { useState } from "react"
import DashHeader from "./DashHeader"
import DashProjects from "./DashProjects"
import Modal from "./Modal"
import InviteMember from "./InviteMember"
import SettingsModal from "./SettingsModal"
import ToastContainer from "./Toast"
import { ToastProvider } from "~/context/ToastContext"

export default function DashboardWrapper() {
  const [inviteModalOpen, setInviteModalOpen] = useState<boolean>(false)
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false)

  const handleOpenInviteModal = () => {
    console.log("clicked open modal")
    setInviteModalOpen(true)
  }

  const handleOpenSettingsModal = () => {
    setSettingsModalOpen(true)
  }

  return (
    <ToastProvider>
      <div className="flex flex-col h-screen w-full bg-gray-50 pb-[80px]">
        <Modal
          open={inviteModalOpen}
          onClose={() => setInviteModalOpen(false)}
          ariaLabel="Invite Member"
        >
          <InviteMember />
        </Modal>

        <SettingsModal
          open={settingsModalOpen}
          onClose={() => setSettingsModalOpen(false)}
        />

        <DashHeader
          onInviteMemberClick={handleOpenInviteModal}
          onSettingsClick={handleOpenSettingsModal}
        />

        <DashProjects />

        <ToastContainer />
      </div>
    </ToastProvider>
  )
}
