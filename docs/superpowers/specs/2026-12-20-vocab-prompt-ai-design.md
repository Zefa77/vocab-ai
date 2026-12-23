# Vocab Prompt AI — Design Document

**Date:** 2026-12-20
**Priority:** Backend-first (rewrite engine, token protection, word-level diffing, mode presets, training dataset, and Colab fine-tuning pipeline), with a clean local API ready for the floating mini-window UI.

---

## 1. Intent & Why

When writing prompts to Claude or other AI assistants, simple or vague words often lead to generic or off-target answers. This project is a **local vocabulary & prompt-sharpening AI** that replaces weak/vague words and short phrases with sharper, directional vocabulary—plus light sentence-structure tightening—so prompts steer the target AI more precisely while preserving exact intent.

It runs locally on an **8 GB RAM, CPU-only Windows laptop** (Intel HD Graphics 620, Ollama already installed) using a lightweight **~0.8B model**, and includes a real fine-tuning pipeline so the user can train their own fast specialist model rather than relying solely on generic prompting.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Directional upgrades + light structure tightening:** Sharpen vague words/phrases and lightly smooth phrasing without changing the user's meaning.
- **Selectable & editable modes:** 8 built-in presets (`Normal`, `Advanced`, `Technical`, `Formal`, `Concise`, `Spec`, `Diagnostic`, `Light Polish`) plus user-editable and custom modes.
- **Protected content:** Automatically preserve code in backticks, fenced code blocks, file paths, URLs, variable/identifier names, and quoted text untouched.
- **Word-level diff metadata:** Backend returns both the upgraded prompt and structured word/phrase change spans so the UI can render floating upgrade boxes directly above each changed word/phrase.
- **Hybrid model & training path:**
  1. Works immediately on a local ~0.8B Ollama model (`qwen2.5:0.5b` / `qwen3:0.6b` or similar fast Q4_K_M model).
  2. Includes an agent-generated starter dataset (600–800 clean `(input, mode) → output` pairs, ~75–100 per mode across all 8 built-in modes), dataset validation, and a `Save Example` endpoint.
  3. Includes a ready-to-run **Google Colab LoRA fine-tuning pipeline** (runnable via `colab` CLI or notebook) that trains a custom ~0.8B specialist model and exports a GGUF + Ollama `Modelfile` to import locally.
- **Floating UI contract:** Designed for a compact, always-on-top floating mini-window with debounced live updates, floating boxes above changed words, and fast `Accept & Copy` (`Tab` / `Ctrl+Enter`) and `Cancel` (`Esc`) hotkeys.

### Non-Goals
- Running heavy local neural training directly on the 8 GB CPU laptop.
- Replacing or acting as a full general-purpose chatbot (it only rewrites prompts).
- Browser-extension DOM injection into third-party web pages (floating window works across all apps instead).

### Anti-Goals (Failure Conditions)
- Adding conversational filler (`"Sure! Here is your upgraded prompt:"`).
- Swapping words into bloated thesaurus synonyms that distort or obscure technical intent.
- Corrupting code snippets, paths, URLs, or quoted strings.
- Lagging or exhausting RAM on an 8 GB CPU-only machine.

---

## 3. Hardware & Environment Constraints

- **OS:** Windows (PowerShell 5.1)
- **Hardware:** 8 GB RAM, Intel HD Graphics 620 (no NVIDIA/CUDA GPU)
- **Installed tools:** Ollama (`openbmb/minicpm5-2b:q4_K_M` present), Node.js, Python 3.15, Git
- **Model budget:** Target ~0.5B–0.8B quantized (`Q4_K_M`, ~400–800 MB RAM) so inference stays fast alongside browser/IDE.

---

## 4. Approaches Considered

| Approach | Summary | Tradeoff |
|---|---|---|
| **1. Pure Ollama + Prompts** | Local Ollama model with editable mode system prompts and few-shot examples; no training. | Fastest to ship, zero Colab step, but tiny ~0.8B models can be flaky/chatty without fine-tuning. |
| **2. Hybrid: Local Ollama + Colab LoRA Pipeline (Picked)** | Backend works immediately on a ~0.8B Ollama model with strict prompts/masking, *and* ships an agent-generated starter dataset + Colab LoRA notebook to export a custom-trained GGUF model into Ollama. | Slightly more components, but gives working local results on day 1 *and* a real, worthwhile fine-tuning pipeline that makes a tiny ~0.8B model fast and consistent. |
| **3. Local CPU Training (`flan-t5-small`)** | Train an ~80M model directly on CPU. | 100% local training, but weaker language quality and poor support for arbitrary custom modes. |

**Selected:** **Approach 2 (Hybrid)**, built **backend-first**.

---

## 5. Architecture (Backend-First)

### Component Overview
1. **Rewrite Engine (`backend/rewriter`)**
   - **Masker (`masker`):** Extracts and replaces protected spans (fenced code blocks, inline `` `code` ``, URLs, Windows/Unix file paths, quoted strings) with deterministic placeholders (`__KEEP_0__`, `__KEEP_1__`) before sending to the model, then restores them verbatim afterward. Verifies no placeholder was dropped.
   - **Mode Manager (`modes`):** Stores 8 built-in presets (`normal`, `advanced`, `technical`, `formal`, `concise`, `spec`, `diagnostic`, `polish`) plus custom user modes in a local JSON config file. Each mode defines its name, description, system prompt, and optional few-shot examples.
   - **Ollama Client (`ollama_client`):** Calls local Ollama (`http://localhost:11434/api/generate` or `/api/chat`) with low temperature, stop tokens, and output sanitization (strips accidental quotes/prefixes) plus request cancellation for live typing debounce.
   - **Word/Phrase Diff Engine (`diff`):** Computes aligned token spans between the original prompt and the upgraded prompt (`{ type: "keep" | "replace", original, replacement }`) so the floating UI can render upgrade boxes directly above each changed word or short phrase.
2. **Local HTTP API (`backend/server`)**
   - `POST /api/rewrite` — takes `{ text, mode, model? }`, returns `{ original, upgraded, spans, latency_ms, protected_count }`.
   - `GET / POST / PUT / DELETE /api/modes` — list, create, edit, or delete style modes.
   - `GET /api/models` — lists available local Ollama models and active selection.
   - `POST /api/dataset/save` — appends a `{ input, mode, output }` example to the user's local training dataset (`training/data/user_examples.jsonl`).
   - `GET /api/health` — checks Ollama connectivity and active model readiness.
3. **Training Pipeline (`training/`)**
   - `training/data/starter_dataset.jsonl` — 600–800 clean, agent-generated `(input, mode) → output` pairs (~75–100 per mode) covering coding, writing, research, debugging, and general AI prompts across all 8 built-in modes, respecting protected-token rules and light structure tightening.
   - `training/scripts/validate_dataset.py` — validates JSONL schema, checks for chatty filler, verifies protected tokens are preserved, and merges `starter_dataset.jsonl` + `user_examples.jsonl` into a train/val split.
   - `training/colab_finetune.ipynb` — Google Colab notebook (Unsloth / LoRA on a ~0.5B–0.8B base model such as `Qwen2.5-0.5B-Instruct` or `Qwen3-0.6B`) that trains on the JSONL dataset and exports a quantized `Q4_K_M` GGUF file.
   - `training/Modelfile.template` — ready-to-use Ollama `Modelfile` to import the trained GGUF as a local model (`ollama create vocab-ai -f Modelfile`).
4. **Floating Mini-Window UI (Phase 2 / Thin Shell First)**
   - Connects to the local HTTP API.
   - Compact always-on-top window with mode pills, live debounced typing, floating upgrade boxes above changed words/phrases, `Tab`/`Ctrl+Enter` to Accept & Copy, `Esc` to Cancel, and a `Save Example` button.

---

## 6. Decisions Made as Builder Calls

- **Backend runtime:** **Node.js (TypeScript or plain ESM JS)** or **Python**? Recommendation: **Node.js (Express / built-in HTTP + TypeScript or clean JS)** for the local API server & Electron floating window later (avoids Python 3.15 binary-wheel compatibility issues while keeping one runtime across backend + floating UI), with **Python** only for the lightweight dataset validation script and Colab notebook.
- **Default starter Ollama model:** Pull a fast ~0.5B–0.8B model (e.g., `qwen2.5:0.5b` or `qwen3:0.6b`) while also allowing switching to `openbmb/minicpm5-2b:q4_K_M` or the user's future fine-tuned `vocab-ai` model.
- **Data storage:** Plain local JSON/JSONL files in the repo (`config/modes.json`, `training/data/*.jsonl`) so everything is transparent, versionable, and easy to inspect.

---

## 7. What's Left to the Implementation Plan

- Exact folder layout and package setup.
- Unit tests for the protected-token masker, sanitizer, word/phrase diff engine, and mode CRUD.
- Generating and validating the 600–800 example starter dataset across all 8 modes.
- Testing live rewrite speed and output quality against local Ollama on this machine.
- Building the thin test UI / floating Electron window once the backend is solid.
