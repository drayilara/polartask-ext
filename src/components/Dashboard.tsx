import { useState } from "react";
import DashHeader from "./DashHeader";
import DashProjects from "./DashProjects";
import Modal from "./Modal";
import InviteMember from "./InviteMember";


export default function DashboardWrapper() {
  const [inviteModalOpen, setInviteModalOpen] = useState<boolean>(false);

  const handleOpenInviteModal = () => {
    console.log("clicked open modal")
    setInviteModalOpen(true);
  };

  return (
  <div className="flex flex-col h-screen w-full bg-gray-50 pb-[80px] ">
      <Modal
        open={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        ariaLabel="Invite Member"
      >
        <InviteMember />
      </Modal>
      <DashHeader 
        onInviteMemberClick={handleOpenInviteModal}
      />
      <DashProjects />
    </div>
  );
}
