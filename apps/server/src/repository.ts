import { MongoClient, type Collection } from "mongodb";
import type { PersistedGameSession } from "@sda/shared";

export interface SessionRepository {
  findCurrent(): Promise<PersistedGameSession | null>;
  save(session: PersistedGameSession): Promise<void>;
  close(): Promise<void>;
}

export class MemorySessionRepository implements SessionRepository {
  private session: PersistedGameSession | null = null;
  async findCurrent() { return this.session ? structuredClone(this.session) : null; }
  async save(session: PersistedGameSession) {
    this.session = structuredClone(session);
  }
  async close() {}
}

export class MongoSessionRepository implements SessionRepository {
  private constructor(
    private readonly client: MongoClient,
    private readonly collection: Collection<PersistedGameSession>,
  ) {}

  static async connect(uri: string, databaseName: string) {
    const client = new MongoClient(uri);
    await client.connect();
    const database = client.db(databaseName);
    const collection = database.collection<PersistedGameSession>("game_sessions");
    await collection.createIndex({ showKey: 1 }, { unique: true });
    await database.collection("game_plans").createIndex({ name: 1 }, { unique: true });
    await database.collection("minigame_content").createIndex(
      { minigameId: 1, schemaVersion: 1 }, { unique: true },
    );
    return new MongoSessionRepository(client, collection);
  }

  async findCurrent() {
    return this.collection.findOne({ showKey: "main" }, { projection: { _id: 0 } });
  }
  async save(session: PersistedGameSession) {
    await this.collection.replaceOne({ showKey: "main" }, session, { upsert: true });
  }
  async close() { await this.client.close(); }
}

export const createSessionRepository = async (mongoUri: string | undefined, databaseName: string) => {
  if (!mongoUri) {
    console.warn("MONGODB_URI is not set; using volatile in-memory storage.");
    return new MemorySessionRepository();
  }
  return MongoSessionRepository.connect(mongoUri, databaseName);
};
