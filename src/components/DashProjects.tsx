import { useState } from "react";

export default function DashProjects() {
    const [activeTab, setActiveTab] = useState("Project A");
  return (
    <main className="flex-1 overflow-hidden">
        {/* Tabs for projects */}
        <div className="flex items-center px-6 py-2 border-b bg-white">
          {['Project A', 'Project B'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`mr-4 px-3 py-1 rounded-lg font-medium ${
                activeTab === tab ? 'bg-purple-100 text-purple-700' : 'hover:bg-gray-100'
              }`}
            >
              {tab}
            </button>
          ))}
          <button className="px-2 py-1 rounded-lg border hover:bg-gray-100">+ Add Project</button>
        </div>

        {/* Project Content */}
        <div className="p-6 overflow-y-auto h-full">
          <div className="grid grid-cols-3 gap-6">
            <div className="bg-gray-100 rounded-xl p-4">Not Started</div>
            <div className="bg-gray-100 rounded-xl p-4">In Progress</div>
            <div className="bg-gray-100 rounded-xl p-4">Done</div>
          </div>
        </div>
      </main>
  )
}