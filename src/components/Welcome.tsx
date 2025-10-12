import { useState } from "react"
import FeedbackSupportButton from "./FeedbackSupportButton"
import GetHelpModal from "./GetHelpModal"
import { ToastProvider } from "~/context/ToastContext"
import ToastContainer from "./Toast"

export default function WelcomeScreen({ onSignIn }) {
  const [helpModalOpen, setHelpModalOpen] = useState(false)

  return (
    <ToastProvider>
      <div className="flex flex-col items-center justify-center bg-white px-4">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-4 text-center">
          Welcome to PolarTask!
        </h1>
        <p className="text-center text-slate-600 max-w-md mb-8">
          Manage your tasks right inside Gmail. Stay organized and get more done with a simple, powerful interface.
        </p>
        <button
          onClick={onSignIn}
          className="px-6 py-3 rounded-xl bg-indigo-600 text-white font-medium shadow-elev-1 hover:bg-indigo-700 hover:shadow-elev-2 focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-all duration-d1"
        >
          Sign in with Google
        </button>
        <button
          className="mt-4 text-sm text-slate-600 hover:text-slate-900 focus:outline-none transition-colors duration-d1"
          onClick={() => alert('Learn more placeholder')}
        >
          Learn more about PolarTask
        </button>

        {/* Floating Help Button */}
        <FeedbackSupportButton onClick={() => setHelpModalOpen(true)} />

        {/* Help Modal */}
        <GetHelpModal open={helpModalOpen} onClose={() => setHelpModalOpen(false)} />

        {/* Toast Container */}
        <ToastContainer />
      </div>
    </ToastProvider>
  )
}