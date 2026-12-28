import type { EmitterEvents, EmitterSubscription } from './types';

type Handler<Event extends keyof EmitterEvents> = (
  response: EmitterEvents[Event]
) => void;

/**
 * Delivers preference events from the native SDK. Get it as
 * `SuprSend.emitter`.
 */
export interface SuprSendEmitter {
  /**
   * Calls `handler` each time `event` occurs, until `remove()` is called on
   * the returned subscription.
   */
  on<Event extends keyof EmitterEvents>(
    event: Event,
    handler: Handler<Event>
  ): EmitterSubscription;

  /**
   * Stops calling `handler` for `event`. Without a handler, removes every
   * handler of that event.
   */
  off<Event extends keyof EmitterEvents>(
    event: Event,
    handler?: Handler<Event>
  ): void;
}

/**
 * Creates the emitter and the function that feeds it. `onListen` runs each
 * time a handler is added, so native events start reaching JavaScript.
 */
export function createEmitter(onListen: () => void): {
  emitter: SuprSendEmitter;
  emit: <Event extends keyof EmitterEvents>(
    event: Event,
    response: EmitterEvents[Event]
  ) => void;
} {
  const handlers = new Map<keyof EmitterEvents, Set<Handler<any>>>();

  const emitter: SuprSendEmitter = {
    on(event, handler) {
      onListen();
      let eventHandlers = handlers.get(event);
      if (eventHandlers === undefined) {
        eventHandlers = new Set();
        handlers.set(event, eventHandlers);
      }
      eventHandlers.add(handler);
      return { remove: () => emitter.off(event, handler) };
    },
    off(event, handler) {
      if (handler === undefined) {
        handlers.delete(event);
      } else {
        handlers.get(event)?.delete(handler);
      }
    },
  };

  return {
    emitter,
    emit(event, response) {
      // Copied, so a handler can remove itself or others while they run.
      for (const handler of [...(handlers.get(event) ?? [])]) {
        try {
          handler(response);
        } catch (error) {
          console.error(`[SuprSend] error in a '${event}' handler`, error);
        }
      }
    },
  };
}
