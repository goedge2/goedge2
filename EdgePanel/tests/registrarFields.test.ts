import assert from "node:assert/strict";
import test from "node:test";
import { isRegistrarType, registrarCredentialFields, registrarEditParams } from "../src/pages/dns/_shared/providers/registrarFields.ts";

test("registrar forms expose the expected fields without prefilling masked secrets", () => {
  const expected = {
    namecheap: ["userName", "apiUser", "apiKey", "clientIp", "testMode"],
    namecom: ["username", "apiToken"],
    namesilo: ["apiKey"],
    digitalOcean: ["apiKey"],
    linode: ["apiKey"],
    vultr: ["apiKey"],
  };
  for (const [type, names] of Object.entries(expected)) {
    assert.ok(isRegistrarType(type));
    const fields = registrarCredentialFields(type);
    assert.deepEqual(fields.map(({ name }) => name), names);
    const credentials = fields.filter(({ secret }) => secret);
    assert.equal(credentials.length, 1);
    const stored = { [credentials[0].name]: "mask*****" };
    assert.deepEqual(registrarEditParams(type, stored), {});
  }
});

test("registrar edit keeps non-secret settings and supports saved aliases", () => {
  assert.deepEqual(registrarEditParams("namecheap", { username: "owner", clientIP: "192.0.2.1", testMode: false, apiKey: "masked" }), {
    userName: "owner",
    clientIp: "192.0.2.1",
    testMode: false,
  });
  assert.deepEqual(registrarEditParams("vultr", { apikey: "masked" }), {});
  assert.deepEqual(registrarEditParams("cloudFlare", { apiToken: "masked" }), { apiToken: "masked" });
});
