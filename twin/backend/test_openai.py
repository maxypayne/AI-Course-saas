import asyncio
import importlib
import os
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

try:
    import httpx2 as httpx
except ImportError:
    import httpx
from fastapi import HTTPException
from openai import OpenAI, APIStatusError, APIConnectionError


class OpenAIChatTests(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, {
            "OPENAI_API_KEY": "", "OPENAI_MODEL": "gpt-4o-mini",
            "OPENAI_API_KEY_SECRET_ARN": "", "USE_S3": "false",
        })
        env.start()
        self.addCleanup(env.stop)
        with patch.dict(sys.modules, {"context": SimpleNamespace(prompt=lambda: "System prompt")}), \
             patch("dotenv.load_dotenv"):
            sys.modules.pop("server", None)
            self.server = importlib.import_module("server")
        self.addCleanup(sys.modules.pop, "server", None)
        self.addCleanup(self.server.get_openai_client.cache_clear)

    def test_chat_with_real_sdk_and_simulated_http_response(self):
        import json
        requests = []

        def respond(request):
            requests.append(json.loads(request.content))
            return httpx.Response(200, json={
                "id": "resp_test", "object": "response", "created_at": 0,
                "status": "completed", "model": "gpt-4o-mini",
                "output": [{"id": "msg_test", "type": "message", "role": "assistant",
                            "status": "completed", "content": [
                                {"type": "output_text", "text": "Bonjour !", "annotations": []}
                            ]}],
            })

        client = OpenAI(api_key="test-key", http_client=httpx.Client(
            transport=httpx.MockTransport(respond)))
        self.addCleanup(client.close)
        history = [{"role": "user" if i % 2 == 0 else "assistant", "content": str(i)}
                   for i in range(52)]
        with patch.object(self.server, "get_openai_client", return_value=client), \
             patch.object(self.server, "load_conversation", return_value=history), \
             patch.object(self.server, "save_conversation") as save:
            result = asyncio.run(self.server.chat(
                self.server.ChatRequest(message="Bonjour", session_id="session-test")))
        self.assertEqual(result.response, "Bonjour !")
        self.assertEqual(result.session_id, "session-test")
        self.assertEqual(requests[0]["input"][0]["content"], "2")
        self.assertEqual(len(requests[0]["input"]), 51)
        self.assertEqual(requests[0]["instructions"], "System prompt")
        self.assertFalse(requests[0]["store"])
        self.assertEqual(save.call_args.args[1][-1]["content"], "Bonjour !")

    def test_missing_key_keeps_health_available(self):
        self.assertEqual(asyncio.run(self.server.health_check())["ai_provider"], "openai")
        with self.assertRaises(HTTPException) as error:
            self.server.get_openai_client()
        self.assertEqual(error.exception.status_code, 503)

    def test_local_key_does_not_read_aws_secret(self):
        with patch.dict(os.environ, {"OPENAI_API_KEY": "local-test-key"}), \
             patch.object(self.server, "OpenAI") as factory, \
             patch.object(self.server.boto3, "client") as aws:
            self.server.get_openai_client()
        self.assertEqual(factory.call_args.kwargs["api_key"], "local-test-key")
        aws.assert_not_called()

    def test_secret_formats_and_client_cache(self):
        for value in ["secret-test-key", '{"OPENAI_API_KEY":"secret-test-key"}']:
            with self.subTest(value=value):
                self.server.get_openai_client.cache_clear()
                with patch.dict(os.environ, {"OPENAI_API_KEY_SECRET_ARN": "test-secret"}), \
                     patch.object(self.server.boto3, "client") as aws, \
                     patch.object(self.server, "OpenAI") as factory:
                    aws.return_value.get_secret_value.return_value = {"SecretString": value}
                    self.server.get_openai_client()
                    self.server.get_openai_client()
                    factory.assert_called_once()
                    self.assertEqual(factory.call_args.kwargs["api_key"], "secret-test-key")
                    aws.return_value.get_secret_value.assert_called_once_with(SecretId="test-secret")

    def test_api_errors_do_not_save_history_or_expose_raw_message(self):
        for upstream, expected in [(400, 400), (401, 503), (403, 503), (404, 503), (429, 429), (500, 502)]:
            with self.subTest(upstream=upstream):
                client = Mock()
                client.responses.create.side_effect = APIStatusError("private upstream detail",
                    response=httpx.Response(upstream, request=httpx.Request("POST", "https://api.openai.com/v1/responses")),
                    body=None)
                with patch.object(self.server, "get_openai_client", return_value=client), \
                     patch.object(self.server, "load_conversation", return_value=[]), \
                     patch.object(self.server, "save_conversation") as save, \
                     self.assertLogs("server", level="ERROR"):
                    with self.assertRaises(HTTPException) as error:
                        asyncio.run(self.server.chat(self.server.ChatRequest(message="Bonjour")))
                self.assertEqual(error.exception.status_code, expected)
                self.assertNotIn("private upstream detail", error.exception.detail)
                save.assert_not_called()

    def test_connection_failure(self):
        client = Mock()
        client.responses.create.side_effect = APIConnectionError(
            request=httpx.Request("POST", "https://api.openai.com/v1/responses"))
        with patch.object(self.server, "get_openai_client", return_value=client), \
             self.assertLogs("server", level="ERROR"):
            with self.assertRaises(HTTPException) as error:
                self.server.call_openai([], "Bonjour")
        self.assertEqual(error.exception.status_code, 503)

    def test_empty_response(self):
        client = Mock()
        client.responses.create.return_value.output_text = " "
        with patch.object(self.server, "get_openai_client", return_value=client):
            with self.assertRaises(HTTPException) as error:
                self.server.call_openai([], "Bonjour")
        self.assertEqual(error.exception.status_code, 502)


if __name__ == "__main__":
    unittest.main()
