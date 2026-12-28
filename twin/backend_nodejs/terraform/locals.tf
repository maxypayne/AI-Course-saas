locals {
  name                 = "${var.project_name}-${var.environment}"
  memory_bucket_name   = "${local.name}-memory-${var.bucket_suffix}"
  frontend_bucket_name = "${local.name}-frontend-${var.bucket_suffix}"
  lambda_zip_path      = "${path.module}/../.build/lambda.zip"
}
