// Regression test for issue #83: a byte-order mark (BOM) in the PaymentSecrets SecretString made JSON.parse throw
// (lib/secrets.ts had no BOM handling before commits 4a2770a/ad67bc8), and llm.ts's anthropicKey() swallowed that
// exception as "no key configured", silently falling through to Bedrock. The investigation found the AWS SDK hands
// the BOM bytes (EF BB BF) back already mis-decoded as three separate Latin-1 characters (U+00EF U+00BB U+00BF,
// "ï»¿"), not the single U+FEFF code point — both forms must be stripped, which is why both are covered here.
//
// Each case imports a fresh copy of secrets.ts (cache-busted via a query string) so the module's 5-minute in-memory
// cache from an earlier test in this file can't mask a different mocked SecretString.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SecretsManagerClient } from "@aws-sdk/client-secrets-manager";

const mockSecretString = (raw: string) => {
  (SecretsManagerClient.prototype as any).send = async () => ({ SecretString: raw });
};

let n = 0;
const freshSecrets = async () => (await import(`../src/lib/secrets.ts?case=${++n}`)).secrets;

const json = JSON.stringify({ ANTHROPIC_API_KEY: "sk-ant-test" });

test("a true UTF-8 BOM (U+FEFF) before the JSON still parses to the right object", async () => {
  mockSecretString("\uFEFF" + json);
  const secrets = await freshSecrets();
  const value = await secrets();
  assert.equal(value.ANTHROPIC_API_KEY, "sk-ant-test");
});

test("the SDK's mis-decoded BOM (three Latin-1 characters, \\u00EF\\u00BB\\u00BF) still parses to the right object", async () => {
  mockSecretString("\u00EF\u00BB\u00BF" + json);
  const secrets = await freshSecrets();
  const value = await secrets();
  assert.equal(value.ANTHROPIC_API_KEY, "sk-ant-test");
});

test("clean JSON with no BOM still parses (no regression on the common case)", async () => {
  mockSecretString(json);
  const secrets = await freshSecrets();
  const value = await secrets();
  assert.equal(value.ANTHROPIC_API_KEY, "sk-ant-test");
});
