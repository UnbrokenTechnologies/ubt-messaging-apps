import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type DeviceSummary = {
  id: string;
  device_label: string;
  identity_public_key: string;
  created_at: string;
  last_seen_at: string;
  revoked_at: string | null;
};

export type StorageUsage = { max_bytes: number; used_bytes: number };

export const listMyDevices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const [devicesRes, quotaRes] = await Promise.all([
      supabase
        .from("devices")
        .select("id, device_label, identity_public_key, created_at, last_seen_at, revoked_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: true }),
      supabase.from("storage_quotas").select("max_bytes, used_bytes").eq("user_id", userId).maybeSingle(),
    ]);
    if (devicesRes.error) throw new Error(devicesRes.error.message);
    return {
      devices: (devicesRes.data ?? []) as DeviceSummary[],
      storage: (quotaRes.data ?? { max_bytes: 0, used_bytes: 0 }) as StorageUsage,
    };
  });

export const registerDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { label: string; identityPublicKey: string; signedPrekey: string; signedPrekeySignature: string }) => input,
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const label = data.label.trim().slice(0, 80) || "Browser device";
    const { data: device, error } = await supabase
      .from("devices")
      .insert({
        user_id: userId,
        device_label: label,
        identity_public_key: data.identityPublicKey,
        signed_prekey: data.signedPrekey,
        signed_prekey_signature: data.signedPrekeySignature,
      })
      .select("id")
      .single();
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, deviceId: device["id"] as string };
  });

export const revokeDevice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { deviceId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("devices")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", data.deviceId)
      .eq("user_id", userId);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });
