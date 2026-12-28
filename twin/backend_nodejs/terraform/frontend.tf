# TODO T6 — aws_cloudfront_origin_access_control.frontend puis distribution.
# Origine = bucket_regional_domain_name du bucket privé (pas website_endpoint).
# default_root_object index.html, HTTPS obligatoire, certificat CloudFront.
# Politique S3 : GetObject pour cloudfront.amazonaws.com seulement,
# condition AWS:SourceArn = ARN de CETTE distribution.
# Ajouter l'origine CloudFront exacte dans CORS de l'HTTP API.
