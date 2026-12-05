import { describe, expect, it, vi } from "vitest";
import { upsertPushToken } from "../../../src/features/push-tokens/repository";
import type { DbClient } from "../../../src/lib/db/client";
import { pushTokens } from "../../../src/lib/db/schema";

describe("upsertPushToken", () => {
  it("token の upsert を実行する", async () => {
    const storedPushToken = {
      token: "ExponentPushToken[abc123]",
      sessionId: "session-1",
    };
    const returning = vi
      .fn()
      .mockResolvedValue([{ token: storedPushToken.token }]);
    const onConflictDoUpdate = vi.fn().mockReturnValue({
      returning,
    });
    const values = vi.fn().mockReturnValue({
      onConflictDoUpdate,
    });
    const insert = vi.fn().mockReturnValue({
      values,
    });
    const result = await upsertPushToken(
      { insert } as unknown as DbClient,
      storedPushToken.sessionId,
      storedPushToken.token
    );

    expect(insert).toHaveBeenCalledWith(pushTokens);
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        token: storedPushToken.token,
        sessionId: storedPushToken.sessionId,
      })
    );
    expect(onConflictDoUpdate).toHaveBeenCalled();
    expect(result).toEqual({ token: storedPushToken.token });
  });
});
