export default function WelcomeScreen({ onSignIn }) {
  return (
    <div className="flex flex-col items-center justify-center bg-white px-4">
      <h1 className="text-4xl font-extrabold text-gray-900 mb-4 text-center">
        Welcome to PolarTask!
      </h1>
      <p className="text-center text-gray-600 max-w-md mb-8">
        Manage your tasks right inside Gmail. Stay organized and get more done with a simple, powerful interface.
      </p>
      <button
        onClick={onSignIn}
        className="px-6 py-3 rounded-md bg-blue-600 text-white font-medium shadow-md hover:bg-blue-700 focus:outline-none transition"
      >
        Sign in with Google
      </button>
      <button
        className="mt-4 text-sm text-gray-600 hover:text-gray-900 focus:outline-none"
        onClick={() => alert('Learn more placeholder')}
      >
        Learn more about PolarTask
      </button>
    </div>
  )
}