// @vitest-environment node
import { spawnSync } from "node:child_process";
import {
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";

it("detects working-tree drift and preserves the previous ZIP when source checks fail", () => {
	const root = mkdtempSync(path.join(tmpdir(), "handoff-"));
	const source = path.resolve(import.meta.dirname, "..");
	const run = (cmd, ...args) =>
		spawnSync(cmd, args, { cwd: root, encoding: "utf8" });
	const exportZip = (...args) =>
		run("python3", "maintainers/export-handoff.py", ...args);
	const write = (name, body) => writeFileSync(path.join(root, name), body);
	const archive = path.join(root, "references/react-architecture-handoff.zip");
	try {
		for (const directory of [
			"maintainers",
			"references/app-reference/docs",
			"starter/src",
		]) {
			mkdirSync(path.join(root, directory), { recursive: true });
		}
		for (const file of [
			"maintainers/export-handoff.py",
			"references/app-reference/sync-docs.py",
		]) {
			copyFileSync(path.join(source, file), path.join(root, file));
		}
		write(".gitignore", "references/*.zip\n");
		write("START-HERE.md", "Original\n");
		expect(run("git", "init", "--quiet").status).toBe(0);
		expect(run("git", "add", ".").status).toBe(0);
		expect(
			run(
				"git",
				"-c",
				"user.name=Fixture",
				"-c",
				"user.email=fixture@example.invalid",
				"-c",
				"commit.gpgSign=false",
				"commit",
				"-qm",
				"Fixture",
			).status,
		).toBe(0);

		expect(exportZip("--check").status).toBe(1);
		expect(exportZip().status).toBe(0);
		const original = readFileSync(archive);
		write("START-HERE.md", "Modified\n");
		expect(exportZip("--check").status).toBe(1);
		expect(readFileSync(archive).equals(original)).toBe(true);
		write("START-HERE.md", "Original\n");
		write("local-notes.md", "personal notes\n");
		expect(exportZip("--check").status).toBe(0);
		expect(exportZip().status).toBe(0);
		expect(readFileSync(archive).equals(original)).toBe(true);

		write("starter/src/page.tsx", "export function Page() {}\n");
		expect(exportZip("--check").status).toBe(1);
		expect(exportZip().status).toBe(0);
		expect(exportZip("--check").status).toBe(0);
		unlinkSync(path.join(root, "starter/src/page.tsx"));
		expect(exportZip("--check").status).toBe(1);

		const lastGood = readFileSync(archive);
		write(
			"references/app-reference/docs/sample.md",
			"```ts\n// src/missing.ts\n```\n",
		);
		expect(exportZip().status).toBe(1);
		expect(readFileSync(archive).equals(lastGood)).toBe(true);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
