# TODO T2 — aws_iam_role.lambda : relation de confiance avec lambda.amazonaws.com.
# Politique minimale : GetObject/PutObject sur memory/conversations/*,
# ListBucket limité au bucket mémoire (pour distinguer NoSuchKey),
# CreateLogStream/PutLogEvents sur le groupe de logs de cette Lambda,
# GetSecretValue uniquement sur aws_secretsmanager_secret.openai.arn.
# Pas d'AmazonS3FullAccess, pas de clés AWS dans le code ou les variables.
