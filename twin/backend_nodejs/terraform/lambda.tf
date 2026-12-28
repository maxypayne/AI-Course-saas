# TODO T4 — aws_cloudwatch_log_group.lambda, rétention 7 jours.
# Puis aws_lambda_function.api : runtime nodejs22.x, handler index.handler,
# filename local.lambda_zip_path, source_code_hash filebase64sha256(...),
# role aws_iam_role.lambda.arn, memory_size 256, timeout 30.
# Variables : USE_S3=true, S3_BUCKET, DATA_DIR=./data, OPENAI_MODEL,
# OPENAI_SECRET_ARN ; ne pas définir AWS_REGION (réservée par Lambda).
# depends_on : politique IAM et groupe CloudWatch. Pas de VPC nécessaire ici.
