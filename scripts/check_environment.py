
import json
import platform
import re
import shutil
import subprocess
import sys
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parent.parent
MINIMUM_PYTHON = (3, 11)
MINIMUM_NODE = (20, 9, 0)

failures = 0
warnings = 0


def report(status: str, label: str, detail: str) -> None:
    global failures, warnings

    print(f"[{status}] {label}: {detail}")

    if status == "FAIL":
        failures += 1
    elif status == "WARN":
        warnings += 1


def get_version(command: list[str]) -> str | None:
    try:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )

        if result.returncode != 0:
            return None

        return (
            result.stdout.strip()
            or result.stderr.strip()
            or None
        )
    except (OSError, subprocess.TimeoutExpired):
        return None


def parse_version(value: str) -> tuple[int, int, int] | None:
    match = re.search(
        r"v?(\d+)\.(\d+)(?:\.(\d+))?",
        value,
    )

    if match is None:
        return None

    return (
        int(match.group(1)),
        int(match.group(2)),
        int(match.group(3) or 0),
    )


def check_file(relative_path: str, required: bool = True) -> None:
    target = PROJECT_ROOT / relative_path

    if target.is_file():
        report("PASS", relative_path, "Found")
    elif required:
        report("FAIL", relative_path, "Missing")
    else:
        report("WARN", relative_path, "Not found")


def check_directory(relative_path: str) -> None:
    target = PROJECT_ROOT / relative_path

    if target.is_dir():
        report("PASS", relative_path, "Found")
    else:
        report("FAIL", relative_path, "Missing")


def check_command(
    label: str,
    executable: str,
    arguments: list[str],
    required: bool = True,
) -> str | None:
    path = shutil.which(executable)

    if path is None:
        report(
            "FAIL" if required else "WARN",
            label,
            "Not installed or not available on PATH",
        )
        return None

    version = get_version([path, *arguments])

    if version is None:
        report(
            "FAIL" if required else "WARN",
            label,
            "Installed, but the version command failed",
        )
        return None

    report("PASS", label, version.splitlines()[0])
    return version


def check_python() -> None:
    version = sys.version_info[:3]

    if version >= MINIMUM_PYTHON:
        report(
            "PASS",
            "Python",
            ".".join(map(str, version)),
        )
    else:
        report(
            "FAIL",
            "Python",
            "Python 3.11 or newer is required for this project setup",
        )

    inside_venv = sys.prefix != sys.base_prefix

    report(
        "PASS" if inside_venv else "WARN",
        "Python environment",
        "Virtual environment active"
        if inside_venv
        else "No virtual environment detected",
    )


def check_node() -> None:
    version_text = check_command(
        "Node.js",
        "node",
        ["--version"],
    )

    if version_text is None:
        return

    version = parse_version(version_text)

    if version is None:
        report(
            "FAIL",
            "Node.js compatibility",
            "Unable to determine installed version",
        )
        return

    if version >= MINIMUM_NODE:
        report(
            "PASS",
            "Node.js compatibility",
            "Meets Next.js 16 minimum: 20.9.0",
        )
    else:
        report(
            "FAIL",
            "Node.js compatibility",
            "Next.js 16 requires Node.js 20.9.0 or newer",
        )


def check_frontend() -> None:
    package_file = PROJECT_ROOT / "frontend" / "package.json"

    if not package_file.is_file():
        return

    try:
        with package_file.open(
            "r",
            encoding="utf-8",
        ) as handle:
            package = json.load(handle)
    except (OSError, ValueError) as error:
        report(
            "FAIL",
            "Frontend package configuration",
            str(error),
        )
        return

    scripts = package.get("scripts", {})

    for name in ("dev", "build", "lint"):
        if name in scripts:
            report(
                "PASS",
                f"npm script: {name}",
                str(scripts[name]),
            )
        else:
            report(
                "WARN",
                f"npm script: {name}",
                "Not defined",
            )

    dependencies = {
        **package.get("dependencies", {}),
        **package.get("devDependencies", {}),
    }

    for name in ("next", "react", "typescript"):
        version = dependencies.get(name)

        if version:
            report(
                "PASS",
                f"Frontend dependency: {name}",
                str(version),
            )
        else:
            report(
                "FAIL",
                f"Frontend dependency: {name}",
                "Not declared",
            )

    node_modules = PROJECT_ROOT / "frontend" / "node_modules"

    if node_modules.is_dir():
        report(
            "PASS",
            "Frontend installed packages",
            "node_modules found",
        )
    else:
        report(
            "WARN",
            "Frontend installed packages",
            "Run npm ci inside frontend",
        )


def check_project() -> None:
    check_directory("backend")
    check_directory("frontend")
    check_directory("frontend/src/app/workspace")
    check_directory("tests")

    required_files = [
        "backend/main.py",
        "requirements.txt",
        "frontend/package.json",
        "frontend/src/app/workspace/layout.tsx",
        "frontend/src/components/workspace/WorkspaceDatasetProvider.tsx",
        ".gitignore",
    ]

    for path in required_files:
        check_file(path)

    optional_files = [
        "frontend/package-lock.json",
        "README.md",
        "frontend/src/app/workspace/risk-map/page.tsx",
        "frontend/src/app/workspace/alerts/page.tsx",
        "frontend/src/app/workspace/reports/page.tsx",
        "scripts/verify_nava_workspace.py",
    ]

    for path in optional_files:
        check_file(path, required=False)


def main() -> int:
    print()
    print("NAVA MARITIME INTELLIGENCE")
    print("CROSS-PLATFORM ENVIRONMENT CHECK")
    print("=" * 48)
    print(f"Operating system: {platform.system()}")
    print(f"Architecture: {platform.machine()}")
    print(f"Project root: {PROJECT_ROOT}")
    print()

    print("1. Runtime and development tools")
    print("-" * 48)

    check_python()
    check_node()

    check_command(
        "npm",
        "npm",
        ["--version"],
    )

    check_command(
        "Git",
        "git",
        ["--version"],
    )

    check_command(
        "FFmpeg",
        "ffmpeg",
        ["-version"],
        required=False,
    )

    print()
    print("2. Project structure")
    print("-" * 48)

    check_project()

    print()
    print("3. Frontend configuration")
    print("-" * 48)

    check_frontend()

    print()
    print("4. Summary")
    print("-" * 48)
    print(f"Failed checks: {failures}")
    print(f"Warnings: {warnings}")

    if failures:
        print()
        print("RESULT: ENVIRONMENT CHECK FAILED")
        return 1

    print()
    print("RESULT: ENVIRONMENT CHECK PASSED")

    if warnings:
        print(
            "Review warnings before final deployment."
        )

    print(
        "Runtime checks do not replace backend tests "
        "or frontend build verification."
    )

    return 0


if __name__ == "__main__":
    sys.exit(main())
