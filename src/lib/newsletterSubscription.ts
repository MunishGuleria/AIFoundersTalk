import { Redis } from "@upstash/redis";

// Initialize Upstash Redis client if configured
const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

export const isRedisConfigured = Boolean(
  redisUrl &&
  redisToken &&
  !redisUrl.includes("your-upstash-redis-url") &&
  !redisUrl.includes("your_upstash") &&
  !redisUrl.includes("example") &&
  !redisToken.includes("your-upstash-token") &&
  !redisToken.includes("your_upstash")
);

export const redis = isRedisConfigured
  ? new Redis({ url: redisUrl!, token: redisToken! })
  : null;

/**
 * Marks a contact as unsubscribed in Upstash Redis storage.
 * Adds email to `newsletter:unsubscribed` and removes from `newsletter:subscribers`.
 */
export async function markContactUnsubscribed(
  email: string,
  clientRedis: Redis | null = redis
): Promise<{ success: boolean; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase();

  if (!clientRedis) {
    console.error("[newsletter] Unsubscribe failed: Upstash Redis is not configured.");
    return {
      success: false,
      error: "Subscription storage service is unavailable. Please try again later.",
    };
  }

  try {
    await Promise.all([
      clientRedis.sadd("newsletter:unsubscribed", normalizedEmail),
      clientRedis.srem("newsletter:subscribers", normalizedEmail),
    ]);
    console.log("[newsletter] Subscriber marked unsubscribed in storage successfully.");
    return { success: true };
  } catch (redisError) {
    const errMsg = redisError instanceof Error ? redisError.message : "Unknown error";
    console.error("[newsletter] Redis unsubscribe update failed:", errMsg);
    return {
      success: false,
      error: "Failed to update unsubscribe status in storage. Please try again later.",
    };
  }
}

