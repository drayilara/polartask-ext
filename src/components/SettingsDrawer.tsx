import { useState } from "react"
import { Drawer } from "./Drawer"
import AccountSection from "./settings/AccountSection"
import WorkspaceGeneralSection from "./settings/WorkspaceGeneralSection"
import PeopleManagementSection from "./settings/PeopleManagementSection"
import NotificationsSection from "./settings/NotificationsSection"
import BillingSection from "./settings/BillingSection"
import { useUser } from "~/hooks/useUser"
import { useCurrentUserRole } from "~/hooks/useCurrentUserRole"

type SettingsDrawerProps = {
  open: boolean
  onClose: () => void
}

type TabId = "account" | "workspace" | "people" | "notifications" | "billing"

type Tab = {
  id: TabId
  label: string
  section?: "ACCOUNT" | "WORKSPACE"
  icon: (isActive: boolean) => JSX.Element
}

const tabs: Tab[] = [
  {
    id: "account",
    label: "Account",
    section: "ACCOUNT",
    icon: (isActive) => (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    )
  },
  {
    id: "workspace",
    label: "Workspace",
    section: "WORKSPACE",
    icon: (isActive) => (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    )
  },
  {
    id: "people",
    label: "People",
    section: "WORKSPACE",
    icon: (isActive) => (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
      </svg>
    )
  },
  {
    id: "notifications",
    label: "Notifications",
    section: "WORKSPACE",
    icon: (isActive) => (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
      </svg>
    )
  },
  {
    id: "billing",
    label: "Billing",
    section: "WORKSPACE",
    icon: (isActive) => (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.6}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
      </svg>
    )
  }
]

/* ---------- Content Components ---------- */

function AccountContent() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">Account</h2>
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <AccountSection />
      </div>
    </div>
  )
}

function WorkspaceContent() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">Workspace</h2>
      <WorkspaceGeneralSection />
    </div>
  )
}

function PeopleContent() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">People</h2>
      <PeopleManagementSection />
    </div>
  )
}

function NotificationsContent() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">Notifications</h2>
      <NotificationsSection />
    </div>
  )
}

function BillingContent() {
  return (
    <div className="max-w-2xl">
      <h2 className="text-lg font-semibold text-slate-900 mb-6">Billing</h2>
      <BillingSection />
    </div>
  )
}

export default function SettingsDrawer({ open, onClose }: SettingsDrawerProps) {
  const [activeTab, setActiveTab] = useState<TabId>("account")
  const { userDoc } = useUser()
  const { role } = useCurrentUserRole(userDoc?.activeWorkspaceId, userDoc?.uid)

  // Check if user is admin or owner
  const isAdminOrOwner = role === "admin" || role === "owner"

  // Filter tabs based on role - only show workspace, people, and billing to admins/owners
  const availableTabs = tabs.filter(tab => {
    if (tab.id === "workspace" || tab.id === "people" || tab.id === "billing") {
      return isAdminOrOwner
    }
    return true
  })

  return (
    <Drawer
      isOpen={open}
      onClose={onClose}
      title="Settings"
    >
      <div className="flex h-full -mx-6 -mt-6 mb-0">
        {/* Sidebar Navigation */}
        <div className="w-64 flex-shrink-0 bg-slate-50 border-r border-slate-200 flex flex-col overflow-hidden">
          <div className="py-6">
            {/* Account Section */}
            <div className="mb-6">
              <div className="px-6 mb-2">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  ACCOUNT
                </h4>
              </div>
              <nav className="space-y-1 px-3">
                {availableTabs
                  .filter((tab) => tab.section === "ACCOUNT")
                  .map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors ${
                        activeTab === tab.id
                          ? "bg-indigo-100 text-indigo-700 font-medium"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                      style={{
                        transitionDuration: "var(--motion-d1)",
                        transitionTimingFunction: "var(--ease-standard)"
                      }}
                    >
                      {tab.icon(activeTab === tab.id)}
                      <span>{tab.label}</span>
                    </button>
                  ))}
              </nav>
            </div>

            {/* Workspace Section */}
            <div>
              <div className="px-6 mb-2">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  WORKSPACE
                </h4>
              </div>
              <nav className="space-y-1 px-3">
                {availableTabs
                  .filter((tab) => tab.section === "WORKSPACE")
                  .map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg transition-colors ${
                        activeTab === tab.id
                          ? "bg-indigo-100 text-indigo-700 font-medium"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                      style={{
                        transitionDuration: "var(--motion-d1)",
                        transitionTimingFunction: "var(--ease-standard)"
                      }}
                    >
                      {tab.icon(activeTab === tab.id)}
                      <span>{tab.label}</span>
                    </button>
                  ))}
              </nav>
            </div>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-white overflow-hidden">
          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6">
            {activeTab === "account" && <AccountContent />}
            {activeTab === "workspace" && isAdminOrOwner && <WorkspaceContent />}
            {activeTab === "people" && isAdminOrOwner && <PeopleContent />}
            {activeTab === "notifications" && <NotificationsContent />}
            {activeTab === "billing" && isAdminOrOwner && <BillingContent />}
          </div>
        </div>
      </div>
    </Drawer>
  )
}