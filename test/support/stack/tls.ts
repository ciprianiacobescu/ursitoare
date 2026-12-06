import { createPrivateKey, generateKeyPairSync, randomBytes, sign } from "node:crypto";

export interface TestCertificate {
  certPem: string;
  keyPem: string;
}

export const FAKE_HOSTS: readonly string[] = [
  "tools.fake.test",
  "mcp.fake.test",
  "echo.fake.test",
  "llm.fake.test",
];

const ECDSA_SHA256_OID = "1.2.840.10045.4.3.2";
const COMMON_NAME_OID = "2.5.4.3";
const BASIC_CONSTRAINTS_OID = "2.5.29.19";
const KEY_USAGE_OID = "2.5.29.15";
const EXTENDED_KEY_USAGE_OID = "2.5.29.37";
const SUBJECT_ALT_NAME_OID = "2.5.29.17";
const SERVER_AUTH_OID = "1.3.6.1.5.5.7.3.1";
const CA_SUBJECT = "Ursitoare e2e test CA";
const LEAF_SUBJECT = "Ursitoare e2e leaf";

function derLength(length: number): Buffer {
  if (length < 0x80) {
    return Buffer.from([length]);
  }
  const bytes: number[] = [];
  let value = length;
  while (value > 0) {
    bytes.unshift(value & 0xff);
    value >>= 8;
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

function derTag(tag: number, content: Buffer): Buffer {
  return Buffer.concat([Buffer.from([tag]), derLength(content.length), content]);
}

function derSeq(...items: Buffer[]): Buffer {
  return derTag(0x30, Buffer.concat(items));
}

function derSet(...items: Buffer[]): Buffer {
  return derTag(0x31, Buffer.concat(items));
}

function derInteger(value: Buffer): Buffer {
  let content = value;
  if (content.length === 0 || ((content[0] as number) & 0x80) !== 0) {
    content = Buffer.concat([Buffer.from([0x00]), content]);
  }
  return derTag(0x02, content);
}

function derBoolean(value: boolean): Buffer {
  return derTag(0x01, Buffer.from([value ? 0xff : 0x00]));
}

function derUtf8(value: string): Buffer {
  return derTag(0x0c, Buffer.from(value, "utf8"));
}

function derOid(oid: string): Buffer {
  const parts = oid.split(".").map((part) => Number(part));
  const bytes: number[] = [(parts[0] as number) * 40 + (parts[1] as number)];
  for (let i = 2; i < parts.length; i += 1) {
    let value = parts[i] as number;
    const encoded: number[] = [];
    do {
      encoded.unshift((value & 0x7f) | (encoded.length === 0 ? 0 : 0x80));
      value >>= 7;
    } while (value > 0);
    bytes.push(...encoded);
  }
  return derTag(0x06, Buffer.from(bytes));
}

function derBitString(content: Buffer): Buffer {
  return derTag(0x03, content);
}

function derOctetString(content: Buffer): Buffer {
  return derTag(0x04, content);
}

function derContext(tag: number, content: Buffer, constructed = true): Buffer {
  const tagByte = constructed ? 0xa0 + tag : 0x80 + tag;
  return derTag(tagByte, content);
}

function utcTime(date: Date): Buffer {
  const year = date.getUTCFullYear() % 100;
  const text = [
    String(year).padStart(2, "0"),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
    String(date.getUTCHours()).padStart(2, "0"),
    String(date.getUTCMinutes()).padStart(2, "0"),
    String(date.getUTCSeconds()).padStart(2, "0"),
  ].join("") + "Z";
  return derTag(0x17, Buffer.from(text, "ascii"));
}

function name(commonName: string): Buffer {
  return derSeq(
    derSet(derSeq(derOid(COMMON_NAME_OID), derUtf8(commonName))),
  );
}

function algorithmIdentifier(): Buffer {
  return derSeq(derOid(ECDSA_SHA256_OID));
}

function validity(notBefore: Date, notAfter: Date): Buffer {
  return derSeq(utcTime(notBefore), utcTime(notAfter));
}

function toPem(label: string, der: Buffer): string {
  const base64 = der.toString("base64");
  const lines = base64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${label}-----\n${lines.join("\n")}\n-----END ${label}-----\n`;
}

function serialBytes(): Buffer {
  const bytes = randomBytes(16);
  bytes[0] = ((bytes[0] as number) & 0x7f);
  if (bytes[0] === 0) {
    bytes[0] = 1;
  }
  return bytes;
}

function createCertificate(
  subject: string,
  issuer: string,
  publicKeyDer: Buffer,
  privateKey: ReturnType<typeof createPrivateKey>,
  notBefore: Date,
  notAfter: Date,
  serial: Buffer,
  extensions: Buffer[],
): Buffer {
  const extensionsSequence = derSeq(...extensions);
  const tbs = derSeq(
    derContext(0, derInteger(Buffer.from([0x02]))),
    derInteger(serial),
    algorithmIdentifier(),
    name(issuer),
    validity(notBefore, notAfter),
    name(subject),
    publicKeyDer,
    derContext(3, extensionsSequence),
  );

  const signature = sign("sha256", tbs, privateKey);
  const certificate = derSeq(
    tbs,
    algorithmIdentifier(),
    derBitString(Buffer.concat([Buffer.from([0x00]), signature])),
  );
  return certificate;
}

function extension(oid: string, critical: boolean, value: Buffer): Buffer {
  const parts = [derOid(oid)];
  if (critical) {
    parts.push(derBoolean(true));
  }
  parts.push(derOctetString(value));
  return derSeq(...parts);
}

export function createTestCa(now: Date): TestCertificate {
  const { publicKey, privateKey } = generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });
  const publicKeyDer = publicKey.export({ type: "spki", format: "der" }) as Buffer;
  const keyPem = privateKey.export({ type: "pkcs8", format: "pem" }) as string;

  const notBefore = new Date(now.getTime() - 60 * 60 * 1000);
  const notAfter = new Date(now.getTime() + 3650 * 24 * 60 * 60 * 1000);

  const basicConstraints = extension(
    BASIC_CONSTRAINTS_OID,
    true,
    derSeq(derBoolean(true)),
  );
  const keyUsage = extension(
    KEY_USAGE_OID,
    true,
    derBitString(Buffer.from([0x02, 0x04])),
  );

  const certDer = createCertificate(
    CA_SUBJECT,
    CA_SUBJECT,
    publicKeyDer,
    privateKey,
    notBefore,
    notAfter,
    serialBytes(),
    [basicConstraints, keyUsage],
  );

  return {
    certPem: toPem("CERTIFICATE", certDer),
    keyPem,
  };
}

export function issueServerCertificate(
  ca: TestCertificate,
  hosts: readonly string[],
  now: Date,
): TestCertificate {
  const caPrivateKey = createPrivateKey(ca.keyPem);
  const { publicKey, privateKey } = generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });
  const publicKeyDer = publicKey.export({ type: "spki", format: "der" }) as Buffer;
  const keyPem = privateKey.export({ type: "pkcs8", format: "pem" }) as string;

  const notBefore = new Date(now.getTime() - 60 * 60 * 1000);
  const notAfter = new Date(now.getTime() + 3650 * 24 * 60 * 60 * 1000);

  const basicConstraints = extension(
    BASIC_CONSTRAINTS_OID,
    true,
    derSeq(derBoolean(false)),
  );
  const extendedKeyUsage = extension(
    EXTENDED_KEY_USAGE_OID,
    false,
    derSeq(derOid(SERVER_AUTH_OID)),
  );
  const subjectAltName = extension(
    SUBJECT_ALT_NAME_OID,
    false,
    derSeq(...hosts.map((host) => derTag(0x82, Buffer.from(host, "ascii")))),
  );

  const certDer = createCertificate(
    LEAF_SUBJECT,
    CA_SUBJECT,
    publicKeyDer,
    caPrivateKey,
    notBefore,
    notAfter,
    serialBytes(),
    [basicConstraints, extendedKeyUsage, subjectAltName],
  );

  return {
    certPem: toPem("CERTIFICATE", certDer),
    keyPem,
  };
}
