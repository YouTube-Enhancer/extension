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
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { resolve } from "path";
import { inflateRawSync } from "zlib";

/** Pinned so a test cannot silently change behaviour when upstream publishes. */
export const SPONSORBLOCK_VERSION = "6.1.7";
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
	const files = readZip(Buffer.from(await response.arrayBuffer()));
	if (!files.has("manifest.json")) {
		throw new Error("downloaded archive has no manifest.json at its root");
	}

	rmSync(OUT_DIR, { force: true, recursive: true });
	mkdirSync(OUT_DIR, { recursive: true });
	for (const [name, data] of files) {
		const target = resolve(OUT_DIR, name);
		mkdirSync(resolve(target, ".."), { recursive: true });
		writeFileSync(target, data);
	}
	writeFileSync(MARKER, SPONSORBLOCK_VERSION);
	return OUT_DIR;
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
