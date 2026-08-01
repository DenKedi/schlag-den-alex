import type { ProtocolError } from "@sda/shared";

export class GameError extends Error {
  constructor(public readonly protocol: ProtocolError) {
    super(protocol.message);
  }
}
export const asProtocolError = (error: unknown): ProtocolError => {
  if (error instanceof GameError) return error.protocol;
  console.error(error);
  return { code: "INTERNAL_ERROR", message: "Der Server konnte die Aktion nicht ausführen." };
};
export const fail = (code: ProtocolError["code"], message: string): never => {
  throw new GameError({ code, message });
};
