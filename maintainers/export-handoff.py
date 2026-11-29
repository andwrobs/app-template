"""Export the current template checkout for an alignment audit."""

import argparse
import os
from pathlib import Path
import stat
import subprocess
import sys
import tempfile
import zipfile


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "references/react-architecture-handoff.zip"
REVISION = "SOURCE-REVISION.txt"
NEW_INPUTS = [
    "START-HERE.md",
    "maintainers/export-handoff.py",
    "maintainers/export-handoff.test.mjs",
    "starter/scripts/check-boundaries.mjs",
    "starter/scripts/check-boundaries.test.mjs",
    "references/app-reference/scripts/check-boundaries.mjs",
    "references/app-reference/biome.json",
    ":(glob)maintainers/reports/**/*.md",
    ":(glob)references/app-reference/docs/**/*.md",
    ":(glob)starter/docs/**/*.md",
    *(
        f":(glob){directory}/**/*.{extension}"
        for directory in ("starter/src", "references/app-reference/src", "references/app-reference/framework/src")
        for extension in ("ts", "tsx", "js", "jsx", "css")
    ),
]


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def snapshot():
    tracked = git("ls-files", "--cached", "-z")
    new = git("ls-files", "--others", "--exclude-standard", "-z", "--", *NEW_INPUTS)
    names = {os.fsdecode(name) for name in (tracked + new).split(b"\0") if name}
    entries = {}
    for name in sorted(names):
        path = ROOT / name
        if path == OUTPUT or any((ROOT / parent).is_symlink() for parent in Path(name).parents):
            continue
        try:
            mode = path.lstat().st_mode
        except (FileNotFoundError, NotADirectoryError):
            continue
        if name == "references/app-reference/scripts/check-boundaries.mjs" and path.is_symlink():
            if path.resolve() != ROOT / "starter/scripts/check-boundaries.mjs":
                raise ValueError(f"Unexpected boundary checker link: {name}")
            entries[name] = (0o100644, path.read_bytes())
        elif stat.S_ISLNK(mode):
            entries[name] = (0o120777, os.fsencode(os.readlink(path)))
        elif stat.S_ISREG(mode):
            entries[name] = (0o100755 if mode & stat.S_IXUSR else 0o100644, path.read_bytes())
        else:
            raise ValueError(f"Unsupported handoff input: {name}")
    if REVISION in entries:
        raise ValueError(f"{REVISION} is reserved for handoff provenance")
    entries[REVISION] = (0o100644, b"Working-tree snapshot based on " + git("rev-parse", "HEAD"))
    return entries


def matches(path, entries):
    with zipfile.ZipFile(path) as archive:
        members = archive.infolist()
        if len(members) != len(entries) or set(archive.namelist()) != set(entries):
            return False
        return all(
            (member.external_attr >> 16, archive.read(member)) == entries[member.filename]
            for member in members
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify the existing ZIP without rebuilding it")
    args = parser.parse_args()
    subprocess.run([sys.executable, ROOT / "references/app-reference/sync-docs.py", "--check"], check=True)
    entries = snapshot()
    if args.check:
        if not OUTPUT.is_file() or not matches(OUTPUT, entries):
            print("Missing or stale handoff. Run python3 maintainers/export-handoff.py", file=sys.stderr)
            return 1
        print(f"Current: {OUTPUT}")
        return 0

    with tempfile.TemporaryDirectory(dir=OUTPUT.parent) as directory:
        temporary = Path(directory) / OUTPUT.name
        with zipfile.ZipFile(temporary, "w") as archive:
            for name, (mode, data) in entries.items():
                info = zipfile.ZipInfo(name)
                info.create_system = 3
                info.external_attr = mode << 16
                archive.writestr(info, data, compress_type=zipfile.ZIP_DEFLATED)
        if not matches(temporary, entries):
            raise ValueError("Generated archive failed verification")
        temporary.replace(OUTPUT)
    print(f"Exported {len(entries)} entries to {OUTPUT}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, ValueError, zipfile.BadZipFile, subprocess.CalledProcessError) as error:
        sys.exit(str(error))
