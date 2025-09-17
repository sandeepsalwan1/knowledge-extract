from unittest.mock import Base
from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import os
from typing import List

from vocode.logging import configure_pretty_logging
from vocode.streaming.agent.chat_gpt_agent import ChatGPTAgent
from prompts import BLOG_GENERATER, INTERVIEWER_PROMPT, INTERVIEWER_INITIAL_MESSAGE
from conversation_custom import ConversationRouter
from vocode.streaming.models.agent import ChatGPTAgentConfig
from vocode.streaming.models.message import BaseMessage
from vocode.streaming.models.synthesizer import AzureSynthesizerConfig
from vocode.streaming.synthesizer.azure_synthesizer import AzureSynthesizer

from openai import OpenAI

load_dotenv()
client = OpenAI()
app = FastAPI(docs_url=None)


app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)
configure_pretty_logging()

conversation_router = ConversationRouter(
    agent_thunk=lambda: ChatGPTAgent(
        ChatGPTAgentConfig(
            model_name="gpt-4o",
            initial_message=BaseMessage(text=INTERVIEWER_INITIAL_MESSAGE),
            prompt_preamble=INTERVIEWER_PROMPT,
        )
    ),
    synthesizer_thunk=lambda output_audio_config: AzureSynthesizer(
        AzureSynthesizerConfig.from_output_audio_config(
            output_audio_config, voice_name="en-US-SteffanNeural"
        )
    ),
)

app.include_router(conversation_router.get_router())


class Message(BaseModel):
    role: str
    content: str

class Conversation(BaseModel):
    conversation: List[Message]


@app.get("/health")
def health_check():
    return {"ok": True}

@app.post("/process_transcript")
def process_transcript(conversation: Conversation):
    markdown_post = summarize_conversation(conversation)
    return {"status": "success", "article": markdown_post}



def summarize_conversation(conversation: Conversation) -> str:
    """Summarize a conversation into a Markdown story.

    If OPENAI_API_KEY is missing or an error occurs, fall back to a simple
    built-in summarizer that produces a friendly Markdown output.
    """
    messages_payload = conversation.model_dump_json()

    # Prefer OpenAI if available
    if os.getenv("OPENAI_API_KEY"):
        try:
            output = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=[
                    {"role": "system", "content": BLOG_GENERATER},
                    {"role": "user", "content": messages_payload},
                ],
            )
            draft_blog_post = output.choices[0].message.content
            if isinstance(draft_blog_post, str) and draft_blog_post.strip():
                return draft_blog_post
        except Exception:
            # Fall back to simple summarizer if API call fails
            pass

    return simple_markdown_summary(conversation)


def simple_markdown_summary(conversation: Conversation) -> str:
    """A lightweight, offline Markdown summary for demo mode.

    - Extracts the first user message as the title/topic
    - Lists key points from subsequent user messages
    - Adds a short closing line
    """
    user_lines = [m.content.strip() for m in conversation.conversation if m.role.lower() == "user" and m.content.strip()]
    title = user_lines[0][:80] if user_lines else "Our Conversation"
    bullets = [f"- {line}" for line in user_lines[1:5]]
    body = "\n".join(bullets) if bullets else "- We had a fun chat about ideas!"
    return f"""# {title}\n\nHere is a simple story based on what we talked about.\n\n{body}\n\n---\n\nMade with Knowledge-Extract (demo mode)."""

 
