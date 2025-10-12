// FeedbackSupportButton.tsx
type FeedbackSupportButtonProps = {
  onClick: () => void
}

export default function FeedbackSupportButton({ onClick }: FeedbackSupportButtonProps) {
  return (
    <button
      onClick={onClick}
      className="fixed bottom-6 left-6 z-50 px-4 py-3 bg-purple-600 text-white rounded-full shadow-lg hover:bg-purple-700 transition-all hover:scale-105 flex items-center gap-2 font-medium"
      aria-label="Get Help"
    >
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z"
        />
      </svg>
      Get Help
    </button>
  )
}
