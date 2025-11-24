import React, { useState } from 'react';
import { X, Check, Calendar, Tag, Users, Filter } from 'lucide-react';

const ImprovedFiltersPanel = () => {
  const [savedFilters, setSavedFilters] = useState([
    { id: 1, name: 'Urgent', count: 1 }
  ]);
  
  const [selectedQuickFilters, setSelectedQuickFilters] = useState([]);
  const [selectedStatuses, setSelectedStatuses] = useState([]);
  const [selectedPriorities, setSelectedPriorities] = useState([]);
  const [selectedAssignees, setSelectedAssignees] = useState([]);
  const [selectedTags, setSelectedTags] = useState([]);
  const [selectedColors, setSelectedColors] = useState([]);
  const [dueToday, setDueToday] = useState(false);
  const [selectedAttributes, setSelectedAttributes] = useState([]);
  const [dueDate, setDueDate] = useState('');

  const quickFilters = ['My Tasks', 'Unassigned', 'Due This Week', 'Past Due', 'Urgent'];
  const statuses = ['Not Started', 'In Progress', 'Done', 'Shipped', 'Archive'];
  const priorities = ['Standard', 'Priority', 'Urgent'];
  const assignees = ['Sodiq Primary', 'Sodiq Ayilara'];
  const tags = ['admin-request', 'later'];
  const cardColors = [
    { name: 'pink', color: 'bg-rose-300', hover: 'hover:bg-rose-400', ring: 'ring-rose-500' },
    { name: 'blue', color: 'bg-sky-300', hover: 'hover:bg-sky-400', ring: 'ring-sky-500' },
    { name: 'green', color: 'bg-emerald-300', hover: 'hover:bg-emerald-400', ring: 'ring-emerald-500' },
    { name: 'yellow', color: 'bg-amber-300', hover: 'hover:bg-amber-400', ring: 'ring-amber-500' },
    { name: 'purple', color: 'bg-purple-300', hover: 'hover:bg-purple-400', ring: 'ring-purple-500' },
    { name: 'orange', color: 'bg-orange-300', hover: 'hover:bg-orange-400', ring: 'ring-orange-500' },
  ];
  const attributes = ['Has Subtasks', 'Has Links', 'Has Emails'];

  const toggleSelection = (array, setter, item) => {
    setter(array.includes(item) 
      ? array.filter(i => i !== item)
      : [...array, item]
    );
  };

  const clearAllFilters = () => {
    setSelectedQuickFilters([]);
    setSelectedStatuses([]);
    setSelectedPriorities([]);
    setSelectedAssignees([]);
    setSelectedTags([]);
    setSelectedColors([]);
    setDueToday(false);
    setSelectedAttributes([]);
    setDueDate('');
  };

  const getActiveFilterCount = () => {
    return selectedQuickFilters.length + 
           selectedStatuses.length + 
           selectedPriorities.length + 
           selectedAssignees.length + 
           selectedTags.length + 
           selectedColors.length + 
           selectedAttributes.length +
           (dueToday ? 1 : 0) +
           (dueDate ? 1 : 0);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-start justify-center p-8" style={{ fontFamily: "'Inter', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-5px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .filter-pill {
          transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1);
        }
        
        .filter-pill:hover {
          transform: translateY(-1px);
        }
        
        .filter-pill:active {
          transform: translateY(0);
        }
        
        .section-fade-in {
          animation: fadeIn 0.3s ease-out;
        }
        
        .color-filter-button {
          transition: all 0.2s ease;
        }
        
        .color-filter-button:hover {
          transform: scale(1.1);
        }
        
        input:focus {
          outline: none;
        }
      `}</style>

      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-800 to-slate-900 px-8 py-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center">
              <Filter className="w-5 h-5 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-white">Filters</h2>
            {getActiveFilterCount() > 0 && (
              <span className="px-3 py-1 bg-indigo-500 text-white text-sm font-bold rounded-full">
                {getActiveFilterCount()}
              </span>
            )}
          </div>
          <button className="text-slate-300 hover:text-white transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="max-h-[calc(100vh-200px)] overflow-y-auto">
          <div className="p-8 space-y-8">
            {/* Saved Filters */}
            <div className="section-fade-in">
              <div className="mb-4">
                <h3 className="text-lg font-bold text-slate-900 mb-1">Saved Filters</h3>
                <p className="text-sm text-slate-500">One-click presets for your most used filters</p>
              </div>
              <div className="space-y-3">
                {savedFilters.map((filter) => (
                  <button
                    key={filter.id}
                    className="w-full flex items-center justify-between px-5 py-4 bg-gradient-to-r from-indigo-50 to-blue-50 hover:from-indigo-100 hover:to-blue-100 border-2 border-indigo-200 hover:border-indigo-300 rounded-xl transition-all group"
                  >
                    <span className="text-base font-semibold text-slate-900">{filter.name}</span>
                    <span className="px-3 py-1 bg-white text-slate-600 text-sm font-medium rounded-full border border-slate-200 group-hover:border-indigo-300 transition-colors">
                      {filter.count} filter
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <div className="w-2 h-2 bg-indigo-500 rounded-full"></div>
                <span>Saved filters are personal and sync across devices, scoped to the current view: Team</span>
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />

            {/* Quick Filters */}
            <div className="section-fade-in" style={{ animationDelay: '0.05s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Quick Filters</h3>
              <div className="flex flex-wrap gap-2">
                {quickFilters.map((filter) => (
                  <button
                    key={filter}
                    onClick={() => toggleSelection(selectedQuickFilters, setSelectedQuickFilters, filter)}
                    className={`filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all ${
                      selectedQuickFilters.includes(filter)
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {selectedQuickFilters.includes(filter) && (
                      <Check className="w-4 h-4 inline mr-1.5 mb-0.5" />
                    )}
                    {filter}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />

            {/* Status */}
            <div className="section-fade-in" style={{ animationDelay: '0.1s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Status</h3>
              <div className="flex flex-wrap gap-2">
                {statuses.map((status) => (
                  <button
                    key={status}
                    onClick={() => toggleSelection(selectedStatuses, setSelectedStatuses, status)}
                    className={`filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all ${
                      selectedStatuses.includes(status)
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {selectedStatuses.includes(status) && (
                      <Check className="w-4 h-4 inline mr-1.5 mb-0.5" />
                    )}
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />

            {/* Priority */}
            <div className="section-fade-in" style={{ animationDelay: '0.15s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Priority</h3>
              <div className="flex flex-wrap gap-2">
                {priorities.map((priority) => (
                  <button
                    key={priority}
                    onClick={() => toggleSelection(selectedPriorities, setSelectedPriorities, priority)}
                    className={`filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all ${
                      selectedPriorities.includes(priority)
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {selectedPriorities.includes(priority) && (
                      <Check className="w-4 h-4 inline mr-1.5 mb-0.5" />
                    )}
                    {priority}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />

            {/* Assignees */}
            <div className="section-fade-in" style={{ animationDelay: '0.2s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Assignees</h3>
              <div className="flex flex-wrap gap-2">
                {assignees.map((assignee) => (
                  <button
                    key={assignee}
                    onClick={() => toggleSelection(selectedAssignees, setSelectedAssignees, assignee)}
                    className={`filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all ${
                      selectedAssignees.includes(assignee)
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {selectedAssignees.includes(assignee) && (
                      <Check className="w-4 h-4 inline mr-1.5 mb-0.5" />
                    )}
                    {assignee}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />

            {/* Tags */}
            <div className="section-fade-in" style={{ animationDelay: '0.25s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => toggleSelection(selectedTags, setSelectedTags, tag)}
                    className={`filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all ${
                      selectedTags.includes(tag)
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {selectedTags.includes(tag) && (
                      <Check className="w-4 h-4 inline mr-1.5 mb-0.5" />
                    )}
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />

            {/* Card Colors */}
            <div className="section-fade-in" style={{ animationDelay: '0.3s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Card Colors</h3>
              <div className="flex gap-3">
                {cardColors.map((color) => (
                  <button
                    key={color.name}
                    onClick={() => toggleSelection(selectedColors, setSelectedColors, color.name)}
                    className={`color-filter-button w-14 h-14 rounded-full ${color.color} ${color.hover} ${
                      selectedColors.includes(color.name) 
                        ? `ring-4 ${color.ring} scale-110` 
                        : 'hover:shadow-lg'
                    } transition-all flex items-center justify-center`}
                  >
                    {selectedColors.includes(color.name) && (
                      <Check className="w-6 h-6 text-white drop-shadow-lg" strokeWidth={3} />
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />

            {/* Due Date */}
            <div className="section-fade-in" style={{ animationDelay: '0.35s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Due Date</h3>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setDueToday(!dueToday)}
                  className={`filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all ${
                    dueToday
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {dueToday && <Check className="w-4 h-4 inline mr-1.5 mb-0.5" />}
                  Due Today
                </button>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="px-4 py-2.5 border-2 border-slate-200 rounded-full text-sm font-medium text-slate-700 hover:border-slate-300 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all cursor-pointer"
                />
              </div>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />

            {/* Task Attributes */}
            <div className="section-fade-in" style={{ animationDelay: '0.4s' }}>
              <h3 className="text-lg font-bold text-slate-900 mb-4">Task Attributes</h3>
              <div className="flex flex-wrap gap-2">
                {attributes.map((attr) => (
                  <button
                    key={attr}
                    onClick={() => toggleSelection(selectedAttributes, setSelectedAttributes, attr)}
                    className={`filter-pill px-5 py-2.5 rounded-full text-sm font-medium border-2 transition-all ${
                      selectedAttributes.includes(attr)
                        ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {selectedAttributes.includes(attr) && (
                      <Check className="w-4 h-4 inline mr-1.5 mb-0.5" />
                    )}
                    {attr}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="sticky bottom-0 bg-gradient-to-t from-white via-white to-white/95 px-8 py-6 border-t-2 border-slate-200 flex items-center justify-end gap-3">
          <button
            onClick={clearAllFilters}
            className="px-6 py-3 bg-white border-2 border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold rounded-xl transition-all"
          >
            Clear All Filters
          </button>
          <button className="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all shadow-lg shadow-indigo-600/30 hover:shadow-xl hover:shadow-indigo-600/40 flex items-center gap-2">
            <Check className="w-5 h-5" />
            Apply Filter
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImprovedFiltersPanel;