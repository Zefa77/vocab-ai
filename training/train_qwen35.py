"""Fine-tune Qwen/Qwen3.5-0.8B on Vocab Prompt AI 8-mode dataset using LoRA."""

from __future__ import annotations

import json
import os
import sys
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
DATA_DIR = Path(os.environ.get("DATA_DIR", "/content/data"))
OUT_DIR = Path(os.environ.get("OUT_DIR", "/content/output"))
ADAPTER_DIR = OUT_DIR / "lora_adapter"
MERGED_DIR = OUT_DIR / "merged_model"

MODE_INSTRUCTIONS = {
    "normal": "Rewrite the prompt in clear, plain, direct everyday language while keeping a natural tone. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "advanced": "Rewrite the prompt with sharp, specific, directional verbs and nouns that steer an AI toward exact answers. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "technical": "Rewrite the prompt using accurate engineering, systems, or domain-specific terminology. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "formal": "Rewrite the prompt in concise, professional, decision-oriented language suitable for documentation or stakeholders. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "concise": "Strip hedging, filler, and repetition into the shortest, highest-signal instruction possible. Preserve all requirements, code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "spec": "Rewrite the prompt as a clear, verifiable, constraint-driven instruction with explicit scope and acceptance boundaries in 1 concise sentence. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "diagnostic": "Reframe the prompt as a crisp diagnostic request highlighting symptoms, isolation, and root-cause analysis. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
    "polish": "Fix typos, spelling, punctuation, grammar, and awkward flow while keeping the user's exact voice, tone, and vocabulary. Preserve all code, paths, URLs, identifiers, and quoted strings verbatim. Output only the rewritten prompt.",
}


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

        # Render with thinking disabled when template supports it
        try:
            prompt_text = tokenizer.apply_chat_template(
                prompt_msgs,
                tokenize=False,
                add_generation_prompt=True,
                enable_thinking=False,
            )
            full_text = tokenizer.apply_chat_template(
                full_msgs,
                tokenize=False,
                add_generation_prompt=False,
                enable_thinking=False,
            )
        except TypeError:
            prompt_text = tokenizer.apply_chat_template(
                prompt_msgs,
                tokenize=False,
                add_generation_prompt=True,
            )
            full_text = tokenizer.apply_chat_template(
                full_msgs,
                tokenize=False,
                add_generation_prompt=False,
            )

        prompt_ids = tokenizer(prompt_text, add_special_tokens=False)["input_ids"]
        full_ids = tokenizer(full_text, add_special_tokens=False)["input_ids"]

        if len(full_ids) == 0 or (eos_id is not None and full_ids[-1] != eos_id and not full_text.rstrip().endswith("<|im_end|>")):
            if eos_id is not None:
                full_ids.append(eos_id)

        if len(full_ids) > max_len:
            full_ids = full_ids[:max_len]

        # Mask prompt tokens so loss is computed ONLY on assistant output tokens
        prompt_len = min(len(prompt_ids), len(full_ids))
        labels = [-100] * prompt_len + full_ids[prompt_len:]

        # Skip degenerate rows with no supervised tokens
        if all(x == -100 for x in labels):
            continue

        input_ids_list.append(full_ids)
        labels_list.append(labels)
        attention_masks.append([1] * len(full_ids))

    return Dataset.from_dict(
        {
            "input_ids": input_ids_list,
            "labels": labels_list,
            "attention_mask": attention_masks,
        }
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
    # Include Qwen3.5 linear attention projections if present
    for extra in ("in_proj_qkv", "in_proj_z", "in_proj_a", "in_proj_b", "out_proj"):
        if extra in linear_names and extra not in found:
            found.append(extra)
    return found if found else sorted(linear_names)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"CUDA available: {torch.cuda.is_available()}")
    if torch.cuda.is_available():
        print(f"GPU: {torch.cuda.get_device_name(0)}")

    print(f"Loading tokenizer from {MODEL_ID}...")
    tokenizer = AutoTokenizer.from_pretrained(MODEL_ID, trust_remote_code=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    train_rows = load_jsonl(DATA_DIR / "train.jsonl")
    val_rows = load_jsonl(DATA_DIR / "val.jsonl")
    print(f"Loaded {len(train_rows)} train rows, {len(val_rows)} val rows.")

    train_ds = format_and_tokenize(train_rows, tokenizer, max_len=512)
    val_ds = format_and_tokenize(val_rows, tokenizer, max_len=512)
    print(f"Tokenized {len(train_ds)} train / {len(val_ds)} val examples.")

    # Quick sanity check print
    sample_dec = tokenizer.decode([t for t in train_ds[0]["labels"] if t != -100])
    print(f"Sample supervised target: {sample_dec!r}")

    # Use bf16 only on Ampere+ GPUs (compute capability >= 8); use native fp16 on T4
    cap_major = torch.cuda.get_device_capability(0)[0] if torch.cuda.is_available() else 0
    use_bf16 = cap_major >= 8
    dtype = torch.bfloat16 if use_bf16 else torch.float16
    print(f"Loading model {MODEL_ID} in dtype={dtype} (compute cap major={cap_major})...")

    model = AutoModelForCausalLM.from_pretrained(
        MODEL_ID,
        dtype=dtype,
        device_map="auto",
        trust_remote_code=True,
    )
    model.config.use_cache = False

    targets = find_lora_targets(model)
    print(f"LoRA target modules: {targets}")

    lora_config = LoraConfig(
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        target_modules=targets,
        bias="none",
        task_type="CAUSAL_LM",
    )
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()

    training_args = TrainingArguments(
        output_dir=str(OUT_DIR / "checkpoints"),
        num_train_epochs=3,
        per_device_train_batch_size=8,
        per_device_eval_batch_size=8,
        gradient_accumulation_steps=2,
        learning_rate=2e-4,
        lr_scheduler_type="cosine",
        warmup_steps=20,
        weight_decay=0.01,
        fp16=not use_bf16,
        bf16=use_bf16,
        logging_steps=25,
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=1,
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        greater_is_better=False,
        report_to="none",
        seed=42,
        dataloader_num_workers=2,
    )

    collator = DataCollatorForSeq2Seq(
        tokenizer=tokenizer,
        model=model,
        padding=True,
        label_pad_token_id=-100,
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_ds,
        eval_dataset=val_ds,
        data_collator=collator,
    )

    print("Starting training...")
    train_result = trainer.train()
    print("Training finished:", train_result.metrics)

    eval_metrics = trainer.evaluate()
    print("Final eval metrics:", eval_metrics)

    print(f"Saving LoRA adapter to {ADAPTER_DIR}...")
    ADAPTER_DIR.mkdir(parents=True, exist_ok=True)
    model.save_pretrained(str(ADAPTER_DIR))
    tokenizer.save_pretrained(str(ADAPTER_DIR))

    print(f"Merging LoRA adapter into full model at {MERGED_DIR}...")
    merged = model.merge_and_unload()
    MERGED_DIR.mkdir(parents=True, exist_ok=True)
    merged.save_pretrained(str(MERGED_DIR), safe_serialization=True)
    tokenizer.save_pretrained(str(MERGED_DIR))

    # Save metrics summary
    summary = {
        "model_id": MODEL_ID,
        "train_examples": len(train_ds),
        "val_examples": len(val_ds),
        "train_metrics": train_result.metrics,
        "eval_metrics": eval_metrics,
        "lora_targets": targets,
    }
    (OUT_DIR / "training_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    # Quick qualitative inference check
    merged.eval()
    merged.config.use_cache = True
    test_cases = [
        ("normal", "can u plz fix the login thing in auth.ts its kinda weird"),
        ("concise", "hey sorry to bother you but could you maybe explain why my sql query is slow"),
        ("diagnostic", "wtf my build broke after pulling main and i get \"ECONNREFUSED\""),
        ("polish", "dolwoad the file and bring me to the page"),
    ]
    print("\n=== Quick Inference Sanity Check ===")
    for mode, inp in test_cases:
        msgs = [
            {"role": "system", "content": build_system_prompt(mode)},
            {"role": "user", "content": inp},
        ]
        try:
            prompt = tokenizer.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True, enable_thinking=False)
        except TypeError:
            prompt = tokenizer.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True)
        inputs = tokenizer(prompt, return_tensors="pt").to(merged.device)
        with torch.no_grad():
            out_ids = merged.generate(
                **inputs,
                max_new_tokens=96,
                do_sample=False,
                pad_token_id=tokenizer.pad_token_id,
                eos_token_id=tokenizer.eos_token_id,
            )
        gen = tokenizer.decode(out_ids[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True).strip()
        print(f"[{mode}] {inp!r}\n   -> {gen!r}")

    print("\nDONE_TRAINING")


if __name__ == "__main__":
    main()
