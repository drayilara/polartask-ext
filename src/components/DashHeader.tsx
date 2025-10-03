import { useAuth } from "~/hooks/useAuth"

export default function DashHeader({ onInviteMemberClick }: { onInviteMemberClick: () => void }) {
  const {softLogOut} = useAuth()
  return (
    <header className="flex items-center justify-between bg-white">
        {/* Left section: title + view options */}
        <div className="flex items-center space-x-4">
          <h1 className="text-xl font-semibold">Dashboard</h1>
        </div>

        {/* Right section: search, filters, actions */}
        <div className="flex items-center space-x-3">
          <button onClick={softLogOut} className="px-3 py-1 rounded-lg border hover:bg-gray-100">Logout</button>
          <button className="px-3 py-1 rounded-lg border hover:bg-gray-100">Settings</button>
          <button onClick={onInviteMemberClick} className="px-4 py-1 rounded-lg bg-purple-600 text-white font-medium">
            Invite Member
          </button>
        </div>
      </header>
  )
}