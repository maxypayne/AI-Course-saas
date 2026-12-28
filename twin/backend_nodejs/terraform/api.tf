# TODO T5 — aws_apigatewayv2_api.http (protocol_type HTTP), intégration AWS_PROXY
# vers aws_lambda_function.api.invoke_arn, payload_format_version 2.0.
# Routes explicites : GET /, GET /health, POST /chat, GET /conversation/{sessionId}.
# Stage $default, auto_deploy, limites de débit et journalisation d'accès.
# aws_lambda_permission.api : principal apigateway.amazonaws.com,
# source_arn limité à cette API. Configurer CORS à UN seul endroit : ici.
# API de démonstration publique : CORS n'authentifie personne. Voir guide T5.
