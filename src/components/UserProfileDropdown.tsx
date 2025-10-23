// UserProfileDropdown.tsx
import { Menu } from "@headlessui/react"
import { useRef, useState } from "react"
import { Settings, LogOut } from "lucide-react"
import Portal from "./Portal"
import { useCurrentUserRole } from "~/hooks/useCurrentUserRole"

type UserProfileDropdownProps = {
  userDoc: any
  onSettingsClick: () => void
  onLogOut: () => void
}

export default function UserProfileDropdown({
  userDoc,
  onSettingsClick,
  onLogOut
}: UserProfileDropdownProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [position, setPosition] = useState({ top: 0, left: 0 })

  // Get user's role in active workspace
  const { role } = useCurrentUserRole(userDoc?.activeWorkspaceId, userDoc?.uid)

  const updatePosition = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      setPosition({
        top: rect.bottom + 8,
        left: rect.right - 256 // 256px = w-64 (16rem * 16px)
      })
    }
  }

  // Get display name, fallback to email
  const displayName = userDoc?.displayName || userDoc?.email?.split("@")[0] || "User"
  const email = userDoc?.email || ""

  // Get first letter for avatar fallback
  const initial = displayName.charAt(0).toUpperCase()

  // Get user photo (prefer custom, fallback to Google photo)
  const photoURL = userDoc?.customPhotoURL || userDoc?.photoURL

  // Capitalize role for display
  const roleLabel = role ? role.charAt(0).toUpperCase() + role.slice(1) : null

  return (
    <Menu as="div" className="relative inline-block text-left">
      {({ open }) => (
        <>
          <Menu.Button
            ref={buttonRef}
            onClick={updatePosition}
            className="flex items-center justify-center w-8 h-8 rounded-full focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 hover:ring-2 hover:ring-slate-200 active:scale-95 transition-all duration-[var(--motion-d1)]"
            aria-label="User profile"
          >
            {photoURL ? (
              <img
                src={photoURL}
                alt={displayName}
                className="w-8 h-8 rounded-full object-cover"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-medium text-sm grid place-items-center">
                {initial}
              </div>
            )}
          </Menu.Button>

          {open && (
            <Portal>
              <Menu.Items
                static
                className="w-64 origin-top-right rounded-2xl border border-slate-200 bg-white shadow-lg focus:outline-none animate-menu-in"
                style={{
                  position: 'fixed',
                  top: `${position.top}px`,
                  left: `${position.left}px`,
                  zIndex: 10000
                }}
              >
                <div className="py-1">
                  {/* User Info Section - Not clickable */}
                  <div className="px-4 py-3 flex items-center gap-3">
                    {photoURL ? (
                      <img
                        src={photoURL}
                        alt={displayName}
                        className="w-10 h-10 rounded-full object-cover flex-shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 font-semibold text-base grid place-items-center flex-shrink-0">
                        {initial}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {displayName}
                        </p>
                        {roleLabel && (
                          <span className="rounded-full bg-indigo-100 text-indigo-700 px-2 py-0.5 text-xs font-medium whitespace-nowrap">
                            {roleLabel}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {email}
                      </p>
                    </div>
                  </div>

                  {/* Divider */}
                  <div className="border-t border-slate-200 my-1" />

                  {/* Settings */}
                  <Menu.Item>
                    {({ active }) => (
                      <button
                        onClick={onSettingsClick}
                        className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors duration-[var(--motion-d1)] ${
                          active ? "bg-indigo-50 text-slate-900" : "text-slate-600"
                        }`}
                      >
                        <Settings className="w-4 h-4" />
                        Settings
                      </button>
                    )}
                  </Menu.Item>

                  {/* Divider */}
                  <div className="border-t border-slate-200 my-1" />

                  {/* Log Out */}
                  <Menu.Item>
                    {({ active }) => (
                      <button
                        onClick={onLogOut}
                        className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors duration-[var(--motion-d1)] ${
                          active ? "bg-rose-50 text-rose-700" : "text-rose-600"
                        }`}
                      >
                        <LogOut className="w-4 h-4" />
                        Log Out
                      </button>
                    )}
                  </Menu.Item>
                </div>
              </Menu.Items>
            </Portal>
          )}

          {/* Motion styles - per PolarTask design system */}
          <style>{`
            @keyframes menu-in {
              0% {
                opacity: 0;
                transform: translateY(-8px);
              }
              100% {
                opacity: 1;
                transform: translateY(0);
              }
            }
            .animate-menu-in {
              animation: menu-in 180ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
            }
          `}</style>
        </>
      )}
    </Menu>
  )
}
