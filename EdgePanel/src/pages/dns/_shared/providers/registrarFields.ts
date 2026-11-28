const apiKey = { name: "apiKey", label: "dns.apiKey", secret: true } as const;

type RegistrarField = {
  name: string;
  label: string;
  secret?: boolean;
  optional?: boolean;
  checkbox?: boolean;
};

export const registrarFields = {
  namecheap: [
    { name: "userName", label: "dns.registrarUsername" },
    { name: "apiUser", label: "dns.registrarApiUser", optional: true },
    apiKey,
    { name: "clientIp", label: "dns.registrarClientIp" },
    { name: "testMode", label: "dns.registrarSandbox", optional: true, checkbox: true },
  ],
  namecom: [
    { name: "username", label: "dns.registrarUsername" },
    { name: "apiToken", label: "dns.registrarToken", secret: true },
  ],
  namesilo: [apiKey],
  digitalOcean: [{ ...apiKey, label: "dns.registrarToken" }],
  linode: [{ ...apiKey, label: "dns.registrarToken" }],
  vultr: [apiKey],
} satisfies Record<string, RegistrarField[]>;

export type RegistrarType = keyof typeof registrarFields;
const registrarTypes = new Set<string>(Object.keys(registrarFields));

export function registrarCredentialFields(type: RegistrarType): RegistrarField[] {
  return registrarFields[type];
}

export function isRegistrarType(type: string): type is RegistrarType {
  return registrarTypes.has(type);
}

export function registrarEditParams(type: string, apiParams: Record<string, unknown>) {
  if (!isRegistrarType(type)) return apiParams;

  const result = { ...apiParams };
  if (type === "namecheap") {
    if (!result.userName && result.username) result.userName = result.username;
    if (!result.clientIp && result.clientIP) result.clientIp = result.clientIP;
    delete result.username;
    delete result.clientIP;
  }
  if (type === "vultr") delete result.apikey;
  for (const field of registrarCredentialFields(type)) {
    if (field.secret) delete result[field.name];
  }
  return result;
}
