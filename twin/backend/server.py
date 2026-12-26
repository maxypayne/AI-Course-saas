from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import os
from dotenv import load_dotenv
from typing import Optional, List, Dict
import json
import logging
from functools import lru_cache
import uuid
from datetime import datetime
import boto3
from botocore.exceptions import ClientError
from openai import OpenAI, APIConnectionError, APIStatusError
from context import prompt

# Load environment variables
load_dotenv()

app = FastAPI()

# Configure CORS
origins = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def get_openai_client():
    """Use a local key or fetch the Lambda secret only when chat is called."""
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    secret_id = os.getenv("OPENAI_API_KEY_SECRET_ARN")
    if not api_key and secret_id:
        secret = boto3.client("secretsmanager").get_secret_value(SecretId=secret_id)
        value = secret.get("SecretString", "").strip()
        if value.startswith("{"):
            value = json.loads(value).get("OPENAI_API_KEY", "")
        api_key = value.strip()
    if not api_key:
        raise HTTPException(status_code=503, detail="OpenAI API key is not configured")
    return OpenAI(api_key=api_key, timeout=20.0, max_retries=0)

# Memory storage configuration
USE_S3 = os.getenv("USE_S3", "false").lower() == "true"
S3_BUCKET = os.getenv("S3_BUCKET", "")
MEMORY_DIR = os.getenv("MEMORY_DIR", "../memory")

# Initialize S3 client if needed
if USE_S3:
    s3_client = boto3.client("s3")


# Request/Response models
class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None


class ChatResponse(BaseModel):
    response: str
    session_id: str


class Message(BaseModel):
    role: str
    content: str
    timestamp: str


# Memory management functions
def get_memory_path(session_id: str) -> str:
    return f"{session_id}.json"


def load_conversation(session_id: str) -> List[Dict]:
    """Load conversation history from storage"""
    if USE_S3:
        try:
            response = s3_client.get_object(Bucket=S3_BUCKET, Key=get_memory_path(session_id))
            return json.loads(response["Body"].read().decode("utf-8"))
        except ClientError as e:
            if e.response["Error"]["Code"] == "NoSuchKey":
                return []
            raise
    else:
        # Local file storage
        file_path = os.path.join(MEMORY_DIR, get_memory_path(session_id))
        if os.path.exists(file_path):
            with open(file_path, "r") as f:
                return json.load(f)
        return []


def save_conversation(session_id: str, messages: List[Dict]):
    """Save conversation history to storage"""
    if USE_S3:
        s3_client.put_object(
            Bucket=S3_BUCKET,
            Key=get_memory_path(session_id),
            Body=json.dumps(messages, indent=2),
            ContentType="application/json",
        )
    else:
        # Local file storage
        os.makedirs(MEMORY_DIR, exist_ok=True)
        file_path = os.path.join(MEMORY_DIR, get_memory_path(session_id))
        with open(file_path, "w") as f:
            json.dump(messages, f, indent=2)


@app.get("/")
async def root():
    return {
        "message": "AI Digital Twin API (Powered by OpenAI)",
        "memory_enabled": True,
        "storage": "S3" if USE_S3 else "local",
        "ai_model": OPENAI_MODEL,
    }


@app.get("/health")
async def health_check():
    return {
        "status": "healthy", "use_s3": USE_S3,
        "ai_provider": "openai", "openai_model": OPENAI_MODEL,
    }


def call_openai(conversation: List[Dict], user_message: str) -> str:
    """Keep conversation storage in S3/local files and send the last 25 exchanges."""
    messages = [
        {"role": msg["role"], "content": msg["content"]}
        for msg in conversation[-50:]
    ]
    messages.append({"role": "user", "content": user_message})
    try:
        response = get_openai_client().responses.create(
            model=OPENAI_MODEL,
            instructions=prompt(),
            input=messages,
            max_output_tokens=2000,
            store=False,
        )
    except APIStatusError as error:
        logger.error("OpenAI request failed: status=%s request_id=%s", error.status_code, error.request_id)
        status, detail = {
            400: (400, "Invalid OpenAI request or model configuration"),
            401: (503, "OpenAI authentication failed; check the server API key"),
            403: (503, "OpenAI model access denied"),
            404: (503, "OpenAI model is unavailable"),
            429: (429, "OpenAI quota or rate limit exceeded"),
        }.get(error.status_code, (502, "OpenAI is temporarily unavailable"))
        raise HTTPException(status_code=status, detail=detail) from error
    except APIConnectionError as error:
        logger.error("OpenAI connection failed: %s", type(error).__name__)
        raise HTTPException(status_code=503, detail="Could not reach OpenAI") from error

    text = response.output_text
    if not text.strip():
        raise HTTPException(status_code=502, detail="OpenAI returned no text response")
    return text


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    try:
        # Generate session ID if not provided
        session_id = request.session_id or str(uuid.uuid4())

        # Load conversation history
        conversation = load_conversation(session_id)

        assistant_response = call_openai(conversation, request.message)

        # Update conversation history
        conversation.append(
            {"role": "user", "content": request.message, "timestamp": datetime.now().isoformat()}
        )
        conversation.append(
            {
                "role": "assistant",
                "content": assistant_response,
                "timestamp": datetime.now().isoformat(),
            }
        )

        # Save conversation
        save_conversation(session_id, conversation)

        return ChatResponse(response=assistant_response, session_id=session_id)

    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error in chat endpoint")
        raise HTTPException(status_code=500, detail="Internal server error") from e


@app.get("/conversation/{session_id}")
async def get_conversation(session_id: str):
    """Retrieve conversation history"""
    try:
        conversation = load_conversation(session_id)
        return {"session_id": session_id, "messages": conversation}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
