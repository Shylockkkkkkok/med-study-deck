"""Report structural and editorial issues in a medical study deck."""

import argparse
from collections import Counter, defaultdict
from difflib import SequenceMatcher
import json
from pathlib import Path
import re

from build_deck import normalized, validate_deck


POSITION = re.compile(r"第.{1,28}?[页頁张張题題章节節]|(?:§|slide|page|p\.)\s*[\d一二三四五六七八九十]|¶\s*\d+|(?:题|題)\s*\d+", re.I)
PLACEHOLDER = re.compile(r"^(?:略|待补|待核|暂无|见解析|见上|同上|详见资料|todo|tbd|n/?a)[。.!！\s]*$", re.I)
OPTION_MARK = re.compile(
    r"(?:^|\n)\s*(?:【[^】]+】\s*)?(?:选项\s*)?([A-H])\s*(?:项|选项)?\s*"
    r"(?:为\s*)?(不正确|不符合|正确|错误|符合|对|错)"
)
KEY_MARK = re.compile(r"(?:^|\n)\s*(?:【(?:正确项|正确答案)】|(?:正确项|正确答案)[：:])\s*([A-H](?:[、，,和及 ]+[A-H])*)\s*(?=$|[。；;\n])")
FILLER_OPTION = re.compile(r"^(?:以上(?:都|均)?(?:错误|正确|是|不是)|以上(?:皆|均|都)?(?:对|不对)|都不对|以上都包括)[。.]?$")


def cleaned(text):
    return re.sub(r"[^\w]+|_", "", normalized(text))


def similar_prompts(group, entries):
    by_topic = defaultdict(list)
    for index, item in enumerate(entries, 1):
        prompt = cleaned(item["prompt"])
        if len(prompt) >= 12 and not item.get("image"):
            by_topic[item["topic"]].append((index, prompt))
    for items in by_topic.values():
        for i, (index, prompt) in enumerate(items):
            for previous, other in items[:i]:
                length_ratio = 2 * min(len(prompt), len(other)) / (len(prompt) + len(other))
                if length_ratio >= .9 and SequenceMatcher(None, prompt, other, autojunk=False).ratio() >= .9:
                    yield f"{group}[{previous}] and {group}[{index}]: very similar prompts"


def audit(deck):
    warnings = []
    coverage = defaultdict(Counter)
    answer_positions = defaultdict(Counter)
    for group in ("cards", "questions"):
        entries = deck[group]
        for index, item in enumerate(entries, 1):
            location = f"{group}[{index}]"
            topic = item["topic"]
            coverage[topic][group] += 1
            source = item["source"]
            if not POSITION.search(source):
                warnings.append(f"{location}: verify that the source includes a page, section, or question number")
            for field in ("answer", "explanation"):
                if field in item and PLACEHOLDER.fullmatch(item[field]):
                    warnings.append(f"{location}.{field}: replace placeholder with substantive content")
            if group == "questions" and item["type"] != "short":
                options = item["options"]
                correct_letters = {chr(65 + index) for index, option in enumerate(options) if option["correct"]}
                for option_index, option in enumerate(options):
                    if FILLER_OPTION.fullmatch(option["text"]):
                        warnings.append(f"{location}: review all/none-of-the-above option")
                    if item["type"] == "single" and option["correct"]:
                        answer_positions[topic][chr(65 + option_index)] += 1
                for letter, claim in OPTION_MARK.findall(item["explanation"]):
                    option_index = ord(letter) - ord("A")
                    if option_index >= len(options) or options[option_index]["correct"] != (claim in ("正确", "符合", "对")):
                        warnings.append(f"{location}: explanation may contradict final option {letter}")
                for letters in KEY_MARK.findall(item["explanation"]):
                    if set(re.findall(r"[A-H]", letters)) != correct_letters:
                        warnings.append(f"{location}: stated key differs from the final correct options")
        warnings.extend(similar_prompts(group, entries))
    for topic, counts in coverage.items():
        if not counts["cards"] or not counts["questions"]:
            warnings.append(f"{topic}: chapter lacks cards or questions")
        positions = answer_positions[topic]
        singles = sum(positions.values())
        if singles >= 5:
            letter, count = positions.most_common(1)[0]
            if count / singles >= .65:
                warnings.append(f"{topic}: {count}/{singles} single-choice answers are {letter}")
    return coverage, warnings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="UTF-8 deck JSON")
    args = parser.parse_args()
    try:
        deck = json.loads(args.source.read_text(encoding="utf-8-sig"))
        validate_deck(deck, args.source.resolve().parent)
        coverage, warnings = audit(deck)
    except (ValueError, OSError) as error:
        parser.exit(1, f"Deck error: {error}\n")
    print(f"Coverage: {len(coverage)} topics, {len(deck['cards'])} cards, {len(deck['questions'])} questions")
    for topic, counts in coverage.items():
        print(f"  {topic}: {counts['cards']} cards, {counts['questions']} questions")
    print(f"Editorial warnings to review: {len(warnings)}")
    for warning in warnings:
        print(f"  {warning}")


if __name__ == "__main__":
    main()
