import { newId } from './utils/crypto.js';

class EventBus {
  constructor() {
    this.clients = new Map();
  }

  addClient({ res, userId = null, role = 'guest', watchAlertId = null }) {
    const id = newId('sse');
    const client = { id, res, userId, role, watchAlertId };
    this.clients.set(id, client);

    res.write(`event: connected\ndata: ${JSON.stringify({ clientId: id, ts: new Date().toISOString() })}\n\n`);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        this.removeClient(id);
      }
    }, 25000);

    client.keepAlive = keepAlive;
    return id;
  }

  removeClient(id) {
    const client = this.clients.get(id);
    if (!client) return;
    clearInterval(client.keepAlive);
    this.clients.delete(id);
  }

  emit(eventName, payload, filterFn = null) {
    const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const [id, client] of this.clients.entries()) {
      if (filterFn && !filterFn(client)) continue;
      try {
        client.res.write(data);
      } catch {
        this.removeClient(id);
      }
    }
  }

  emitAlertEvent(eventName, alertPayload) {
    this.emit(eventName, alertPayload, (client) => {
      if (client.role === 'admin' || client.role === 'volunteer') return true;
      if (client.userId && alertPayload.userId && client.userId === alertPayload.userId) return true;
      if (client.watchAlertId && alertPayload.id && client.watchAlertId === alertPayload.id) return true;
      return false;
    });
  }
}

export const eventBus = new EventBus();
