// Client-side device key material. Placeholder cryptography: WebCrypto keypairs
// are generated per browser device and only public keys / signatures are
// published, so a future audited E2EE protocol can build on the same registry.
// The spec forbids inventing cryptography — these keys are NOT used to encrypt
// messages yet and the app never claims E2EE (see E2EE_DISCLOSURE).

export type DeviceKeyMaterial = {
  identityPublicKey: string;
  signedPrekey: string;
  signedPrekeySignature: string;
};

type StoredPrivate = { identityJwk: JsonWebKey; prekeyJwk: JsonWebKey };

const STORAGE_PREFIX = "kestrel-device-keys-";

function toBase64(bytes: ArrayBuffer): string {
  const arr = new Uint8Array(bytes);
  let bin = "";
  for (const b of arr) bin += String.fromCharCode(b);
  return btoa(bin);
}

async function generateSigningKey() {
  return crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, [
    "sign",
    "verify",
  ]);
}

export async function generateDeviceKeys(): Promise<DeviceKeyMaterial> {
  const identity = await generateSigningKey();
  const prekey = await generateSigningKey();

  const identitySpki = await crypto.subtle.exportKey("spki", identity.publicKey);
  const prekeySpki = await crypto.subtle.exportKey("spki", prekey.publicKey);
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    identity.privateKey,
    prekeySpki,
  );

  const identityJwk = await crypto.subtle.exportKey("jwk", identity.privateKey);
  const prekeyJwk = await crypto.subtle.exportKey("jwk", prekey.privateKey);

  return {
    identityPublicKey: toBase64(identitySpki),
    signedPrekey: toBase64(prekeySpki),
    signedPrekeySignature: toBase64(signature),
  };
}

export function hasDeviceKeys(userId: string): boolean {
  try {
    return localStorage.getItem(STORAGE_PREFIX + userId) !== null;
  } catch {
    return false;
  }
}

async function storePrivateKeys(userId: string, material: DeviceKeyMaterial, priv: StoredPrivate) {
  localStorage.setItem(STORAGE_PREFIX + userId, JSON.stringify({ material, priv }));
}

export async function ensureDeviceKeys(userId: string): Promise<DeviceKeyMaterial> {
  const raw = localStorage.getItem(STORAGE_PREFIX + userId);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { material: DeviceKeyMaterial };
      return parsed.material;
    } catch {
      localStorage.removeItem(STORAGE_PREFIX + userId);
    }
  }
  const identity = await generateSigningKey();
  const prekey = await generateSigningKey();
  const identitySpki = await crypto.subtle.exportKey("spki", identity.publicKey);
  const prekeySpki = await crypto.subtle.exportKey("spki", prekey.publicKey);
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    identity.privateKey,
    prekeySpki,
  );
  const material: DeviceKeyMaterial = {
    identityPublicKey: toBase64(identitySpki),
    signedPrekey: toBase64(prekeySpki),
    signedPrekeySignature: toBase64(signature),
  };
  const priv: StoredPrivate = {
    identityJwk: await crypto.subtle.exportKey("jwk", identity.privateKey),
    prekeyJwk: await crypto.subtle.exportKey("jwk", prekey.privateKey),
  };
  await storePrivateKeys(userId, material, priv);
  return material;
}

export function forgetDeviceKeys(userId: string) {
  localStorage.removeItem(STORAGE_PREFIX + userId);
}
