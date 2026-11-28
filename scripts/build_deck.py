"""Validate a study deck and embed it into a standalone HTML file."""

import argparse
import base64
import hashlib
import json
from pathlib import Path
import unicodedata


IMAGE_TYPES = {
    ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
    ".webp": "image/webp", ".gif": "image/gif",
}
DECK_MARKER = "<!-- STUDY_DECK_DATA -->"


def normalized(text):
    return " ".join(unicodedata.normalize("NFKC", text).casefold().split())


def require_object(value, location):
    if not isinstance(value, dict):
        raise ValueError(f"{location} must be an object")


def require_text(obj, key, location):
    value = obj.get(key)
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{location}.{key} must be nonempty text")
    obj[key] = value.strip()


def optional_text(obj, key, location):
    if key in obj:
        require_text(obj, key, location)


def embed_image(item, root, location):
    if "image" not in item:
        return
    image = item["image"]
    location += ".image"
    require_object(image, location)
    require_text(image, "file", location)
    require_text(image, "alt", location)
    side = image.get("side", "prompt")
    if side not in ("prompt", "answer"):
        raise ValueError(f"{location}.side must be prompt or answer")
    relative_path = Path(image["file"])
    path = (root / relative_path).resolve()
    mime = IMAGE_TYPES.get(path.suffix.lower())
    if relative_path.is_absolute() or not path.is_relative_to(root) or not mime:
        raise ValueError(f"{location}.file must point to a supported image inside the JSON directory")
    data = base64.b64encode(path.read_bytes()).decode("ascii")
    item["image"] = {"src": f"data:{mime};base64,{data}", "alt": image["alt"], "side": side}


def validate_question(item, location):
    kind = item.get("type")
    require_text(item, "explanation", location)
    if kind == "short":
        require_text(item, "answer", location)
        return
    if kind not in ("single", "multiple"):
        raise ValueError(f"{location}.type must be single, multiple, or short")
    options = item.get("options")
    if not isinstance(options, list) or not 2 <= len(options) <= 8:
        raise ValueError(f"{location}.options must contain 2–8 options")
    distinct = set()
    correct_count = 0
    for index, option in enumerate(options, 1):
        option_location = f"{location}.options[{index}]"
        require_object(option, option_location)
        require_text(option, "text", option_location)
        optional_text(option, "reason", option_location)
        if not isinstance(option.get("correct"), bool):
            raise ValueError(f"{option_location}.correct must be true or false")
        correct_count += option["correct"]
        distinct.add(normalized(option["text"]))
    if len(distinct) != len(options):
        raise ValueError(f"{location} contains duplicate options")
    if (kind == "single" and correct_count != 1) or (kind == "multiple" and correct_count < 2):
        raise ValueError(f"{location} has an invalid number of correct options")


def validate_deck(deck, root):
    require_object(deck, "deck")
    require_text(deck, "title", "deck")
    for group in ("cards", "questions"):
        items = deck.get(group)
        if not isinstance(items, list) or not items:
            raise ValueError(f"deck.{group} must contain at least one entry")
        seen = set()
        for index, item in enumerate(items, 1):
            location = f"{group}[{index}]"
            require_object(item, location)
            for field in ("topic", "prompt", "source"):
                require_text(item, field, location)
            embed_image(item, root, location)
            image = item.get("image", {})
            prompt_image = image.get("src") if image.get("side") == "prompt" else None
            fingerprint = (normalized(item["topic"]), normalized(item["prompt"]), prompt_image)
            if fingerprint in seen:
                raise ValueError(f"{location} repeats a prompt in the same topic")
            seen.add(fingerprint)
            if group == "cards":
                require_text(item, "answer", location)
                optional_text(item, "note", location)
            else:
                validate_question(item, location)


def build(source, output):
    if source.resolve() == output.resolve() or output.suffix.lower() != ".html":
        raise ValueError("Choose a separate .html output file")
    deck = json.loads(source.read_text(encoding="utf-8-sig"))
    validate_deck(deck, source.resolve().parent)
    content = json.dumps(deck, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    deck["storageKey"] = "study-deck:" + hashlib.sha256(content.encode("utf-8")).hexdigest()[:24]
    content = json.dumps(deck, ensure_ascii=False).replace("<", "\\u003c")
    template = Path(__file__).resolve().parents[1] / "assets" / "deck.html"
    html = template.read_text(encoding="utf-8")
    if html.count(DECK_MARKER) != 1 or output.resolve() == template:
        raise ValueError("Choose an output separate from the original template")
    output.write_text(html.replace(DECK_MARKER, content), encoding="utf-8")
    print(f"{output} ({len(deck['cards'])} cards, {len(deck['questions'])} questions)")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="UTF-8 deck JSON")
    parser.add_argument("output", type=Path, help="standalone HTML output")
    args = parser.parse_args()
    try:
        build(args.source, args.output)
    except (OSError, ValueError) as error:
        parser.exit(1, f"Deck error: {error}\n")


if __name__ == "__main__":
    main()
