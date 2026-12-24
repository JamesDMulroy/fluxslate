import { Users, Circle } from '../lib/icons';
import { useState } from 'react';

interface Collaborator {
  id: string;
  name: string;
  color: string;
  cursorPosition: number;
  selection?: { start: number; end: number };
}

export function CollaborativeEditing({
  collaborators,
  content,
}: {
  collaborators: Collaborator[];
  content: string;
  localCursor?: number;
}) {
  const [showCollaborators, setShowCollaborators] = useState(true);

  const getCursorPosition = (position: number) => {
    const lines = content.substring(0, position).split('\n');
    const line = lines.length;
    const col = lines[lines.length - 1].length;
    return { line, col };
  };

  return (
    <div className="w-80 bg-white border-l flex flex-col h-full">
      <div className="p-4 border-b">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Users size={20} className="text-[var(--fp-accent)]" />
            <h3 className="font-semibold">Collaborators</h3>
            <span className="text-sm text-gray-500">({collaborators.length})</span>
          </div>
          <button
            onClick={() => setShowCollaborators(!showCollaborators)}
            className="text-sm text-[var(--fp-accent)] hover:text-[var(--fp-accent-hover)]"
          >
            {showCollaborators ? 'Hide' : 'Show'}
          </button>
        </div>
      </div>

      {showCollaborators && (
        <div className="flex-1 overflow-y-auto p-4">
          {collaborators.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              <Users size={48} className="mx-auto mb-4 text-gray-300" />
              <p className="text-sm">No other collaborators</p>
              <p className="text-xs mt-2">Share this document to collaborate</p>
            </div>
          ) : (
            <div className="space-y-3">
              {collaborators.map((collab) => {
                const pos = getCursorPosition(collab.cursorPosition);
                return (
                  <div key={collab.id} className="border rounded p-3">
                    <div className="flex items-center gap-3 mb-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: collab.color }}
                      />
                      <div className="flex-1">
                        <div className="font-medium text-sm">{collab.name}</div>
                        <div className="text-xs text-gray-600">
                          Line {pos.line}, Col {pos.col}
                        </div>
                      </div>
                      <Circle
                        size={8}
                        className="fill-green-500 text-green-500"
                      />
                    </div>

                    {collab.selection && (
                      <div className="mt-2 p-2 bg-gray-50 rounded text-xs">
                        <div className="text-gray-600 mb-1">Currently selecting:</div>
                        <div className="font-mono">
                          {content.substring(
                            collab.selection.start,
                            Math.min(collab.selection.end, collab.selection.start + 50)
                          )}
                          {collab.selection.end - collab.selection.start > 50 && '...'}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

    </div>
  );
}
