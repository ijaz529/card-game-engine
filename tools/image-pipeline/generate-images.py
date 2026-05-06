#!/usr/bin/env python3
"""
AI Card Image Generator using Google Gemini.

Usage:
    python generate-images.py --prompts prompts.txt --output ./images --api-keys key1,key2

Reads prompts in format: entity_id|card_type|prompt_text
Generates images using Gemini and saves to output directory.
Supports resume via progress tracking JSON file.
"""

import argparse
import json
import os
import time
import sys
import base64
from pathlib import Path

try:
    from google import genai
    from google.genai import types
except ImportError:
    print("Install google-genai: pip install google-genai")
    sys.exit(1)


def load_progress(progress_file: str) -> dict:
    if os.path.exists(progress_file):
        with open(progress_file, 'r') as f:
            return json.load(f)
    return {"completed": [], "failed": [], "skipped": []}


def save_progress(progress_file: str, progress: dict):
    with open(progress_file, 'w') as f:
        json.dump(progress, f, indent=2)


def generate_image(client, prompt: str, model: str = "gemini-2.0-flash-preview-image-generation") -> bytes | None:
    """Generate an image using Gemini and return the image bytes."""
    try:
        response = client.models.generate_content(
            model=model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_modalities=["IMAGE", "TEXT"],
            ),
        )

        if response.candidates:
            for part in response.candidates[0].content.parts:
                if part.inline_data and part.inline_data.mime_type.startswith("image/"):
                    return part.inline_data.data

        return None
    except Exception as e:
        print(f"  Error generating image: {e}")
        return None


def main():
    parser = argparse.ArgumentParser(description="Generate card images using Gemini AI")
    parser.add_argument("--prompts", required=True, help="Path to prompts.txt file")
    parser.add_argument("--output", required=True, help="Output directory for images")
    parser.add_argument("--api-keys", required=True, help="Comma-separated Gemini API keys")
    parser.add_argument("--model", default="gemini-2.0-flash-preview-image-generation", help="Gemini model to use")
    parser.add_argument("--delay", type=float, default=5.0, help="Delay between API calls (seconds)")
    parser.add_argument("--max-retries", type=int, default=4, help="Max retries per prompt")
    parser.add_argument("--progress", default="image-gen-progress.json", help="Progress tracking file")
    args = parser.parse_args()

    # Setup
    output_dir = Path(args.output)
    output_dir.mkdir(parents=True, exist_ok=True)

    api_keys = [k.strip() for k in args.api_keys.split(",")]
    current_key_idx = 0

    # Load prompts
    with open(args.prompts, 'r') as f:
        lines = [line.strip() for line in f.readlines() if line.strip()]

    prompts = []
    for line in lines:
        parts = line.split("|", 2)
        if len(parts) == 3:
            prompts.append({"id": parts[0], "type": parts[1], "prompt": parts[2]})

    print(f"Loaded {len(prompts)} prompts from {args.prompts}")
    print(f"Output directory: {output_dir}")
    print(f"API keys: {len(api_keys)}")
    print(f"Delay: {args.delay}s between calls")
    print()

    # Load progress
    progress = load_progress(args.progress)
    completed_set = set(progress["completed"])

    # Process prompts
    total = len(prompts)
    generated = 0
    skipped = 0

    for i, prompt_data in enumerate(prompts):
        prompt_id = f"{prompt_data['id']}_{prompt_data['type']}"

        # Skip if already completed
        if prompt_id in completed_set:
            skipped += 1
            continue

        print(f"[{i+1}/{total}] Generating: {prompt_data['id']} ({prompt_data['type']})")

        # Rotate API keys
        api_key = api_keys[current_key_idx % len(api_keys)]
        current_key_idx += 1

        client = genai.Client(api_key=api_key)

        # Retry loop
        success = False
        for attempt in range(args.max_retries):
            image_data = generate_image(client, prompt_data["prompt"], args.model)

            if image_data:
                # Save image
                filename = f"{prompt_data['id']}_{prompt_data['type']}.png"
                filepath = output_dir / filename
                with open(filepath, 'wb') as f:
                    f.write(image_data)

                print(f"  Saved: {filename}")
                progress["completed"].append(prompt_id)
                completed_set.add(prompt_id)
                generated += 1
                success = True
                break
            else:
                print(f"  Attempt {attempt + 1}/{args.max_retries} failed, retrying...")
                time.sleep(2)

        if not success:
            print(f"  FAILED after {args.max_retries} attempts")
            progress["failed"].append(prompt_id)

        # Save progress periodically
        if (i + 1) % 5 == 0:
            save_progress(args.progress, progress)

        # Rate limiting
        time.sleep(args.delay)

    # Final progress save
    save_progress(args.progress, progress)

    print()
    print(f"Done! Generated: {generated}, Skipped: {skipped}, Failed: {len(progress['failed'])}")


if __name__ == "__main__":
    main()
