/**
 * Downloads and unpacks SponsorBlock into playwright-extensions/sponsorblock so a spec can load the
 * real extension instead of stubbing the DOM it produces.
 *
 * The directory is gitignored like the other test data (playwright/.auth-profile,
 * playwright-downloads), and the download is skipped when the pinned version is already present, so
 * calling this from a fixture only costs network on the first run. Unpacking uses zlib rather than a
 * zip dependency: archiver only writes archives, and adding a reader for one fetch would be a worse
 * trade than these few lines.
 */
import { createHash } from "crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { resolve, sep, win32 } from "path";
import { inflateRawSync } from "zlib";

/** Pinned so a test cannot silently change behaviour when upstream publishes. */
export const SPONSORBLOCK_VERSION = "6.1.7";
/**
 * SHA-256 of the pinned release asset. Must be recomputed on every SPONSORBLOCK_VERSION bump:
 * the version pin fixes the URL, not the bytes, and release assets are mutable upstream.
 */
const ASSET_SHA256 = "7c8e3dc8b5e560b480ae8efdf28f4f1101fce0cc32434562a336a89e4962eda3";
const ASSET = `https://github.com/ajayyy/SponsorBlock/releases/download/${SPONSORBLOCK_VERSION}/ChromeExtension.zip`;
const OUT_DIR = resolve(process.cwd(), "playwright-extensions", "sponsorblock");
const MARKER = resolve(OUT_DIR, ".sponsorblock-version");

const EOCD_SIG = 0x06054b50;
const CENTRAL_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;

/** Returns the unpacked SponsorBlock directory, downloading it first when absent or outdated. */
export async function ensureSponsorBlock(): Promise<string> {
	if (existsSync(MARKER) && readFileSync(MARKER, "utf8").trim() === SPONSORBLOCK_VERSION) {
		return OUT_DIR;
	}

	const response = await fetch(ASSET);
	if (!response.ok) throw new Error(`download failed: ${response.status} ${ASSET}`);
	const buffer = Buffer.from(await response.arrayBuffer());
	// Verified on every actual download (the marker gates re-downloads): a replaced upstream
	// asset must fail here, not while unpacking whatever bytes arrived.
	const actualSha256 = createHash("sha256").update(buffer).digest("hex");
	if (actualSha256 !== ASSET_SHA256) {
		throw new Error(
			`downloaded archive checksum mismatch: expected ${ASSET_SHA256.slice(0, 12)}, got ${actualSha256.slice(0, 12)} (${ASSET})`
		);
	}
	const files = readZip(buffer);
	if (!files.has("manifest.json")) {
		throw new Error("downloaded archive has no manifest.json at its root");
	}

	rmSync(OUT_DIR, { force: true, recursive: true });
	mkdirSync(OUT_DIR, { recursive: true });
	for (const [name, data] of files) {
		const target = resolveEntryTarget(name);
		mkdirSync(resolve(target, ".."), { recursive: true });
		writeFileSync(target, data);
	}
	writeFileSync(MARKER, SPONSORBLOCK_VERSION);
	return OUT_DIR;
}

/**
 * Resolves an archive entry's target and rejects names that escape OUT_DIR (zip-slip):
 * absolute paths, drive/UNC names, and `..` traversal. The archive is upstream-controlled;
 * a name we did not expect must never write outside the unpack directory.
 */
export function resolveEntryTarget(name: string): string {
	// Absolute-looking names are rejected by shape, not just by `resolve`: a drive or UNC name
	// is only absolute on Windows, and the same check must hold on POSIX CI.
	if (win32.isAbsolute(name)) {
		throw new Error(`refusing to unpack entry outside ${OUT_DIR}: ${name}`);
	}
	const target = resolve(OUT_DIR, name);
	// An entry equal to OUT_DIR targets the unpack root itself; rejected like an escape rather
	// than writing over the directory.
	if (target === OUT_DIR || !target.startsWith(OUT_DIR + sep)) {
		throw new Error(`refusing to unpack entry outside ${OUT_DIR}: ${name}`);
	}
	return target;
}

/**
 * Minimal zip reader: walks the central directory and inflates each entry. It fails loudly on the
 * constructs it does not handle rather than extracting a partial tree that would load as a broken
 * extension and make the test pass for the wrong reason.
 */
function readZip(buffer: Buffer): Map<string, Buffer> {
	const files = new Map<string, Buffer>();

	// The EOCD sits at the end, preceded by a comment of at most 65535 bytes.
	let eocd = -1;
	const scanFrom = Math.max(0, buffer.length - 0xffff - 22);
	for (let i = buffer.length - 22; i >= scanFrom; i--) {
		if (buffer.readUInt32LE(i) === EOCD_SIG) {
			eocd = i;
			break;
		}
	}
	if (eocd < 0) throw new Error("not a zip: end-of-central-directory record not found");

	const entryCount = buffer.readUInt16LE(eocd + 10);
	let offset = buffer.readUInt32LE(eocd + 16);

	for (let n = 0; n < entryCount; n++) {
		if (buffer.readUInt32LE(offset) !== CENTRAL_SIG) {
			throw new Error(`not a zip: bad central directory signature at entry ${n}`);
		}
		const method = buffer.readUInt16LE(offset + 10);
		const compressedSize = buffer.readUInt32LE(offset + 20);
		const fileNameLength = buffer.readUInt16LE(offset + 28);
		const extraLength = buffer.readUInt16LE(offset + 30);
		const commentLength = buffer.readUInt16LE(offset + 32);
		const localOffset = buffer.readUInt32LE(offset + 42);
		const name = buffer.toString("utf8", offset + 46, offset + 46 + fileNameLength);

		if (compressedSize === 0xffffffff) throw new Error(`zip64 entry not supported: ${name}`);

		if (!name.endsWith("/")) {
			if (buffer.readUInt32LE(localOffset) !== LOCAL_SIG) {
				throw new Error(`bad local header for ${name}`);
			}
			const localNameLength = buffer.readUInt16LE(localOffset + 26);
			const localExtraLength = buffer.readUInt16LE(localOffset + 28);
			const start = localOffset + 30 + localNameLength + localExtraLength;
			const raw = buffer.subarray(start, start + compressedSize);

			let data: Buffer;
			if (method === 0) data = Buffer.from(raw);
			else if (method === 8) data = inflateRawSync(raw);
			else throw new Error(`unsupported compression method ${method} for ${name}`);

			files.set(name, data);
		}
		offset += 46 + fileNameLength + extraLength + commentLength;
	}
	return files;
}
