// FeedbackDropdown.tsx
import { Menu } from "@headlessui/react"
import { useRef, useState } from "react"
import { MessageCircle } from "lucide-react"
import Portal from "./Portal"

type FeedbackDropdownProps = {
  onGetHelpClick: () => void
  onGiveFeedbackClick: () => void
}

export default function FeedbackDropdown({ onGetHelpClick, onGiveFeedbackClick }: FeedbackDropdownProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [position, setPosition] = useState({ top: 0, left: 0 })

  const handleJoinSlack = () => {
    const slackLink = process.env.PLASMO_PUBLIC_SLACK_JOIN_LINK
    if (slackLink) {
      window.open(slackLink, "_blank", "noopener,noreferrer")
    }
  }

  const handleTalkToFounder = () => {
    // Open calendar link to book a chat with the founder
    window.open("https://cal.com/sodiq-ayilara-vlppxg/30min", "_blank", "noopener,noreferrer")
  }

  const updatePosition = () => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect()
      setPosition({
        top: rect.bottom + 8,
        left: rect.right - 224 // 224px = w-56 (14rem * 16px)
      })
    }
  }

  return (
    <Menu as="div" className="relative inline-block text-left">
      {({ open }) => (
        <>
          <Menu.Button
            ref={buttonRef}
            onClick={updatePosition}
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-400 active:scale-[0.98] transition-[transform,background-color] duration-[var(--motion-d1)]"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
              />
            </svg>
            Get Help
          </Menu.Button>

          {open && (
            <Portal>
              <Menu.Items
                static
                className="w-56 origin-top-right rounded-2xl border border-slate-200 bg-white shadow-lg focus:outline-none animate-menu-in"
                style={{
                  position: 'fixed',
                  top: `${position.top}px`,
                  left: `${position.left}px`,
                  zIndex: 10000
                }}
              >
          <div className="py-1">
            <Menu.Item>
              {({ active }) => (
                <button
                  onClick={onGetHelpClick}
                  className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors duration-[var(--motion-d1)] ${
                    active ? "bg-indigo-50 text-slate-900" : "text-slate-600"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z"
                    />
                  </svg>
                  Get Help
                </button>
              )}
            </Menu.Item>
            <Menu.Item>
              {({ active }) => (
                <button
                  onClick={onGiveFeedbackClick}
                  className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors duration-[var(--motion-d1)] ${
                    active ? "bg-indigo-50 text-slate-900" : "text-slate-600"
                  }`}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.8}
                      d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
                    />
                  </svg>
                  Give Feedback
                </button>
              )}
            </Menu.Item>
            <Menu.Item>
              {({ active }) => (
                <button
                  onClick={handleJoinSlack}
                  className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors duration-[var(--motion-d1)] ${
                    active ? "bg-indigo-50 text-slate-900" : "text-slate-600"
                  }`}
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313zM8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312zM18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312zM15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z" />
                  </svg>
                  Join Slack
                </button>
              )}
            </Menu.Item>
            <Menu.Item>
              {({ active }) => (
                <button
                  onClick={handleTalkToFounder}
                  className={`w-full px-3 py-2 text-left text-sm flex items-center gap-2 transition-colors duration-[var(--motion-d1)] ${
                    active ? "bg-indigo-50 text-slate-900" : "text-slate-600"
                  }`}
                >
                  <MessageCircle className="w-5 h-5" strokeWidth={1.8} />
                  Talk to founder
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
