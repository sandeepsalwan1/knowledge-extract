import argparse
from main import Conversation, Message, summarize_conversation


def run_cli() -> None:
    parser = argparse.ArgumentParser(
        description="Turn your text into a friendly Markdown story."
    )
    parser.add_argument(
        "text",
        nargs="*",
        help="Words you want to turn into a story (e.g., I love building rockets)",
    )
    args = parser.parse_args()
    text = " ".join(args.text).strip()
    if not text:
        print("Please provide some text, e.g.: python cli.py I love building rockets")
        return

    conv = Conversation(conversation=[Message(role="user", content=text)])
    output = summarize_conversation(conv)
    print(output)


if __name__ == "__main__":
    run_cli()

