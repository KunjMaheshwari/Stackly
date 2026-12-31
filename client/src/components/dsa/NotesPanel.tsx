import React from 'react';
import { ProjectNotes } from '@devspace/shared';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';

const FIELDS: Array<{
  key: keyof ProjectNotes;
  label: string;
  placeholder: string;
  rows: number;
}> = [
  {
    key: 'observations',
    label: 'Problem Observations',
    placeholder: 'Constraints, input bounds, monotonicity, invariants...',
    rows: 3,
  },
  {
    key: 'initialApproach',
    label: 'Initial Approach',
    placeholder: 'Brute-force baseline idea...',
    rows: 3,
  },
  {
    key: 'optimizedApproach',
    label: 'Optimized Approach',
    placeholder: 'Optimal data structure / algorithm strategy...',
    rows: 3,
  },
  {
    key: 'timeComplexity',
    label: 'Time Complexity',
    placeholder: 'e.g. O(N log N)',
    rows: 1,
  },
  {
    key: 'spaceComplexity',
    label: 'Space Complexity',
    placeholder: 'e.g. O(N)',
    rows: 1,
  },
  {
    key: 'edgeCases',
    label: 'Edge Cases',
    placeholder: 'Empty input, single element, integer overflow, duplicates...',
    rows: 3,
  },
];

export const NotesPanel: React.FC = () => {
  const { getActiveProject, updateNotes } = useWorkspaceStore();
  const project = getActiveProject();
  if (!project) return null;

  return (
    <div className="p-3 space-y-3 overflow-y-auto h-full">
      {FIELDS.map((field) => (
        <div key={field.key} className="space-y-1">
          <label className="block text-[11px] font-medium text-text-secondary">
            {field.label}
          </label>
          {field.rows === 1 ? (
            <input
              type="text"
              value={project.notes[field.key]}
              onChange={(e) => updateNotes({ [field.key]: e.target.value })}
              placeholder={field.placeholder}
              className="w-full rounded-md border border-border-default bg-bg-primary px-2.5 py-1.5 font-mono text-xs text-text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
            />
          ) : (
            <textarea
              rows={field.rows}
              value={project.notes[field.key]}
              onChange={(e) => updateNotes({ [field.key]: e.target.value })}
              placeholder={field.placeholder}
              className="w-full resize-y rounded-md border border-border-default bg-bg-primary px-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:border-accent-primary focus:outline-none"
            />
          )}
        </div>
      ))}
    </div>
  );
};
