import { useState, useEffect } from 'react';

interface AwarenessUser {
  id: string;
  name: string;
  color: string;
  cursorPos: number;
  lastActive: number;
}

interface CollabPresenceProps {
  /** Yjs WebsocketProvider instance (must expose .awareness) */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  provider: any | null;
  localClientId: number | null;
}

/** Presence indicators showing colored avatars for connected collaborators via Yjs awareness. */
export function CollabPresence({ provider, localClientId }: CollabPresenceProps) {
  const [users, setUsers] = useState<AwarenessUser[]>([]);

  useEffect(() => {
    if (!provider?.awareness) return;

    const awareness = provider.awareness;

    const update = () => {
      const states: AwarenessUser[] = [];
      awareness.getStates().forEach((state: { user?: { name?: string; color?: string }; cursor?: { head?: number } }, clientId: number) => {
        if (clientId === localClientId) return;
        const u = state.user;
        if (!u) return;
        states.push({
          id: String(clientId),
          name: u.name ?? `User ${clientId}`,
          color: u.color ?? '#c0865a',
          cursorPos: state.cursor?.head ?? 0,
          lastActive: Date.now(),
        });
      });
      setUsers(states);
    };

    awareness.on('change', update);
    update();
    return () => { awareness.off('change', update); };
  }, [provider, localClientId]);

  if (users.length === 0) return null;

  return (
    <div className="flex items-center gap-1 px-2 py-1 select-none">
      <div className="flex -space-x-2">
        {users.slice(0, 5).map(user => (
          <CursorAvatar key={user.id} user={user} />
        ))}
        {users.length > 5 && (
          <div
            className="w-7 h-7 rounded-full border-2 border-white bg-gray-200 flex items-center justify-center text-xs font-medium text-gray-600"
            title={`${users.length - 5} more`}
          >
            +{users.length - 5}
          </div>
        )}
      </div>

      <div className="relative group ml-1">
        <span className="text-xs text-fp-text-muted cursor-default">
          {users.length} online
        </span>
        <div className="absolute right-0 top-full mt-1 w-48 bg-fp-surface border border-fp-border rounded-lg shadow-lg p-2 hidden group-hover:block z-50">
          {users.map(user => (
            <div key={user.id} className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-fp-bg-secondary text-xs">
              <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: user.color }} />
              <span className="flex-1 truncate text-fp-text">{user.name}</span>
              <span className="text-fp-accent">active</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CursorAvatar({ user }: { user: AwarenessUser }) {
  const initials = user.name
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-[10px] font-bold text-white"
      style={{ backgroundColor: user.color }}
      title={user.name}
    >
      {initials}
    </div>
  );
}
