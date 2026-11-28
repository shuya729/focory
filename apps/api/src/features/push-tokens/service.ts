import { SaveFailedError } from "../../errors";
import type {
  PushTokensRepository,
  SavePushTokenInput,
  StoredPushToken,
} from "./types";

export class PushTokensService {
  private readonly repository: PushTokensRepository;

  constructor(repository: PushTokensRepository) {
    this.repository = repository;
  }

  async savePushToken(
    userId: string,
    input: SavePushTokenInput
  ): Promise<StoredPushToken> {
    const pushToken = await this.repository.upsert(userId, input.token);
    if (!pushToken) {
      throw new SaveFailedError("Failed to save push token");
    }
    return pushToken;
  }
}
