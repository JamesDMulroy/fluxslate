import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { invoke } from '@tauri-apps/api/core'

/** Port where the embedded FluxSlate collab server listens */
export const COLLAB_PORT = 18436
export const COLLAB_URL = `ws://localhost:${COLLAB_PORT}`
export const COLLAB_HTTP = `http://localhost:${COLLAB_PORT}`

export interface CollabSession {
  doc: Y.Doc
  provider: WebsocketProvider
  roomId: string
  destroy: () => void
  isConnected: () => boolean
}

/** Generate an unguessable room ID */
export function generateRoomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

/** Create a Yjs collaborative session connected to the FluxSlate collab server */
export async function createCollabSession(roomId: string): Promise<CollabSession> {
  const token = await invoke<string>('collab_token')
  const doc = new Y.Doc()
  const provider = new WebsocketProvider(COLLAB_URL, roomId, doc, {
    connect: true,
    params: { token },
    resyncInterval: 10000,
  })
  return {
    doc,
    provider,
    roomId,
    destroy: () => { provider.disconnect(); doc.destroy() },
    isConnected: () => provider.wsconnected,
  }
}

/** Check if the embedded collab server is reachable */
export async function isCollabServerAvailable(): Promise<boolean> {
  return fetch(`${COLLAB_HTTP}/health`).then(r => r.ok).catch(() => false)
}
