#!/usr/bin/env python3
"""Validate, merge, and split Vocab Prompt AI JSONL training datasets."""

from __future__ import annotations

import argparse
import json
import random
import re
import sys
from collections import Counter
from pathlib import Path

VALID_MODES = {
    "normal",
    "advanced",
    "technical",
    "formal",
    "concise",
    "spec",
    "diagnostic",
    "polish",
}

FILLER_PATTERNS = [
    re.compile(r"^\s*(sure|certainly|of course|here(?:'s| is)|improved prompt|rewritten|upgraded)\b[:!,\s-]*", re.IGNORECASE),
]

# Protected token extractors: inline code, URLs, Windows/Unix paths, quoted strings
INLINE_CODE_RE = re.compile(r"`[^`\n]+`")
URL_RE = re.compile(r"https?://[^\s'\"`<>)]+")
WIN_PATH_RE = re.compile(r"[A-Za-z]:\\(?:[^\s'\"`<>|*?]+)")
UNIX_PATH_RE = re.compile(r"(?:(?<=\s)|^)(?:/|\./|\.\./)[A-Za-z0-9._/\-]+")
QUOTED_RE = re.compile(r'"[^"\n]{2,}"')


def extract_protected_tokens(text: str) -> list[str]:
    tokens: list[str] = []
    for rx in (INLINE_CODE_RE, URL_RE, WIN_PATH_RE, UNIX_PATH_RE, QUOTED_RE):
        for m in rx.finditer(text):
            tok = m.group(0).rstrip(".,;:!?")
            if tok and tok not in tokens:
                tokens.append(tok)
    return tokens


def load_jsonl(path: Path) -> tuple[list[dict], list[str]]:
    rows: list[dict] = []
    errors: list[str] = []
    with path.open("r", encoding="utf-8") as f:
        for idx, raw in enumerate(f, start=1):
            line = raw.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
            except json.JSONDecodeError as e:
                errors.append(f"{path.name}:{idx}: invalid JSON ({e})")
                continue
            if not isinstance(obj, dict):
                errors.append(f"{path.name}:{idx}: expected JSON object")
                continue
            inp = obj.get("input")
            mode = obj.get("mode")
            out = obj.get("output")
            if not isinstance(inp, str) or not inp.strip():
                errors.append(f"{path.name}:{idx}: missing/empty 'input'")
                continue
            if not isinstance(out, str) or not out.strip():
                errors.append(f"{path.name}:{idx}: missing/empty 'output'")
                continue
            if mode not in VALID_MODES:
                errors.append(f"{path.name}:{idx}: invalid mode {mode!r}")
                continue
            rows.append({"input": inp.strip(), "mode": mode, "output": out.strip()})
    return rows, errors


def validate_rows(rows: list[dict]) -> dict:
    mode_counts = Counter()
    filler_issues: list[tuple[int, dict]] = []
    identical_issues: list[tuple[int, dict]] = []
    protected_issues: list[tuple[int, dict, list[str]]] = []
    seen_pairs: set[tuple[str, str]] = set()
    dup_count = 0

    for i, row in enumerate(rows, start=1):
        mode_counts[row["mode"]] += 1
        key = (row["mode"], row["input"].lower())
        if key in seen_pairs:
            dup_count += 1
        else:
            seen_pairs.add(key)

        if row["input"] == row["output"]:
            identical_issues.append((i, row))

        for rx in FILLER_PATTERNS:
            if rx.search(row["output"]):
                filler_issues.append((i, row))
                break

        missing_tokens = [
            tok for tok in extract_protected_tokens(row["input"]) if tok not in row["output"]
        ]
        if missing_tokens:
            protected_issues.append((i, row, missing_tokens))

    return {
        "total": len(rows),
        "mode_counts": dict(sorted(mode_counts.items())),
        "duplicates": dup_count,
        "filler_issues": filler_issues,
        "identical_issues": identical_issues,
        "protected_issues": protected_issues,
    }


def write_jsonl(path: Path, rows: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate and merge Vocab Prompt AI datasets.")
    parser.add_argument(
        "--chunks-dir",
        type=Path,
        default=Path("training/data/chunks"),
        help="Directory containing per-mode .jsonl chunk files.",
    )
    parser.add_argument(
        "--user-examples",
        type=Path,
        default=Path("training/data/user_examples.jsonl"),
        help="Optional user-saved examples JSONL file.",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=Path("training/data/starter_dataset.jsonl"),
        help="Merged starter dataset output path.",
    )
    parser.add_argument(
        "--split-dir",
        type=Path,
        default=Path("training/data"),
        help="Directory to write train.jsonl and val.jsonl.",
    )
    parser.add_argument("--val-ratio", type=float, default=0.1, help="Validation split ratio.")
    parser.add_argument("--seed", type=int, default=42, help="Random seed for shuffling/splitting.")
    parser.add_argument("--dedupe", action="store_true", help="Drop exact (mode, input) duplicates when merging.")
    args = parser.parse_args()

    all_rows: list[dict] = []
    parse_errors: list[str] = []

    if args.chunks_dir.exists():
        for chunk_path in sorted(args.chunks_dir.glob("*.jsonl")):
            rows, errs = load_jsonl(chunk_path)
            all_rows.extend(rows)
            parse_errors.extend(errs)
    elif args.out.exists():
        rows, errs = load_jsonl(args.out)
        all_rows.extend(rows)
        parse_errors.extend(errs)
    else:
        print(f"ERROR: Neither {args.chunks_dir} nor {args.out} exists.", file=sys.stderr)
        return 1

    if args.user_examples.exists():
        user_rows, errs = load_jsonl(args.user_examples)
        all_rows.extend(user_rows)
        parse_errors.extend(errs)

    if args.dedupe:
        deduped: list[dict] = []
        seen: set[tuple[str, str]] = set()
        for row in all_rows:
            key = (row["mode"], row["input"].lower())
            if key not in seen:
                seen.add(key)
                deduped.append(row)
        all_rows = deduped

    report = validate_rows(all_rows)

    print(f"Total rows: {report['total']}")
    print("Per-mode counts:")
    for mode, count in report["mode_counts"].items():
        print(f"  {mode:12s}: {count}")
    print(f"Parse errors:        {len(parse_errors)}")
    print(f"Duplicate pairs:     {report['duplicates']}")
    print(f"Filler issues:       {len(report['filler_issues'])}")
    print(f"Identical I/O:       {len(report['identical_issues'])}")
    print(f"Protected-tok drops: {len(report['protected_issues'])}")

    if parse_errors:
        print("\nSample parse errors:")
        for err in parse_errors[:10]:
            print(f"  - {err}")

    if report["filler_issues"]:
        print("\nSample filler issues:")
        for idx, row in report["filler_issues"][:5]:
            print(f"  - #{idx} [{row['mode']}]: {row['output'][:100]}")

    if report["protected_issues"]:
        print("\nSample protected-token drops:")
        for idx, row, missing in report["protected_issues"][:10]:
            print(f"  - #{idx} [{row['mode']}] missing {missing}: {row['input'][:80]} -> {row['output'][:80]}")

    if args.chunks_dir.exists() and all_rows:
        write_jsonl(args.out, all_rows)
        rng = random.Random(args.seed)
        shuffled = list(all_rows)
        rng.shuffle(shuffled)
        val_size = max(1, int(len(shuffled) * args.val_ratio))
        val_rows = shuffled[:val_size]
        train_rows = shuffled[val_size:]
        write_jsonl(args.split_dir / "train.jsonl", train_rows)
        write_jsonl(args.split_dir / "val.jsonl", val_rows)
        print(f"\nWrote merged dataset: {args.out} ({len(all_rows)} lines)")
        print(f"Wrote train split:    {args.split_dir / 'train.jsonl'} ({len(train_rows)} lines)")
        print(f"Wrote val split:      {args.split_dir / 'val.jsonl'} ({len(val_rows)} lines)")

    return 1 if parse_errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
