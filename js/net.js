import { ROOM, FIREBASE } from './config.js';

const SDK = 'https://www.gstatic.com/firebasejs/10.14.1/';

// Each player only ever writes their own packet, and reads the other's.
export async function connect(me, onPacket) {
  const peer = me === 'body' ? 'mariam' : 'body';

  if (!FIREBASE) {
    const ch = new BroadcastChannel('date-' + ROOM);
    ch.onmessage = (e) => { if (e.data.from === peer) onPacket(e.data.p); };
    return { send: (p) => ch.postMessage({ from: me, p }) };
  }

  const { initializeApp } = await import(SDK + 'firebase-app.js');
  const { getDatabase, ref, set, onValue, onDisconnect } = await import(SDK + 'firebase-database.js');
  const db = getDatabase(initializeApp(FIREBASE));
  const mine = ref(db, `rooms/${ROOM}/${me}`);
  let first = true;
  onValue(ref(db, `rooms/${ROOM}/${peer}`), (snap) => {
    const v = snap.val();
    // The first value may be left over from an old visit, so it doesn't count as "online".
    if (first) { first = false; return; }
    if (typeof v === 'string') { try { onPacket(JSON.parse(v)); } catch { /* ignore a bad packet */ } }
  });
  onDisconnect(mine).remove();
  return { send: (p) => { set(mine, JSON.stringify(p)).catch((e) => console.warn('send failed', e.message)); } };
}
