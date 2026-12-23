"""Evaluate base Qwen/Qwen3.5-0.8B, fine-tune on Vocab Prompt AI v2 dataset, and compare before vs after."""

from __future__ import annotations

import json
import math
import os
import re
from pathlib import Path

import torch
from datasets import Dataset
from peft import LoraConfig, get_peft_model
from transformers import (
    AutoModelForCausalLM,
    AutoTokenizer,
    DataCollatorForSeq2Seq,
    Trainer,
    TrainingArguments,
)

MODEL_ID = os.environ.get("MODEL_ID", "Qwen/Qwen3.5-0.8B")
DATA_DIR = Path(os.environ.get("DATA_DIR", "/content/data_v2"))
OUT_DIR = Path(os.environ.get("OUT_DIR", "/content/output_v2"))
ADAPTER_DIR = OUT_DIR / "lora_adapter"
MERGED_DIR = OUT_DIR / "merged_model"

MODE_INSTRUCTIONS = {
    "normal": "Thin out filler and vague words, fix typos, and rewrite the prompt in clear, direct, specific everyday language. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "advanced": "Thin out filler and replace vague phrasing with sharp, domain-specific craft terms and 2-3 concrete constraints that eliminate safe guesses. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "technical": "Thin out filler and rewrite using exact engineering or domain terminology, concrete parameters, and measurable criteria. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "formal": "Strip slang and vagueness; rewrite in crisp, executive, professional language with clear objective, scope, and tone. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "concise": "Aggressively cut wasted words and filler while sharpening the remaining words into one surgical, high-signal sentence. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "spec": "Turn the rough request into a tight, actionable 1-2 sentence spec defining exact behavior, key constraints, and edge cases. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "diagnostic": "Strip frustration and reframe into a targeted root-cause analysis prompt pinpointing the symptom, failure layers to isolate, and verification criteria. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "polish": "Keep the user's natural flow and length, fix typos/grammar, thin clumsy filler, and upgrade only the weakest vague words into sharper ones. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
}

FILLER_RE = re.compile(
    r"^\s*(sure|certainly|of course|here(?:'s| is)|improved|rewritten|upgraded|mode:|prompt:|output:)\b",
    re.IGNORECASE,
)
WEAK_WORDS_RE = re.compile(
    r"\b(yo|bro|bruh|plz|pls|idk|kinda|lowkey|lol|wtf|tbh|u|weird|stuff|cool|nice)\b",
    re.IGNORECASE,
)
INLINE_CODE_RE = re.compile(r"`[^`\n]+`")
URL_RE = re.compile(r"https?://[^\s'\"`<>)]+")
WIN_PATH_RE = re.compile(r"[A-Za-z]:\\(?:[^\s'\"`<>|*?]+)")
QUOTED_RE = re.compile(r'"[^"\n]{2,}"')

BENCHMARK_CASES = [
    ("normal", "can u plz fix the login thing in `auth.ts` its kinda weird"),
    ("normal", "help me make this landing page look way nicer and more modern"),
    ("advanced", "make a cool hover animation on the pricing cards so it feels alive"),
    ("advanced", "yo write a cold email to a startup founder asking for an internship"),
    ("technical", "make `src/api/search.ts` faster when lots of people hit https://api.example.com/v2"),
    ("technical", "set up caching for our product catalog endpoint so the db stops dying"),
    ("formal", "tell the client we have to push the launch back a week cuz of bugs"),
    ("formal", "write a quick recap of todays meeting and what everyone needs to do next"),
    ("concise", "hey sorry to bother you but could you maybe explain why my sql query is super slow"),
    ("concise", "can you please look at `C:\\app\\worker.py` and tell me why it crashes on startup"),
    ("spec", "build a command palette modal that searches pages and doesnt feel janky"),
    ("spec", "make a fish pond animation in html canvas that actually looks good"),
    ("diagnostic", "wtf my build broke after pulling main and i get \"ECONNREFUSED\" every time"),
    ("diagnostic", "my react dashboard re renders like crazy when typing in `SearchBar.tsx`"),
    ("polish", "dolwoad the file from `C:\\Users\\dev\\report.csv` and bring me to the summary page"),
    ("polish", "lowkey forgot how transformer attention works can u break it down simple"),
]


def build_system_prompt(mode: str) -> str:
    guide = MODE_INSTRUCTIONS.get(mode, MODE_INSTRUCTIONS["normal"])
    return f"You are Vocab Prompt AI. Mode: {mode}. {guide}"


def load_jsonl(path: Path) -> list[dict]:
    rows = []
    with path.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                rows.append(json.loads(line))
    return rows


def extract_protected_tokens(text: str) -> list[str]:
    tokens: list[str] = []
    for rx in (INLINE_CODE_RE, URL_RE, WIN_PATH_RE, QUOTED_RE):
        for m in rx.finditer(text):
            tok = m.group(0).rstrip(".,;:!?")
            if tok and tok not in tokens:
                tokens.append(tok)
    return tokens


def format_and_tokenize(rows: list[dict], tokenizer, max_len: int = 512) -> Dataset:
    input_ids_list = []
    labels_list = []
    attention_masks = []
    eos_id = tokenizer.eos_token_id

    for r in rows:
        mode = r["mode"]
        prompt_msgs = [
            {"role": "system", "content": build_system_prompt(mode)},
            {"role": "user", "content": r["input"]},
        ]
        full_msgs = prompt_msgs + [{"role": "assistant", "content": r["output"]}]
        try:
            prompt_text = tokenizer.apply_chat_template(
                prompt_msgs, tokenize=False, add_generation_prompt=True, enable_thinking=False
            )
            full_text = tokenizer.apply_chat_template(
                full_msgs, tokenize=False, add_generation_prompt=False, enable_thinking=False
            )
        except TypeError:
            prompt_text = tokenizer.apply_chat_template(
                prompt_msgs, tokenize=False, add_generation_prompt=True
            )
            full_text = tokenizer.apply_chat_template(
                full_msgs, tokenize=False, add_generation_prompt=False
            )

        prompt_ids = tokenizer(prompt_text, add_special_tokens=False)["input_ids"]
        full_ids = tokenizer(full_text, add_special_tokens=False)["input_ids"]

        if len(full_ids) == 0 or (
            eos_id is not None
            and full_ids[-1] != eos_id
            and not full_text.rstrip().endswith("<|im_end|>")
        ):
            if eos_id is not None:
                full_ids.append(eos_id)

        if len(full_ids) > max_len:
            full_ids = full_ids[:max_len]

        prompt_len = min(len(prompt_ids), len(full_ids))
        labels = [-100] * prompt_len + full_ids[prompt_len:]
        if all(x == -100 for x in labels):
            continue

        input_ids_list.append(full_ids)
        labels_list.append(labels)
        attention_masks.append([1] * len(full_ids))

    return Dataset.from_dict(
        {"input_ids": input_ids_list, "labels": labels_list, "attention_mask": attention_masks}
    )


def find_lora_targets(model) -> list[str]:
    linear_names = set()
    for name, module in model.named_modules():
        if isinstance(module, torch.nn.Linear):
            leaf = name.split(".")[-1]
            if leaf not in ("lm_head", "embed_tokens"):
                linear_names.add(leaf)
    preferred = ["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"]
    found = [t for t in preferred if t in linear_names]
    for extra in ("in_proj_qkv", "in_proj_z", "in_proj_a", "in_proj_b", "out_proj"):
        if extra in linear_names and extra not in found:
            found.append(extra)
    return found if found else sorted(linear_names)


def run_benchmark(model, tokenizer, val_loss: float, label: str) -> dict:
    model.eval()
    prev_cache = getattr(model.config, "use_cache", True)
    model.config.use_cache = True

    results = []
    filler_count = 0
    weak_word_cases = 0
    total_prot = 0
    kept_prot = 0
    total_words = 0

    for mode, inp in BENCHMARK_CASES:
        msgs = [
            {"role": "system", "content": build_system_prompt(mode)},
            {"role": "user", "content": inp},
        ]
        try:
            prompt = tokenizer.apply_chat_template(
                msgs, tokenize=False, add_generation_prompt=True, enable_thinking=False
            )
        except TypeError:
            prompt = tokenizer.apply_chat_template(
                msgs, tokenize=False, add_generation_prompt=True
            )
        inputs = tokenizer(prompt, return_tensors="pt").to(model.device)
        with torch.no_grad():
            out_ids = model.generate(
                **inputs,
                max_new_tokens=110,
                do_sample=False,
                pad_token_id=tokenizer.pad_token_id,
                eos_token_id=tokenizer.eos_token_id,
            )
        gen = tokenizer.decode(
            out_ids[0][inputs["input_ids"].shape[1] :], skip_special_tokens=True
        ).strip()
        has_filler = bool(FILLER_RE.search(gen))
        has_weak = bool(WEAK_WORDS_RE.search(gen))
        prot = extract_protected_tokens(inp)
        missing_prot = [t for t in prot if t not in gen]

        if has_filler:
            filler_count += 1
        if has_weak:
            weak_word_cases += 1
        total_prot += len(prot)
        kept_prot += len(prot) - len(missing_prot)
        total_words += len(gen.split())

        results.append(
            {
                "mode": mode,
                "input": inp,
                "output": gen,
                "has_filler": has_filler,
                "has_weak_words": has_weak,
                "protected_tokens": prot,
                "missing_protected": missing_prot,
                "word_count": len(gen.split()),
            }
        )

    model.config.use_cache = prev_cache
    n = len(BENCHMARK_CASES)
    ppl = math.exp(min(val_loss, 20.0))
    summary = {
        "label": label,
        "val_loss": round(val_loss, 4),
        "perplexity": round(ppl, 3),
        "filler_free_rate": round((n - filler_count) / n * 100, 1),
        "weak_word_free_rate": round((n - weak_word_cases) / n * 100, 1),
        "protected_token_rate": round((kept_prot / total_prot * 100) if total_prot else 100.0, 1),
        "avg_output_words": round(total_words / n, 1),
        "cases": results,
    }
    return summary


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"CUDA available: {torch.cuda.is_available()}")
    if torch.cuda.is_available():
        print(f"GPU: {torch.cuda.get_device_name(0)}")

    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID, trust_remote_code=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    train_rows = load_jsonl(DATA_DIR / "train.jsonl")
    val_rows = load_jsonl(DATA_DIR / "val.jsonl")
    print(f"Loaded {len(train_rows)} train / {len(val_rows)} val rows from {DATA_DIR}.")

    train_ds = format_and_tokenize(train_rows, tokenizer, max_len=512)
    val_ds = format_and_tokenize(val_rows, tokenizer, max_len=512)

    cap_major = torch.cuda.get_device_capability(0)[0] if torch.cuda.is_available() else 0
    use_bf16 = cap_major >= 8
    dtype = torch.bfloat16 if use_bf16 else torch.float16
    print(f"Loading base model {MODEL_ID} in dtype={dtype} (compute cap={cap_major})...")

    base_model = AutoModelForCausalLM.from_pretrained(
        MODEL_ID, dtype=dtype, device_map="auto", trust_remote_code=True
    )
    base_model.config.use_cache = False

    collator = DataCollatorForSeq2Seq(
        tokenizer=tokenizer, model=base_model, padding=True, label_pad_token_id=-100
    )

    eval_args = TrainingArguments(
        output_dir=str(OUT_DIR / "eval_tmp"),
        per_device_eval_batch_size=8,
        fp16=not use_bf16,
        bf16=use_bf16,
        report_to="none",
        dataloader_num_workers=2,
    )

    print("\n=== STEP 1: BASELINE EVAL (BEFORE TRAINING) ===")
    base_trainer = Trainer(
        model=base_model, args=eval_args, eval_dataset=val_ds, data_collator=collator
    )
    before_metrics = base_trainer.evaluate()
    before_loss = float(before_metrics["eval_loss"])
    eval_before = run_benchmark(base_model, tokenizer, before_loss, "before_training")
    (OUT_DIR / "eval_before.json").write_text(json.dumps(eval_before, indent=2), encoding="utf-8")
    print(
        f"BEFORE | val_loss={eval_before['val_loss']} | ppl={eval_before['perplexity']} | "
        f"filler_free={eval_before['filler_free_rate']}% | weak_word_free={eval_before['weak_word_free_rate']}% | "
        f"protected_tokens={eval_before['protected_token_rate']}% | avg_words={eval_before['avg_output_words']}"
    )

    print("\n=== STEP 2: LORA FINE-TUNING ON V2 DATASET ===")
    targets = find_lora_targets(base_model)
    lora_config = LoraConfig(
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        target_modules=targets,
        bias="none",
        task_type="CAUSAL_LM",
    )
    model = get_peft_model(base_model, lora_config)
    model.print_trainable_parameters()

    training_args = TrainingArguments(
        output_dir=str(OUT_DIR / "checkpoints"),
        num_train_epochs=2,
        per_device_train_batch_size=8,
        per_device_eval_batch_size=8,
        gradient_accumulation_steps=2,
        learning_rate=2e-4,
        lr_scheduler_type="cosine",
        warmup_steps=15,
        weight_decay=0.01,
        fp16=not use_bf16,
        bf16=use_bf16,
        logging_steps=25,
        eval_strategy="steps",
        eval_steps=70,
        save_strategy="steps",
        save_steps=70,
        save_total_limit=1,
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        greater_is_better=False,
        report_to="none",
        seed=42,
        dataloader_num_workers=2,
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_ds,
        eval_dataset=val_ds,
        data_collator=collator,
    )

    train_result = trainer.train()
    after_metrics = trainer.evaluate()
    after_loss = float(after_metrics["eval_loss"])

    print(f"Saving LoRA adapter to {ADAPTER_DIR}...")
    ADAPTER_DIR.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(str(ADAPTER_DIR))
    tokenizer.save_pretrained(str(ADAPTER_DIR))

    print(f"Merging LoRA adapter into {MERGED_DIR}...")
    merged = model.merge_and_unload()
    MERGED_DIR.mkdir(parents=True, exist_ok=True)
    merged.save_pretrained(str(MERGED_DIR), safe_serialization=True)
    tokenizer.save_pretrained(str(MERGED_DIR))

    print("\n=== STEP 3: POST-TRAINING EVAL (AFTER TRAINING) ===")
    eval_after = run_benchmark(merged, tokenizer, after_loss, "after_training")
    (OUT_DIR / "eval_after.json").write_text(json.dumps(eval_after, indent=2), encoding="utf-8")
    print(
        f"AFTER  | val_loss={eval_after['val_loss']} | ppl={eval_after['perplexity']} | "
        f"filler_free={eval_after['filler_free_rate']}% | weak_word_free={eval_after['weak_word_free_rate']}% | "
        f"protected_tokens={eval_after['protected_token_rate']}% | avg_words={eval_after['avg_output_words']}"
    )

    comparison = {
        "model_id": MODEL_ID,
        "dataset": "data_v2",
        "train_examples": len(train_ds),
        "val_examples": len(val_ds),
        "before": {k: v for k, v in eval_before.items() if k != "cases"},
        "after": {k: v for k, v in eval_after.items() if k != "cases"},
        "deltas": {
            "val_loss_delta": round(eval_after["val_loss"] - eval_before["val_loss"], 4),
            "perplexity_delta": round(eval_after["perplexity"] - eval_before["perplexity"], 3),
            "filler_free_delta_pct": round(
                eval_after["filler_free_rate"] - eval_before["filler_free_rate"], 1
            ),
            "weak_word_free_delta_pct": round(
                eval_after["weak_word_free_rate"] - eval_before["weak_word_free_rate"], 1
            ),
            "protected_token_delta_pct": round(
                eval_after["protected_token_rate"] - eval_before["protected_token_rate"], 1
            ),
        },
        "side_by_side": [
            {
                "mode": b["mode"],
                "input": b["input"],
                "before": b["output"],
                "after": a["output"],
            }
            for b, a in zip(eval_before["cases"], eval_after["cases"])
        ],
    }
    (OUT_DIR / "eval_comparison.json").write_text(json.dumps(comparison, indent=2), encoding="utf-8")

    summary = {
        "model_id": MODEL_ID,
        "version": "v2",
        "train_examples": len(train_ds),
        "val_examples": len(val_ds),
        "train_metrics": train_result.metrics,
        "eval_before": comparison["before"],
        "eval_after": comparison["after"],
        "deltas": comparison["deltas"],
        "lora_targets": targets,
    }
    (OUT_DIR / "training_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("\nDONE_V2_EVAL_AND_TRAIN")


if __name__ == "__main__":
    main()
